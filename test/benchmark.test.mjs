// The benchmark without its pages: the film, its clock, the scoring and the issue.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { createDetector } from '../dist/index.js'
import { clockSymbol, offsetOf, readClock } from '../demo/clock.ts'
import { CARDS, CLOCK_SCALE, CLOSING, momentAt, OVER, ROUNDS, SET, SHOWINGS, STAGE } from '../demo/film.ts'
import { bodyOf, issueUrl, rowsOf, titleOf } from '../demo/issue.ts'
import { Recorder } from '../demo/score.ts'
import { render } from '../demo/symbol.ts'
import { fixtures } from './render.mjs'

const detector = await createDetector()
const symbolOf = ({ format, text }) => fixtures.find((f) => f.format === format && f.text === text)
const WIDTH = 95 * CLOCK_SCALE
const clockCode = (time, size = 1) => {
  const { format, text } = clockSymbol(SET, time)
  return { format, text, cornerPoints: [[0, 0], [WIDTH * size, 0], [WIDTH * size, 200], [0, 200]].map(([x, y]) => ({ x, y })) }
}

test('every card reads from the stage itself', async () => {
  for (const card of CARDS) {
    const codes = await detector.detect(render(symbolOf(card), { ...card.drawing, ...STAGE }))
    assert.deepEqual(codes.map(({ format, text }) => ({ format, text })), [{ format: card.format, text: card.text }], `${card.format} ${card.hard ?? 'easy'}`)
  }
})

test('the set is frozen: a change needs a new SET, and then a new hash here', () => {
  const pictures = CARDS.map((card) => createHash('sha256').update(render(symbolOf(card), { ...card.drawing, ...STAGE }).data).digest('hex'))
  const hash = createHash('sha256').update(JSON.stringify([CARDS, pictures, SHOWINGS, CLOSING, OVER])).digest('hex')
  assert.deepEqual([SET, hash.slice(0, 16)], ['02', '80ee38f0645692ed'])
})

test('the film shows every card once per round, with blanks in between', () => {
  assert.equal(SHOWINGS.length, CARDS.length * ROUNDS)
  for (let round = 0; round < ROUNDS; round++) {
    const cards = SHOWINGS.slice(round * CARDS.length, (round + 1) * CARDS.length).map(({ card }) => card)
    assert.equal(new Set(cards).size, CARDS.length)
  }
  for (const { card, from, to } of SHOWINGS) {
    assert.deepEqual([momentAt(from - 1), momentAt(from), momentAt(to - 1), momentAt(to)], ['blank', { card }, { card }, 'blank'])
  }
  assert.deepEqual([momentAt(0), momentAt(1234), momentAt(OVER)], [{ clock: 0 }, { clock: 1200 }, 'over'])
})

test('the clock reads back, with its width', async () => {
  for (const time of [undefined, 0, 4900, OVER - 100]) {
    const [code] = await detector.detect(render(clockSymbol(SET, time), { ...STAGE, scale: CLOCK_SCALE }))
    assert.deepEqual(readClock(code), time === undefined ? { set: SET } : { set: SET, time })
    const [a, b] = code.cornerPoints
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - WIDTH) < 12, `width ${Math.hypot(a.x - b.x, a.y - b.y)}`)
  }
  assert.equal(readClock(CARDS[0]), undefined)
})

test('the offset is the smallest difference that is no mistake', () => {
  const reads = [30, 80, 10, 95, 60].map((delay, i) => ({ start: 7000 + i * 100 + delay, time: i * 100 }))
  assert.equal(offsetOf([...reads, { start: 7600, time: 90_000 }, { start: 9000, time: 600 }]), 7010)
})

/**
 * Plays the film to a recorder at 25 frames per second. The phone's clock is 50 s ahead, and it needs `latency(card)` ms
 * more than for a clock code; undefined is never. `bend` changes the codes of a frame.
 */
