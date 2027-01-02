// Builds the demo page into site/, from dist/: `npm run build:demo`, after `npm run build`.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { CARDS } from '../demo/chart.ts'
import { fixtures } from '../test/render.mjs'

const root = new URL('../', import.meta.url)
const at = (path) => fileURLToPath(new URL(path, root))
if (!existsSync(at('dist/barcode.wasm')) || !existsSync(at('dist/index.js'))) throw new Error('dist/ is missing or incomplete: run `npm run build` first')

rmSync(at('site'), { recursive: true, force: true })
execFileSync(process.execPath, [at('node_modules/typescript/bin/tsc'), '-p', at('demo')], { stdio: 'inherit' })
for (const file of ['index.html', 'benchmark.html', 'scan.html', 'frames.html', 'style.css']) cpSync(at(`demo/${file}`), at(`site/${file}`))
// The worker and the wasm file have to stay next to index.js.
cpSync(at('dist'), at('site/lib'), { recursive: true, filter: (path) => !path.endsWith('.d.ts') })

const picks = [
  ['ean_13', '4006381333931'], ['ean_8', '96385074'], ['upc_a', '036000291452'],
  ['code_128', 'Hello, World!'], ['code_128', '00387123450000000012'], ['code_39', '123456789'], ['itf', '1234567895'], ['codabar', 'A123456789B'], ['code_93', 'Code 93'], ['code_11', '1234567'],
  ['qr_code', 'https://jacksierkstra.github.io/barcode-detector/'],
  ['data_matrix', 'Hello'], ['data_matrix', '010950110153000310ABC123\x1d17251231'],
]
const pick = ([format, text]) => {
  const symbol = fixtures.find((f) => f.format === format && f.text === text)
  if (!symbol) throw new Error(`no ${format} fixture says ${text}`)
  return { format, text, gs1: symbol.gs1, rows: symbol.rows }
}
const benchmark = {
  version: JSON.parse(readFileSync(at('package.json'), 'utf8')).version,
  commit: process.env.GITHUB_SHA ?? 'local',
  cards: CARDS.map(({ format, text }) => pick([format, text])),
  phonePage: pick(['qr_code', 'https://jacksierkstra.github.io/barcode-detector/scan.html']),
}
/** Gzipped size of all files of a kind together, as in a bundle. */
const gzipped = (extension) => gzipSync(Buffer.concat(readdirSync(at('dist')).filter((file) => file.endsWith(extension)).map((file) => readFileSync(at(`dist/${file}`)))), { level: 9 }).length
writeFileSync(at('site/data.json'), JSON.stringify({ sizes: { wasm: gzipped('.wasm'), js: gzipped('.js') }, symbols: picks.map(pick), benchmark }))
