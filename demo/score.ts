import type { Barcode } from '@jacksierkstra/barcode-detector'
import { offsetOf, readClock, type ClockRead } from './clock.ts'
import { CARDS, CLOCK_WIDTH, CLOSING, KINDS, MAX_SIZE, MIN_SIZE, OVER, partAt, SET, SHOWINGS, type Card, type Kind } from './film.ts'
import { median } from './stats.ts'

/** Clock codes to read at either end. At 15 frames per second they take under two seconds. */
const ENOUGH = 20
/** How much the clock may shift during the film, in ms. */
const MAX_SHIFT = 100
/** How far outside its time a card still counts, in ms: frames arrive late. Less than the gap between cards. */
const EARLY = 50
const LATE = 300
/** From this long after a card appeared, in ms, frames must show it. The newest picture of a camera is a little old. */
const SETTLED = 100

/** A frame after the scanner examined it, by the phone's clock. */
export interface Examined {
  start: number
  end: number
  barcodes: Pick<Barcode, 'format' | 'text' | 'cornerPoints'>[]
}

/** How a card was read, over all rounds. */
export interface Reading {
  /** In ms from appearing to read, one per round in which it was read. */
  times: number[]
  /** Frames that had the card in view, and those of them in which it was read. */
  frames: number
  read: number
}

export interface Run {
  /** One per card. */
  readings: Reading[]
  /** Median ms per frame. */
  duration: number
  fps: number
  /** Camera pixels per pixel of the stage, at the start and the end. */
  sizes: [number, number]
  /** How much the clock moved in between, in ms. */
  shift: number
}

export type Progress =
  | { phase: 'looking' }
  | { phase: 'aiming'; size: number }
  | { phase: 'other-set' }
  /** The film runs, but the phone is at the wrong distance. There is still time to move while the opening clock runs. */
  | { phase: 'misplaced'; size: number }
  /** `part` goes from 0 to 1. */
  | { phase: 'running'; part: number }
  | { phase: 'done'; run: Run }
  | { phase: 'failed'; reason: string }

interface SizedRead extends ClockRead {
  size: number
}

/** Camera pixels per pixel of the stage. The bars of the clock are always the shorter side. */
function sizeOf([a, b, c]: Barcode['cornerPoints']): number {
  return Math.max(Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(b.x - c.x, b.y - c.y)) / CLOCK_WIDTH
}

/** Which way to move the phone, if it is at the wrong distance. */
export function adviceFor(size: number): string | undefined {
  if (size < MIN_SIZE) return 'Move closer.'
  return size > MAX_SIZE ? 'Move back a little.' : undefined
}

/** The size that the last frames agree on. */
function settledSize(reads: SizedRead[]): number {
  return median(reads.slice(-ENOUGH).map(({ size }) => size))
}

/** Follows the film through the frames of a phone. */
export class Recorder {
  #opening: SizedRead[] = []
  #closing: SizedRead[] = []
  #frames: Examined[] = []

