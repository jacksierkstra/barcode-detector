// One whole benchmark run in headless Chromium: the computer's page in a frame, and its picture as the phone's camera.
// It takes as long as the film, two minutes: `npm run build:demo && node test/benchmark-browser.mjs`.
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
    // The film is long, so nothing goes on after a failure.
    if (Object.values(results).some((result) => result !== 'ok')) return
    try { await run(); results[name] = 'ok' } catch (failure) { results[name] = String(failure) }
  }
  const frame = Object.assign(document.createElement('iframe'), { src: './benchmark.html', width: 1100, height: 1200 })
  document.body.prepend(frame)
  const computer = () => frame.contentDocument

  await check('the computer is ready', () => until('its button', 10, () => $('#start', computer())?.disabled === false))
  await check('the phone sees the clock', async () => {
    const film = $('#film', computer())
    navigator.mediaDevices.getUserMedia = async () => film.captureStream(30)
    // A camera always sends frames, but a canvas only when something is drawn, here a white corner.
    setInterval(() => film.getContext('2d').fillRect(0, 0, 1, 1), 30)
    await until('the phone', 10, () => !$('#start').disabled)
    $('#start').click()
    await until('a good distance', 10, () => /Good distance/.test($('#status').textContent))
  })
  await check('a whole film', async () => {
    $('#start', computer()).click()
    await until('the results', 130, () => !$('#results-panel').hidden)
  })
  await check('every card was read', () => {
    const rows = [...document.querySelectorAll('#times tr')].slice(1).map((row) => [...row.children].map((cell) => cell.textContent))
    if (rows.length !== 21 || rows.some(([, , , rounds]) => rounds !== '3/3')) throw new Error(JSON.stringify(rows))
  })
  await check('the smallest size of every kind was read', () => {
    const lines = [...document.querySelectorAll('#smallest li')].map((line) => line.textContent)
    if (lines.length !== 3 || lines.some((line) => !line.endsWith('the smallest in the film'))) throw new Error(JSON.stringify(lines))
  })
  await check('the issue is filled in', () => {
    const url = new URL($('#issue').href)
    if (!url.href.startsWith('https://github.com/jacksierkstra/barcode-detector/issues/new?')) throw new Error(url.href)
    if (url.searchParams.get('body') !== $('#issue-text').textContent) throw new Error('another text than the page shows')
  })
  await check('no errors', () => { if (problems.length) throw new Error(problems.join('; ')) })
  await fetch('/done', { method: 'POST', body: JSON.stringify(results) })
}

report(await runInChromium(serveSite('scan.html', `(${visit})()`), `${BASE}scan.html`, 180))
