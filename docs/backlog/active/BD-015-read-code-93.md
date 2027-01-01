---
id: BD-015
title: Read Code 93
area: src
priority: P2
status: todo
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
