// The fixed film of the benchmark. Results are only comparable within one set: after any change to the cards, their
// drawing or the timing, give `SET` a new number.
import type { BarcodeFormat } from '@jacksierkstra/barcode-detector'
import { random, type Distortion } from './symbol.ts'

export const SET = '02'
/** In pixels. A phone at the right distance has about one camera pixel for each. */
export const STAGE = { width: 960, height: 600 }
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

export interface Card {
  format: BarcodeFormat
  text: string
  /** What makes it hard; easy cards have none. */
  hard?: string
  drawing: Distortion
}

/** Three steps per format. On a sharp picture all of them read; the last ones are the first to go when it is less sharp. */
export const CARDS: readonly Card[] = [
  { format: 'ean_13', text: '4006381333931', drawing: { scale: 6 } },
  { format: 'ean_13', text: '8712345678906', hard: 'faint', drawing: { scale: 3, dark: 200 } },
  { format: 'ean_13', text: '9780201379624', hard: 'tiny', drawing: { scale: 1.7 } },
  { format: 'ean_8', text: '96385074', drawing: { scale: 6 } },
  { format: 'ean_8', text: '73513537', hard: 'turned 25°', drawing: { scale: 3, angle: 25 } },
  { format: 'ean_8', text: '00012348', hard: 'tiny', drawing: { scale: 1.7 } },
  { format: 'upc_a', text: '036000291452', drawing: { scale: 6 } },
  { format: 'upc_a', text: '012345678905', hard: 'small', drawing: { scale: 2 } },
  { format: 'upc_a', text: '725272730706', hard: 'tiny', drawing: { scale: 1.7 } },
  { format: 'code_128', text: 'Hello, World!', drawing: { scale: 4 } },
  { format: 'code_128', text: '010950110153000310ABC123\x1d17251231', hard: 'long, small', drawing: { scale: 2 } },
  { format: 'code_128', text: '1234567890', hard: 'tiny', drawing: { scale: 1.7 } },
  { format: 'qr_code', text: 'https://jacksierkstra.github.io/barcode-detector/', drawing: { scale: 12 } },
  { format: 'qr_code', text: 'v10 ec2 !(/6=DKRY`', hard: 'dense, small', drawing: { scale: 3 } },
  { format: 'qr_code', text: 'v10 ec3 !(/6=DKRY`', hard: 'dense, tiny', drawing: { scale: 2.5 } },
  { format: 'data_matrix', text: 'Hello', drawing: { scale: 20 } },
  { format: 'data_matrix', text: '010950110153000310ABC123\x1d17251231', hard: 'small, turned 30°', drawing: { scale: 3, angle: 30 } },
  { format: 'data_matrix', text: 'lower case text encodation', hard: 'tiny, turned 30°', drawing: { scale: 2.5, angle: 30 } },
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
