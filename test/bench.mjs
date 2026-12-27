// Median time per 1280x720 grey frame: `node test/bench.mjs [file.wasm]`. Run it on an idle machine.
import { readFileSync } from 'node:fs'
import { createDetector, FORMATS } from '../index.js'
import { clutter, fixtures, render } from './render.mjs'

const file = process.argv[2] ?? new URL('../dist/barcode.wasm', import.meta.url)
const detector = await createDetector(readFileSync(file))
const size = { width: 1280, height: 720 }
const frames = { blank: { data: new Uint8Array(1280 * 720).fill(230), ...size }, clutter: clutter(1280, 720) }
for (const format of ['ean_13', 'code_128', 'qr_code', 'data_matrix']) {
  frames[format] = clutter(1280, 720, render(fixtures.find((f) => f.format === format), { scale: 4, angle: 5 }))
}

async function median(frame, formats) {
  const times = []
  for (let i = 0; i < 30; i++) {
    const start = performance.now()
    await detector.detect(frame, { formats })
    if (i >= 10) times.push(performance.now() - start)
  }
  return times.sort((a, b) => a - b)[times.length >> 1].toFixed(2)
}

const sets = { linear: FORMATS.slice(0, 4), qr_code: ['qr_code'], data_matrix: ['data_matrix'], all: undefined }
console.log('ms per frame'.padEnd(14), ...Object.keys(sets).map((s) => s.padStart(12)))
for (const [name, frame] of Object.entries(frames)) {
  const row = []
  for (const formats of Object.values(sets)) row.push((await median(frame, formats)).padStart(12))
  const found = (await detector.detect(frame)).map((c) => c.format).join(',') || '-'
  console.log(name.padEnd(14), ...row, ` finds ${found}`)
}
