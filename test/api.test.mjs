import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { createDetector, Detector } from '../dist/index.js'
import { random, render } from '../demo/symbol.ts'
import { clutter, fixtures, phonePhoto } from './render.mjs'

const wasm = readFileSync(new URL('../dist/barcode.wasm', import.meta.url))
const detector = await createDetector()
const pick = (format, n = 0) => fixtures.filter((f) => f.format === format)[n]
const texts = (codes) => codes.map((c) => `${c.format} ${c.text}`).sort()

test('the module needs no imports, and no SIMD', () => {
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(wasm)), [])
  const script = `new WebAssembly.Module(require('fs').readFileSync(process.argv[1])); console.log('ok')`
  const flags = ['--no-experimental-wasm-simd', '--no-wasm-simd-opt'].filter((f) => {
    try { execFileSync(process.execPath, [f, '-e', '0'], { stdio: 'pipe' }); return true } catch { return false }
  })
  assert.equal(execFileSync(process.execPath, [...flags, '-e', script, new URL('../dist/barcode.wasm', import.meta.url).pathname], { encoding: 'utf8' }).trim(), 'ok')
  // Engines drop that flag over time, so look at the code too.
  assert.ok(!usesV128(wasm), 'v128 locals or signatures')
})

/** Whether any signature or local is a v128 (0x7B). */
function usesV128(b) {
  let p = 8
  const leb = () => { let r = 0, s = 0, x; do { x = b[p++]; r += (x & 127) * 2 ** s; s += 7 } while (x & 128); return r }
  while (p < b.length) {
    const id = b[p++], end = leb() + p
    if (id === 1) for (let n = leb(); n--; ) { p++; for (let side = 0; side < 2; side++) for (let k = leb(); k--; ) if (b[p++] === 0x7b) return true }
    if (id === 10) for (let n = leb(); n--; ) { const stop = leb() + p; for (let k = leb(); k--; ) { leb(); if (b[p++] === 0x7b) return true } p = stop }
    p = end
  }
  return false
}

test('RGBA, padded rows and grey pixels give the same answer', async () => {
  const f = pick('qr_code')
  const { data, width, height } = render(f)
  const rgba = new Uint8ClampedArray(width * height * 4)
  data.forEach((v, i) => rgba.set([v, v, v, 255], i * 4))
  const stride = width + 13
  const padded = new Uint8Array(stride * height).fill(77)
  for (let y = 0; y < height; y++) padded.set(data.subarray(y * width, (y + 1) * width), y * stride)
  for (const image of [{ data, width, height }, { data: rgba, width, height }, { data: padded, width, height, stride, channels: 1 }]) {
    assert.deepEqual(texts(await detector.detect(image)), [`qr_code ${f.text}`])
  }
  // Black ink on transparent paper.
  data.forEach((v, i) => rgba.set([0, 0, 0, 255 - v], i * 4))
  assert.equal((await detector.detect({ data: rgba, width, height }))[0]?.text, f.text)
})

test('a Data Matrix with a line drawn around it, photographed from a screen', async () => {
  assert.deepEqual(texts(await detector.detect(phonePhoto, { formats: ['data_matrix'] })), ['data_matrix Hello'])
})

test('a Data Matrix slightly out of focus, whatever the corners of its solid L look like', async () => {
  const symbol = fixtures.find((f) => f.format === 'data_matrix' && f.text === 'Hello')
  for (let angle = -4; angle <= 4; angle += 0.25) {
    const image = render(symbol, { scale: 12, blur: 4, angle, dark: 60, light: 200, noise: 4 })
    assert.deepEqual(texts(await detector.detect(image, { formats: ['data_matrix'] })), ['data_matrix Hello'], `turned ${angle}`)
  }
})

const large = [[fixtures.find((f) => f.format === 'qr_code' && f.text.startsWith('https')), 8], [fixtures.find((f) => f.format === 'data_matrix' && f.text === 'Hello'), 10]]

test('faint print on a white label between strong contrasts', async () => {
  for (const [symbol, scale] of large) {
    const label = render(symbol, { scale, angle: 2, dark: 157, light: 209, noise: 4, width: 320, height: 320 })
    const scene = clutter(label.width + 200, label.height + 200, label)
    assert.deepEqual(texts(await detector.detect(scene)), [`${symbol.format} ${symbol.text}`])
  }
})

test('large modules in dim light, where grain breaks up the finders and the solid L', async () => {
  for (const [symbol, scale] of large) {
    const image = render(symbol, { scale, angle: 2, dark: 12, light: 62, noise: 30 })
    assert.deepEqual(texts(await detector.detect(image)), [`${symbol.format} ${symbol.text}`])
  }
})

