import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { random } from '../demo/symbol.ts'

export const fixtures = JSON.parse(readFileSync(new URL('./fixtures/fixtures.json', import.meta.url), 'utf8'))

/** Six labels on a monitor, photographed with a Galaxy S25 and shrunk to what its camera preview delivers. */
export const phonePhoto = {
  data: new Uint8Array(gunzipSync(readFileSync(new URL('./fixtures/phone-photo.grey.gz', import.meta.url)))),
  width: 666,
  height: 356,
}

/** Blurs along the rows like a lens out of focus: two box filters, each `2 * radius + 1` pixels wide. */
export function defocus({ data, width, height }, radius) {
  let from = data
  for (let pass = 0; pass < 2; pass++) {
    const to = new Uint8Array(data.length)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let sum = 0
      for (let d = -radius; d <= radius; d++) sum += from[y * width + Math.min(width - 1, Math.max(0, x + d))]
      to[y * width + x] = Math.round(sum / (2 * radius + 1))
    }
    from = to
  }
  return { data: from, width, height }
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
