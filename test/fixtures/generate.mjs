// Regenerates fixtures.json with zint, which prints each symbol as a grid of modules.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { VERSION } from '../../demo/chart.ts'

const ascii = (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(33 + ((i * 7) % 90))).join('')
const digits = (n) => Array.from({ length: n }, (_, i) => (i * 7 + 3) % 10).join('')

const cases = [
  ['ean_13', 'EANX', '4006381333931'], ['ean_13', 'EANX', '9780201379624'], ['ean_13', 'EANX', '8712345678906'],
  ['ean_8', 'EANX', '96385074'], ['ean_8', 'EANX', '73513537'], ['ean_8', 'EANX', '00012348'],
  ['upc_a', 'UPCA', '036000291452'], ['upc_a', 'UPCA', '012345678905'], ['upc_a', 'UPCA', '725272730706'],
  ['code_128', 'CODE128', 'Hello, World!'], ['code_128', 'CODE128', '1234567890'], ['code_128', 'CODE128', 'AB\tcd12345678ef'],
  ['code_128', 'CODE128', 'Größe é'], ['code_128', 'CODE128', ascii(60)],
  ['code_128', 'GS1_128', '[00]387123450000000012'], ['code_128', 'GS1_128', '[01]09501101530003[10]ABC123[17]251231'],
  ['code_39', 'CODE39', '123456789'], ['code_39', 'CODE39', 'A-1'], ['code_39', 'CODE39', '0ABCDEFGHIJKLMN'], ['code_39', 'CODE39', 'OPQRSTUVWXYZ $%'],
  ['code_39', 'CODE39', '+/.-P'],
  ['itf', 'C25INTER', '1234567895'], ['itf', 'C25INTER', '001122'], ['itf', 'C25INTER', '5656565656'], ['itf', 'C25INTER', '34567890123456789012'],
  ['itf', 'ITF14', '09501101530003'], ['itf', 'ITF14', '15400141288763', '--box'],
  ['codabar', 'CODABAR', 'A123456789B'], ['codabar', 'CODABAR', 'C0-$D'], ['codabar', 'CODABAR', 'B98:7/6.5+4A'], ['codabar', 'CODABAR', 'D31117013206375C'],
  ['code_93', 'CODE93', 'CODE 93-$/+%.'], ['code_93', 'CODE93', 'Code 93'], ['code_93', 'CODE93', '0123456789'], ['code_93', 'CODE93', 'a!~\t[?:@'], ['code_93', 'CODE93', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],
  ['code_11', 'CODE11', '1234567', '--vers=2'], ['code_11', 'CODE11', '6012-6933-46', '--vers=2'], ['code_11', 'CODE11', '12345677', '--vers=1'],
  ['code_11', 'CODE11', '123456779'], ['code_11', 'CODE11', '0123456789-06'], ['code_11', 'CODE11', '50-3'],
  ['qr_code', 'QRCODE', '12345678'], ['qr_code', 'QRCODE', 'HELLO WORLD $%*+-./:'], ['qr_code', 'QRCODE', 'https://example.com/?q=barcode'],
  ['qr_code', 'QRCODE', 'https://jacksierkstra.github.io/barcode-detector/'], ['qr_code', 'QRCODE', 'https://jacksierkstra.github.io/barcode-detector/scan.html'],
  ['qr_code', 'QRCODE', 'Größe é'], ['qr_code', 'QRCODE', '日本語テキスト'], ['qr_code', 'QRCODE', 'Ünï – €uro 😀', '--eci=26'],
  ['qr_code', 'QRCODE', '[01]09501101530003[10]AB%123[17]251231', '--gs1'],
  ['data_matrix', 'DATAMATRIX', 'Hello'], ['data_matrix', 'DATAMATRIX', '1234567890'], ['data_matrix', 'DATAMATRIX', 'ALL CAPS C40 TEXT 123'],
  ['data_matrix', 'DATAMATRIX', 'lower case text encodation'], ['data_matrix', 'DATAMATRIX', 'X12*DATA>A1B2C3D4*E5F6'],
  ['data_matrix', 'DATAMATRIX', 'EDIFACT:@UNB+UNOA+1234.:?<'], ['data_matrix', 'DATAMATRIX', 'Größe é üöäßñ'],
  ['data_matrix', 'DATAMATRIX', '[01]09501101530003[10]ABC123[17]251231', '--gs1'],
]
for (let v = 1; v <= 40; v++) for (const ec of [1, 2, 3, 4]) cases.push(['qr_code', 'QRCODE', `v${v} ec${ec} ${ascii(v)}`.slice(0, v < 3 ? 7 : 99), `--vers=${v}`, `--secure=${ec}`])
for (let v = 1; v <= 30; v++) cases.push(['data_matrix', 'DATAMATRIX', v < 25 ? digits(v < 3 ? 5 : v * 4) : digits(6), `--vers=${v}`])
cases.push(['qr_code', 'QRCODE', digits(7000), '--vers=40', '--secure=1'])
// For the benchmark: within a series only the size on the screen may differ, so each has symbols with the same number of modules.
for (const upc of ['614141000036', '042100005264']) cases.push(['upc_a', 'UPCA', upc])
for (const step of [1, 2, 3, 4]) cases.push(['qr_code', 'QRCODE', `benchmark step ${step}`, '--vers=10', '--secure=2'])
for (const step of [1, 2, 3, 4, 5, 6]) cases.push(['data_matrix', 'DATAMATRIX', `benchmark step ${step}`, '--vers=6'])
for (const ref of [1, 2]) cases.push(['qr_code', 'QRCODE', `chart ${VERSION} ref ${ref}`, '--vers=3', '--secure=2'])

/** Bearer bars: a frame four modules thick, twelve from the symbol. The dump leaves them out. */
const framed = (row) => ['F'.repeat(row.length + 8), ...Array(10).fill(`F000${row}000F`), 'F'.repeat(row.length + 8)].flatMap((line) => Array(4).fill(line))
/** 1D symbols repeat (or extend) one row, so the first is enough. */
const rowsOf = (format, rows, options) => (!/^(ean|upc|code|itf|codabar)/.test(format) ? rows : options.includes('--box') ? framed(rows[0]) : [rows[0]])

/** How many check digits at the end of the text zint adds itself. */
const checkDigits = (format, symbology, options) => (symbology === 'CODE11' ? 2 - Number(options[0]?.at(-1) ?? 0) : Number(format === 'ean_8' || symbology === 'ITF14'))

const gs1Text = (text) => text.replace(/\[(\d+)\]/g, (_, ai, at) => (at && /\[10\][^[]*$/.test(text.slice(0, at)) ? '\x1d' : '') + ai)
const fixtures = cases.map(([format, symbology, data, ...options]) => {
  const args = [`--barcode=${symbology}`, ...options, '--dump', `--data=${data.slice(0, data.length - checkDigits(format, symbology, options))}`]
  const out = execFileSync('zint', args, { encoding: 'utf8' }).trim().split('\n')
  // Hex digits, four modules each.
  const rows = out.map((line) => line.replaceAll(' ', ''))
  const gs1 = symbology === 'GS1_128' || options.includes('--gs1')
  return { format, text: gs1 ? gs1Text(data) : data, gs1, label: [symbology, ...options].join(' '), rows: rowsOf(format, rows, options) }
})
writeFileSync(new URL('./fixtures.json', import.meta.url), '[\n' + fixtures.map((f) => JSON.stringify(f)).join(',\n') + '\n]\n')
console.log(`${fixtures.length} fixtures`)
