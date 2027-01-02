// The fixed chart of the benchmark: every size at once, between two reference codes. Results are only comparable within
// one version: after any change to the cards or their drawing, give `VERSION` a new number and regenerate the fixtures.
import type { BarcodeFormat } from '@jacksierkstra/barcode-detector'
import { render, type Distortion, type GreyImage, type SymbolData } from './symbol.ts'

/** The reference codes say it, so that a phone never measures another chart than it knows. */
export const VERSION = 4
/** In pixels. */
export const CHART = { width: 960, height: 655 }
const BAR_HEIGHT = 60

/** Kinds of code that are read in different ways, so each has its own smallest size. */
export const KINDS = ['1D', 'QR Code', 'Data Matrix'] as const
export type Kind = (typeof KINDS)[number]

/** A code and the place of its drawing, quiet zone included. */
export interface Card {
  format: BarcodeFormat
  text: string
  /** A series of sizes, a reference code, or what makes the card hard. */
  role: Kind | 'reference' | 'faint' | 'turned 25°'
  /** Pixels per module. Whole numbers only: others give bars with grey edges. */
  scale: number
  x: number
  y: number
  width: number
  height: number
  drawing?: Distortion
}

/** Modules across, quiet zone included. Within a series only the size differs. */
const MODULES = { '1D': 117, 'QR Code': 65, 'Data Matrix': 24 }
const FORMATS = { '1D': 'upc_a', 'QR Code': 'qr_code', 'Data Matrix': 'data_matrix' } as const

function step(role: Kind, scale: number, text: string, [x, y]: [number, number]): Card {
  const width = MODULES[role] * scale
  return { format: FORMATS[role], text, role, scale, x, y, width, height: role === '1D' ? BAR_HEIGHT : width }
}

const REFERENCE = { format: 'qr_code', role: 'reference', scale: 5, width: 185, height: 185 } as const
/** Width of the quiet zone of a reference code in pixels. */
const REFERENCE_QUIET = 4 * REFERENCE.scale

/** Each size is on the left and on the right. The distance of the phone gives the sizes in between. */
export const CARDS: readonly Card[] = [
  { ...REFERENCE, text: `chart ${VERSION} ref 1`, x: 10, y: 10 },
  step('QR Code', 2, 'benchmark step 1', [207, 10]),
  step('QR Code', 3, 'benchmark step 2', [349, 10]),
  step('QR Code', 3, 'benchmark step 3', [556, 10]),
  step('QR Code', 2, 'benchmark step 4', [763, 10]),
  step('1D', 2, '012345678905', [10, 222]),
  step('1D', 2, '725272730706', [716, 222]),
  step('1D', 3, '614141000036', [10, 306]),
  step('1D', 3, '042100005264', [599, 306]),
  { format: 'ean_8', text: '73513537', role: 'turned 25°', scale: 3, x: 361, y: 205, width: 238, height: 200, drawing: { angle: 25 } },
  step('Data Matrix', 4, 'benchmark step 1', [10, 405]),
  step('Data Matrix', 3, 'benchmark step 2', [130, 405]),
  step('Data Matrix', 2, 'benchmark step 3', [226, 405]),
  step('Data Matrix', 2, 'benchmark step 4', [489, 405]),
  step('Data Matrix', 3, 'benchmark step 5', [561, 405]),
  step('Data Matrix', 4, 'benchmark step 6', [657, 405]),
  { ...REFERENCE, text: `chart ${VERSION} ref 2`, x: 765, y: 405 },
  // Nothing black is beside it: that makes a faint code unreadable.
  { format: 'ean_13', text: '8712345678906', role: 'faint', scale: 3, x: 10, y: 585, width: 351, height: BAR_HEIGHT, drawing: { dark: 200 } },
]

/** The version of the chart that a code is a reference of, if it is one. */
export function versionIn({ format, text }: Pick<SymbolData, 'format' | 'text'>): number | undefined {
  const match = format === 'qr_code' ? /^chart (\d+) ref \d$/.exec(text) : null
  return match ? Number(match[1]) : undefined
}

/** The part of a reference code inside its quiet zone, which is what a detector gives the corners of. */
export function innerOf({ x, y, width, height }: Card): Pick<Card, 'x' | 'y' | 'width' | 'height'> {
  return { x: x + REFERENCE_QUIET, y: y + REFERENCE_QUIET, width: width - 2 * REFERENCE_QUIET, height: height - 2 * REFERENCE_QUIET }
}

/** Draws the chart. `symbols` are those of `CARDS`, in the same order. */
export function drawChart(symbols: SymbolData[]): GreyImage {
  const data = new Uint8Array(CHART.width * CHART.height).fill(255)
  CARDS.forEach(({ x, y, width, height, scale, drawing }, i) => {
    const print = render(symbols[i], { ...drawing, scale, width, height }).data
    for (let row = 0; row < height; row++) data.set(print.subarray(row * width, (row + 1) * width), (y + row) * CHART.width + x)
  })
  return { data, ...CHART }
}
