// Decodes every fixture under every distortion, one worker per distortion; slow ones are split up.
// `node test/decode.test.mjs` also prints how long detection took.
import assert from 'node:assert/strict'
import { availableParallelism } from 'node:os'
import { describe, test } from 'node:test'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { createDetector, DEFAULT_FORMATS } from '../dist/index.js'
import { render } from '../demo/symbol.ts'
import { defocus, fixtures, phonePhoto } from './render.mjs'

const conditions = {
  'scale 2': { scale: 2 }, 'scale 3': { scale: 3 }, 'scale 4': { scale: 4 }, 'scale 9.3': { scale: 9.3 },
  'turned 90': { angle: 90 }, 'turned 180': { angle: 180 }, 'turned 270': { angle: 270 }, 'turned 7': { angle: 7 },
  'turned 45': { angle: 45, scale: 5 }, 'turned 200': { angle: 200, scale: 5 },
  'tilted 5%': { tilt: 0.05, scale: 5 }, 'tilted 10%, turned 20': { tilt: 0.1, angle: 20, scale: 6 },
  'noise 20': { noise: 20 }, 'noise 50': { noise: 50, scale: 5 }, 'low contrast': { dark: 110, light: 160 },
  'low contrast and noise': { dark: 90, light: 160, noise: 10 }, blurred: { blur: 2 }, mirrored: { mirror: true },
}

/** What is known not to work; anything else that fails is a regression. */
function beyondReach(f, name) {
  const version = Number(/--vers=(\d+)/.exec(f.label)?.[1] ?? 0)
  // 1D: no straight row or column of pixels crosses the whole symbol.
  if (/^(ean|upc)/.test(f.format)) return name === 'turned 45'
  if (f.format === 'code_128') return ['turned 45', 'turned 200', 'tilted 10%, turned 20', 'noise 50'].includes(name) || (name === 'turned 7' && f.text.length > 50)
  return f.format === 'qr_code' && name === 'tilted 10%, turned 20' && version >= 13
}

/** A format that is only read on request must be read wherever a Code 128 of the same length is. */
const measure = (f) => (DEFAULT_FORMATS.includes(f.format) ? f : { ...f, format: 'code_128' })
const asked = (f) => ({ formats: [...DEFAULT_FORMATS, f.format] })

if (isMainThread) {
  const jobs = Object.entries(conditions).flatMap(([name, { scale = 4 }]) => {
    const parts = Math.ceil((scale * scale) / 25)
    return Array.from({ length: parts }, (_, part) => ({ name, part, parts, scale }))
  }).sort((a, b) => b.scale - a.scale)
  describe('decoding', { concurrency: Math.max(1, Math.floor(availableParallelism() * 0.6)) }, () => {
    for (const { name, part, parts } of jobs) {
      const title = parts > 1 ? `${name} (${part + 1}/${parts})` : name
      test(title, async (t) => {
        const { failures, wrong, read, total, spent } = await new Promise((resolve, reject) => {
          new Worker(new URL(import.meta.url), { workerData: { name, part, parts } }).once('message', resolve).once('error', reject)
        })
        t.diagnostic(`${title}: ${read}/${total} read, ${spent.toFixed(0)} ms detecting`)
        assert.deepEqual(wrong, [], 'misread')
        assert.deepEqual(failures, [], 'not read')
      })
    }
  })
  describe('1D codes as a phone sees them', async () => {
    const detector = await createDetector()
    const linear = fixtures.filter((f) => /^(ean|upc|code|itf)/.test(f.format) && f.text.length < 25)
    const paper = { dark: 60, light: 190 }
    test('a photo of a screen', async () => {
      const codes = await detector.detect(phonePhoto, { formats: ['ean_13', 'ean_8', 'upc_a', 'code_128'] })
      assert.deepEqual(codes.map((c) => c.text).sort(), ['036000291452', '4006381333931', '96385074', 'Hello, World!'])
    })
    const readAll = async (view) => {
      for (const f of linear) assert.deepEqual((await detector.detect(view(f), asked(f))).map((c) => c.text), [f.text], f.label)
    }
    test('grain on wide bars', () => readAll((f) => render(f, { ...paper, scale: 14, noise: 25 })))
    test('out of focus', () => readAll((f) => defocus(render(f, { ...paper, scale: 8, angle: 2, noise: 4 }), 4)))
    test('too far out of focus is never misread', async () => {
      for (const f of linear) for (const radius of [5, 6]) {
        const codes = await detector.detect(defocus(render(f, { ...paper, scale: 8, angle: 2, noise: 4 }), radius), asked(f))
        assert.ok(codes.every((c) => c.text === f.text), `${f.label} as ${codes.map((c) => c.text)}`)
      }
    })
  })
} else {
  const detector = await createDetector()
  const report = { failures: [], wrong: [], read: 0, total: 0, spent: 0 }
  const { name: condition, part, parts } = workerData
  for (const f of fixtures.filter((_, i) => i % parts === part)) {
    report.total++
    const image = render(f, conditions[condition])
    const start = performance.now()
    const codes = await detector.detect(image, asked(f))
    report.spent += performance.now() - start
    const name = `${f.format} ${f.label} ${f.text.slice(0, 20)}`
    if (codes.some((c) => c.format === f.format && c.text === f.text && c.gs1 === f.gs1)) report.read++
    else if (!beyondReach(measure(f), condition)) report.failures.push(name)
    for (const c of codes) if (c.text !== f.text) report.wrong.push(`${name} as ${c.format} ${c.text}`)
  }
  parentPort.postMessage(report)
}