function play({ latency = () => 0, drift = 0, until = OVER, bend = (codes) => codes } = {}) {
  const recorder = new Recorder()
  let state
  for (let time = 0; time < until; time += 40) {
    const moment = momentAt(time)
    let barcodes = []
    if (moment.clock !== undefined) barcodes = [clockCode(moment.clock)]
    if (moment.card !== undefined) {
      const { from } = SHOWINGS.findLast((showing) => showing.from <= time)
      if (time - from >= (latency(moment.card) ?? Infinity)) barcodes = [CARDS[moment.card]]
    }
    const start = 50_000 + time + (drift * time) / OVER
    state = recorder.add({ start, end: start + 8, barcodes: bend(barcodes, time) })
    if (state.phase === 'done' || state.phase === 'failed') return state
  }
  return state
}

test('a run has the time of every read, and misses stay misses', () => {
  const { phase, run } = play({ latency: (card) => (card === 3 ? undefined : card * 50) })
  assert.equal(phase, 'done')
  run.readings.forEach(({ times, frames, read }, card) => {
    assert.equal(times.length, card === 3 ? 0 : ROUNDS)
    assert.ok(frames >= 27 * ROUNDS && frames <= 28 * ROUNDS, `${frames} frames`)
    // The first 100 ms do not count: a card that reads by then is read in every frame.
    if (card <= 2) assert.equal(read, frames)
    else assert.ok(card === 3 ? read === 0 : read > 0 && read < frames, `card ${card}: ${read} of ${frames}`)
    for (const time of times) assert.ok(time >= card * 50 && time <= card * 50 + 48 + 8, `card ${card}: ${time}`)
  })
  assert.deepEqual([run.duration, Math.round(run.fps), run.sizes, run.shift], [8, 25, [1, 1], 0])
})

test('a run does not count without a good clock', () => {
  assert.match(play({ drift: 400 }).reason, /moved apart/)
  assert.match(play({ bend: (codes, time) => (time > 400 && time < 5000 ? [] : codes) }).reason, /hardly read/)
  assert.match(play({ until: OVER + 1000, bend: (codes, time) => (time >= CLOSING ? [] : codes) }).reason, /not read/)
  assert.match(play({ bend: (codes, time) => (time > 20_000 ? [clockCode()] : codes) }).reason, /interrupted/)
})

test('a film that starts again starts a new run', () => {
  const recorder = new Recorder()
  for (let time = 0; time < 3000; time += 40) recorder.add({ start: time, end: time + 8, barcodes: [clockCode(Math.floor(time / 100) * 100)] })
  const state = recorder.add({ start: 60_000, end: 60_008, barcodes: [clockCode(0)] })
  assert.deepEqual(state, { phase: 'running', part: 0 })
})

test('before the film, the phone hears about its distance and other sets', () => {
  const add = (barcodes) => new Recorder().add({ start: 0, end: 8, barcodes })
  assert.deepEqual(add([]), { phase: 'looking' })
  assert.deepEqual(add([clockCode(undefined, 0.5)]), { phase: 'aiming', size: 0.5 })
  assert.deepEqual(add([{ ...clockCode(), text: clockSymbol('99').text }]), { phase: 'other-set' })
})

test('the issue has the results and fits in an address', () => {
  const { run } = play({ latency: (card) => (card === 3 ? undefined : 100) })
  assert.match(rowsOf(run)[3].join(), /^EAN-8, easy,0% of 8\d,0\/3,–$/)
  const body = bodyOf(run, { version: '1.2.3', commit: '0123456789', model: 'Phone', browser: 'x'.repeat(250), camera: { width: 1080, height: 1920, frameRate: 30 }, cost: { pixels: 40, decoding: 20 } })
  assert.match(body, /1080×1920, portrait at 30 fps/)
  const url = issueUrl(titleOf(run), body)
  assert.ok(url.length < 6000, `${url.length} characters`)
  const { searchParams } = new URL(url)
  assert.match(searchParams.get('title'), /^Benchmark 02: 9\d% of frames read, 8 ms per frame$/)
  assert.equal(searchParams.get('body'), body)
})
