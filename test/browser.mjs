// Runs every browser-only source in headless Chromium, with a barcode video as its camera:
// `node test/browser.mjs`. Set CHROMIUM to use another binary.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
  const { createDetector } = await import('/index.js')
  const detector = await createDetector()
  const rgba = new ImageData(640, 480)
  luma.forEach((v, i) => rgba.data.set([v, v, v, 255], i * 4))
  const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 })
  canvas.getContext('2d').putImageData(rgba, 0, 0)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve))
  const img = Object.assign(new Image(), { src: URL.createObjectURL(blob) })
  await img.decode()
  const i420 = new Uint8Array((640 * 480 * 3) / 2).fill(128)
  i420.set(luma)
  const results = {}
  const check = async (name, run) => {
    try {
      const codes = await Promise.race([run(), new Promise((_, no) => setTimeout(no, 8000, new Error('timed out')))])
      results[name] = codes.length === 1 && codes[0].text === want ? 'ok' : `got ${JSON.stringify(codes)}`
    } catch (error) {
      results[name] = String(error)
    }
  }
  const frame = (...args) => async () => {
    const f = new VideoFrame(...args)
    try { return await detector.detect(f) } finally { f.close() }
  }
  const first = async (source) => {
    const stop = new AbortController()
    for await (const codes of detector.scan(source, { signal: stop.signal })) { stop.abort(); return codes }
  }
  await check('ImageData', () => detector.detect(rgba))
  await check('canvas', () => detector.detect(canvas))
  await check('Blob', () => detector.detect(blob))
  await check('img', () => detector.detect(img))
  await check('ImageBitmap', async () => detector.detect(await createImageBitmap(blob)))
  await check('VideoFrame RGB', frame(canvas, { timestamp: 0 }))
  await check('VideoFrame I420', frame(i420, { format: 'I420', codedWidth: 640, codedHeight: 480, timestamp: 0 }))
  await check('camera MediaStream', async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } })
    try { return await first(stream) } finally { stream.getTracks().forEach((t) => t.stop()) }
  })
  await check('video element', async () => {
    const video = Object.assign(document.createElement('video'), { muted: true, srcObject: await navigator.mediaDevices.getUserMedia({ video: true }) })
    await video.play()
    return first(video)
  })
  await check('stream of VideoFrames', async () => {
    const [track] = (await navigator.mediaDevices.getUserMedia({ video: true })).getVideoTracks()
    return first(new MediaStreamTrackProcessor({ track }).readable)
  })
  await fetch('/done', { method: 'POST', body: JSON.stringify(results) })
}

const files = { '/index.js': 'text/javascript', '/dist/barcode.wasm': 'application/wasm' }
let finish
const finished = new Promise((resolve) => (finish = resolve))
const server = createServer(async (request, response) => {
  if (request.url === '/done') {
    let body = ''
    for await (const chunk of request) body += chunk
    response.end()
    return finish(JSON.parse(body))
  }
  if (files[request.url]) return response.setHeader('content-type', files[request.url]).end(readFileSync(new URL(`..${request.url}`, import.meta.url)))
  if (request.url === '/luma') return response.end(data)
  if (request.url !== '/') return response.writeHead(404).end()
  response.setHeader('content-type', 'text/html')
  response.end(`<script type="module">(${page})(new Uint8Array(await (await fetch('/luma')).arrayBuffer()), ${JSON.stringify(qr.text)})</script>`)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const browser = spawn(process.env.CHROMIUM ?? 'chromium', ['--headless=new', `--user-data-dir=${dir}`, '--no-first-run', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${join(dir, 'camera.y4m')}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' })
const results = await Promise.race([finished, new Promise((resolve) => setTimeout(resolve, 45000, { browser: 'no answer within 45 s' }).unref())])
const gone = new Promise((resolve) => browser.once('exit', resolve))
browser.kill()
await gone
server.close()
rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
for (const [name, result] of Object.entries(results)) console.log(name.padEnd(24), result)
process.exitCode = Object.values(results).every((r) => r === 'ok') ? 0 : 1
