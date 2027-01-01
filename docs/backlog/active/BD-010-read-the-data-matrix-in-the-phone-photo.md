---
id: BD-010
title: Read the Data Matrix in the phone photo
area: src
priority: P3
status: todo
depends_on: [BD-009]
required_context: [src/AGENTS.md]
optional_context: [test/render.mjs]
estimate: M
---

## Context

`test/fixtures/phone-photo.grey.gz` (`phonePhoto` in `test/render.mjs`) also shows a sharp Data Matrix, "Hello", that
is not read. In the full photo it was read only at 4000 pixels after a strong blur, which points at the monitor's
pixel grid breaking up the modules. BD-009 left it out because it uses another decoder.

The QR code in the same crop is not read either, before or after BD-009, though larger versions of the photo give it.

## Must Follow

- No new misreads.

## Do Not

- Slow down `npm run bench` for Data Matrix by more than a quarter.

## Deliver

- A Data Matrix search that reads the symbol in the photo, and a test for it.

## Acceptance Criteria

- `phonePhoto` gives "Hello" as `data_matrix`.

## Out of Scope

- 1D codes. QR too, unless the cause turns out to be the shared thresholding in `src/image.blood`.

## Risks

- None known.

## Dependencies

BD-009.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
