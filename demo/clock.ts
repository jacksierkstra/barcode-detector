// An EAN-13 encoder. Only `test/misread.test.mjs` uses it, which imports it from here.
/** Widths of bars and spaces in turn, per digit. */
const DIGITS = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112']
/** Which of the six left digits are mirrored, per first digit; the first in the highest bit. */
const EVEN = [0, 11, 13, 14, 19, 25, 28, 21, 22, 26]

/** Adds the check digit to twelve digits. The widths are those of bars and spaces in turn, starting with a bar. */
export function ean13(twelve: number[]): { text: string; widths: string } {
  const sum = twelve.reduce((total, digit, i) => total + digit * (i % 2 ? 3 : 1), 0)
  const digits = [...twelve, (10 - (sum % 10)) % 10]
  const left = digits.slice(1, 7).map((d, i) => ((EVEN[digits[0]] >> (5 - i)) & 1 ? [...DIGITS[d]].reverse().join('') : DIGITS[d]))
  const right = digits.slice(7).map((d) => DIGITS[d])
  return { text: digits.join(''), widths: ['111', ...left, '11111', ...right, '111'].join('') }
}
