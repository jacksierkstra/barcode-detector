// One whole benchmark run in headless Chromium: the computer's page in a frame, and its chart as what the phone's camera
// sees, moving closer and further away. `npm run build:demo && node test/benchmark-browser.mjs`.
import { BASE, report, runInChromium, serveSite } from './chromium.mjs'

async function visit() {
  const results = {}
  const problems = []
  addEventListener('error', (event) => problems.push(event.message))
  addEventListener('unhandledrejection', ({ reason }) => problems.push(String(reason)))
  const $ = (selector, page = document) => page.querySelector(selector)
  const until = async (what, seconds, test) => {
    const end = performance.now() + seconds * 1000
    while (!test()) {
      if (performance.now() > end) throw new Error(`waited in vain for ${what}; status: ${$('#status').textContent}`)
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  }
  const check = async (name, run) => {
    // Every check builds on the one before.
    if (Object.values(results).some((result) => result !== 'ok')) return
    try { await run(); results[name] = 'ok' } catch (failure) { results[name] = String(failure) }
  }
  const frame = Object.assign(document.createElement('iframe'), { src: './benchmark.html', width: 1100, height: 1200 })
  document.body.prepend(frame)
  const computer = () => frame.contentDocument

  const { CARDS, CHART } = await import('./chart.js')
  /** The camera hides the codes that are smaller than this, in its pixels per module, so these are the sizes to find. */
  const LIMITS = { '1D': 2.1, 'QR Code': 2.5, 'Data Matrix': 2.8 }

  await check('the computer shows the chart', async () => {
    await until('its button', 10, () => $('#only', computer())?.disabled === false)
    const { width } = $('#chart', computer()).getBoundingClientRect()
    if (!Number.isInteger((width * devicePixelRatio) / CHART.width)) throw new Error(`${width} wide`)
    $('#only', computer()).click()
    if ($('#phone', computer()).checkVisibility()) throw new Error('the code for the phone is still there')
  })
  await check('a run that ends by itself', async () => {
    const camera = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 })
    const context = camera.getContext('2d')
    const draw = () => {
      const time = performance.now() / 1000
      const zoom = 0.85 + 0.25 * Math.sin(time)
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.fillStyle = '#555'
      context.fillRect(0, 0, camera.width, camera.height)
      context.setTransform(zoom, 0, 0, zoom, 540 - (CHART.width / 2) * zoom + 4 * Math.sin(3 * time), 600)
      context.drawImage($('#chart', computer()), 0, 0)
      context.fillStyle = '#fff'
      for (const { role, scale, x, y, width, height } of CARDS) if (scale * zoom < LIMITS[role]) context.fillRect(x, y, width, height)
    }
    draw()
    setInterval(draw, 30)
    navigator.mediaDevices.getUserMedia = async () => camera.captureStream(30)
    await until('the phone', 10, () => !$('#start').disabled)
    $('#start').click()
    await until('the results', 70, () => !$('#results-panel').hidden)
  })
  await check('the real sizes were found', () => {
    const lines = [...document.querySelectorAll('#summary li')].map((line) => line.textContent)
    const isRight = ([kind, size]) => lines.some((line) => line.startsWith(`${kind}: `) && Math.abs(parseFloat(line.slice(kind.length + 2)) / size - 1) < 0.05)
    if (lines.length !== 3 || !Object.entries(LIMITS).every(isRight)) throw new Error(JSON.stringify(lines))
  })
  await check('the hard codes were read', () => {
    const rows = [...document.querySelectorAll('#readings tr')].map((row) => [...row.children].map((cell) => cell.textContent))
    const hard = rows.filter(([label]) => /faint|turned/.test(label))
    if (hard.length !== 2 || hard.some(([, , read]) => !(parseFloat(read) > 0))) throw new Error(JSON.stringify(rows))
  })
  await check('the issue is filled in', () => {
    const url = new URL($('#issue').href)
    if (!url.href.startsWith('https://github.com/jacksierkstra/barcode-detector/issues/new?')) throw new Error(url.href)
    if (url.searchParams.get('body') !== $('#issue-text').textContent) throw new Error('another text than the page shows')
  })
  await check('the ways to get frames were compared', () => {
    const lines = $('#issue-text').textContent.split('BD-020:')[1].trim().split('\n')
    const starts = ['camera', 'frame', 'picture', 'video frame', 'stream']
    if (lines.length !== starts.length || !starts.every((name, i) => lines[i].startsWith(`- ${name}: `) && !/NaN|Error/.test(lines[i]))) throw new Error(lines.join('\n'))
  })
  await check('no errors', () => { if (problems.length) throw new Error(problems.join('; ')) })
  await fetch('/done', { method: 'POST', body: JSON.stringify(results) })
}

report(await runInChromium(serveSite('scan.html', `(${visit})()`), `${BASE}scan.html`, 105))
