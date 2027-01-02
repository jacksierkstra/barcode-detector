// The fixed set of generated frames. Results are only comparable within one version: after any change to the frames or
// their drawing, give `SET_VERSION` a new number.
import type { Point } from '@jacksierkstra/barcode-detector'
import type { Size } from './feed.ts'
import { cornersOf, random, toUnit, type Modules, type SymbolData } from './symbol.ts'

export const SET_VERSION = 1
/** What a phone held upright gives. */
export const FRAME: Size = { width: 1080, height: 1920 }
export const STEPS = 6

/** The codes that are drawn. The formats of one kind are hard at the same values. */
export const CODES = [
  { format: 'ean_13', name: 'EAN-13', kind: '1D' },
  { format: 'code_128', name: 'Code 128', kind: '1D' },
  { format: 'qr_code', name: 'QR Code', kind: '2D' },
  { format: 'data_matrix', name: 'Data Matrix', kind: '2D' },
] as const satisfies { format: SymbolData['format']; name: string; kind: '1D' | '2D' }[]
export type Code = (typeof CODES)[number]

/** In the order of the shader. */
export const SURROUNDINGS = ['cardboard', 'shelf', 'printed page', 'dark desk'] as const

/** How a frame looks. Amounts of light are linear: twice the light is twice the number. */
export interface Look {
  /** Pixels per module. */
  scale: number
  /** Degrees. */
  angle: number
  /** Perspective, as in `Distortion`. */
  tilt: number
  /** Radius of the lens blur in pixels. */
  blur: number
  /** Largest error of a pixel, in grey values. */
  noise: number
  /** Light on the scene. */
  light: number
  /** Part of that light that is left in the shadow. */
  shadow: number
  /** Radius of the glare as a part of the label's longest side. */
  glare: number
  /** Share of the light that the ink reflects. Paper reflects `PAPER`. */
  ink: number
}

export const PAPER = 0.85
const EASY: Omit<Look, 'scale' | 'angle'> = { tilt: 0, blur: 0.8, noise: 4, light: 0.8, shadow: 1, glare: 0, ink: 0.03 }
const EASY_SCALE = { ean_13: 5, code_128: 4, qr_code: 8, data_matrix: 10 }

type Ladder = Partial<Record<keyof Look, number[]>>
/** What makes the frames of a condition harder, step by step. */
export const CONDITIONS: Record<string, Record<Code['kind'], Ladder>> = {
  small: { '1D': { scale: [3, 2.4, 1.9, 1.5, 1.2, 0.9] }, '2D': { scale: [4, 3.2, 2.6, 2.1, 1.7, 1.3] } },
  'out of focus': { '1D': { blur: [1.5, 2.5, 3, 3.5, 4, 6] }, '2D': { blur: [1.5, 2.5, 3.5, 4.5, 6, 10] } },
  'dim and grainy': {
    '1D': { light: [0.4, 0.25, 0.16, 0.1, 0.06, 0.03], noise: [10, 18, 28, 40, 55, 75] },
    '2D': { light: [0.4, 0.25, 0.16, 0.1, 0.06, 0.03], noise: [10, 18, 28, 40, 55, 75] },
  },
  glare: { '1D': { glare: [0.03, 0.06, 0.09, 0.13, 0.2, 0.5] }, '2D': { glare: [0.04, 0.07, 0.1, 0.13, 0.18, 0.5] } },
  'shadow edge': { '1D': { shadow: [0.5, 0.25, 0.12, 0.06, 0.03, 0.01] }, '2D': { shadow: [0.7, 0.5, 0.25, 0.12, 0.06, 0.02] } },
  'faint print': { '1D': { ink: [0.3, 0.45, 0.55, 0.65, 0.72, 0.79] }, '2D': { ink: [0.15, 0.25, 0.35, 0.45, 0.55, 0.75] } },
  turned: { '1D': { angle: [4, 8, 12, 16, 22, 40] }, '2D': { angle: [10, 20, 30, 45, 60, 80] } },
  perspective: { '1D': { tilt: [0.05, 0.1, 0.16, 0.24, 0.34, 0.45] }, '2D': { tilt: [0.05, 0.1, 0.16, 0.24, 0.34, 0.45] } },
}

export interface Frame {
  /** Missing in a frame without a barcode. */
  code?: Code
  condition: string
  /** From 0, the easiest. */
  step: number
  /** Index in `SURROUNDINGS`. */
  surroundings: number
  seed: number
  look: Look
  /** The middle of the label. */
  middle: Point
  /** The middle of the glare, as parts of the label from its middle. */
  glareAt: Point
}

function frameOf(seed: number, { code, condition, step, surroundings }: Pick<Frame, 'code' | 'condition' | 'step' | 'surroundings'>): Frame {
  const rand = random(seed * 7919)
  // The first numbers of near seeds look alike.
  for (let i = 0; i < 8; i++) rand()
  const around = (range: number) => (rand() - 0.5) * 2 * range
  const look: Look = { ...EASY, scale: code ? EASY_SCALE[code.format] : 1, angle: around(2) }
  const ladder = code ? CONDITIONS[condition][code.kind] : {}
  for (const [key, values] of Object.entries(ladder)) look[key as keyof Look] = values[step]
  const middle = { x: FRAME.width / 2 + around(40), y: FRAME.height / 2 + around(250) }
  return { code, condition, step, surroundings, seed, look, middle, glareAt: { x: around(0.3), y: around(0.3) } }
}

/** Every step is drawn in two surroundings. */
export const ROUNDS = 2
const EMPTY = 16

function allFrames(): Frame[] {
  const frames: Frame[] = []
  const add = (frame: Parameters<typeof frameOf>[1]) => frames.push(frameOf(frames.length + 1, frame))
  for (const code of CODES) Object.keys(CONDITIONS).forEach((condition, c) => {
    for (let step = 0; step < STEPS; step++) for (let round = 0; round < ROUNDS; round++) {
      add({ code, condition, step, surroundings: (c + step + round * 2) % SURROUNDINGS.length })
    }
  })
  for (let i = 0; i < EMPTY; i++) add({ condition: 'no barcode', step: 0, surroundings: i % SURROUNDINGS.length })
  return frames
}

export const FRAMES: readonly Frame[] = allFrames()

/** Modules of white paper around the bars: a little more than the quiet zone. */
export const borderOf = ({ quiet }: Modules): number => quiet + 1

/** Where the bars end up, and the matrix that takes a pixel to its place in them, from 0 to 1, row by row. */
export function placeOf({ look, middle }: Frame, { cols, rows }: Modules): { corners: Point[]; unit: number[] } {
  const corners = cornersOf(cols * look.scale, rows * look.scale, look).map(({ x, y }) => ({ x: x + middle.x, y: y + middle.y }))
  return { corners, unit: toUnit(corners) }
}
