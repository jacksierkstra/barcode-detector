import { CHART, KINDS, VERSION, type Card } from './chart.ts'
import type { Cost } from './cost.ts'
import { MEASURED, splitOf, type Run, type Split } from './score.ts'

const NEW_ISSUE = 'https://github.com/jacksierkstra/barcode-detector/issues/new'

/** What a run was done with. */
export interface Setup {
  version: string
  commit: string
  /** The phone's model, if the browser tells. */
  model: string
  browser: string
  camera: { width: number; height: number; frameRate?: number }
  cost: Cost
  /** Ways to get camera frames, compared. */
  routes: string[]
}

export const COLUMNS = ['Barcode', 'Pixels per module', 'Frames read']

const percent = (share: number) => `${Math.round(100 * share)}%`

function labelOf({ role, scale, x, width }: Card): string {
  if (role === 'faint' || role === 'turned 25°') return `1D, ${role}`
  return `${role}, size ${scale}, ${x + width / 2 < CHART.width / 2 ? 'left' : 'right'}`
}

/** The results as text, a row per card under `COLUMNS`. */
export function rowsOf({ sightings }: Run): string[][] {
  return MEASURED.map((card) => {
    const seen = sightings.filter((sighting) => sighting.card === card)
    if (!seen.length) return [labelOf(card), '–', 'never in view']
    const pixels = seen.map((sighting) => sighting.pixels)
    const read = seen.filter((sighting) => sighting.read).length
    return [labelOf(card), `${Math.min(...pixels).toFixed(1)} to ${Math.max(...pixels).toFixed(1)}`, `${percent(read / seen.length)} of ${seen.length}`]
  })
}

function sizeOf({ below, above }: Split): string {
  if (below !== undefined && above !== undefined) return ((below + above) / 2).toFixed(2)
  if (above !== undefined) return `under ${above.toFixed(2)}`
  return below === undefined ? 'unknown' : `over ${below.toFixed(2)}`
}

/** The smallest size that was read, a line per kind of code. */
export function smallestLines(run: Run): string[] {
  return KINDS.map((kind) => {
    const split = splitOf(run, kind)
    return `${kind}: ${sizeOf(split)}, with ${percent(split.wrong)} of the readings on the wrong side`
  })
}

export function speedLine(run: Run, { pixels, decoding }: Cost): string {
  return `${run.duration.toFixed(1)} ms per frame, ${run.fps.toFixed(1)} frames per second. Of a frame, ${pixels.toFixed(1)} ms to get the pixels and ${decoding.toFixed(1)} ms to decode them (measured after the run)`
}

export function titleOf(run: Run): string {
  const sizes = KINDS.map((kind) => `${kind} ${sizeOf(splitOf(run, kind))}`)
  return `Benchmark chart ${VERSION}: ${sizes.join(', ')} pixels per module, ${Math.round(run.duration)} ms per frame`
}

/** A table in Markdown, as lines. */
export function markdownTable(columns: string[], rows: string[][]): string[] {
  return [columns, columns.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`)
}

/** The issue in Markdown. */
export function bodyOf(run: Run, { version, commit, model, browser, camera, cost, routes }: Setup): string {
  const rate = camera.frameRate ? ` at ${Math.round(camera.frameRate)} fps` : ''
  return [
    `Phone: ${model}`,
    'Screen and room light (optional): ',
    '',
    'Smallest size read, in camera pixels per module:',
    '',
    ...smallestLines(run).map((text) => `- ${text}`),
    '',
    ...markdownTable(COLUMNS, rowsOf(run)),
    '',
    `- Chart ${VERSION}, library ${version}, commit ${commit.slice(0, 7)}`,
    `- Detector: ${speedLine(run, cost)}`,
    `- Camera: ${camera.width}×${camera.height}, ${camera.width < camera.height ? 'portrait' : 'landscape'}${rate}`,
    `- Browser: ${browser}`,
    '',
    'Ways to get the frames, compared for BD-020:',
    '',
    ...routes.map((line) => `- ${line}`),
  ].join('\n')
}

/** Opens GitHub's form for a new issue, filled in. Nothing is sent until the visitor submits it there. */
export function issueUrl(title: string, body: string): string {
  return `${NEW_ISSUE}?${new URLSearchParams({ title, body })}`
}
