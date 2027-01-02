import type { BarcodeFormat, Point } from '@jacksierkstra/barcode-detector'

/** One barcode as a grid of modules. */
export interface SymbolData {
  format: BarcodeFormat
  text: string
  gs1: boolean
  /** Hex digits, four modules each. A 1D code has one row. */
  rows: string[]
}

export interface GreyImage {
  data: Uint8Array
  width: number
  height: number
}

export interface Distortion {
  /** Pixels per module. */
  scale?: number
  /** Degrees. */
  angle?: number
  /** Perspective: pulls corners inward by this fraction. */
  tilt?: number
  noise?: number
  /** Grey values of ink and paper. */
  dark?: number
  light?: number
  mirror?: boolean
  /** Give a bigger frame around the symbol. */
  width?: number
  height?: number
  seed?: number
  blur?: number
}

/** Small deterministic generator, so a failure repeats. */
export function random(seed: number): () => number {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 2 ** 32
  }
}

export interface Modules {
  grid: number[][]
  cols: number
  rows: number
  linear: boolean
  /** Width of the empty border the format asks for. */
  quiet: number
}

export function modules({ rows, format }: SymbolData): Modules {
  const grid = rows.map((row) => [...row].flatMap((c) => [8, 4, 2, 1].map((bit) => (parseInt(c, 16) & bit ? 1 : 0))))
  const cols = Math.max(...grid.map((row) => row.lastIndexOf(1))) + 1
  const linear = grid.length === 1
  return { grid, cols, rows: linear ? 40 : grid.length, linear, quiet: linear ? 11 : format === 'qr_code' ? 4 : 2 }
}

/** Solves the homography that takes the unit square to `quad` and returns its inverse, row by row. */
export function toUnit([p0, p1, p2, p3]: Point[]): number[] {
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, sx = p0.x - p1.x + p2.x - p3.x
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, sy = p0.y - p1.y + p2.y - p3.y
  const den = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den
  const [a, b, c] = [p1.x - p0.x + g * p1.x, p3.x - p0.x + h * p3.x, p0.x]
  const [d, e, f] = [p1.y - p0.y + g * p1.y, p3.y - p0.y + h * p3.y, p0.y]
  return [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d]
}

/** Where the corners of a symbol of `w` by `h` pixels end up, around the origin. */
export function cornersOf(w: number, h: number, { angle = 0, tilt = 0, mirror = false }: Distortion): Point[] {
  const turn = (angle * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn)
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 - tilt * w, h / 2 - tilt * h * 0.5], [-w / 2 + tilt * w * 0.5, h / 2]]
    .map(([x, y]) => ({ x: (mirror ? -1 : 1) * (x * cos - y * sin), y: x * sin + y * cos }))
}

/** Draws a symbol as grey pixels, in the middle of the frame. `corners` is where the symbol ended up. */
export function render(symbol: SymbolData, distortion: Distortion = {}): GreyImage & { corners: Point[] } {
  const { scale = 4, noise = 0, dark = 0, light = 255, seed = 1, blur = 0 } = distortion
  const m = modules(symbol)
  const q = m.quiet * scale
  const corners = cornersOf(m.cols * scale, m.rows * scale, distortion)
  const xs = corners.map((c) => c.x), ys = corners.map((c) => c.y)
  const width = distortion.width ?? Math.ceil(Math.max(...xs) - Math.min(...xs) + 2 * q)
  const height = distortion.height ?? Math.ceil(Math.max(...ys) - Math.min(...ys) + 2 * q)
  const ox = width / 2 - (Math.max(...xs) + Math.min(...xs)) / 2, oy = height / 2 - (Math.max(...ys) + Math.min(...ys)) / 2
  for (const c of corners) { c.x += ox; c.y += oy }
  // Big modules need less smoothing at their edges.
  const inkAt = inkReader(m, toUnit(corners), { n: scale >= 6 ? 2 : 3, spread: 1 + blur })
  const rand = random(seed)
  const data = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const value = light + (dark - light) * inkAt(x, y) + (rand() - 0.5) * 2 * noise
    data[y * width + x] = Math.max(0, Math.min(255, Math.round(value)))
  }
  return { data, width, height, corners }
}

/** How much of a pixel is ink, from 0 to 1: the average of `n` by `n` points, `spread` pixels wide. */
function inkReader(m: Modules, unit: number[], { n, spread }: { n: number; spread: number }): (x: number, y: number) => number {
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = unit
  const { linear, rows, cols } = m
  const cells = Uint8Array.from(m.grid.flatMap((row) => row.slice(0, cols)))
  const mid = (n - 1) / 2
  return (x, y) => {
    let ink = 0
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const px = x + 0.5 + ((i - mid) / n) * spread, py = y + 0.5 + ((j - mid) / n) * spread
      const z = m6 * px + m7 * py + m8
      const u = (m0 * px + m1 * py + m2) / z, v = (m3 * px + m4 * py + m5) / z
      if (u < 0 || v < 0 || u >= 1 || v >= 1) continue
      ink += cells[(linear ? 0 : Math.floor(v * rows) * cols) + Math.floor(u * cols)]
    }
    return ink / (n * n)
  }
}
