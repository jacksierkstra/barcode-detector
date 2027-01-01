---
id: BD-014
title: Read Codabar
area: src
priority: P2
status: done
depends_on: [BD-011, BD-012]
required_context: [src/AGENTS.md, docs/adr/0003-formats-without-a-checksum.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

Codabar is used by libraries, blood banks and parcel services. The recording shows "A123456789B", and zbar reads it from the
video frames. Each character has seven elements, and the code starts and ends with a letter from A to D. It has no standard
check digit.

## Must Follow

- `touches_harness` is set for the fixtures and the encoder in `test/misread.test.mjs`. Only add there: no existing
  condition, limit or fixture may get weaker.
- Call the decoder from `read_at` in `src/linear.blood`. Leave `DEFAULT_FORMATS` as it is.
- Needs the extra proof of ADR-0003.
- Report the start and stop letters as part of the text, as zbar does: some users give them a meaning.
- Read at least three characters between the letters.

## Do Not

- Scan it when `formats` is left out.

## Deliver

- A decoder in its own file in `src/`, with id 8 in `src/root.blood` and `lib/wasm.ts`, and `BarcodeFormat.Codabar`.
- Fixtures from zint through `test/fixtures/generate.mjs`, and an encoder in `test/misread.test.mjs`.
- The format in the README, the demo and its list of what is not read.

## Acceptance Criteria

- Every fixture is read under the distortions that Code 128 handles.
- "A123456789B" is read from a frame of the recording, cropped to the symbol.
- `test/misread.test.mjs` reports no wrong text.
- The README has the new module size, and the outcome has the bench figures for this format.

## Out of Scope

- Checking the check digits that single industries define.

## Risks

- Printers use different widths for the same character, so a strict ratio misses real labels.

## Dependencies

BD-011, and BD-012 for the extra proof.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

- `src/codabar.blood` decodes, as id 8. Bars are compared only with bars and spaces only with spaces, by the largest step in
  width, so there is no fixed ratio. Blur can make the steps for one and for three wide bars look alike; the spaces
  then decide, because only characters with three wide bars have no wide space.
- The extra proof is that of Code 39: `UNCHECKED`, three lines, full quiet zones inside the picture, three characters between
  the letters. The quiet zone is ten modules, but the decoder accepts 9 at a ratio of 3:1 and 7 at 2:1.
- It does not need the unbroken reads of Interleaved 2 of 5. A search over all pairs of neighbouring characters found no part
  of a symbol that is a symbol itself, read forwards. Read backwards, only a text with a 2 or 6, then three or more `+` or `/`,
  then `:` or `+` has one. 300 random symbols and three of that kind, cut and turned in 36,780 pictures, gave no wrong text.
  `test/api.test.mjs` does the same with the fixtures.
- `test/misread.test.mjs` reports no wrong text, nor did 105,000 more random blurred codes with other seeds.
- The recording: "A123456789B" is read in 39 of 110 whole frames between 4 and 26 s; none gave another Codabar text. One crop
  is a test in `test/api.test.mjs`.
- **Gap:** the phone conditions in `test/decode.test.mjs` (grain, out of focus) pick formats by a pattern that does not match
  `codabar`. This brief allows additions only to the fixtures and the encoder, so that file is unchanged. A scratch copy with
  `codabar` in the pattern passes. The 18 distortions do cover Codabar.
- Industry check digits stay in the text, unchecked. The other names of the letters (T, N, `*`, E) are reported as A to D.
- The older formats give the same results as the old module, corners included, on 1,092 test pictures, also with Codabar
  requested.
- Bench, milliseconds per 1280x720 frame with only this format: blank 1.57, clutter 2.22, a label 2.34. All four older 1D
  formats take 1.60, 2.42 and 2.56 on the same frames.
- The module went from 71,621 to 73,538 bytes (gzip 34,374 to 34,996).
