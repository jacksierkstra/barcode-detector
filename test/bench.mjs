// Median time per 1280x720 grey frame: `node test/bench.mjs [file.wasm]`. Run it on an idle machine.
import { readFileSync } from 'node:fs'
import { BarcodeFormat, createDetector } from '../dist/index.js'
import { render } from '../demo/symbol.ts'
import { clutter, fixtures } from './render.mjs'

const file = process.argv[2] ?? new URL('../dist/barcode.wasm', import.meta.url)
const detector = await createDetector({ wasm: readFileSync(file) })
const size = { width: 1280, height: 720 }
const frames = { blank: { data: new Uint8Array(1280 * 720).fill(230), ...size }, clutter: clutter(1280, 720) }
for (const format of ['ean_13', 'code_128', 'code_39', 'itf', 'codabar', 'code_93', 'code_11', 'qr_code', 'data_matrix']) {
  frames[format] = clutter(1280, 720, render(fixtures.find((f) => f.format === format), { scale: 4, angle: 5 }))
}

async function median(frame, options) {
  const times = []
  for (let i = 0; i < 30; i++) {
    const start = performance.now()
    await detector.detect(frame, options)
    if (i >= 10) times.push(performance.now() - start)
  }
  return times.sort((a, b) => a - b)[times.length >> 1].toFixed(2)
}

const { Ean13, Ean8, UpcA, Code128, Code39, Itf, Codabar, Code93, Code11, QrCode, DataMatrix } = BarcodeFormat
const sets = { linear: [Ean13, Ean8, UpcA, Code128], code_39: [Code39], itf: [Itf], codabar: [Codabar], code_93: [Code93], code_11: [Code11], qr_code: [QrCode], data_matrix: [DataMatrix], all: undefined }
console.log('ms per frame'.padEnd(14), ...Object.keys(sets).map((s) => s.padStart(12)))
for (const [name, frame] of Object.entries(frames)) {
  const row = []
  for (const formats of Object.values(sets)) row.push((await median(frame, { formats })).padStart(12))
  const found = (await detector.detect(frame, { formats: Object.values(BarcodeFormat) })).map((c) => c.format).join(',') || '-'
  console.log(name.padEnd(14), ...row, ` finds ${found}`)
}

const region = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }
const savings = { 'whole frame': {}, 'middle quarter': { region }, 'half size': { maxSize: 0.5 }, 'third size': { maxSize: 1 / 3 } }
console.log('\nall formats'.padEnd(15), ...Object.keys(savings).map((s) => s.padStart(14)))
for (const [width, height] of [[1280, 720], [1920, 1080], [3840, 2160]]) {
  const grey = clutter(width, height)
  const rgba = new Uint8Array(width * height * 4).fill(255)
  grey.data.forEach((v, i) => rgba.fill(v, i * 4, i * 4 + 3))
  for (const [kind, frame] of [['grey', grey], ['RGBA', { ...grey, data: rgba }]]) {
    const row = []
    for (const { maxSize, ...rest } of Object.values(savings)) {
      row.push((await median(frame, { ...rest, maxSize: maxSize && Math.ceil(width * maxSize) })).padStart(14))
    }
    console.log(`${height}p ${kind}`.padEnd(14), ...row)
  }
}
