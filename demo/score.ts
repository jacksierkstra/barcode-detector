import type { Barcode, Point } from '@jacksierkstra/barcode-detector'
import { CARDS, innerOf, VERSION, versionIn, type Card, type Kind } from './chart.ts'
import type { Size } from './feed.ts'
import { homography } from './homography.ts'
import { median } from './stats.ts'

/** Usable frames in a run. */
export const ENOUGH = 80

const REFERENCES = CARDS.filter(({ role }) => role === 'reference')
/** The cards that a run is about. */
export const MEASURED = CARDS.filter(({ role }) => role !== 'reference')

/** A frame after the scanner examined it. */
export interface Examined {
  /** When, in ms. */
  at: number
  /** In ms. */
  duration: number
  /** Of the camera's picture. */
  size: Size
  barcodes: Pick<Barcode, 'format' | 'text' | 'cornerPoints'>[]
}

/** A card that was completely in view in a usable frame. */
export interface Sighting {
  card: Card
  /** Camera pixels per module. */
  pixels: number
  read: boolean
}

export interface Run {
  sightings: Sighting[]
  /** Median ms per frame. */
  duration: number
  fps: number
}

export type Progress =
  /** `part` goes from 0 to 1. `partly` is when a card is out of view. */
  | { phase: 'other-version' | 'looking' | 'partly' | 'good'; part: number }
  | { phase: 'done'; run: Run }

type Rectangle = Pick<Card, 'x' | 'y' | 'width' | 'height'>

const cornersOf = ({ x, y, width, height }: Rectangle): Point[] => [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }]
const find = (barcodes: Examined['barcodes'], { format, text }: Card) => barcodes.find((code) => code.format === format && code.text === text)

/** The measured cards that are completely in view, or undefined when a reference code was not read. */
export function sightingsIn({ barcodes, size }: Pick<Examined, 'barcodes' | 'size'>): Sighting[] | undefined {
  const pairs: [Point, Point][] = []
  for (const reference of REFERENCES) {
    const code = find(barcodes, reference)
    if (!code) return undefined
    cornersOf(innerOf(reference)).forEach((corner, i) => pairs.push([corner, code.cornerPoints[i]]))
  }
  const toCamera = homography(pairs)
  return MEASURED.flatMap((card) => {
    const corners = cornersOf(card).map(toCamera)
    if (!corners.every(({ x, y }) => x >= 0 && y >= 0 && x <= size.width && y <= size.height)) return []
    const [a, b, c, d] = corners
    const width = (Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - d.x, c.y - d.y)) / 2
    return [{ card, pixels: (card.scale * width) / card.width, read: find(barcodes, card) !== undefined }]
  })
}

/** Collects frames until there are enough. After `done`, start with a new recorder. */
export class Recorder {
  #sightings: Sighting[] = []
  #usable = 0
  /** Times of all frames since the first usable one. */
  #times: Pick<Examined, 'at' | 'duration'>[] = []

  add(frame: Examined): Progress {
    const progress = (phase: 'other-version' | 'looking' | 'partly' | 'good') => ({ phase, part: this.#usable / ENOUGH })
    if (frame.barcodes.some((code) => (versionIn(code) ?? VERSION) !== VERSION)) return progress('other-version')
    const sightings = sightingsIn(frame)
    if (sightings || this.#usable) this.#times.push(frame)
    if (!sightings) return progress('looking')
    this.#sightings.push(...sightings)
    this.#usable++
    if (this.#usable >= ENOUGH) return { phase: 'done', run: this.#finish() }
    return progress(sightings.length < MEASURED.length ? 'partly' : 'good')
  }

  #finish(): Run {
    const times = this.#times
    return {
      sightings: this.#sightings,
      duration: median(times.map(({ duration }) => duration)),
      fps: ((times.length - 1) * 1000) / (times[times.length - 1].at - times[0].at),
    }
  }
}

/** The size that best divides read from not read, in camera pixels per module. */
export interface Split {
  /** The nearest sizes on both sides of it. One is missing when all sizes are on the other side. */
  below?: number
  above?: number
  /** The share of sightings on the wrong side: read although smaller, or not read although larger. */
  wrong: number
}

export function splitOf({ sightings }: Run, kind: Kind): Split {
  const sorted = sightings.filter(({ card }) => card.role === kind).sort((a, b) => a.pixels - b.pixels)
  // At first everything is above the split.
  let wrong = sorted.filter(({ read }) => !read).length
  let best = { at: 0, wrong }
  sorted.forEach(({ read }, i) => {
    wrong += read ? 1 : -1
    if (wrong < best.wrong) best = { at: i + 1, wrong }
  })
  return { below: sorted[best.at - 1]?.pixels, above: sorted[best.at]?.pixels, wrong: sorted.length ? best.wrong / sorted.length : 0 }
}
