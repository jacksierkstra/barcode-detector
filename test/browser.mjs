// Runs every browser-only source in headless Chromium, with a barcode video as its camera:
// `node test/browser.mjs`. Set CHROMIUM to use another binary.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fixtures, render } from './render.mjs'

const qr = fixtures.find((f) => f.format === 'qr_code' && f.text.startsWith('https'))
const { data } = render(qr, { width: 640, height: 480, scale: 8, angle: 8 })
const dir = mkdtempSync(join(tmpdir(), 'barcode-'))
const chroma = Buffer.alloc((640 * 480) / 2, 128)
writeFileSync(join(dir, 'camera.y4m'), Buffer.concat([Buffer.from('YUV4MPEG2 W640 H480 F30:1 Ip A1:1 C420jpeg\n'), ...Array.from({ length: 10 }, () => [Buffer.from('FRAME\n'), data, chroma]).flat()]))

async function page(luma, want) {
  const { createDetector, EventType, ScanMode, Scanner, StopReason } = await import('/dist/index.js')
  const rgba = new ImageData(640, 480)
  luma.forEach((v, i) => rgba.data.set([v, v, v, 255], i * 4))
  const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 })
  canvas.getContext('2d').putImageData(rgba, 0, 0)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve))
  const img = Object.assign(new Image(), { src: URL.createObjectURL(blob) })
  await img.decode()
  const bitmap = await createImageBitmap(blob)
  const i420 = new Uint8Array((640 * 480 * 3) / 2).fill(128)
  i420.set(luma)
  const results = { 'page stays visible': 'ok' }
  document.addEventListener('visibilitychange', () => (results['page stays visible'] = `became ${document.visibilityState}`))
  const check = async (name, run) => {
    try {
      results[name] = (await Promise.race([run(), new Promise((_, no) => setTimeout(no, 8000, new Error('timed out')))])) ?? 'ok'
    } catch (error) {
      results[name] = String(error)
    }
  }
  const expect = (codes) => {
    if (codes.length !== 1 || codes[0].text !== want) throw new Error(`got ${JSON.stringify(codes)}`)
    return codes[0].cornerPoints
  }
  const camera = async (use) => {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } })
    try { return await use(stream) } finally { stream.getTracks().forEach((t) => t.stop()) }
  }
  const playing = (use) => camera(async (srcObject) => {
    const video = Object.assign(document.createElement('video'), { muted: true, srcObject })
    await video.play()
    return use(video)
  })
  /** Runs a scanner to its end. `until` may stop it. */
  const scan = (detector, source, options, until = () => {}) => new Promise((resolve, reject) => {
    const scanner = new Scanner(detector, options)
    const seen = { detected: [], frames: 0, reason: undefined }
    scanner.addEventListener(EventType.Detect, ({ barcodes }) => seen.detected.push(barcodes))
    scanner.addEventListener(EventType.Frame, () => { seen.frames++; until(scanner, seen) })
    scanner.addEventListener(EventType.Error, ({ error }) => reject(error))
    scanner.addEventListener(EventType.Stop, ({ reason }) => resolve({ ...seen, reason }))
    scanner.start(source)
  })
  const single = async (detector, source) => {
    const { detected, reason } = await scan(detector, source, { mode: ScanMode.Single })
    if (reason !== StopReason.Found || detected.length !== 1) throw new Error(`stopped: ${reason}, ${detected.length} events`)
    expect(detected[0])
  }

  for (const worker of [false, true]) {
    const on = (name) => `${name}${worker ? ' (worker)' : ''}`
    const detector = await createDetector({ worker })
    const frame = (...args) => async () => {
      const f = new VideoFrame(...args)
      try {
        expect(await detector.detect(f))
        expect(await detector.detect(f)) // The caller's frame stays open.
      } finally { f.close() }
    }
    const twice = (source) => async () => { expect(await detector.detect(source)); expect(await detector.detect(source)) }
    await check(on('ImageData'), twice(rgba))
    await check(on('raw pixels'), twice({ data: luma, width: 640, height: 480 }))
    await check(on('canvas'), twice(canvas))
    await check(on('Blob'), twice(blob))
    await check(on('img'), twice(img))
    await check(on('ImageBitmap'), twice(bitmap))
    await check(on('VideoFrame RGB'), frame(canvas, { timestamp: 0 }))
    await check(on('VideoFrame I420'), frame(i420, { format: 'I420', codedWidth: 640, codedHeight: 480, timestamp: 0 }))
    await check(on('region and maxSize'), async () => {
      const region = { x: 0.1, y: 0.05, width: 0.85, height: 0.9 }
      for (const source of [rgba, canvas, blob]) {
        const whole = expect(await detector.detect(source))
        const part = expect(await detector.detect(source, { region, maxSize: 300 }))
        const off = Math.max(...whole.map((p, i) => Math.hypot(p.x - part[i].x, p.y - part[i].y)))
        if (off > 5) throw new Error(`corners are ${off} px off`)
      }
    })
    await check(on('single: camera'), () => camera((stream) => single(detector, stream)))
    await check(on('single: video'), () => playing((video) => single(detector, video)))
    await check(on('single: paused video'), () => playing((video) => { video.pause(); return single(detector, video) }))
    await check(on('single: VideoFrames'), () => camera((stream) => single(detector, new MediaStreamTrackProcessor({ track: stream.getVideoTracks()[0] }).readable)))
    await check(on('continuous: camera'), () => camera(async (stream) => {
      const start = performance.now()
      const { detected, reason } = await scan(detector, stream, { maxFps: 10 }, (scanner, { frames }) => frames === 10 && scanner.stop())
      if (detected.length !== 1 || reason !== StopReason.Stopped) throw new Error(`${detected.length} events, stopped: ${reason}`)
      expect(detected[0])
      if (performance.now() - start < 850) throw new Error('faster than maxFps')
      if (!stream.active) throw new Error('the camera was stopped')
    }))
    await check(on('camera that ends'), () => camera(async (stream) => {
      const { reason } = await scan(detector, stream, {}, (_, { frames }) => frames === 2 && stream.getTracks().forEach((t) => t.stop()))
      if (reason !== StopReason.Ended) throw new Error(`stopped: ${reason}`)
    }))
    await check(on('errors arrive'), async () => {
      const failure = await detector.detect(rgba, { formats: ['nope'] }).catch((error) => error)
      if (!(failure instanceof TypeError)) throw new Error(`got ${failure}`)
    })
    await check(on('close'), async () => {
      const pending = detector.detect(rgba).then(() => 'finished', () => 'rejected')
      detector.close()
      if ((await pending) !== 'rejected') throw new Error('a pending call finished')
      const later = await detector.detect(rgba).catch((error) => error)
      if (!/closed/.test(later.message)) throw new Error(`got ${later}`)
    })
  }
  await fetch('/done', { method: 'POST', body: JSON.stringify(results) })
}