test('a Data Matrix in strong perspective, where the corner opposite the solid L lies far out', async () => {
  const [symbol, scale] = large[1]
  for (const tilt of [0.16, 0.24]) for (const angle of [2, 140, 275]) {
    const label = render(symbol, { scale, angle, tilt, blur: 1, noise: 4, dark: 50, light: 220 })
    const scene = clutter(label.width + 200, label.height + 200, label)
    assert.deepEqual(texts(await detector.detect(scene, { formats: ['data_matrix'] })), ['data_matrix Hello'], `tilt ${tilt}, ${angle} degrees`)
  }
})

test('a Data Matrix across the edge of a shadow, where paper just inside the shadow is darker than what lies beside it', async () => {
  const [symbol, scale] = large[1]
  const label = render(symbol, { scale, angle: 1, blur: 1, noise: 4, dark: 50, light: 220, width: 180, height: 180 })
  const scene = clutter(label.width + 200, label.height + 200, label)
  for (const left of [0.5, 0.4]) for (const turn of [0.55, 0.6, 0.65]) {
    // Across twelve pixels, the light falls to what is left of it.
    const shade = (x, y) => Math.min(1, Math.max(0, ((x - scene.width / 2) * Math.cos(turn) + (y - scene.height / 2) * Math.sin(turn) + 6) / 12))
    const data = scene.data.map((v, i) => v * (1 - (1 - left) * shade(i % scene.width, Math.floor(i / scene.width))))
    assert.deepEqual(texts(await detector.detect({ ...scene, data }, { formats: ['data_matrix'] })), ['data_matrix Hello'], `${left} of the light, edge turned ${turn}`)
  }
})

test('all six labels in a photo of a screen, where a line around the QR Code thickens its finders', async () => {
  const expected = ['code_128 Hello, World!', 'data_matrix Hello', 'ean_13 4006381333931', 'ean_8 96385074', 'qr_code https://jacksierkstra.github.io/barcode-detector/', 'upc_a 036000291452']
  assert.deepEqual(texts(await detector.detect(phonePhoto)), expected)
})

for (const [format, file, text] of [['code_39', 'phone-code-39', '123456789'], ['itf', 'phone-itf', '1234567895'], ['codabar', 'phone-codabar', 'A123456789B'], ['code_11', 'phone-code-11', '1234567']]) {
  test(`${format}, filmed from a screen`, async () => {
    const data = new Uint8Array(gunzipSync(readFileSync(new URL(`./fixtures/${file}.grey.gz`, import.meta.url))))
    assert.deepEqual(texts(await detector.detect({ data, width: 660, height: 180 }, { formats: [format] })), [`${format} ${text}`])
  })
}

test('EAN-13 codes filmed from a screen, where bright paper makes the bars thin', async () => {
  const data = new Uint8Array(gunzipSync(readFileSync(new URL('./fixtures/phone-ean-13.grey.gz', import.meta.url))))
  const read = texts(await detector.detect({ data, width: 992, height: 180 }, { formats: ['ean_13'] }))
  assert.deepEqual(read.sort(), ['ean_13 2999000000005', 'ean_13 2999000000012', 'ean_13 2999000000036', 'ean_13 2999000000043'])
})

test('a Code 128 on a label in a phone frame, where bright paper makes all but the narrowest bars thin', async () => {
  const data = new Uint8Array(gunzipSync(readFileSync(new URL('./fixtures/phone-code-128.grey.gz', import.meta.url))))
  assert.deepEqual(texts(await detector.detect({ data, width: 540, height: 126 })), ['code_128 X001OKKKGR'])
})

test('1D codes in perspective, where the modules narrow along the line', async () => {
  for (const [symbol, tilt] of [[pick('ean_13'), 0.34], [pick('ean_8'), 0.34], [pick('code_128'), 0.24], [pick('code_93'), 0.24]]) {
    // Upright the modules narrow from left to right, and upside down they widen.
    for (const angle of [1, 181]) {
      const image = render(symbol, { scale: 5, angle, tilt, blur: 1, noise: 4, dark: 50, light: 220 })
      assert.deepEqual(texts(await detector.detect(image, { formats: [symbol.format] })), [`${symbol.format} ${symbol.text}`], `${angle} degrees`)
    }
  }
})

