// Random codes, blurred until they no longer read: a blurred code may be missed, never misread.
// To cover another 1D format, add an encoder to `encoders`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BarcodeFormat, createDetector } from '../dist/index.js'
import { random } from '../demo/symbol.ts'

/** Widths of bars and spaces in turn, per digit. */
const EAN = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112']
/** Which of the six left digits are mirrored, per first digit; the first in the highest bit. */
const EAN_MIRRORED = [0, 11, 13, 14, 19, 25, 28, 21, 22, 26]

/** Widths of bars and spaces in turn, per character. */
const CODE_128 = '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232233111'.match(/\d{6}/g)
/** Which of the nine bars and spaces of a character are wide, the first in the highest bit. */
const CODE_39 = {
  0: 0x034, 1: 0x121, 2: 0x061, 3: 0x160, 4: 0x031, 5: 0x130, 6: 0x070, 7: 0x025, 8: 0x124, 9: 0x064, A: 0x109,
  B: 0x049, C: 0x148, D: 0x019, E: 0x118, F: 0x058, G: 0x00d, H: 0x10c, I: 0x04c, J: 0x01c, K: 0x103, L: 0x043,
  M: 0x142, N: 0x013, O: 0x112, P: 0x052, Q: 0x007, R: 0x106, S: 0x046, T: 0x016, U: 0x181, V: 0x0c1, W: 0x1c0,
  X: 0x091, Y: 0x190, Z: 0x0d0, '-': 0x085, '.': 0x184, ' ': 0x0c4, $: 0x0a8, '/': 0x0a2, '+': 0x08a, '%': 0x02a,
}

/** Widths of the five bars or spaces of a digit: 2 is wide. */
const ITF = ['11221', '21112', '12112', '22111', '11212', '21211', '12211', '11122', '21121', '12121']

/** Which of the seven bars and spaces of a character are wide, the first in the highest bit. */
const CODABAR = {
  0: 0x03, 1: 0x06, 2: 0x09, 3: 0x60, 4: 0x12, 5: 0x42, 6: 0x21, 7: 0x24, 8: 0x30, 9: 0x48, '-': 0x0c, $: 0x18,
  ':': 0x45, '/': 0x51, '.': 0x54, '+': 0x15, A: 0x1a, B: 0x29, C: 0x0b, D: 0x0e,
}

/** Six widths per character: values 0-42, four shifts, start and stop. */
const CODE_93 = '131112111213111312111411121113121212121311111114131211141111211113211212211311221112221211231111112113112212112311122112132111111123111222111321121122131121212112212211211122211221221121222111112122112221122121123111121131311112311211321111112131113121211131121221312111311121122211111141'.match(/\d{6}/g)

/** Which of the five bars and spaces of a character are wide, the first in the highest bit; 11 is the start and stop. */
const CODE_11 = [0x01, 0x11, 0x09, 0x18, 0x05, 0x14, 0x0c, 0x03, 0x12, 0x10, 0x04, 0x06]

/** Every 1D format at once: one may be misread as another. */
const FORMATS = Object.values(BarcodeFormat).filter((format) => !['qr_code', 'data_matrix'].includes(format))
const PER_BLUR = 400
/** Blur as the sigma of a Gaussian, in modules. Up to the first `SHARP` of them every code must be read. */
const BLURS = [0.3, 0.4, 0.45, 0.5, 0.55, 0.6, 0.7]
const SHARP = 2
const SCALES = [2, 3, 4.3, 7]
const ROWS = 24