  /** Takes the next frame. After `done` or `failed`, start with a new recorder. */
  add(frame: Examined): Progress {
    for (const barcode of frame.barcodes) {
      const clock = readClock(barcode)
      if (!clock) continue
      if (clock.set !== SET) return { phase: 'other-set' }
      const size = sizeOf(barcode.cornerPoints)
      if (clock.time === undefined) return this.#opening.length ? failed('The film on the computer was interrupted.') : { phase: 'aiming', size }
      this.#tick({ start: frame.start, time: clock.time, size })
    }
    if (!this.#opening.length) return { phase: 'looking' }
    this.#frames.push(frame)
    if (this.#closing.length >= ENOUGH) return this.#finish()
    const time = frame.start - offsetOf(this.#opening)
    if (time > OVER) return failed('The clock at the end of the film was not read.')
    return this.#problemAt(time) ?? { phase: 'running', part: Math.min(1, Math.max(0, time / OVER)) }
  }

  /** What is wrong with the opening, so that nobody waits for the whole film in vain. */
  #problemAt(time: number): Progress | undefined {
    if (partAt(time) === 'opening') {
      const { size } = this.#opening[this.#opening.length - 1]
      return adviceFor(size) ? { phase: 'misplaced', size } : undefined
    }
    if (this.#opening.length < ENOUGH) return failed('The clock at the start of the film was hardly read.')
    return misplaced('start', settledSize(this.#opening))
  }

  #tick(read: SizedRead): void {
    const part = partAt(read.time)
    if (part === 'opening') {
      // The film was started again.
      const last = this.#opening.at(-1)
      if (this.#closing.length || (last && read.time < last.time - MAX_SHIFT)) {
        this.#opening = []
        this.#closing = []
        this.#frames = []
      }
      this.#opening.push(read)
    } else if (part === 'closing' && this.#opening.length) this.#closing.push(read)
  }

  #finish(): Progress {
    const sizes: Run['sizes'] = [settledSize(this.#opening), settledSize(this.#closing)]
    const wrong = misplaced('end', sizes[1])
    if (wrong) return wrong
    const offset = offsetOf(this.#opening)
    const shift = offsetOf(this.#closing) - offset
    if (Math.abs(shift) > MAX_SHIFT) return failed(`The clocks moved apart by ${Math.round(shift)} ms.`)
    const first = SHOWINGS[0].from
    const during = this.#frames.filter(({ start }) => start - offset >= first && start - offset < CLOSING)
    if (!during.length) return failed('No frames arrived during the film.')
    return {
      phase: 'done',
      run: {
        readings: readingsOf(during, offset),
        duration: median(during.map(({ start, end }) => end - start)),
        fps: (during.length * 1000) / (CLOSING - first),
        sizes,
        shift,
      },
    }
  }
}

function failed(reason: string): Progress {
  return { phase: 'failed', reason }
}

function misplaced(when: 'start' | 'end', size: number): Progress | undefined {
  const advice = adviceFor(size)
  return advice ? failed(`At the ${when} of the film the phone was too ${size < MIN_SIZE ? 'far away' : 'close'}. ${advice}`) : undefined
}

function readingsOf(frames: Examined[], offset: number): Reading[] {
  const readings: Reading[] = CARDS.map(() => ({ times: [], frames: 0, read: 0 }))
  for (const { card, from, to } of SHOWINGS) {
    const { format, text } = CARDS[card]
    const reading = readings[card]
    const between = (first: number, last: number) => frames.filter(({ start }) => start - offset >= first && start - offset < last)
    const hasCard = ({ barcodes }: Examined) => barcodes.some((code) => code.format === format && code.text === text)
    const soonest = between(from - EARLY, to + LATE).find(hasCard)
    if (soonest) reading.times.push(soonest.end - offset - from)
    const inView = between(from + SETTLED, to)
    reading.frames += inView.length
    reading.read += inView.filter(hasCard).length
  }
  return readings
}

/** Camera pixels per module of a card. */
export function pixelsOf({ drawing }: Card, { sizes: [first, last] }: Run): number {
  return (drawing.scale * (first + last)) / 2
}

/** In camera pixels per module. */
export interface Smallest {
  kind: Kind
  /** The smallest size of the series that was read in at least half of the frames. */
  read?: number
  /** The next smaller size that the series has, which was not. */
  missed?: number
}

export function smallestOf(run: Run): Smallest[] {
  return KINDS.map((kind) => {
    const steps = CARDS.map((card, i) => ({ card, ...run.readings[i], pixels: pixelsOf(card, run) }))
      .filter(({ card }) => card.series === kind)
      .sort((a, b) => a.pixels - b.pixels)
    const first = steps.findIndex(({ frames, read }) => frames > 0 && read * 2 >= frames)
    return { kind, read: steps[first]?.pixels, missed: steps[(first < 0 ? steps.length : first) - 1]?.pixels }
  })
}
