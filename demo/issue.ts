import type { Cost } from './cost.ts'
import { CARDS, ROUNDS, SET, type Card } from './film.ts'
import { FORMAT_NAMES } from './results.ts'
import { pixelsOf, smallestOf, type Run } from './score.ts'
import { median } from './stats.ts'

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
}

export const COLUMNS = ['Barcode', 'Pixels per module', 'Frames read', 'Rounds read', 'Median time']

const share = (read: number, frames: number) => (frames ? `${Math.round((100 * read) / frames)}%` : '–')

const labelOf = ({ format, hard, series, drawing }: Card) => `${FORMAT_NAMES[format]}, ${hard ?? (series ? `size ${drawing.scale}` : 'easy')}`

/** The results as text, a row per card under `COLUMNS`. */
export function rowsOf(run: Run): string[][] {
  return CARDS.map((card, i) => {
    const { times, frames, read } = run.readings[i]
    return [labelOf(card), pixelsOf(card, run).toFixed(1), `${share(read, frames)} of ${frames}`, `${times.length}/${ROUNDS}`, times.length ? `${Math.round(median(times))} ms` : '–']
  })
}

/** The smallest size that was read, a line per kind of code. */
export function smallestLines(run: Run): string[] {
  return smallestOf(run).map(({ kind, read, missed }) => {
    if (read === undefined) return `${kind}: none, and the largest was ${missed?.toFixed(1)}`
    return `${kind}: ${read.toFixed(1)}, ${missed === undefined ? 'the smallest in the film' : `but not ${missed.toFixed(1)}`}`
  })
}

/** Times are no more precise than this, in ms: a barcode can only be seen in the next frame that is examined. */
export function precisionOf({ fps }: Run): number {
  return Math.round(1000 / fps)
}

export function titleOf(run: Run): string {
  const sizes = smallestOf(run).map(({ kind, read }) => `${kind} ${read?.toFixed(1) ?? 'none'}`)
  return `Benchmark ${SET}: ${sizes.join(', ')} pixels per module, ${Math.round(run.duration)} ms per frame`
}

const line = (cells: string[]) => `| ${cells.join(' | ')} |`

/** The issue in Markdown. */
export function bodyOf(run: Run, { version, commit, model, browser, camera, cost }: Setup): string {
  const rate = camera.frameRate ? ` at ${Math.round(camera.frameRate)} fps` : ''
  return [
    `Phone: ${model}`,
    'Screen and room light (optional): ',
    '',
    'Smallest size read, in camera pixels per module:',
    '',
    ...smallestLines(run).map((text) => `- ${text}`),
    '',
    line(COLUMNS),
    line(COLUMNS.map(() => '---')),
    ...rowsOf(run).map(line),
    '',
    `- Set ${SET}, library ${version}, commit ${commit.slice(0, 7)}`,
    `- Detector: ${run.duration.toFixed(1)} ms per frame, ${run.fps.toFixed(1)} frames per second; times are precise to ${precisionOf(run)} ms`,
    `- Of a frame: ${cost.pixels.toFixed(1)} ms to get the pixels, ${cost.decoding.toFixed(1)} ms to decode them (measured after the film)`,
    `- Camera: ${camera.width}×${camera.height}, ${camera.width < camera.height ? 'portrait' : 'landscape'}${rate}`,
    `- Size: ${run.sizes.map((size) => size.toFixed(2)).join(' at the start, ')} at the end; clock shift ${Math.round(run.shift)} ms`,
    `- Browser: ${browser}`,
  ].join('\n')
}

/** Opens GitHub's form for a new issue, filled in. Nothing is sent until the visitor submits it there. */
export function issueUrl(title: string, body: string): string {
  return `${NEW_ISSUE}?${new URLSearchParams({ title, body })}`
}
