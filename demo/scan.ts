// The phone's side of the benchmark: follows the film and reports the times.
import { createDetector, EventType, Scanner, type FrameDetector } from '@jacksierkstra/barcode-detector'
import { cameraMessage, openCamera } from './camera.ts'
import { costOf } from './cost.ts'
import { loadData } from './data.ts'
import { byId, copyButton, element } from './dom.ts'
import type { Feed, Size } from './feed.ts'
import { MIN_SIZE, STAGE } from './film.ts'
import { bodyOf, COLUMNS, issueUrl, precisionOf, rowsOf, smallestLines, titleOf, type Setup } from './issue.ts'
import { adviceFor, Recorder, type Progress, type Run } from './score.ts'

const { benchmark } = await loadData()
const view = byId('view', HTMLElement)
const status = byId('status', HTMLElement)
const start = byId('start', HTMLButtonElement)
const progress = byId('progress', HTMLProgressElement)
const results = byId('results-panel', HTMLElement)
const smallest = byId('smallest', HTMLElement)
const table = byId('times', HTMLTableElement)
const text = byId('issue-text', HTMLElement)
const precision = byId('precision', HTMLElement)
const link = byId('issue', HTMLAnchorElement)
byId('issue-code', HTMLElement).append(copyButton(() => text.textContent ?? ''))

/** Ends the run that is going on. */
let end: ((message: string) => void) | undefined

/** Only some browsers tell the model; the visitor can fill it in. */
async function modelOf(): Promise<string> {
  const { userAgentData } = navigator as Navigator & { userAgentData?: { getHighEntropyValues(hints: string[]): Promise<{ model?: string }> } }
  const values = await userAgentData?.getHighEntropyValues(['model']).catch(() => undefined)
  return values?.model ?? ''
}

function cameraOf(feed: Feed): Setup['camera'] {
  const source = feed.element instanceof HTMLVideoElement ? feed.element.srcObject : null
  const frameRate = source instanceof MediaStream ? source.getVideoTracks()[0]?.getSettings().frameRate : undefined
  return { ...feed.size(), frameRate }
}

/** What to do when the film does not fit in the camera's picture at the smallest size that counts. */
function messageForNarrow({ width, height }: Size): string | undefined {
  const needed = Math.ceil(STAGE.width * MIN_SIZE)
  if (width >= needed) return undefined
  if (height >= needed) return `Turn the phone on its side: upright, its camera is only ${width} pixels wide and the film needs ${needed}.`
  return `This camera gives only ${width}×${height} pixels, too few for the benchmark.`
}

function messageFor(now: Exclude<Progress, { phase: 'done' | 'failed' }>, camera: Size): string {
  if (now.phase === 'other-set') return 'The computer shows another version of the benchmark. Reload both pages.'
  if (now.phase === 'running') return 'Hold still until the bar is full.'
  const narrow = messageForNarrow(camera)
  if (narrow) return narrow
  if (now.phase === 'looking') return 'Point the camera at the barcode on the computer.'
  return adviceFor(now.size) ?? 'Good distance. Hold still and press Start on the computer.'
}

function rowOf(tag: 'th' | 'td', cells: string[]): HTMLElement {
  const row = element('tr')
  row.append(...cells.map((textContent) => element(tag, { textContent })))
  return row
}

async function report(run: Run, { camera, cost }: Pick<Setup, 'camera' | 'cost'>): Promise<void> {
  const { version, commit } = benchmark
  const title = titleOf(run)
  const body = bodyOf(run, { version, commit, camera, cost, model: await modelOf(), browser: navigator.userAgent })
  smallest.replaceChildren(...smallestLines(run).map((textContent) => element('li', { textContent })))
  table.replaceChildren(rowOf('th', COLUMNS), ...rowsOf(run).map((cells) => rowOf('td', cells)))
  precision.textContent = `${precisionOf(run)} ms`
  text.textContent = body
  link.href = issueUrl(title, body)
  results.hidden = false
  results.scrollIntoView()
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
    status.textContent = 'Measuring what a frame costs.'
    try {
      const cost = await costOf(feed.element as HTMLVideoElement, feed.size(), detector)
      const camera = cameraOf(feed)
      end?.('Done.')
      await report(run, { camera, cost })
    } catch (error) {
      // When the page was hidden meanwhile, the visitor already knows.
      end?.(`Measuring failed: ${error instanceof Error ? error.message : error}`)
    }
  }
  scanner.addEventListener(EventType.Frame, ({ barcodes, duration }) => {
    const now = performance.now()
    const state = recorder.add({ start: now - duration, end: now, barcodes })
    if (state.phase === 'done') {
      void finish(state.run)
    } else if (state.phase === 'failed') {
      end?.(`${state.reason} This run does not count.`)
    } else {
      status.textContent = messageFor(state, feed.size())
      progress.hidden = state.phase !== 'running'
      if (state.phase === 'running') progress.value = state.part
    }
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
    feed = await openCamera()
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
