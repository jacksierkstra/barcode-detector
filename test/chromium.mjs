// Runs a page in headless Chromium, with a barcode video as its camera. Set CHROMIUM to use another binary.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { render } from '../demo/symbol.ts'
import { fixtures } from './render.mjs'

export const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', wasm: 'application/wasm' }

const qr = fixtures.find((f) => f.format === 'qr_code' && f.text.startsWith('https'))
/** The 640x480 picture that the camera shows, and what its barcode says. */
export const camera = { luma: render(qr, { width: 640, height: 480, scale: 8, angle: 8 }).data, text: qr.text }

function writeVideo(file) {
  const chroma = Buffer.alloc((640 * 480) / 2, 128)
  writeFileSync(file, Buffer.concat([Buffer.from('YUV4MPEG2 W640 H480 F30:1 Ip A1:1 C420jpeg\n'), ...Array.from({ length: 10 }, () => [Buffer.from('FRAME\n'), camera.luma, chroma]).flat()]))
}

/** Opens `path` on a server that answers with `serve`, and returns the results that the page posts to /done. */
export async function runInChromium(serve, path = '/') {
  const dir = mkdtempSync(join(tmpdir(), 'barcode-'))
  writeVideo(join(dir, 'camera.y4m'))
  let finish
  const finished = new Promise((resolve) => (finish = resolve))
  const server = createServer(async (request, response) => {
    if (request.url !== '/done') return serve(request, response)
    let body = ''
    for await (const chunk of request) body += chunk
    response.end()
    finish(JSON.parse(body))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  // A new profile opens its own things after a few seconds. That hides the page, and hidden pages get no video frames.
  const browser = spawn(process.env.CHROMIUM ?? 'chromium', ['--headless=new', '--window-size=1280,900', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--disable-component-update', '--disable-default-apps', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${join(dir, 'camera.y4m')}`, `http://127.0.0.1:${server.address().port}${path}`], { stdio: 'ignore' })
  const results = await Promise.race([finished, new Promise((resolve) => setTimeout(resolve, 45000, { browser: 'no answer within 45 s' }).unref())])
  const gone = new Promise((resolve) => browser.once('exit', resolve))
  browser.kill()
  await gone
  server.close()
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  return results
}

/** Prints every result; anything but `ok` fails the process. */
export function report(results) {
  for (const [name, result] of Object.entries(results)) console.log(name.padEnd(32), result)
  process.exitCode = Object.values(results).every((r) => r === 'ok') ? 0 : 1
}
