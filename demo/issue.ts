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
}

export const COLUMNS = ['Barcode', 'Read', 'Median', 'Fastest', 'Slowest']

/** The results as text, a row per card under `COLUMNS`. Times are in ms. */
export function rowsOf({ times }: Run): string[][] {
  return CARDS.map(({ format, hard }, i) => {
    const own = times[i]
    const numbers = own.length ? [median(own), Math.min(...own), Math.max(...own)].map((ms) => `${Math.round(ms)} ms`) : ['–', '–', '–']
    return [`${FORMAT_NAMES[format]}, ${hard ?? 'easy'}`, `${own.length}/${ROUNDS}`, ...numbers]
  })
}

export function titleOf({ times }: Run): string {
  const all = times.flat()
  const speed = all.length ? `, median ${Math.round(median(all))} ms` : ''
  return `Benchmark ${SET}: ${all.length}/${CARDS.length * ROUNDS} read${speed}`
}

const line = (cells: string[]) => `| ${cells.join(' | ')} |`

/** The issue in Markdown. */
export function bodyOf(run: Run, { version, commit, model, browser, camera }: Setup): string {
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
    `- Detector: ${run.duration.toFixed(1)} ms per frame, ${run.fps.toFixed(1)} frames per second`,
    `- Camera: ${camera.width}×${camera.height}${rate}`,
    `- Size: ${run.sizes.map((size) => size.toFixed(2)).join(' at the start, ')} at the end; clock shift ${Math.round(run.shift)} ms`,
    `- Browser: ${browser}`,
  ].join('\n')
}

/** Opens GitHub's form for a new issue, filled in. Nothing is sent until the visitor submits it there. */
export function issueUrl(title: string, body: string): string {
  return `${NEW_ISSUE}?${new URLSearchParams({ title, body })}`
}
