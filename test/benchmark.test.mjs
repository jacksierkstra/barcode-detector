// The benchmark without its pages: the chart, the scoring and the issue.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { createDetector } from '../dist/index.js'
import { CARDS, CHART, drawChart, innerOf, KINDS, VERSION } from '../demo/chart.ts'
import { bodyOf, issueUrl, rowsOf, smallestLines, titleOf } from '../demo/issue.ts'
import { ENOUGH, MEASURED, Recorder, sightingsIn, splitOf } from '../demo/score.ts'
import { modules } from '../demo/symbol.ts'
import { fixtures } from './render.mjs'

const symbols = CARDS.map(({ format, text }) => fixtures.find((f) => f.format === format && f.text === text))
const chart = drawChart(symbols)
const codes = await (await createDetector()).detect(chart)
const names = (list) => list.map(({ format, text }) => `${format} ${text}`).sort()

test('every code reads from the chart itself, and nothing else does', () => assert.deepEqual(names(codes), names(CARDS)))

test('the chart is frozen: a change needs a new VERSION, and then a new hash here', () => {
  const hash = createHash('sha256').update(JSON.stringify(CARDS)).update(chart.data).digest('hex')
  assert.deepEqual([VERSION, hash.slice(0, 16)], [4, '4176f6cea1bde926'])
})

test('cards keep their quiet zone, whole pixels and their own place', () => {
  CARDS.forEach((card, i) => {
    const { x, y, width, height, scale, role } = card
    assert.ok(Number.isInteger(scale) && x >= 0 && y >= 0 && x + width <= CHART.width && y + height <= CHART.height, card.text)
    const { cols, rows, quiet, linear } = modules(symbols[i])
    if (role !== 'turned 25°') assert.deepEqual([width, linear || height], [(cols + 2 * quiet) * scale, linear || (rows + 2 * quiet) * scale], card.text)
    for (const other of CARDS.slice(i + 1)) assert.ok(x + width <= other.x || other.x + other.width <= x || y + height <= other.y || other.y + other.height <= y, `${card.text} and ${other.text}`)
  })
  const greys = new Set(KINDS.flatMap((kind) => CARDS.filter(({ role }) => role === kind)).flatMap(({ x, y, width, height }) => {
    return Array.from({ length: height }, (_, row) => [...chart.data.subarray((y + row) * CHART.width + x, (y + row) * CHART.width + x + width)]).flat()
  }))
  assert.deepEqual([...greys].sort(), [0, 255])
})

test('each size is on the left and on the right', () => {
  for (const kind of KINDS) {
    const sizes = [true, false].map((left) => CARDS.filter(({ role, x, width }) => role === kind && x + width / 2 < CHART.width / 2 === left).map(({ scale }) => scale).sort())
    assert.ok(sizes[0].length >= 2, kind)
    assert.deepEqual(sizes[0], sizes[1], kind)
  }
})

const PICTURE = { width: 1080, height: 1920 }

/** What a phone sees at `zoom` camera pixels per pixel of the chart. It reads the codes that `reads` accepts; the references have a `version`. */
function shot({ zoom = 1, lean = 0, reads = () => true, version = VERSION, left = 20 } = {}) {
  const at = (x, y) => {
    const z = 1 + (lean * y) / CHART.height
    return { x: left + (x * zoom) / z, y: 300 + (y * zoom) / z }
  }
  const barcodes = CARDS.filter((card) => card.role === 'reference' || reads(card, card.scale * zoom)).map((card) => {
    const { x, y, width, height } = card.role === 'reference' ? innerOf(card) : card
    const text = card.role === 'reference' ? card.text.replace(/\d+/, version) : card.text
    return { format: card.format, text, cornerPoints: [at(x, y), at(x + width, y), at(x + width, y + height), at(x, y + height)] }
  })
  return { barcodes, size: PICTURE }
}

test('the references of the real chart give its sizes', () => {
  const sightings = sightingsIn({ barcodes: codes, size: CHART })
  assert.equal(sightings.length, MEASURED.length)
  for (const { card, pixels, read } of sightings) {
    assert.ok(read, card.text)
    assert.ok(Math.abs(pixels - card.scale) < 0.03 * card.scale, `${card.text}: ${pixels}`)
  }
})

test('sizes follow the distance, also when the phone leans', () => {
  for (const { card, pixels } of sightingsIn(shot({ zoom: 0.8 }))) assert.ok(Math.abs(pixels - card.scale * 0.8) < 1e-6)
  for (const { card, pixels } of sightingsIn(shot({ lean: 0.2 }))) {
    const middle = card.y + card.height / 2
    assert.ok(Math.abs(pixels - card.scale / (1 + (0.2 * middle) / CHART.height)) < 0.01, `${card.text}: ${pixels}`)
  }
})

