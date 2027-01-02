import type { Barcode } from '@jacksierkstra/barcode-detector'
import { CODES, CONDITIONS, SET_VERSION, STEPS, type Frame } from './frame-set.ts'
import { markdownTable } from './issue.ts'
import { median } from './stats.ts'
import type { SymbolData } from './symbol.ts'

/** A frame after the detector examined it. */
export interface Outcome {
  frame: Frame
  /** The code in the frame was among those found. */
  read: boolean
  /** Codes that are not in the frame. */
  misread: string[]
  /** In ms. */
  duration: number
}

export function outcomeOf(frame: Frame, symbol: SymbolData | undefined, found: Pick<Barcode, 'format' | 'text'>[], duration: number): Outcome {
  const isRight = ({ format, text }: Pick<Barcode, 'format' | 'text'>) => format === symbol?.format && text === symbol.text
  return { frame, read: found.some(isRight), misread: found.filter((code) => !isRight(code)).map(({ format, text }) => `${format} ${text}`), duration }
}

/** One code in one condition. */
export interface Row {
  name: string
  condition: string
  outcomes: Outcome[]
  /** Frames read. */
  read: number
  /** How many steps were read in all their frames, before the first one that was not. */
  steps: number
}

export function rowsOf(outcomes: Outcome[]): Row[] {
  return CODES.flatMap((code) => Object.keys(CONDITIONS).map((condition) => {
    const own = outcomes.filter(({ frame }) => frame.code === code && frame.condition === condition)
    const firstMissed = Math.min(STEPS, ...own.filter(({ read }) => !read).map(({ frame }) => frame.step))
    return { name: code.name, condition, outcomes: own, read: own.filter(({ read }) => read).length, steps: firstMissed }
  }))
}

export const COLUMNS = ['Barcode', 'Condition', 'Frames read', 'Steps read']
export const cellsOf = ({ name, condition, outcomes, read, steps }: Row): string[] => [name, condition, `${read} of ${outcomes.length}`, `${steps} of ${STEPS}`]

/** Adds the bytes of a picture to a hash (FNV-1a, four bytes at a time). Start with `HASH`. */
export const HASH = 0x811c9dc5
export function hashOf(hash: number, { data }: Pick<ImageData, 'data'>): number {
  for (const pixel of new Uint32Array(data.buffer, data.byteOffset, data.byteLength >> 2)) hash = Math.imul(hash ^ pixel, 0x01000193)
  return hash >>> 0
}

/** What a run was done with. */
export interface Setup {
  /** Of all pixels of all frames. */
  hash: number
  version: string
  commit: string
  model: string
  browser: string
}

function summaryOf(outcomes: Outcome[]) {
  const withCode = outcomes.filter(({ frame }) => frame.code)
  const times = (list: Outcome[]) => list.map(({ duration }) => duration)
  return {
    read: withCode.filter(({ read }) => read).length,
    total: withCode.length,
    misread: outcomes.filter(({ misread }) => misread.length),
    middle: median(times(outcomes)),
    slow: times(outcomes).toSorted((a, b) => a - b)[Math.floor(0.95 * outcomes.length)],
    empty: median(times(outcomes.filter(({ frame }) => !frame.code))),
  }
}

/** The results in short, a line each. */
export function summaryLines(outcomes: Outcome[]): string[] {
  const { read, total, misread, middle, slow, empty } = summaryOf(outcomes)
  return [
    `Read ${read} of ${total} frames with a barcode`,
    misread.length ? `Misread ${misread.length} frames: ${misread.map(({ frame, misread }) => `frame ${frame.seed} gave ${misread.join(' and ')}`).join('; ')}` : 'No misreads',
    `Decoding: ${middle.toFixed(1)} ms per frame, 95% within ${slow.toFixed(1)} ms, ${empty.toFixed(1)} ms without a barcode`,
  ]
}

export function titleOf(outcomes: Outcome[]): string {
  const { read, total, misread, middle } = summaryOf(outcomes)
  return `Benchmark frames ${SET_VERSION}: ${read} of ${total} read, ${misread.length} misread, ${middle.toFixed(1)} ms per frame`
}

/** The issue in Markdown. */
export function bodyOf(outcomes: Outcome[], { hash, version, commit, model, browser }: Setup): string {
  return [
    `Phone: ${model}`,
    '',
    ...summaryLines(outcomes).map((text) => `- ${text}`),
    '',
    ...markdownTable(COLUMNS, rowsOf(outcomes).map(cellsOf)),
    '',
    `- Frames ${SET_VERSION}, pixels ${hash.toString(16).padStart(8, '0')}, library ${version}, commit ${commit.slice(0, 7)}`,
    `- Browser: ${browser}`,
  ].join('\n')
}
