---
id: BD-016
title: Read Code 11
area: src
priority: P3
status: done
depends_on: [BD-011, BD-012]
required_context: [src/AGENTS.md, docs/adr/0003-formats-without-a-checksum.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

Code 11 is used in telecommunications. The recording shows "1234567" as its text. It holds digits and dashes, with one or two
check digits (modulo 11) that some users leave out. Characters differ in width, and nothing in the symbol tells how many
check digits there are.

## Must Follow

- `touches_harness` is set for the fixtures and the encoder in `test/misread.test.mjs`. Only add there: no existing
  condition, limit or fixture may get weaker.
- Call the decoder from `read_at` in `src/linear.blood`. Leave `DEFAULT_FORMATS` as it is.
- If both check digits are right, two agreeing lines are enough. Otherwise it needs the extra proof of ADR-0003: one right check digit is chance in one code out of eleven.
- Report the text as encoded, with any check digits. The same code must not change length because a digit matches by chance.
- Read at least four characters.

## Do Not

- Scan it when `formats` is left out.

## Deliver

- A decoder in its own file in `src/`, with id 10 in `src/root.blood` and `lib/wasm.ts`, and `BarcodeFormat.Code11`.
- Fixtures from zint through `test/fixtures/generate.mjs`, and an encoder in `test/misread.test.mjs`.
- The format in the README, the demo and its list of what is not read.

## Acceptance Criteria

- Fixtures with no, one and two check digits are read under the distortions that Code 128 handles.
- The symbol in the recording is read from a frame cropped to it; its text starts with "1234567".
- `test/misread.test.mjs` reports no wrong text.
- The README has the new module size, and the outcome has the bench figures for this format.

## Out of Scope

- An option to remove check digits.

## Risks

- zbar does not read Code 11, so only zint and the printed text confirm the results.

## Dependencies

BD-011, and BD-012 for the extra proof.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

- `src/code11.blood` decodes, as id 10. Bars are compared only with bars and spaces only with spaces. The width of the whole
  character must also fit its number of wide runs: without that, blur turned a 0 into a 7 in five of 168,000 random codes.
- `proven` in `src/linear.blood` accepts two lines when `code11_checked` finds both check digits right. Otherwise the code needs
  the extra proof. Full quiet zones inside the picture are asked for in both cases, as the decoder runs before that is known.
- Code 11 also needs the unbroken reads of Interleaved 2 of 5 (`PARTIAL`, `Track.follow`): a 6 read backwards is a start, and
  so are the last bar of any character and a 3 after it. Without that rule a slanted 7359953 was read as "4--4"; that picture is
  a test in `test/api.test.mjs`. Such a label must be about three modules high.
- **Known limit:** the brief lets two right check digits replace that rule, and by chance one part in 121 has them. So
  a slanted 386093860938 can be read as "2709". 6 of 4,200 pictures made to provoke this were misread, and none of 302,000 with random
  digits or repeated patterns at random angles. Asking for unbroken reads there too would close it, at the cost of very low
  labels. The README tells callers to check the length.
- Fixtures: two without check digits, one with one, three with two. zint computes the check digits itself, so they confirm
  the text. All are read under the distortions that Code 128 handles, grain and defocus included.
- `test/misread.test.mjs` reports no wrong text, nor did 168,000 more random blurred codes with other seeds. That run also showed
  older misreads at a blur of 0.55 and 0.6 with other seeds: one of 33,600 Code 93 symbols (as Codabar) and two of 33,600
  Code 128 symbols. They have no brief yet.
- The recording: "1234567" is read, without check digits. Crops of the symbol read in each of 116 frames in a row from 22.7 to
  26.5 s. One is a test. The page leaves only about 6.5 modules of white on the left, under the ten that are asked for, so some
  crops read on fewer lines or report the label more than once.
- The older formats give the same results as the old module, corners included, on 1,008 test pictures. The weighted sum for check
  characters moved from `src/code93.blood` to `src/util.blood`.
- Bench, milliseconds per 1280x720 frame with only this format: blank 1.57, clutter 2.20, a label 2.31. The four older 1D
  formats in `DEFAULT_FORMATS` together take 1.61, 2.42 and 2.48 on the same frames.
- The module went from 74,977 to 76,831 bytes (gzip 35,628 to 36,454 with `gzip -9`).
