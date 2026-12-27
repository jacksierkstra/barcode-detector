import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDetector, EventType, ScanMode, Scanner, StopReason } from '../dist/index.js'
import { render } from '../demo/symbol.ts'
import { fixtures } from './render.mjs'

const detector = await createDetector()
const ean = render(fixtures.find((f) => f.format === 'ean_13'), { scale: 2 })
const blank = { data: new Uint8Array(10000).fill(255), width: 100, height: 100 }
const code = (text) => ({ format: 'qr_code', text, bytes: new Uint8Array(), gs1: false, cornerPoints: [] })
const after = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A detector whose frames already are the answer. */
const fake = { detect: async (frame) => frame.codes, close() {} }

/** Collects everything a scanner says; `stopped` resolves with the reason. */
function listen(scanner) {
  const log = { detected: [], frames: [], errors: [], reasons: [] }
  scanner.addEventListener(EventType.Detect, ({ barcodes }) => log.detected.push(barcodes.map((c) => c.text)))
  scanner.addEventListener(EventType.Frame, ({ barcodes, duration }) => log.frames.push({ texts: barcodes.map((c) => c.text), duration, at: performance.now() }))
  scanner.addEventListener(EventType.Error, ({ error }) => log.errors.push(error))
  log.stopped = new Promise((resolve) => scanner.addEventListener(EventType.Stop, ({ reason }) => { log.reasons.push(reason); resolve(reason) }))
  return log
}

/** A camera that delivers `next()` every `ms`, and counts the frames that were opened and closed. */
function camera(next, ms = 2) {
  const count = { opened: 0, closed: 0 }
  const stream = new ReadableStream({
    async pull(controller) {
      await after(ms)
      controller.enqueue({ ...next(count.opened++), close: () => count.closed++ })
    },
  })
  return { stream, count }
}

test('single mode stops at the first frame with a barcode', async () => {
  const { stream, count } = camera((n) => (n < 5 ? blank : ean))
  const scanner = new Scanner(detector, { mode: ScanMode.Single, maxFps: 500 })
  const log = listen(scanner)
  scanner.start(stream)
  assert.equal(scanner.running, true)
  assert.equal(await log.stopped, StopReason.Found)
  assert.equal(scanner.running, false)
  assert.equal(log.detected.length, 1)
  assert.ok(log.frames.length > 1)
  assert.ok(log.frames.every((f) => f.duration >= 0))
  const frames = log.frames.length
  await after(30)
  assert.equal(log.frames.length, frames)
  assert.ok(count.opened - count.closed <= 1, `${count.opened} opened, ${count.closed} closed`) // One may still sit in the stream's own queue.
})

test('a still image is one frame in both modes', async () => {
  for (const [image, mode, reason, detected] of [
    [ean, ScanMode.Single, StopReason.Found, 1], [blank, ScanMode.Single, StopReason.Ended, 0],
    [ean, ScanMode.Continuous, StopReason.Ended, 1], [blank, ScanMode.Continuous, StopReason.Ended, 0],
  ]) {
    const scanner = new Scanner(detector, { mode })
    const log = listen(scanner)
    scanner.start(image)
    assert.equal(await log.stopped, reason)
    assert.equal(log.detected.length, detected)
    assert.equal(log.frames.length, 1)
  }
})

test('continuous mode reports each appearance once, and again after a real absence', async () => {
  let view = [code('a')]
  const { stream } = camera(() => ({ codes: view }))
  const scanner = new Scanner(fake, { maxFps: 200, repeatAfter: 60 })
  const log = listen(scanner)
  scanner.start(stream)
  await after(150)
  assert.deepEqual(log.detected, [['a']])
  view = [code('a'), code('b'), code('b')]
  await after(50)
  assert.deepEqual(log.detected, [['a'], ['b']])
  view = [code('b')] // `a` is away too briefly.
  await after(20)
  view = [code('a'), code('b')]
  await after(50)
  assert.deepEqual(log.detected, [['a'], ['b']])
  view = []
  await after(150)
  view = [code('a')]
  await after(50)
  assert.deepEqual(log.detected, [['a'], ['b'], ['a']])
  assert.ok(log.frames.some((f) => f.texts.length === 3), 'a frame reports everything in it')
  scanner.stop()
})

