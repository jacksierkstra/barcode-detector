---
id: BD-004
title: Read three-byte ECI numbers in Data Matrix correctly
area: src
priority: P3
status: done
depends_on: [BD-003]
required_context: [src/AGENTS.md, src/datamatrix.blood, src/decode_tests.blood]
optional_context: []
estimate: S
---

## Context

An ECI number says which character set the data uses. In Data Matrix it follows codeword 241 and takes one
to three codewords. The decoder computes the three-codeword form (first codeword 192 or higher) with the
formula for two, and ignores the third. So 241, 192, 2, 1 gives 16384 instead of 16637. The smallest
value, 16383, comes out right by coincidence.

The effect is small: `index.js` only maps low ECI numbers to a character set, so today the text does not
change. The number in the output record of `bd_detect` is wrong.

It follows BD-003, which moves ECI reading into its own function.

## Must Follow

- With codewords `a`, `b`, `c` after 241 and `a` from 192 to 207, the number is
  `(a - 192) * 64516 + 16383 + (b - 1) * 254 + (c - 1)`.
- Write the failing test first.

## Do Not

- Change the results for one- and two-codeword numbers.

## Deliver

- The corrected ECI reading in `src/datamatrix.blood`.
- A test in `src/decode_tests.blood` with the values below. They are the codewords `zint` 2.16 writes.

| ECI number | Codewords after 241 |
|---|---|
| 126 | 127 |
| 127 | 128, 1 |
| 16382 | 191, 254 |
| 16383 | 192, 1, 1 |
| 16637 | 192, 2, 1 |
| 20000 | 192, 15, 62 |
| 811799 | 204, 84, 143 |
| 999999 | 207, 63, 129 |

## Acceptance Criteria

- `dm_text` returns the ECI number of every row in the table, each followed by at least one data codeword.
- `dm_text` returns `.None` when the data ends inside an ECI number, when the first codeword is above 207,
  and when `b` or `c` of a three-codeword number is outside 1 to 254.

## Out of Scope

- Mapping more ECI numbers to character sets in `index.js`.
- ECI numbers in QR codes.

## Risks

- `b - 1` and `c - 1` underflow on a damaged symbol, and that traps and kills the wasm instance. Check the
  range first.

## Dependencies

BD-003

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm`

## Decision/Outcome

- `dm_eci` in `src/datamatrix.blood` reads the third codeword and uses the formula above. It returns `.None`
  for a first codeword above 207, a second or third outside 1 to 254, and data that ends early.
- A refused ECI number refuses the whole symbol: `dm_text` returns `.None`. Before, such a symbol gave text with
  a wrong number.
- The new test failed on the old code. It covers the three-codeword rows and the refusals; the rows for 126, 127
  and 16382 were already in the test for one and two bytes.
- Left out: one- and two-codeword numbers get no range check, because their results must not change. A second
  codeword of 0 or 255, or a first of 0, is still accepted there.
