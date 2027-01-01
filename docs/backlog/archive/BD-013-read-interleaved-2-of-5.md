---
id: BD-013
title: Read Interleaved 2 of 5
area: src
priority: P1
status: done
depends_on: [BD-011, BD-012]
required_context: [src/AGENTS.md, docs/adr/0003-formats-without-a-checksum.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

Interleaved 2 of 5 (and ITF-14, its version for cartons) is common in logistics. The recording shows "1234567895", and zbar
reads it from the video frames. Digits come in pairs: one in the bars, one in the spaces. Its start and stop patterns are so
short that a line across part of the symbol can look like a complete, shorter code.

## Must Follow

- `touches_harness` is set for the fixtures and the encoder in `test/misread.test.mjs`. Only add there: no existing
  condition, limit or fixture may get weaker.
- Call the decoder from `read_at` in `src/linear.blood`. Leave `DEFAULT_FORMATS` as it is.
- Needs the extra proof of ADR-0003. Of all formats, this one misreads most easily.
- Read at least six digits.
- Report all digits. Do not remove a check digit: nothing in the symbol tells whether there is one.

## Do Not

- Scan it when `formats` is left out.

## Deliver

- A decoder in its own file in `src/`, with id 7 in `src/root.blood` and `lib/wasm.ts`, and `BarcodeFormat.Itf`.
- Fixtures from zint through `test/fixtures/generate.mjs`, and an encoder in `test/misread.test.mjs`.
- The format in the README, the demo and its list of what is not read.

## Acceptance Criteria

- Every fixture is read under the distortions that Code 128 handles, including one ITF-14 with bearer bars.
- "1234567895" is read from a frame of the recording, cropped to the symbol.
- A fixture cut off at either end, or crossed at an angle, is never read as a shorter code.
- `test/misread.test.mjs` reports no wrong text.
- The README has the new module size, and the outcome has the bench figures for this format.

## Out of Scope

- Codes of two or four digits.
- Other 2 of 5 variants.

## Risks

- Slanted labels give partial lines. If the extra proof does not stop short reads, raise it with the owner instead of shipping.

## Dependencies

BD-011, and BD-012 for the extra proof.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

- `src/itf.blood` decodes, as id 7. Like Code 39, it compares bars only with bars and spaces only with spaces; the function
  for that, `widest`, moved from `src/code39.blood` to `src/util.blood`.
- The proof of ADR-0003 alone does not stop short reads: three lines can agree on a part of a slanted code. `Track.follow` in
  `src/linear.blood` therefore asks for unbroken reads over three modules across the lines. By geometry, a line that enters
  or leaves between two bars sees the same false start or stop for at most 2.5 modules, at any angle. Lines are read 3 pixels
  apart until that is settled.
- A code that repeats itself, such as 5656565656, is the worst case: each next pair of digits gives the same short text. Without
  the rule that reads must be unbroken, 7 to 8% of such slanted random pictures were misread. With it, none of 59,000 were,
  and none of 15,000 with random digits. After a last split of the decoder into functions, 15,000 more gave none either.
- `test/api.test.mjs` cuts every fixture at every second pixel column and turns tall versions of them through 2 to 88 degrees. A module
  without the rule fails the second part.
- **Known limit:** "cut off" in that test means by the edge of the picture. When white paper or glare hides one end, the rest can
  be a complete, valid shorter symbol, and then it is read as one (34567890123456789012 was, for about 5% of the places
  where it was whitened). No reader can tell. The README says so.
- A label lower than three modules, or turned more than about 45 degrees against the lines that cross it, is not read.
- The quiet zone is ten modules, but the decoder accepts 9 at a ratio of 3:1 and 7 at 2:1, as it measures in pairs of digits.
- The recording: "1234567895" is read from frames at about 25 s. One crop is a test in `test/api.test.mjs`. At 5 frames per
  second, 21 frames read when cropped to the camera picture; none gave another text.
- zint leaves bearer bars out of its dump, so `generate.mjs` draws the frame around one ITF-14 itself.
- `test/decode.test.mjs` changed by one word: its phone conditions (grain, out of focus) now cover `itf` too. No limit changed.
- EAN, UPC, Code 128, Code 39, QR and Data Matrix give the same results as the old module, corners included, on 782 test frames.
- Bench, milliseconds per 1280x720 frame with only this format: blank 1.32, clutter 1.96, a label 2.04. All four older 1D
  formats take 1.35, 2.15 and 2.22 on the same frames.
- The module went from 69,252 to 71,621 bytes (gzip 33,325 to 34,374).
