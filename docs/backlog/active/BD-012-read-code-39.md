---
id: BD-012
title: Read Code 39
area: src
priority: P1
status: todo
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
