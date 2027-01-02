// The benchmark without a camera: generates frames, reads them and reports.
import { createDetector, type FrameDetector } from '@jacksierkstra/barcode-detector'
import { loadData } from './data.ts'
import { byId, element } from './dom.ts'
import { canvasOf } from './feed.ts'
import { FramePainter } from './frame-painter.ts'
import { bodyOf, cellsOf, COLUMNS, HASH, hashOf, outcomeOf, rowsOf, summaryLines, titleOf, type Outcome, type Row } from './frame-score.ts'
import { FRAME, FRAMES, SURROUNDINGS } from './frame-set.ts'
import { modelOf, rowOf, showResults } from './report.ts'

/** Frames read before the run, so that the browser has compiled everything. */
const WARM_UP = 12
/** Width of the frames under the results. */
const THUMBNAIL = 360

const { benchmark, symbols } = await loadData()
const status = byId('status', HTMLElement)
const start = byId('start', HTMLButtonElement)
const progress = byId('progress', HTMLProgressElement)
const results = byId('results-panel', HTMLElement)
const shown = byId('shown', HTMLElement)
const picture = Object.assign(byId('picture', HTMLCanvasElement), FRAME)
byId('view', HTMLElement).style.setProperty('--ratio', String(FRAME.width / FRAME.height))

const nextDrawing = () => new Promise(requestAnimationFrame)

interface Run {
  outcomes: Outcome[]
  hash: number
}

/** Reads every frame. Hiding the page slows it down, so that ends the run. */
async function readAll(painter: FramePainter, detector: FrameDetector): Promise<Run> {
  const context = picture.getContext('2d')
  if (!context) throw new Error('could not get a 2D canvas')
  const outcomes: Outcome[] = []
  let hash = HASH
  let hidden = false
  const hide = () => (hidden ||= document.hidden)
  document.addEventListener('visibilitychange', hide)
  try {
    for (const frame of FRAMES.slice(0, WARM_UP)) await detector.detect(painter.paint(frame))
    for (const frame of FRAMES) {
      const image = painter.paint(frame)
      context.putImageData(image, 0, 0)
      progress.value = outcomes.length / FRAMES.length
      await nextDrawing()
      if (hidden) throw new Error('the page was hidden')
      const begin = performance.now()
      const found = await detector.detect(image)
      const duration = performance.now() - begin
      outcomes.push(outcomeOf(frame, painter.symbolOf(frame), found, duration))
      hash = hashOf(hash, image)
    }
  } finally {
    document.removeEventListener('visibilitychange', hide)
  }
  return { outcomes, hash }
}

/** Draws the frames of a row again, with what came of them. */
function show(painter: FramePainter, { name, condition, outcomes }: Row): void {
  const size = { width: THUMBNAIL, height: (THUMBNAIL * FRAME.height) / FRAME.width }
  const full = canvasOf(FRAME)
  const figures = outcomes.map(({ frame, read, misread }) => {
    full.context.putImageData(painter.paint(frame), 0, 0)
    const { canvas, context } = canvasOf(size)
    context.drawImage(full.canvas, 0, 0, size.width, size.height)
    const figure = element('figure')
    const verdict = [read ? 'read' : 'not read', ...misread.map((text) => `misread as ${text}`)].join(', ')
    figure.append(canvas, element('figcaption', { textContent: `Step ${frame.step + 1}, ${SURROUNDINGS[frame.surroundings]}: ${verdict}` }))
    return figure
  })
  shown.replaceChildren(element('h3', { textContent: `${name}, ${condition}` }), ...figures)
  shown.scrollIntoView()
}

async function report({ outcomes, hash }: Run, painter: FramePainter): Promise<void> {
  const { version, commit } = benchmark
  const body = bodyOf(outcomes, { hash, version, commit, model: await modelOf(), browser: navigator.userAgent })
  const rows = rowsOf(outcomes).map((row) => {
    const [name, condition, ...counts] = cellsOf(row)
    const button = element('button', { type: 'button', textContent: condition })
    button.addEventListener('click', () => show(painter, row))
    return rowOf('td', [name, button, ...counts])
  })
  byId('readings', HTMLTableElement).replaceChildren(rowOf('th', COLUMNS), ...rows)
  shown.replaceChildren()
  showResults(summaryLines(outcomes), titleOf(outcomes), body)
}

/** Draws the frames under the results, until the next run. */
let painter: FramePainter | undefined

start.addEventListener('click', async () => {
  start.hidden = true
  results.hidden = true
  progress.hidden = false
  status.textContent = 'Reading the frames.'
  const awake = await navigator.wakeLock?.request('screen').catch(() => undefined)
  let detector: FrameDetector | undefined
  try {
    painter?.close()
    painter = new FramePainter(symbols)
    detector = await createDetector()
    await report(await readAll(painter, detector), painter)
    status.textContent = 'Done.'
  } catch (error) {
    status.textContent = `The run stopped: ${error instanceof Error ? error.message : error}.`
  } finally {
    void awake?.release()
    detector?.close()
    progress.hidden = true
    start.hidden = false
  }
})
start.disabled = false
