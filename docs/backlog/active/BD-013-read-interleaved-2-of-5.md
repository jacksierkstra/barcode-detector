---
id: BD-013
title: Read Interleaved 2 of 5
area: src
priority: P1
status: todo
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
