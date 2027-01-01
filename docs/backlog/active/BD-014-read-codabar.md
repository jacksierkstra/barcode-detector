---
id: BD-014
title: Read Codabar
area: src
priority: P2
status: todo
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
