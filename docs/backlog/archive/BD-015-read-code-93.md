---
id: BD-015
title: Read Code 93
area: src
priority: P2
status: done
depends_on: [BD-011]
required_context: [src/AGENTS.md, docs/adr/0003-formats-without-a-checksum.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

The recording shows "Nationwide Barcode" in Code 93. Each character is nine modules wide, as in Code 128 a fixed total, and
two check characters (modulo 47) are mandatory. Lower case letters are pairs of a shift and a letter.

## Must Follow

- `touches_harness` is set for the fixtures and the encoder in `test/misread.test.mjs`. Only add there: no existing
  condition, limit or fixture may get weaker.
- Call the decoder from `read_at` in `src/linear.blood`. Leave `DEFAULT_FORMATS` as it is.
- Verify both check characters, and leave them out of the text. The rule of two agreeing lines is enough.
- Decode the shift pairs to full ASCII. Unlike in Code 39, they are separate characters, so there is no doubt.

## Do Not

- Scan it when `formats` is left out.

## Deliver

- A decoder in its own file in `src/`, with id 9 in `src/root.blood` and `lib/wasm.ts`, and `BarcodeFormat.Code93`.
- Fixtures from zint through `test/fixtures/generate.mjs`, and an encoder in `test/misread.test.mjs`.
- The format in the README, the demo and its list of what is not read.

## Acceptance Criteria

- Every fixture is read under the distortions that Code 128 handles, including one with lower case letters.
- "Nationwide Barcode" is read from a frame of the recording, cropped to the symbol. If the frame is too coarse, the outcome says so and shows that zbar fails too.
- `test/misread.test.mjs` reports no wrong text.
- The README has the new module size, and the outcome has the bench figures for this format.

## Out of Scope

- Joining codes that are split over several symbols.

## Risks

- The symbol in the recording is dense and may be too coarse to read, like the Code 128 in BD-017.

## Dependencies

BD-011.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

- `src/code93.blood` decodes, as id 9. Both check characters are verified and left out; two agreeing lines are enough, so it
  is not in `UNCHECKED`. All shift pairs of full ASCII are decoded; a pair that means nothing rejects the symbol.
- The matcher of Code 128 moved to `src/util.blood` as `closest`, with the number of modules as a parameter, because both
  formats have six widths per character and decoders may not use each other. `total` replaces the loops that added up runs
  in the other 1D decoders. Results for the older formats are the same as the old module's, corners included, on 1,152
  detections, half of them with Code 93 requested.
- All five fixtures, two with lower case, are read under the distortions that Code 128 handles.
- `test/misread.test.mjs` reports no wrong text, nor did 168,000 more random blurred Code 93 symbols with other seeds.
- **The recording is not read: it is too coarse.** "Nationwide Barcode" takes 334 modules, because 15 of its letters are shift
  pairs. It is at most about 590 pixels wide, so a module is under 1.8 pixels. All 285 decoded frames from 27 s on, cropped to the
  camera picture at 1, 2 and 3 times the size, and 1,264 strips of 700x120 from 29.7 to 31 s gave nothing, in this library
  or in zbar 0.23.95. Both read the same text from a clean zint symbol. A rendered one is read here at 1.5 pixels per
  module when sharp, but at 1.77 not with a blur of one pixel; at 2.5 it is. So there is no test with a crop.
- Bench, milliseconds per 1280x720 frame with only this format: blank 1.58, clutter 2.30, a label 3.66. The four older 1D
  formats in `DEFAULT_FORMATS` together take 1.61, 2.41 and 2.32 on the same frames.
- The module went from 73,538 to 74,977 bytes (gzip 34,995 to 35,628).