test('a part of an Interleaved 2 of 5, a Codabar or a Code 11 is never read as a shorter code', async () => {
  const wrong = []
  let whole = 0
  const check = async (symbol, image, how) => {
    for (const { text } of await detector.detect(image, { formats: [symbol.format] })) {
      if (text === symbol.text) whole++
      else wrong.push(`${symbol.text} ${how} as ${text}`)
    }
  }
  for (const symbol of fixtures.filter((f) => ['itf', 'codabar', 'code_11'].includes(f.format))) {
    const { data, width, height } = render(symbol, { scale: 2 })
    for (let cut = 4; cut < width - 4; cut += 2) for (const [from, to] of [[0, cut], [cut, width]]) {
      const part = new Uint8Array((to - from) * height)
      for (let y = 0; y < height; y++) part.set(data.subarray(y * width + from, y * width + to), y * (to - from))
      await check(symbol, { data: part, width: to - from, height }, `from ${from} to ${to}`)
    }
    // Tall bars, so that slanted lines enter and leave anywhere, with white paper around them.
    const tall = { ...symbol, format: 'qr_code', rows: Array(60).fill(symbol.rows.at(symbol.rows.length >> 1)) }
    for (let angle = 2; angle < 90; angle += 2) {
      await check(symbol, render(tall, { scale: 2, angle, width: 400, height: 400 }), `at ${angle} degrees`)
    }
  }
  assert.ok(whole > 0)
  assert.deepEqual(wrong, [])
})

test('a format without a checksum needs the extra proof', async () => {
  const symbol = render(pick('code_39'), { scale: 3 })
  const read = async (image) => texts(await detector.detect(image, { formats: ['code_39'] }))
  const rows = ({ data, width }, from, to) => data.subarray(from * width, to * width)
  const full = [`code_39 ${pick('code_39').text}`]
  assert.deepEqual(await read(symbol), full)
  assert.deepEqual(await detector.detect(symbol), [], 'not asked for')
  const { width } = symbol
  assert.deepEqual(await read({ data: rows(symbol, 60, 62), width, height: 2 }), [], 'two lines')
  assert.deepEqual(await read({ data: rows(symbol, 60, 63), width, height: 3 }), full, 'three lines')
  const cut = 20, narrow = new Uint8Array((width - cut) * 100)
  for (let y = 0; y < 100; y++) narrow.set(rows(symbol, y + 40, y + 41).subarray(cut), y * (width - cut))
  assert.deepEqual(await read({ data: narrow, width: width - cut, height: 100 }), [], 'quiet zone cut off by the edge')
  const other = render(pick('code_39', 1), { scale: 3, width, height: 40 })
  const both = new Uint8Array(width * 80)
  both.set(rows(symbol, 60, 100))
  both.set(rows(other, 0, 40), width * 40)
  assert.deepEqual(await read({ data: both, width, height: 80 }), [], 'another text in the same place')
})

test('a Code 11 needs the extra proof unless both check digits are right', async () => {
  const lines = async (n, count) => {
    const { data, width } = render(pick('code_11', n), { scale: 3 })
    return texts(await detector.detect({ data: data.subarray(60 * width, (60 + count) * width), width, height: count }, { formats: ['code_11'] }))
  }
  assert.deepEqual(await lines(3, 2), ['code_11 123456779'], 'two check digits, two lines')
  assert.deepEqual(await lines(2, 3), [], 'one check digit, three lines')
  assert.deepEqual(await lines(2, 12), ['code_11 12345677'], 'one check digit, twelve lines')
  // 7359953, in half modules. Three lines start at its first 3 and stop at its last, and read 4--4 backwards.
  const slanted = { format: 'qr_code', text: '7359953', gs1: false, rows: Array(36).fill('CF833307CF8333E7CCF999F333E7CCF83333E0C') }
  assert.deepEqual(await detector.detect(render(slanted, { scale: 8, angle: 20 }), { formats: ['code_11'] }), [])
})

test('several symbols in one frame, each at its place', async () => {
  const width = 1200, height = 700
  const data = new Uint8Array(width * height).fill(240)
  const placed = [['qr_code', 1, 20, 20], ['data_matrix', 2, 500, 40], ['ean_13', 0, 20, 400], ['code_128', 0, 450, 400], ['qr_code', 0, 700, 40]]
  for (const [format, n, x, y] of placed) {
    const s = render(pick(format, n), { scale: 3 })
    for (let r = 0; r < s.height; r++) data.set(s.data.subarray(r * s.width, (r + 1) * s.width), (y + r) * width + x)
  }
  const codes = await detector.detect({ data, width, height })
  assert.deepEqual(texts(codes), placed.map(([f, n]) => `${f} ${pick(f, n).text}`).sort())
  for (const [format, n, x, y] of placed) {
    const found = codes.find((c) => c.format === format && c.text === pick(format, n).text)
    const want = render(pick(format, n), { scale: 3 }).corners
    const slack = /qr|matrix/.test(format) ? 3 : 6
    found.cornerPoints.forEach((p, i) => assert.ok(Math.hypot(p.x - want[i].x - x, p.y - want[i].y - y) < slack, `${format} corner ${i}`))
  }
})

