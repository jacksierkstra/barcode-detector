---
id: BD-016
title: Read Code 11
area: src
priority: P3
status: todo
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
