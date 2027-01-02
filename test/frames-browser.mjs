// The benchmark with generated frames in headless Chromium: `npm run build:demo && node test/frames-browser.mjs`. Two browsers
// each do a whole run, and their pixels have to agree. Prints what was read, to compare before and after a change to the decoder.
import { BASE, report, runInChromium, serveSite } from './chromium.mjs'

/** Ample for a machine that has to draw without a graphics chip. */
const SECONDS = 300

async function visit(seconds) {
  const results = {}
  const problems = []
  addEventListener('error', (event) => problems.push(event.message))
  addEventListener('unhandledrejection', ({ reason }) => problems.push(String(reason)))
  const $ = (selector) => document.querySelector(selector)
  const until = async (what, limit, test) => {
    const end = performance.now() + limit * 1000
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
  const { rowsOf } = await import('./frame-score.js')
  const rows = () => [...document.querySelectorAll('#readings tr')].slice(1).map((row) => [...row.children].map((cell) => cell.textContent))
  await check('a run that ends by itself', async () => {
    await until('the page', 10, () => !$('#start').disabled)
    $('#start').click()
    await until('the results', seconds - 20, () => !$('#start').hidden)
    if ($('#results-panel').hidden) throw new Error($('#status').textContent)
  })
  await check('no misreads', () => {
    const lines = [...document.querySelectorAll('#summary li')].map((line) => line.textContent)
    if (!lines.includes('No misreads')) throw new Error(lines.join('; '))
  })
  await check('conditions go from readable to not', async () => {
    const wrong = []
    for (const [i, cells] of rows().entries()) {
      $(`#readings tr:nth-child(${i + 2}) button`).click()
      const verdicts = [...document.querySelectorAll('#shown figcaption')].map(({ textContent }) => textContent)
      const reads = (step) => verdicts.filter((text) => text.startsWith(`Step ${step},`) && text.endsWith(': read')).length
      const always = cells[1] === 'turned' && /QR|Matrix/.test(cells[0])
      if (verdicts.length !== 12 || reads(1) !== 2 || (reads(6) > 0) !== always) wrong.push(`${cells[0]} ${cells[1]}: ${verdicts.join('; ')}`)
    }
    if (wrong.length || rows().length !== rowsOf([]).length) throw new Error(wrong.join('\n') || `${rows().length} rows`)
  })
  await check('the issue is filled in', () => {
    const url = new URL($('#issue').href)
    if (url.searchParams.get('body') !== $('#issue-text').textContent) throw new Error('another text than the page shows')
  })
  await check('no errors', () => { if (problems.length) throw new Error(problems.join('; ')) })
  const text = $('#issue-text').textContent
  await fetch('/done', { method: 'POST', body: JSON.stringify({ results, text }) })
}

const run = () => runInChromium(serveSite('frames.html', `(${visit})(${SECONDS})`), `${BASE}frames.html`, SECONDS)
const [one, two] = await Promise.all([run(), run()])
console.log(one.text ?? '')
const pixels = ({ text }) => /pixels (\w+)/.exec(text)?.[1]
const same = pixels(one) && pixels(one) === pixels(two) ? 'ok' : `${pixels(one)} and ${pixels(two)}`
report({ ...(one.results ?? one), ...Object.fromEntries(Object.entries(two.results ?? two).map(([name, result]) => [`second: ${name}`, result])), 'both runs have the same pixels': same })