test('eight equal QR Codes in a grid, where finders of different codes line up too', async () => {
  const symbol = fixtures.find((f) => f.format === 'qr_code' && f.text === '12345678')
  const { data: code, width: w, height: h } = render(symbol, { scale: 4, angle: 5 })
  const data = Uint8Array.from({ length: w * 4 * h * 2 }, (_, i) => code[(Math.floor(i / (w * 4)) % h) * w + (i % w)])
  const codes = await detector.detect({ data, width: w * 4, height: h * 2 })
  assert.deepEqual(texts(codes), Array(8).fill(`qr_code ${symbol.text}`))
})

test('only the requested formats are reported', async () => {
  const image = render(pick('upc_a'))
  assert.deepEqual(texts(await detector.detect(image, { formats: ['upc_a'] })), [`upc_a ${pick('upc_a').text}`])
  assert.deepEqual(texts(await detector.detect(image, { formats: ['ean_13'] })), [`ean_13 0${pick('upc_a').text}`])
  assert.deepEqual(await detector.detect(image, { formats: ['qr_code', 'ean_8'] }), [])
  await assert.rejects(detector.detect(image, { formats: ['nope'] }), TypeError)
})

test('scenes without a symbol give nothing', async () => {
  for (let seed = 1; seed <= 150; seed++) {
    const rand = random(seed)
    const width = 60 + (seed % 5) * 60, height = 60 + (seed % 7) * 40
    const binary = seed % 2
    const cell = 1 + (seed % 4)
    const grid = new Uint8Array(width * height).map(() => (binary ? (rand() < 0.5 ? 0 : 255) : rand() * 256))
    const data = new Uint8Array(width * height)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = grid[Math.floor(y / cell) * width + Math.floor(x / cell)]
    assert.deepEqual(texts(await detector.detect({ data, width, height })), [], `noise ${seed}`)
  }
  for (let seed = 1; seed <= 25; seed++) assert.deepEqual(texts(await detector.detect(clutter(800, 600, undefined, seed))), [], `clutter ${seed}`)
  for (const value of [0, 128, 255]) assert.deepEqual(await detector.detect({ data: new Uint8Array(300 * 200).fill(value), width: 300, height: 200 }), [])
})

test('odd sizes and bad arguments do not trap', async () => {
  for (const [width, height] of [[1, 1], [1, 500], [500, 1], [3, 3], [9, 17], [2000, 2]]) {
    const rand = random(width * height)
    assert.deepEqual(await detector.detect({ data: new Uint8Array(width * height).map(() => (rand() < 0.5 ? 0 : 255)), width, height }), [])
  }
  await assert.rejects(detector.detect({ data: new Uint8Array(10), width: 100, height: 100 }), RangeError)
  await assert.rejects(detector.detect({ data: new Uint8Array(100), width: 10, height: 10, stride: 5, channels: 1 }), RangeError)
  await assert.rejects(detector.detect({ data: new Uint8Array(100), width: 10, height: 10, channels: 3 }), RangeError)
  await assert.rejects(detector.detect({}), TypeError)
  assert.equal((await detector.detect(render(pick('ean_8'))))[0].text, pick('ean_8').text)
})

test('damaged symbols are repaired or ignored, never misread', async () => {
  for (const format of ['qr_code', 'data_matrix']) {
    let read = 0
    for (let seed = 1; seed <= 60; seed++) {
      const f = pick(format, seed % 6)
      const image = render(f, { scale: 5 })
      const rand = random(seed * 9973)
      const size = 5 * (1 + (seed % 3))
      const x0 = Math.floor(rand() * (image.width - size)), y0 = Math.floor(rand() * (image.height - size))
      for (let y = y0; y < y0 + size; y++) image.data.fill(seed & 8 ? 0 : 255, y * image.width + x0, y * image.width + x0 + size)
      for (const code of await detector.detect(image)) {
        assert.equal(code.text, f.text)
        read++
      }
    }
    assert.ok(read >= 40, `${format}: only ${read} of 60 damaged symbols read`)
  }
})