const types = { js: 'text/javascript', wasm: 'application/wasm' }
let finish
const finished = new Promise((resolve) => (finish = resolve))
const server = createServer(async (request, response) => {
  if (request.url === '/done') {
    let body = ''
    for await (const chunk of request) body += chunk
    response.end()
    return finish(JSON.parse(body))
  }
  const [, extension] = /^\/dist\/[\w-]+\.(js|wasm)$/.exec(request.url) ?? []
  const file = new URL(`..${request.url}`, import.meta.url)
  if (extension && existsSync(file)) return response.setHeader('content-type', types[extension]).end(readFileSync(file))
  if (request.url === '/luma') return response.end(data)
  if (request.url !== '/') return response.writeHead(404).end()
  response.setHeader('content-type', 'text/html')
  response.end(`<script type="module">(${page})(new Uint8Array(await (await fetch('/luma')).arrayBuffer()), ${JSON.stringify(qr.text)})</script>`)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
// A new profile opens its own things after a few seconds. That hides the page, and hidden pages get no video frames.
const browser = spawn(process.env.CHROMIUM ?? 'chromium', ['--headless=new', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--disable-component-update', '--disable-default-apps', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${join(dir, 'camera.y4m')}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' })
const results = await Promise.race([finished, new Promise((resolve) => setTimeout(resolve, 45000, { browser: 'no answer within 45 s' }).unref())])
const gone = new Promise((resolve) => browser.once('exit', resolve))
browser.kill()
await gone
server.close()
rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
for (const [name, result] of Object.entries(results)) console.log(name.padEnd(32), result)
process.exitCode = Object.values(results).every((r) => r === 'ok') ? 0 : 1
