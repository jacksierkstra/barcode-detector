import { readFileSync } from 'node:fs'

export const fixtures = JSON.parse(readFileSync(new URL('./fixtures/fixtures.json', import.meta.url), 'utf8'))

/** Small deterministic generator, so a failure repeats. */
export function random(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 2 ** 32
  }
}

function modules({ rows, format }) {
  const grid = rows.map((row) => [...row].flatMap((c) => [8, 4, 2, 1].map((bit) => (parseInt(c, 16) & bit ? 1 : 0))))
  const cols = Math.max(...grid.map((row) => row.lastIndexOf(1))) + 1
  const linear = grid.length === 1
  return { grid, cols, rows: linear ? 40 : grid.length, linear, quiet: linear ? 11 : format === 'qr_code' ? 4 : 2 }
}

/** Solves the homography that takes the unit square to `quad` and returns its inverse, row by row. */
function toUnit([p0, p1, p2, p3]) {
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, sx = p0.x - p1.x + p2.x - p3.x
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, sy = p0.y - p1.y + p2.y - p3.y
  const den = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den
  const [a, b, c] = [p1.x - p0.x + g * p1.x, p3.x - p0.x + h * p3.x, p0.x]
  const [d, e, f] = [p1.y - p0.y + g * p1.y, p3.y - p0.y + h * p3.y, p0.y]
  const m = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d]
  return m
}

/**
 * Draws a fixture as grey pixels. `tilt` pulls corners inward by that fraction for perspective;
 * `width`/`height` give a bigger frame around the symbol. `corners` is where the symbol ended up.
 */
export function render(fixture, { scale = 4, angle = 0, tilt = 0, noise = 0, dark = 0, light = 255, mirror = false, width, height, seed = 1, blur = 0 } = {}) {
  const m = modules(fixture)
  const w = m.cols * scale, h = m.rows * scale, q = m.quiet * scale
  const turn = (angle * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn)
  const corners = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 - tilt * w, h / 2 - tilt * h * 0.5], [-w / 2 + tilt * w * 0.5, h / 2]]
    .map(([x, y]) => ({ x: (mirror ? -1 : 1) * (x * cos - y * sin), y: x * sin + y * cos }))
  const xs = corners.map((c) => c.x), ys = corners.map((c) => c.y)
  width ??= Math.ceil(Math.max(...xs) - Math.min(...xs) + 2 * q)
  height ??= Math.ceil(Math.max(...ys) - Math.min(...ys) + 2 * q)
  const ox = width / 2 - (Math.max(...xs) + Math.min(...xs)) / 2, oy = height / 2 - (Math.max(...ys) + Math.min(...ys)) / 2
  for (const c of corners) { c.x += ox; c.y += oy }
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = toUnit(corners)
  const cells = Uint8Array.from(m.grid.flatMap((row) => row.slice(0, m.cols)))
  const rand = random(seed)
  const data = new Uint8Array(width * height)
  // Big modules need less smoothing at their edges.
  const spread = 1 + blur, n = scale >= 6 ? 2 : 3, mid = (n - 1) / 2
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let ink = 0
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const px = x + 0.5 + ((i - mid) / n) * spread, py = y + 0.5 + ((j - mid) / n) * spread
      const z = m6 * px + m7 * py + m8
      const u = (m0 * px + m1 * py + m2) / z, v = (m3 * px + m4 * py + m5) / z
      if (u < 0 || v < 0 || u >= 1 || v >= 1) continue
      ink += cells[(m.linear ? 0 : Math.floor(v * m.rows) * m.cols) + Math.floor(u * m.cols)]
    }
    const value = light + ((dark - light) * ink) / (n * n) + (rand() - 0.5) * 2 * noise
    data[y * width + x] = Math.max(0, Math.min(255, Math.round(value)))
  }
  return { data, width, height, corners }
}

/** A grainy desk-like scene: a light gradient, boxes, text-like strokes, and optionally `symbol` in the middle. */
export function clutter(width, height, symbol, seed = 7) {
  const rand = random(seed)
  const data = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = 150 + (80 * x) / width + rand() * 12
  const box = (x0, y0, w, h, value) => {
    for (let y = Math.max(0, y0 | 0); y < Math.min(height, y0 + h); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(width, x0 + w); x++) data[y * width + x] = value + rand() * 12
  }
  for (let i = 0; i < 12; i++) box(rand() * width, rand() * height, 40 + rand() * 200, 30 + rand() * 120, 30 + rand() * 180)
  for (let line = 0; line < 30; line++) {
    let x = rand() * width
    const y = rand() * height
    for (let i = 0; i < 40; i++) {
      const w = 2 + rand() * 3
      if (rand() < 0.5) box(x, y, w, 14, 30)
      else box(x, y + rand() * 11, 9, w, 30)
      x += 5 + rand() * 9
    }
  }
  if (!symbol) return { data, width, height }
  const ox = (width - symbol.width) >> 1, oy = (height - symbol.height) >> 1
  for (let y = 0; y < symbol.height; y++) data.set(symbol.data.subarray(y * symbol.width, (y + 1) * symbol.width), (y + oy) * width + ox)
  return { data, width, height }
}