test('an output buffer that is too small is reported and then grown', async () => {
  const e = new WebAssembly.Instance(new WebAssembly.Module(wasm), {}).exports
  e.__wasm_call_ctors?.()
  const { data, width, height } = render(pick('qr_code'))
  const input = e.blood_alloc(data.length, 16) >>> 0, output = e.blood_alloc(64, 16) >>> 0
  new Uint8Array(e.memory.buffer).set(data, input)
  assert.equal(e.bd_detect(input, data.length, width, height, width, 1, 63, output, 40), -2)
  // Three times 7000 digits is more than the 16 KB the wrapper starts with.
  const full = fixtures.find((f) => f.text.length === 7000)
  const s = render(full, { scale: 2 })
  const three = new Uint8Array(s.data.length * 3)
  for (let i = 0; i < 3; i++) three.set(s.data, i * s.data.length)
  const codes = await detector.detect({ data: three, width: s.width, height: s.height * 3 })
  assert.deepEqual(codes.map((c) => c.text === full.text), [true, true, true])
})

test('memory stops growing', async () => {
  let memory
  const instance = WebAssembly.Instance
  WebAssembly.Instance = class extends instance {
    constructor(...args) { super(...args); memory = this.exports.memory }
  }
  try {
    const own = new Detector(new WebAssembly.Module(wasm))
    const frames = ['qr_code', 'data_matrix', 'ean_13', 'code_128'].map((f) => render(pick(f, 1), { width: 320, height: 240, scale: 2 }))
    for (let i = 0; i < 200; i++) await own.detect(frames[i % 4])
    const settled = memory.buffer.byteLength
    for (let i = 0; i < 4000; i++) await own.detect(frames[i % 4])
    assert.equal(memory.buffer.byteLength, settled)
  } finally {
    WebAssembly.Instance = instance
  }
})

test('a region is the only part examined, and corners stay in frame pixels', async () => {
  const f = pick('qr_code')
  const symbol = render(f, { scale: 4 })
  const width = 900, height = 500, x0 = 550, y0 = 250
  for (const channels of [1, 4]) {
    const data = new Uint8Array(width * height * channels).fill(255)
    symbol.data.forEach((v, i) => {
      const at = ((y0 + Math.floor(i / symbol.width)) * width + x0 + (i % symbol.width)) * channels
      data.fill(v, at, at + Math.min(channels, 3))
    })
    const image = { data, width, height, channels }
    const right = { x: 0.5, y: 0.4, width: 0.5, height: 0.6 }
    for (const options of [{ region: right }, { maxSize: 450 }, { region: right, maxSize: 300 }]) {
      const [code] = await detector.detect(image, options)
      assert.equal(code?.text, f.text, JSON.stringify(options))
      code.cornerPoints.forEach((p, i) => assert.ok(Math.hypot(p.x - symbol.corners[i].x - x0, p.y - symbol.corners[i].y - y0) < 4, `corner ${i}`))
    }
    assert.deepEqual(await detector.detect(image, { region: { x: 0, y: 0, width: 0.5, height: 1 } }), [])
  }
})

test('extreme shapes survive a region and shrinking', async () => {
  for (const [width, height] of [[1, 1], [1, 500], [500, 1], [7, 3]]) {
    const image = { data: new Uint8Array(width * height).fill(200), width, height }
    for (const maxSize of [1, 2, 3, 1000]) {
      assert.deepEqual(await detector.detect(image, { maxSize, region: { x: 0.99, y: 0.99, width: 0.01, height: 0.01 } }), [])
      assert.deepEqual(await detector.detect(image, { maxSize }), [])
    }
  }
})

test('impossible regions and sizes are refused', async () => {
  const image = render(pick('ean_8'))
  for (const region of [{ x: 0.5, y: 0, width: 0.6, height: 1 }, { x: -0.1, y: 0, width: 1, height: 1 }, { x: 0, y: 0, width: 0, height: 1 }, { x: 0 }]) {
    await assert.rejects(detector.detect(image, { region }), RangeError)
  }
  for (const maxSize of [0, -1, NaN]) await assert.rejects(detector.detect(image, { maxSize }), RangeError)
})

test('a closed detector refuses to detect', async () => {
  const own = await createDetector({ wasm })
  assert.equal((await own.detect(render(pick('ean_8')))).length, 1)
  own.close()
  await assert.rejects(own.detect(render(pick('ean_8'))), /closed/)
})

test('a worker is refused where there is none', async () => {
  await assert.rejects(createDetector({ worker: true }), TypeError)
})