/** Each returns a random text and the widths of its symbol, starting with a bar. */
const encoders = {
  ean_13(int) {
    const digits = [1 + int(9), ...Array.from({ length: 11 }, () => int(10))]
    const sum = digits.reduce((total, digit, i) => total + digit * (i % 2 ? 3 : 1), 0)
    digits.push((10 - (sum % 10)) % 10)
    const left = digits.slice(1, 7).map((d, i) => ((EAN_MIRRORED[digits[0]] >> (5 - i)) & 1 ? [...EAN[d]].reverse().join('') : EAN[d]))
    const right = digits.slice(7).map((d) => EAN[d])
    return { text: digits.join(''), widths: ['111', ...left, '11111', ...right, '111'].join('') }
  },
  code_128(int) {
    const values = Array.from({ length: 5 + int(10) }, () => int(95))
    const check = values.reduce((sum, v, i) => sum + v * (i + 1), 104) % 103
    const widths = [104, ...values, check].map((v) => CODE_128[v]).join('') + '2331112'
    return { text: String.fromCharCode(...values.map((v) => v + 32)), widths }
  },
  code_39(int) {
    const characters = Object.keys(CODE_39)
    const text = Array.from({ length: 3 + int(10) }, () => characters[int(characters.length)]).join('')
    const wide = 2 + int(5) / 4
    const widths = [0x094, ...[...text].map((c) => CODE_39[c]), 0x094].flatMap((bits) => [1, ...Array.from({ length: 9 }, (_, i) => ((bits >> (8 - i)) & 1 ? wide : 1))])
    return { text, widths: widths.slice(1) }
  },
  itf(int) {
    const text = Array.from({ length: 6 + 2 * int(6) }, () => int(10)).join('')
    const wide = 2 + int(5) / 4
    const pairs = text.match(/../g).flatMap(([a, b]) => [...ITF[a]].flatMap((bar, i) => [bar, ITF[b][i]]))
    return { text, widths: [...'1111', ...pairs, ...'211'].map((w) => (w === '2' ? wide : 1)) }
  },
  codabar(int) {
    const letter = () => 'ABCD'[int(4)]
    const text = letter() + Array.from({ length: 3 + int(10) }, () => '0123456789-$:/.+'[int(16)]).join('') + letter()
    const wide = 2 + int(5) / 4
    const widths = [...text].flatMap((c) => [1, ...Array.from({ length: 7 }, (_, i) => ((CODABAR[c] >> (6 - i)) & 1 ? wide : 1))])
    return { text, widths: widths.slice(1) }
  },
  code_93(int) {
    const characters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%abcdefghijklmnopqrstuvwxyz'
    const picks = Array.from({ length: 2 + int(10) }, () => int(characters.length))
    const values = picks.flatMap((v) => (v < 43 ? [v] : [46, v - 33]))
    for (const most of [20, 15]) values.push(values.toReversed().reduce((sum, v, i) => sum + v * ((i % most) + 1), 0) % 47)
    return { text: picks.map((v) => characters[v]).join(''), widths: [47, ...values, 47].map((v) => CODE_93[v]).join('') + '1' }
  },
  code_11(int) {
    const values = Array.from({ length: 4 + int(9) }, () => int(11))
    for (const most of [10, 9].slice(0, int(3))) values.push(values.toReversed().reduce((sum, v, i) => sum + v * ((i % most) + 1), 0) % 11)
    const wide = 2 + int(5) / 4
    const widths = [11, ...values, 11].flatMap((v) => [1, ...Array.from({ length: 5 }, (_, i) => ((CODE_11[v] >> (4 - i)) & 1 ? wide : 1))])
    return { text: values.map((v) => '0123456789-'[v]).join(''), widths: widths.slice(1) }
  },
}

