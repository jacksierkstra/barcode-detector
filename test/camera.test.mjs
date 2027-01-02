import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openCamera, setZoom, zoomRange } from '../dist/index.js'

const ZOOM = { min: 1, max: 8, step: 0.1 }
const BLIND = { focusMode: ['manual'], zoom: ZOOM }
const SHARP = { focusMode: ['manual', 'single-shot', 'continuous'], zoom: ZOOM }

/**
 * A phone with these cameras, the browser's own choice first. Each is its capabilities when open, with `front` or
 * `broken` where that applies. Opening one while another is still open fails, as on some phones.
 */
function phone(t, cameras, { tells = true } = {}) {
  const log = { asked: [], open: [], zooms: [] }
  const streamOf = (id) => {
    const track = {
      getCapabilities: () => cameras[id],
      getSettings: () => ({ deviceId: String(id) }),
      applyConstraints: async (constraints) => void log.zooms.push(constraints),
      stop: () => (log.open = log.open.filter((other) => other !== id)),
    }
    return { id, getTracks: () => [track], getVideoTracks: () => [track] }
  }
  const mediaDevices = {
    async getUserMedia({ video }) {
      const id = Number(video.deviceId?.exact ?? 0)
      log.asked.push(video)
      if (cameras[id].broken || log.open.length) throw new DOMException('in use', 'NotReadableError')
      log.open.push(id)
      return streamOf(id)
    },
    enumerateDevices: async () => [
      { kind: 'audioinput', deviceId: 'microphone' },
      ...cameras.map(({ front }, id) => ({
        kind: 'videoinput',
        deviceId: String(id),
        ...(tells && { getCapabilities: () => ({ facingMode: [front ? 'user' : 'environment'] }) }),
      })),
    ],
  }
  const before = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
  Object.defineProperty(navigator, 'mediaDevices', { value: mediaDevices, configurable: true })
  t.after(() => (before ? Object.defineProperty(navigator, 'mediaDevices', before) : delete navigator.mediaDevices))
  return log
}

for (const [name, cameras, want, asked, options] of [
  ['the first one focuses', [SHARP, SHARP], 0, 1],
  ['only the last one focuses', [BLIND, BLIND, SHARP], 2, 3],
  ['none focuses', [BLIND, BLIND], 0, 3],
  ['the browser does not tell how it focuses', [{}, SHARP], 0, 1],
  ['the browser does not tell where cameras face', [BLIND, SHARP], 0, 1, { tells: false }],
  ['a camera does not open', [BLIND, { ...SHARP, broken: true }, SHARP], 2, 3],
  ['only the front one focuses', [BLIND, { ...SHARP, front: true }], 0, 1],
]) {
  test(`camera: ${name}`, async (t) => {
    const log = phone(t, cameras, options)
    const camera = await openCamera()
    assert.equal(camera.id, want)
    assert.deepEqual(log.open, [want], 'every other camera was stopped')
    assert.equal(log.asked.length, asked)
  })
}

test('camera: every request has the size', async (t) => {
  const log = phone(t, [BLIND, BLIND])
  await openCamera({ width: 1280, height: 720 })
  assert.equal(log.asked[0].facingMode, 'environment')
  for (const { width, height } of log.asked) assert.deepEqual([width, height], [{ ideal: 1280 }, { ideal: 720 }])
})

test('camera: a refusal reaches the caller', async (t) => {
  phone(t, [{ broken: true }, SHARP])
  await assert.rejects(openCamera(), { name: 'NotReadableError' })
})

test('camera: no secure connection', async () => {
  await assert.rejects(openCamera(), /secure connection/)
})

test('zoom stays within the range of the camera', async (t) => {
  const log = phone(t, [SHARP])
  const camera = await openCamera()
  assert.deepEqual(zoomRange(camera), ZOOM)
  for (const [asked, got] of [[2, 2], [20, 8], [0.5, 1]]) assert.equal(await setZoom(camera, asked), got)
  assert.deepEqual(log.zooms, [2, 8, 1].map((zoom) => ({ advanced: [{ zoom }] })))
})

test('a camera that cannot zoom is left alone', async (t) => {
  for (const capabilities of [{}, { focusMode: ['continuous'] }, { zoom: { min: 1, max: 1, step: 0 } }]) {
    const log = phone(t, [capabilities])
    const camera = await openCamera()
    assert.equal(zoomRange(camera), undefined)
    assert.equal(await setZoom(camera, 2), 1)
    assert.deepEqual(log.zooms, [])
  }
})

test('a refused zoom reaches the caller', async (t) => {
  phone(t, [SHARP])
  const camera = await openCamera()
  camera.getVideoTracks()[0].applyConstraints = async () => { throw new DOMException('no', 'OverconstrainedError') }
  await assert.rejects(setZoom(camera, 2), { name: 'OverconstrainedError' })
})
