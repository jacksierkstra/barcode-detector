// Compares ways to get camera frames to the detector, for BD-020. It goes when that brief has chosen one.
import { EventType, Scanner, type Barcode, type FrameDetector, type ImageSource, type LiveSource } from '@jacksierkstra/barcode-detector'
import { median } from './stats.ts'

/** How long each way is followed per turn, in ms. */
const TURN = 3000
/** About as long as examining a frame takes, in ms. */
const PAUSE = 60
const PAUSES = 20

interface Route {
  name: string
  source: ImageSource | LiveSource
  detector: FrameDetector
}

/** What following a route gave: times in ms, and how often each text was read. */
interface Followed {
  /** Of every examined frame. */
  ends: number[]
  durations: number[]
  /** From the end of a frame to the start of the next. */
  waits: number[]
  reads: number
}

type Processor = new (init: { track: MediaStreamTrack }) => { readable: ReadableStream<VideoFrame> }

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const nextFrame = (video: HTMLVideoElement) => new Promise<VideoFrameCallbackMetadata>((resolve) => video.requestVideoFrameCallback((_, metadata) => resolve(metadata)))

/** Hands the detector a `VideoFrame` of a video, of which it may copy only the grey plane. */
function throughFrame(detector: FrameDetector): FrameDetector {
  return {
    async detect(source, options) {
      const frame = new VideoFrame(source as HTMLVideoElement)
      try {
        return await detector.detect(frame, options)
      } finally {
        frame.close()
      }
    },
    close: () => detector.close(),
  }
}

/** The frames of the camera itself, without the video element. Not every browser has them. */
function streamOf(track: MediaStreamTrack | undefined): ReadableStream<VideoFrame> | undefined {
  const { MediaStreamTrackProcessor } = globalThis as { MediaStreamTrackProcessor?: Processor }
  return MediaStreamTrackProcessor && track && new MediaStreamTrackProcessor({ track }).readable
}

function follow({ source, detector }: Route): Promise<Followed> {
  const followed: Followed = { ends: [], durations: [], waits: [], reads: 0 }
  const scanner = new Scanner(detector, { maxFps: 30 })
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => scanner.stop(), TURN)
    scanner.addEventListener(EventType.Frame, ({ barcodes, duration }) => {
      const now = performance.now()
      const last = followed.ends.at(-1)
      if (last !== undefined) followed.waits.push(now - duration - last)
      followed.ends.push(now)
      followed.durations.push(duration)
      followed.reads += barcodes.length
    })
    scanner.addEventListener(EventType.Error, ({ error }) => reject(error))
    scanner.addEventListener(EventType.Stop, () => {
      clearTimeout(timer)
      resolve(followed)
    })
    scanner.start(source)
  })
}

const middle = (values: number[]) => (values.length ? median(values).toFixed(1) : '–')

function lineOf(name: string, turns: Followed[]): string {
  const frames = turns.reduce((sum, { ends }) => sum + ends.length, 0)
  const fps = turns.map(({ ends }) => ((ends.length - 1) * 1000) / (ends[ends.length - 1] - ends[0]))
  const reads = turns.reduce((sum, turn) => sum + turn.reads, 0) / frames
  return `${name}: ${fps.map((rate) => rate.toFixed(1)).join(' and ')} frames per second, ${middle(turns.flatMap(({ durations }) => durations))} ms per frame, ${middle(turns.flatMap(({ waits }) => waits))} ms wait, ${reads.toFixed(1)} codes per frame`
}

/** Follows every route twice, the second time in reverse order, so that a phone that gets warm treats them alike. */
async function speedLines(video: HTMLVideoElement, detector: FrameDetector): Promise<string[]> {
  const camera = video.srcObject instanceof MediaStream ? video.srcObject.getVideoTracks()[0] : undefined
  const routes: Record<string, () => Route | undefined> = {
    picture: () => ({ name: 'picture', source: video, detector }),
    'video frame': () => ({ name: 'video frame', source: video, detector: throughFrame(detector) }),
    stream: () => {
      const source = streamOf(camera)
      return source && { name: 'stream', source, detector }
    },
  }
  const names = Object.keys(routes)
  const turns = new Map<string, Followed[]>(names.map((name) => [name, []]))
  const problems: string[] = []
  for (const name of [...names, ...names.toReversed()]) {
    try {
      const route = routes[name]()
      if (route) turns.get(name)?.push(await follow(route))
    } catch (error) {
      problems.push(`${name}: ${error}`)
    }
  }
  return [...names.filter((name) => turns.get(name)?.some(({ ends }) => ends.length > 1)).map((name) => lineOf(name, turns.get(name) ?? [])), ...problems]
}

/** How often the camera has a new frame, and how long the page waits for one after a pause in which nothing happens. */
async function cameraLine(video: HTMLVideoElement): Promise<string> {
  const first = await nextFrame(video)
  const start = performance.now()
  const waits: number[] = []
  let last = first
  for (let i = 0; i < PAUSES; i++) {
    await sleep(PAUSE)
    const asked = performance.now()
    last = await nextFrame(video)
    waits.push(performance.now() - asked)
  }
  const rate = ((last.presentedFrames - first.presentedFrames) * 1000) / (performance.now() - start)
  return `camera: ${rate.toFixed(1)} new frames per second, ${middle(waits)} ms wait after an idle pause`
}

const keyOf = ({ format, text }: Barcode) => `${format} ${text}`

/** The format of a video frame, and whether its grey plane gives the same codes in the same places as its picture. */
async function frameLine(video: HTMLVideoElement, detector: FrameDetector): Promise<string> {
  const frame = new VideoFrame(video)
  const picture = await createImageBitmap(frame)
  try {
    const { format, codedWidth, codedHeight, visibleRect, displayWidth, displayHeight, colorSpace } = frame
    const expected = new Map((await detector.detect(picture)).map((code) => [keyOf(code), code]))
    const found = await detector.detect(frame)
    const moved = found.flatMap((code) => code.cornerPoints.map(({ x, y }, i) => {
      const point = expected.get(keyOf(code))?.cornerPoints[i]
      return point ? Math.hypot(point.x - x, point.y - y) : 0
    }))
    const { rotation = 0 } = frame as VideoFrame & { rotation?: number }
    return `frame: ${format}, coded ${codedWidth}×${codedHeight}, visible ${visibleRect?.width}×${visibleRect?.height}, shown ${displayWidth}×${displayHeight}, rotation ${rotation}, ${colorSpace.fullRange ? 'full' : 'limited'} range; ${found.length} codes, ${expected.size} from its picture, corners at most ${Math.max(0, ...moved).toFixed(1)} pixels apart`
  } finally {
    picture.close()
    frame.close()
  }
}

/** The comparison as lines of text. */
export async function compareRoutes(video: HTMLVideoElement, detector: FrameDetector): Promise<string[]> {
  if (typeof VideoFrame === 'undefined' || !('requestVideoFrameCallback' in video)) return ['not possible in this browser']
  return [await cameraLine(video), await frameLine(video, detector), ...(await speedLines(video, detector))]
}
