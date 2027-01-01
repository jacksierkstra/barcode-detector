---
id: BD-012
title: Read Code 39
area: src
priority: P1
status: done
depends_on: [BD-011]
required_context: [src/AGENTS.md, docs/adr/0003-formats-without-a-checksum.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

Code 39 is common on logistics and industrial labels. The recording shows "123456789" without a check digit. Each character
has nine elements, three of them wide, between `*` start and stop characters. The check digit (modulo 43) is optional, and
nothing in the symbol tells whether it is there.

## Must Follow

- `touches_harness` is set for the fixtures and the encoder in `test/misread.test.mjs`. Only add there: no existing
  condition, limit or fixture may get weaker.
- Call the decoder from `read_at` in `src/linear.blood`. Leave `DEFAULT_FORMATS` as it is.
- Needs the extra proof of ADR-0003.
- Report the text as encoded, without the `*` at either end. Keep a check digit: it cannot be told from data.
- Take wide-to-narrow ratios from 2:1 to 3:1.

## Do Not

- Scan it when `formats` is left out.

## Deliver

- The extra proof of ADR-0003 in `src/linear.blood`, for any format that asks for it. BD-013, BD-014 and BD-016 use it too.
- A decoder in its own file in `src/`, with id 6 in `src/root.blood` and `lib/wasm.ts`, and `BarcodeFormat.Code39`.
- Fixtures from zint through `test/fixtures/generate.mjs`, and an encoder in `test/misread.test.mjs`.
- The format in the README, the demo and its list of what is not read.

## Acceptance Criteria

- The results of the six existing formats do not change.
- Every fixture is read under the distortions that Code 128 handles.
- "123456789" is read from a frame of the recording, cropped to the symbol. If the frame is too coarse, the outcome says so and shows that zbar fails too.
- `test/misread.test.mjs` reports no wrong text.
- The README has the new module size, and the outcome has the bench figures for this format.

## Out of Scope

- Full ASCII mode, where `+A` means `a`: the symbol does not say that it is used.

## Risks

- A line that leaves the symbol early could give a shorter text. The start and stop characters prevent most of this.

## Dependencies

BD-011.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

- `src/code39.blood` decodes, as id 6. Bars are compared only with bars and spaces only with spaces: blur makes a narrow space
  between two wide bars as wide as a bar, so picking the three widest of the nine failed on the recording.
- The extra proof is `proven` in `src/linear.blood`. A new format without a checksum adds its bit to `UNCHECKED`; its decoder
  checks its own quiet zones, without `quiet`, and its own least length. Here that is three characters and three lines. The
  tracks of all sizes of the picture are now judged together, so a line read at half size can contradict one at full size.
- Two different Code 39 labels that almost touch (within 3 pixels plus one scanline step) contradict each other, and neither
  is read.
- The quiet zone is ten modules, but the decoder accepts 9 at a ratio of 3:1 and 7.2 at 2:1, because it measures a margin in
  character widths.
- `CODE39_MARGIN` was chosen on random blurred codes: 48 gave no misreads, 84 read a few more codes and gave one.
- The recording: "123456789" is read from frames at about 27 s, cropped to the symbol, where its narrow bars are 2 pixels wide.
  One crop is a test in `test/api.test.mjs`. Not every frame reads. Cropped only to the camera picture,
  2 of 362 frames read: fewer scanlines then cross the label.
  zbar reads some frames that this library does not, and the other way around.
- The results of the six formats are identical to the old module, corners included, on 1,386 test frames, also with Code 39
  requested.
- `test/decode.test.mjs` had to change too, as it never asked for a format outside `DEFAULT_FORMATS`. `beyondReach` itself is
  untouched, but a format that is read only on request is measured with the limits of Code 128. So Code 39 may be missed when
  turned 45 or 200 degrees, tilted and turned, or under noise 50, as the acceptance criteria say. Later formats inherit this.
- The demo first left Code 39 unchecked, against BD-011. That was corrected after BD-016: it turns every format on.
- Bench, milliseconds per 1280x720 frame with only Code 39: blank 1.33, clutter 1.96, a Code 39 label 2.13. All four older 1D
  formats take 1.35, 2.15 and 2.33 on the same frames.
- The module went from 66,811 to 69,252 bytes (gzip 32,252 to 33,325).
