// The fixed film of the benchmark. Results are only comparable within one set: after any change to the cards, their
// drawing or the timing, give `SET` a new number.
import type { BarcodeFormat } from '@jacksierkstra/barcode-detector'
import { random, type Distortion } from './symbol.ts'

export const SET = '03'
/** In pixels. A phone at the right distance has about one camera pixel for each. */
export const STAGE = { width: 960, height: 600 }
/** Camera pixels per pixel of the stage. Outside these limits a run does not count. */
export const MIN_SIZE = 0.85
export const MAX_SIZE = 1.1
/** Pixels per module of the clock code, and the width of its 95 modules. */
export const CLOCK_SCALE = 6
export const CLOCK_WIDTH = 95 * CLOCK_SCALE

export const ROUNDS = 3
/** All times are in ms. */
const TICK = 100
const CLOCK_TIME = 5000
const VISIBLE = 1200
const MIN_GAP = 400
const MAX_GAP = 600

/** Kinds of code that are read in different ways, so each has its own smallest size. */
export const KINDS = ['1D', 'QR Code', 'Data Matrix'] as const
export type Kind = (typeof KINDS)[number]

export interface Card {
  format: BarcodeFormat
  text: string
  /** What makes it hard; easy cards and those of a series have none. */
  hard?: string
  /** The series of sizes that it is a step of. */
  series?: Kind
  drawing: Distortion & { scale: number }
}

/** Steps that differ in size only, so their symbols have the same number of modules. */
function seriesOf(series: Kind, format: BarcodeFormat, steps: [scale: number, text: string][]): Card[] {
  return steps.map(([scale, text]) => ({ format, text, series, drawing: { scale } }))
}

/**
 * An easy card per format, a faint and a turned one, and a series of sizes per kind. Even from the largest distance that
 * counts, the last step of a series has as many camera pixels per module as a Galaxy S25 needed in sets 01 and 02.
 */
export const CARDS: readonly Card[] = [
  { format: 'ean_13', text: '4006381333931', drawing: { scale: 6 } },
  { format: 'ean_8', text: '96385074', drawing: { scale: 6 } },
  { format: 'upc_a', text: '036000291452', drawing: { scale: 6 } },
  { format: 'code_128', text: 'Hello, World!', drawing: { scale: 4 } },
  { format: 'qr_code', text: 'https://jacksierkstra.github.io/barcode-detector/', drawing: { scale: 12 } },
  { format: 'data_matrix', text: 'Hello', drawing: { scale: 20 } },
  { format: 'ean_13', text: '8712345678906', hard: 'faint', drawing: { scale: 3, dark: 200 } },
  { format: 'ean_8', text: '73513537', hard: 'turned 25°', drawing: { scale: 3, angle: 25 } },
  ...seriesOf('1D', 'upc_a', [[1.7, '012345678905'], [2, '725272730706'], [2.4, '614141000036'], [2.8, '042100005264']]),
  ...seriesOf('QR Code', 'qr_code', [[2, 'benchmark step 1'], [2.3, 'benchmark step 2'], [2.6, 'benchmark step 3'], [3, 'benchmark step 4']]),
  ...seriesOf('Data Matrix', 'data_matrix', [[2.1, 'benchmark step 1'], [2.5, 'benchmark step 2'], [3, 'benchmark step 3'], [3.6, 'benchmark step 4'], [4.4, 'benchmark step 5']]),
]

/** One appearance of a card, from `from` until `to`. */
export interface Showing {
  card: number
  from: number
  to: number
}

function shuffled(count: number, rand: () => number): number[] {
  const order = Array.from({ length: count }, (_, i) => i)
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

function plan(): { showings: Showing[]; end: number } {
  const rand = random(Number(SET))
  // Uneven gaps, so that cards do not keep step with the frames of a camera.
  const gap = () => MIN_GAP + Math.floor(rand() * (MAX_GAP - MIN_GAP))
  let time = CLOCK_TIME + gap()
  const showings: Showing[] = []
  for (let round = 0; round < ROUNDS; round++) for (const card of shuffled(CARDS.length, rand)) {
    showings.push({ card, from: time, to: time + VISIBLE })
    time += VISIBLE + gap()
  }
  return { showings, end: time }
}

const film = plan()
export const SHOWINGS: readonly Showing[] = film.showings
/** When the clock comes back, and when that is over too. */
export const CLOSING = film.end
export const OVER = CLOSING + CLOCK_TIME

export type Moment = { clock: number } | { card: number } | 'blank' | 'over'

/** What is on the stage at a time. */
export function momentAt(time: number): Moment {
  if (time >= OVER) return 'over'
  if (partAt(time)) return { clock: Math.floor(time / TICK) * TICK }
  const showing = SHOWINGS.find(({ from, to }) => time >= from && time < to)
  return showing ? { card: showing.card } : 'blank'
}

/** The part with a running clock that a time is in. */
export function partAt(time: number): 'opening' | 'closing' | undefined {
  if (time < CLOCK_TIME) return 'opening'
  return time >= CLOSING && time < OVER ? 'closing' : undefined
}
