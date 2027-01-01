import type { Cost } from './cost.ts'
import { CARDS, ROUNDS, SET } from './film.ts'
import { FORMAT_NAMES } from './results.ts'
import type { Run } from './score.ts'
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

export const COLUMNS = ['Barcode', 'Frames read', 'Rounds read', 'Median time']

const share = (read: number, frames: number) => (frames ? `${Math.round((100 * read) / frames)}%` : '–')

/** The results as text, a row per card under `COLUMNS`. */
export function rowsOf({ readings }: Run): string[][] {
  return CARDS.map(({ format, hard }, i) => {
    const { times, frames, read } = readings[i]
    return [`${FORMAT_NAMES[format]}, ${hard ?? 'easy'}`, `${share(read, frames)} of ${frames}`, `${times.length}/${ROUNDS}`, times.length ? `${Math.round(median(times))} ms` : '–']
  })
}

/** Times are no more precise than this, in ms: a barcode can only be seen in the next frame that is examined. */
export function precisionOf({ fps }: Run): number {
  return Math.round(1000 / fps)
}

export function titleOf({ readings, duration }: Run): string {
  const total = (key: 'frames' | 'read') => readings.reduce((sum, reading) => sum + reading[key], 0)
  return `Benchmark ${SET}: ${share(total('read'), total('frames'))} of frames read, ${Math.round(duration)} ms per frame`
}

const line = (cells: string[]) => `| ${cells.join(' | ')} |`

/** The issue in Markdown. */
export function bodyOf(run: Run, { version, commit, model, browser, camera, cost }: Setup): string {
  const rate = camera.frameRate ? ` at ${Math.round(camera.frameRate)} fps` : ''
  return [
    `Phone: ${model}`,
    'Screen and room light (optional): ',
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
