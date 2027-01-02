// The phone's side of the benchmark: follows the chart and reports the sizes.
import { createDetector, EventType, Scanner, type FrameDetector } from '@jacksierkstra/barcode-detector'
import { cameraMessage, feedOf } from './camera.ts'
import { costOf } from './cost.ts'
import { loadData } from './data.ts'
import { byId } from './dom.ts'
import type { Feed } from './feed.ts'
import { bodyOf, COLUMNS, rowsOf, smallestLines, speedLine, titleOf, type Setup } from './issue.ts'
import { modelOf, rowOf, showResults } from './report.ts'
import { compareRoutes } from './routes.ts'
import { Recorder, type Progress, type Run } from './score.ts'

const { benchmark } = await loadData()
const view = byId('view', HTMLElement)
const status = byId('status', HTMLElement)
const start = byId('start', HTMLButtonElement)
const progress = byId('progress', HTMLProgressElement)
const results = byId('results-panel', HTMLElement)
const table = byId('readings', HTMLTableElement)
const speed = byId('speed-line', HTMLElement)

/** The browser's own choice of camera, not `openCamera`: another camera would make runs incomparable with earlier ones. */
const CAMERA = { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }

/** Ends the run that is going on. */
let end: ((message: string) => void) | undefined

function cameraOf(feed: Feed): Setup['camera'] {
  const source = feed.element instanceof HTMLVideoElement ? feed.element.srcObject : null
  const frameRate = source instanceof MediaStream ? source.getVideoTracks()[0]?.getSettings().frameRate : undefined
  return { ...feed.size(), frameRate }
}

const MESSAGES: Record<Exclude<Progress['phase'], 'done'>, string> = {
  'other-version': 'The computer shows another version of the chart. Reload both pages.',
  looking: 'Point the camera at the chart, with both large QR codes in the picture.',
  partly: 'Part of the chart is outside the picture.',
  good: 'Good. Move slowly closer and further away until the bar is full.',
}

async function report(run: Run, { camera, cost, routes }: Pick<Setup, 'camera' | 'cost' | 'routes'>): Promise<void> {
  const { version, commit } = benchmark
  const body = bodyOf(run, { version, commit, camera, cost, routes, model: await modelOf(), browser: navigator.userAgent })
  table.replaceChildren(rowOf('th', COLUMNS), ...rowsOf(run).map((cells) => rowOf('td', cells)))
  speed.textContent = `${speedLine(run, cost)}.`
  showResults(smallestLines(run), titleOf(run), body)
}

function follow(feed: Feed, detector: FrameDetector, awake?: WakeLockSentinel): void {
  const recorder = new Recorder()
  const scanner = new Scanner(detector, { maxFps: 30 })
  let finished = false
  end = (message) => {
    end = undefined
    scanner.stop()
    feed.close()
    feed.element.remove()
    detector.close()
    void awake?.release()
    progress.hidden = true
    start.hidden = false
    status.textContent = message
  }
  const finish = async (run: Run) => {
    finished = true
    scanner.stop()
    status.textContent = 'Measuring what a frame costs. Keep the chart in the picture for another 25 seconds.'
    try {
      const video = feed.element as HTMLVideoElement
      const cost = await costOf(video, feed.size(), detector)
      const routes = await compareRoutes(video, detector)
      // Hidden meanwhile: the visitor already knows that the run does not count.
      if (!end) return
      const camera = cameraOf(feed)
      end('Done.')
      await report(run, { camera, cost, routes })
    } catch (error) {
      // When the page was hidden meanwhile, the visitor already knows.
      end?.(`Measuring failed: ${error instanceof Error ? error.message : error}`)
    }
  }
  scanner.addEventListener(EventType.Frame, ({ barcodes, duration }) => {
    const state = recorder.add({ at: performance.now(), duration, size: feed.size(), barcodes })
    if (state.phase === 'done') return void finish(state.run)
    status.textContent = MESSAGES[state.phase]
    progress.hidden = state.part === 0
    progress.value = state.part
  })
  scanner.addEventListener(EventType.Error, ({ error }) => end?.(`Scanning failed: ${error instanceof Error ? error.message : error}`))
  scanner.addEventListener(EventType.Stop, () => {
    if (!finished) end?.('The camera stopped.')
  })
  scanner.start(feed.source(30))
}

start.addEventListener('click', async () => {
  start.hidden = true
  results.hidden = true
  status.textContent = 'Starting the camera.'
  let feed: Feed | undefined
  try {
    if (!navigator.mediaDevices) throw new Error('this page is not on a secure connection')
    feed = await feedOf(await navigator.mediaDevices.getUserMedia({ video: CAMERA }))
    const detector = await createDetector({ worker: true })
    // A phone that dims its screen also stops the camera. Not every browser can prevent it.
    const awake = await navigator.wakeLock?.request('screen').catch(() => undefined)
    const { element: video, size } = feed
    const fit = () => view.style.setProperty('--ratio', String(size().width / size().height))
    fit()
    // Turning the phone also turns the picture.
    video.addEventListener('resize', fit)
    view.replaceChildren(video)
    view.scrollIntoView()
    follow(feed, detector, awake)
  } catch (error) {
    feed?.close()
    start.hidden = false
    status.textContent = cameraMessage(error)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) end?.('The page was hidden, so this run does not count.')
})
start.disabled = false