test('a barcode that stays in view is not repeated at a low frame rate', async () => {
  const { stream } = camera(() => ({ codes: [code('a')] }))
  const scanner = new Scanner(fake, { maxFps: 20, repeatAfter: 1 })
  const log = listen(scanner)
  scanner.start(stream)
  await after(260)
  scanner.stop()
  assert.ok(log.frames.length >= 3)
  assert.deepEqual(log.detected, [['a']])
})

test('maxFps limits the frames examined, and dropped frames are closed', async () => {
  const { stream, count } = camera(() => ({ codes: [] }))
  const scanner = new Scanner(fake, { maxFps: 20 })
  const log = listen(scanner)
  scanner.start(stream)
  await after(1000)
  scanner.stop()
  assert.ok(log.frames.length >= 10 && log.frames.length <= 21, `${log.frames.length} frames in a second`)
  await after(20)
  assert.ok(count.opened > log.frames.length)
  assert.ok(count.opened - count.closed <= 1, `${count.opened} opened, ${count.closed} closed`)
})

test('a timeout ends the run, and does not outlive it', async () => {
  const scanner = new Scanner(fake, { timeout: 40, mode: ScanMode.Single })
  const log = listen(scanner)
  scanner.start(camera(() => ({ codes: [] })).stream)
  assert.equal(await log.stopped, StopReason.Timeout)
  scanner.start({ codes: [code('a')] })
  await after(80)
  assert.deepEqual(log.reasons, [StopReason.Timeout, StopReason.Found])
})

test('nothing is reported after stop, and the scanner can start again', async () => {
  let answer
  const slow = { detect: () => new Promise((resolve) => (answer = resolve)), close() {} }
  const scanner = new Scanner(slow)
  const log = listen(scanner)
  scanner.stop() // Without a run there is nothing to report.
  scanner.start(blank)
  assert.throws(() => scanner.start(blank), /already running/)
  await after(5)
  const old = answer
  scanner.stop()
  scanner.stop()
  scanner.start(blank)
  await after(5)
  old([code('late')])
  answer([code('new')])
  await after(5)
  assert.deepEqual(log.detected, [['new']])
  assert.deepEqual(log.reasons, [StopReason.Stopped, StopReason.Ended])
})

test('listeners may stop and restart the scanner', async () => {
  const scanner = new Scanner(fake, { mode: ScanMode.Single })
  const log = listen(scanner)
  scanner.addEventListener(EventType.Detect, () => scanner.stop(), { once: true })
  scanner.addEventListener(EventType.Stop, () => scanner.start({ codes: [code('b')] }), { once: true })
  scanner.start({ codes: [code('a')] })
  await after(20)
  assert.deepEqual(log.detected, [['a'], ['b']])
  assert.deepEqual(log.reasons, [StopReason.Stopped, StopReason.Found])

  const early = new Scanner(fake)
  const heard = listen(early)
  early.addEventListener(EventType.Frame, () => early.stop())
  early.start({ codes: [code('a')] })
  await heard.stopped
  await after(5)
  assert.deepEqual(heard.detected, [])
})

test('failures arrive as an error and then a stop', async () => {
  const broken = new ReadableStream({ start: (controller) => controller.error(new Error('camera gone')) })
  for (const [source, expected] of [[broken, /camera gone/], [{}, /expected an image/], [null, /expected an image/]]) {
    const scanner = new Scanner(detector)
    const log = listen(scanner)
    scanner.addEventListener(EventType.Error, () => scanner.stop())
    scanner.start(source)
    assert.equal(await log.stopped, StopReason.Error)
    await after(5)
    assert.equal(log.errors.length, 1)
    assert.match(log.errors[0].message, expected)
    assert.equal(log.reasons.length, 1)
  }
})

test('invalid options are refused at once', () => {
  for (const options of [
    { formats: ['nope'] }, { mode: 'nope' }, { maxFps: 0 }, { maxFps: NaN }, { maxSize: 0 }, { repeatAfter: -1 },
    { timeout: 0 }, { timeout: Infinity }, { region: { x: 1, y: 0, width: 1, height: 1 } },
  ]) assert.throws(() => new Scanner(fake, options), (e) => e instanceof TypeError || e instanceof RangeError, JSON.stringify(options))
})
