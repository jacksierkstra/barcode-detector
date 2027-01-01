// The film's clock: EAN-13 codes that say how far the film is, so that a phone can follow it by reading them.
import type { SymbolData } from './symbol.ts'
import { median } from './stats.ts'

/** Widths of bars and spaces in turn, per digit. */
const DIGITS = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112']
/** Which of the six left digits are mirrored, per first digit; the first in the highest bit. */
const EVEN = [0, 11, 13, 14, 19, 25, 28, 21, 22, 26]

/** Codes that start with 2 are for use inside a shop, so no product has them. */
const PREFIX = '29'
const STANDING = 99_999_999
/** How far a reading may be from the median, in ms, before it counts as a mistake. */
const OUTLIER = 150

/** Adds the check digit to twelve digits. The widths are those of bars and spaces in turn, starting with a bar. */
export function ean13(twelve: number[]): { text: string; widths: string } {
  const sum = twelve.reduce((total, digit, i) => total + digit * (i % 2 ? 3 : 1), 0)
  const digits = [...twelve, (10 - (sum % 10)) % 10]
  const left = digits.slice(1, 7).map((d, i) => ((EVEN[digits[0]] >> (5 - i)) & 1 ? [...DIGITS[d]].reverse().join('') : DIGITS[d]))
  const right = digits.slice(7).map((d) => DIGITS[d])
  return { text: digits.join(''), widths: ['111', ...left, '11111', ...right, '111'].join('') }
}

/** The code for a moment of the film in ms, or for a clock that stands still. */
export function clockSymbol(set: string, time = STANDING): SymbolData {
  const { text, widths } = ean13([...`${PREFIX}${set}${String(time).padStart(8, '0')}`].map(Number))
  const bits = [...widths].map((width, i) => (i % 2 ? '0' : '1').repeat(Number(width))).join('')
  const row = bits.padEnd(Math.ceil(bits.length / 4) * 4, '0').replace(/.{4}/g, (four) => parseInt(four, 2).toString(16))
  return { format: 'ean_13', text, gs1: false, rows: [row] }
}

/** What a clock code says; without `time` the clock stands still. Other codes give undefined. */
export function readClock({ format, text }: Pick<SymbolData, 'format' | 'text'>): { set: string; time?: number } | undefined {
  if (format !== 'ean_13' || !text.startsWith(PREFIX)) return undefined
  const time = Number(text.slice(4, 12))
  return { set: text.slice(2, 4), ...(time !== STANDING && { time }) }
}

/** A frame, by the phone's own clock, and the film time in it. */
export interface ClockRead {
  start: number
  time: number
}

/**
 * What to take off the phone's clock to get film time. The smallest difference belongs to the frame that saw a code
 * the soonest. It includes the delay of screen and camera, which the barcodes of the film have too.
 */
export function offsetOf(reads: ClockRead[]): number {
  const differences = reads.map(({ start, time }) => start - time)
  const middle = median(differences)
  return Math.min(...differences.filter((difference) => Math.abs(difference - middle) <= OUTLIER))
}