test('a frame needs both references, and a card has to be completely in view', () => {
  const { barcodes, size } = shot()
  for (const reference of CARDS.filter(({ role }) => role === 'reference')) {
    assert.equal(sightingsIn({ barcodes: barcodes.filter(({ text }) => text !== reference.text), size }), undefined)
  }
  // Only the cards at the left edge lose a part.
  const cut = sightingsIn(shot({ left: -15 })).map(({ card }) => card)
  assert.deepEqual(MEASURED.filter((card) => !cut.includes(card)), MEASURED.filter(({ x }) => x < 15))
})

/** A run at 25 frames per second, in which the phone moves closer and further away. */
function play({ reads, skip = () => false } = {}) {
  const recorder = new Recorder()
  for (let i = 0; i < 10 * ENOUGH; i++) {
    const frame = shot({ zoom: 0.8 + 0.2 * Math.sin(i / 7), reads })
    const state = recorder.add({ at: 1000 + i * 40, duration: 8, size: frame.size, barcodes: skip(i) ? [] : frame.barcodes })
    if (state.phase === 'done') return { ...state, frames: i + 1 }
    assert.equal(state.phase, skip(i) ? 'looking' : 'good')
  }
  throw new Error('the run did not end')
}

test('a run ends by itself and finds the smallest sizes', () => {
  const limits = { '1D': 1.9, 'QR Code': 2.3, 'Data Matrix': 2.6 }
  const { run, frames } = play({ reads: ({ role }, pixels) => pixels >= (limits[role] ?? 0), skip: (i) => i % 5 === 0 })
  assert.equal(frames, ENOUGH * 1.25)
  assert.deepEqual([run.duration, Math.round(run.fps)], [8, 25])
  for (const kind of KINDS) {
    const { below, above, wrong } = splitOf(run, kind)
    assert.ok(below < limits[kind] && above >= limits[kind] - 1e-9 && above - below < 0.1, `${kind}: ${below} to ${above}`)
    assert.equal(wrong, 0)
  }
})

test('the split has the fewest readings on the wrong side', () => {
  const [card] = MEASURED.filter(({ role }) => role === '1D')
  const split = (...list) => splitOf({ sightings: list.map(([pixels, read]) => ({ card, pixels, read })) }, '1D')
  assert.deepEqual(split([3, true], [1, false], [2.5, false], [1.5, true], [2, false], [2.8, true]), { below: 2.5, above: 2.8, wrong: 1 / 6 })
  assert.deepEqual(split([2, true], [3, true]), { below: undefined, above: 2, wrong: 0 })
  assert.deepEqual(split([2, false], [3, false]), { below: 3, above: undefined, wrong: 0 })
  assert.deepEqual(split(), { below: undefined, above: undefined, wrong: 0 })
})

test('before and during a run, the phone hears what is wrong', () => {
  const recorder = new Recorder()
  const add = (options) => recorder.add({ at: 0, duration: 8, size: PICTURE, barcodes: [], ...options })
  assert.deepEqual(add({}), { phase: 'looking', part: 0 })
  assert.deepEqual(add(shot({ version: VERSION - 1 })), { phase: 'other-version', part: 0 })
  assert.deepEqual(add(shot()), { phase: 'good', part: 1 / ENOUGH })
  assert.deepEqual(add(shot({ left: -15 })), { phase: 'partly', part: 2 / ENOUGH })
  assert.deepEqual(add(shot({ version: VERSION + 1 })), { phase: 'other-version', part: 2 / ENOUGH })
})

test('the issue has the results and fits in an address', () => {
  const { run } = play({ reads: ({ role }, pixels) => role === '1D' ? pixels >= 2 : role !== 'faint' && role !== 'Data Matrix' })
  const rows = rowsOf(run).map((cells) => cells.join())
  assert.equal(rows.length, MEASURED.length)
  assert.ok(rows.includes('1D, faint,1.8 to 3.0,0% of 80'), rows.join('\n'))
  assert.ok(rows.includes('1D, turned 25°,1.8 to 3.0,100% of 80'), rows.join('\n'))
  assert.match(smallestLines(run).join('\n'), /^1D: (1\.9\d|2\.0\d), with 0% .*\nQR Code: under 1\.2\d, .*\nData Matrix: over (3\.9\d|4\.00), /)
  const body = bodyOf(run, { version: '1.2.3', commit: '0123456789', model: 'Phone', browser: 'x'.repeat(250), camera: { width: 1080, height: 1920, frameRate: 30 }, cost: { pixels: 40, decoding: 20 }, routes: Array(6).fill('y'.repeat(250)) })
  assert.match(body, /1080×1920, portrait at 30 fps/)
  assert.match(body, /8\.0 ms per frame, 25\.0 frames per second\. Of a frame, 40\.0 ms to get the pixels and 20\.0 ms to decode/)
  const url = issueUrl(titleOf(run), body)
  assert.ok(url.length < 6000, `${url.length} characters`)
  const { searchParams } = new URL(url)
  assert.match(searchParams.get('title'), /^Benchmark chart 4: 1D .* pixels per module, 8 ms per frame$/)
  assert.equal(searchParams.get('body'), body)
})