/** The share of a Gaussian below `z` standard deviations (Abramowitz and Stegun 26.2.17). */
function below(z) {
  if (z < 0) return 1 - below(-z)
  const t = 1 / (1 + 0.2316419 * z)
  const tail = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return 1 - (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * tail
}

/** Draws the symbol as a few grainy rows, out of focus, at a random offset within a pixel. Bars are `spread` modules too wide. */
function draw(widths, { scale, blur, rand, spread = 0 }) {
  const edges = [(10 + rand()) * scale]
  for (const w of widths) edges.push(edges.at(-1) + w * scale)
  edges.forEach((edge, i) => (edges[i] = edge + ((i % 2 ? 1 : -1) * spread * scale) / 2))
  const width = Math.ceil(edges.at(-1) + 11 * scale)
  const sigma = Math.max(0.3, blur * scale)
  const line = Array.from({ length: width }, (_, x) => 190 - 130 * edges.reduce((ink, edge, i) => ink + (i % 2 ? -1 : 1) * below((x + 0.5 - edge) / sigma), 0))
  const data = Uint8Array.from({ length: width * ROWS }, (_, i) => Math.round(line[i % width] + (rand() - 0.5) * 20))
  return { data, width, height: ROWS }
}

const detector = await createDetector()
for (const [format, encode] of Object.entries(encoders)) test(`${format} is never misread`, async (t) => {
  const rand = random(77)
  const int = (n) => Math.floor(rand() * n)
  const wrong = []
  for (const [step, blur] of BLURS.entries()) {
    let read = 0
    for (let i = 0; i < PER_BLUR; i++) {
      const { text, widths } = encode(int)
      const codes = await detector.detect(draw(widths, { scale: SCALES[i % SCALES.length], blur, rand }), { formats: FORMATS })
      if (codes.some((c) => c.text === text)) read++
      for (const c of codes) if (c.text !== text) wrong.push(`${text} as ${c.format} ${c.text}`)
    }
    t.diagnostic(`blur ${blur}: ${read}/${PER_BLUR} read`)
    if (step < SHARP) assert.equal(read, PER_BLUR, `blur ${blur}`)
  }
  assert.deepEqual(wrong, [])
})

for (const spread of [-0.35, 0.35]) test(`ean_13 with bars ${spread} modules too wide is read, and never misread`, async (t) => {
  const rand = random(78)
  const int = (n) => Math.floor(rand() * n)
  const wrong = []
  for (const [step, blur] of BLURS.entries()) {
    let read = 0
    for (let i = 0; i < PER_BLUR; i++) {
      const { text, widths } = encoders.ean_13(int)
      const codes = await detector.detect(draw(widths, { scale: SCALES[i % SCALES.length], blur, rand, spread }), { formats: FORMATS })
      if (codes.some((c) => c.text === text)) read++
      for (const c of codes) if (c.text !== text) wrong.push(`${text} as ${c.format} ${c.text}`)
    }
    t.diagnostic(`blur ${blur}: ${read}/${PER_BLUR} read`)
    if (step === 0) assert.ok(read > PER_BLUR * 0.95, `blur ${blur}: ${read}`)
  }
  assert.deepEqual(wrong, [])
})

test('a blurred code that is low in a tall picture is looked at closely, and never misread', async (t) => {
  const rand = random(79)
  const int = (n) => Math.floor(rand() * n)
  const height = 1920, codeHeight = 60, count = 200
  const wrong = []
  let read = 0
  for (let i = 0; i < count; i++) {
    const { text, widths } = encoders.ean_13(int)
    const { data: rows, width } = draw(widths, { scale: 2 + (i % 2), blur: 0.5, rand })
    const data = new Uint8Array(width * height).fill(190)
    // Only a few of the lines that are examined anyway cross the code, wherever it is.
    for (let y = 0, top = 100 + int(1700); y < codeHeight; y++) {
      for (let x = 0; x < width; x++) data[(top + y) * width + x] = rows[(y % ROWS) * width + x]
    }
    const codes = await detector.detect({ data, width, height }, { formats: FORMATS })
    if (codes.some((c) => c.text === text)) read++
    for (const c of codes) if (c.text !== text) wrong.push(`${text} as ${c.format} ${c.text}`)
  }
  t.diagnostic(`${read}/${count} read`)
  assert.ok(read > count * 0.55, `${read} read`)
  assert.deepEqual(wrong, [])
})
