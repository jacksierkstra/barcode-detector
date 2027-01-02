// The generated frames without the graphics chip that draws them: the set, the places of the labels and the scoring.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { bodyOf, cellsOf, HASH, hashOf, outcomeOf, rowsOf, summaryLines, titleOf } from '../demo/frame-score.ts'
import { borderOf, CODES, CONDITIONS, FRAME, FRAMES, PAPER, placeOf, ROUNDS, SET_VERSION, STEPS, SURROUNDINGS } from '../demo/frame-set.ts'
import { FRAGMENT, VERTEX } from '../demo/frame-shader.ts'
import { modules } from '../demo/symbol.ts'
import { fixtures } from './render.mjs'

/** The symbols that `demo/build.mjs` picks for these formats. */
const TEXTS = { ean_13: '4006381333931', code_128: 'Hello, World!', qr_code: 'https://jacksierkstra.github.io/barcode-detector/', data_matrix: 'Hello' }
const symbolOf = ({ code }) => code && fixtures.find(({ format, text }) => format === code.format && text === TEXTS[format])
const withCode = FRAMES.filter(({ code }) => code)

test('the set is frozen: a change needs a new SET_VERSION, and then a new hash here', () => {
  const hash = createHash('sha256').update(JSON.stringify([FRAMES, PAPER])).update(VERTEX).update(FRAGMENT).digest('hex')
  assert.deepEqual([SET_VERSION, hash.slice(0, 16)], [1, '3233f347d515e63d'])
})

test('every code meets every step of every condition, in two surroundings', () => {
  assert.equal(withCode.length, CODES.length * Object.keys(CONDITIONS).length * STEPS * ROUNDS)
  assert.equal(new Set(FRAMES.map(({ seed }) => seed)).size, FRAMES.length)
  const places = new Set(withCode.map(({ code, condition, step, surroundings }) => [code.name, condition, step, surroundings].join()))
  assert.equal(places.size, withCode.length)
  const empty = FRAMES.filter(({ code }) => !code)
  assert.deepEqual(new Set(empty.map(({ surroundings }) => surroundings)).size, SURROUNDINGS.length)
})

test('every step is harder than the one before', () => {
  const easier = ['scale', 'light', 'shadow']
  for (const [condition, kinds] of Object.entries(CONDITIONS)) for (const ladder of Object.values(kinds)) for (const [key, values] of Object.entries(ladder)) {
    assert.equal(values.length, STEPS, condition)
    values.slice(1).forEach((value, i) => assert.ok(easier.includes(key) ? value < values[i] : value > values[i], `${condition}: ${key} ${value}`))
  }
})

test('the bars and their quiet zone are completely in the frame', () => {
  for (const frame of withCode) {
    const symbol = modules(symbolOf(frame))
    assert.ok(borderOf(symbol) >= symbol.quiet)
    const quiet = symbol.quiet * frame.look.scale
    for (const { x, y } of placeOf(frame, symbol).corners) {
      assert.ok(x >= quiet && y >= quiet && x <= FRAME.width - quiet && y <= FRAME.height - quiet, `frame ${frame.seed}: ${x}, ${y}`)
    }
  }
})

test('the matrix takes the corners of the bars to the corners of the symbol', () => {
  for (const frame of withCode) {
    const { corners, unit } = placeOf(frame, modules(symbolOf(frame)))
    const to = ({ x, y }) => {
      const [u, v, w] = [0, 3, 6].map((i) => unit[i] * x + unit[i + 1] * y + unit[i + 2])
      return [u / w, v / w]
    }
    corners.map(to).flat().forEach((value, i) => assert.ok(Math.abs(value - [0, 0, 1, 0, 1, 1, 0, 1][i]) < 1e-6, `frame ${frame.seed}`))
  }
})

test('a wrong text, a wrong format and a code in an empty frame are misreads', () => {
  const [frame] = withCode
  const symbol = symbolOf(frame)
  const right = { format: symbol.format, text: symbol.text }
  const other = { format: 'ean_8', text: '96385074' }
  const of = (found, ...rest) => { const { read, misread } = outcomeOf(frame, ...rest.length ? rest : [symbol], found, 1); return [read, misread] }
  assert.deepEqual(of([]), [false, []])
  assert.deepEqual(of([right]), [true, []])
  assert.deepEqual(of([right, other]), [true, ['ean_8 96385074']])
  assert.deepEqual(of([{ ...right, text: '1' }]), [false, ['ean_13 1']])
  assert.deepEqual(of([{ ...right, format: 'upc_a' }]), [false, [`upc_a ${symbol.text}`]])
  assert.deepEqual(of([right], undefined), [false, [`ean_13 ${symbol.text}`]])
})

test('the results count frames, and steps up to the first miss', () => {
  // Steps 1 to 3 are read, one frame of step 4, and both of step 5.
  const reads = ({ step, surroundings, seed }) => step < 3 || step === 4 || (step === 3 && seed % 2 === 0 && surroundings >= 0)
  const outcomes = FRAMES.map((frame, i) => {
    const symbol = symbolOf(frame)
    return outcomeOf(frame, symbol, symbol && reads(frame) ? [symbol] : [], frame.code ? 10 + (i % 2) : 4)
  })
  const rows = rowsOf(outcomes)
  assert.equal(rows.length, CODES.length * Object.keys(CONDITIONS).length)
  for (const row of rows) assert.deepEqual(cellsOf(row).slice(2), ['9 of 12', '3 of 6'])
  assert.deepEqual(summaryLines(outcomes), ['Read 288 of 384 frames with a barcode', 'No misreads', 'Decoding: 10.0 ms per frame, 95% within 11.0 ms, 4.0 ms without a barcode'])
  assert.equal(titleOf(outcomes), 'Benchmark frames 1: 288 of 384 read, 0 misread, 10.0 ms per frame')
  outcomes[0] = { ...outcomes[0], misread: ['ean_8 96385074'] }
  assert.match(summaryLines(outcomes)[1], /^Misread 1 frames: frame 1 gave ean_8 96385074$/)
  const body = bodyOf(outcomes, { hash: 0xabc, version: '1.2.3', commit: '0123456789', model: 'Phone', browser: 'Browser' })
  assert.match(body, /\| Data Matrix \| perspective \| 9 of 12 \| 3 of 6 \|/)
  assert.match(body, /Frames 1, pixels 00000abc, library 1\.2\.3, commit 0123456\n/)
})

test('the hash notices one grey level, and the order of pictures', () => {
  const picture = (value) => ({ data: new Uint8ClampedArray(16).fill(value) })
  const [a, b] = [picture(7), picture(7)]
  b.data[9]++
  assert.notEqual(hashOf(HASH, a), hashOf(HASH, b))
  assert.notEqual(hashOf(hashOf(HASH, a), b), hashOf(hashOf(HASH, b), a))
})
