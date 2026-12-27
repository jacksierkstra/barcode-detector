---
id: BD-002
title: Split qr_segments into one function per segment type
area: src
priority: P2
status: todo
depends_on: []
required_context: [src/AGENTS.md, src/qr.blood, src/decode_tests.blood]
optional_context: [scripts/maintainability/config.json]
estimate: S
touches_harness: true
---

## Context

`qr_segments` in `src/qr.blood` has 45 branches (limit 15) and 436 expressions (limit 300). It is the
most complex function in the library. It reads segment headers and also decodes four character sets.

`touches_harness` is set only because the fix removes entries from the ratchet's baseline, which is a
protected path. In a batch run the owner must approve it with `approveHarness: ["BD-002"]`.

## Must Follow

- Behaviour stays identical, including the cases that return `.None`.
- Before changing `qr_segments`, add tests to `src/decode_tests.blood` for what no fixture covers: FNC1
  in second position (mode 9), structured append (mode 3), and two- and three-byte ECI numbers. They
  must pass on the old code.
- Change the baseline only with `node scripts/maintainability/ratchet.mjs --shrink`.

## Do Not

- Change the signature of `qr_segments`; `decode_qr` and the tests call it.
- Change a limit or any other file in `scripts/`.

## Deliver

- In `src/qr.blood`: `qr_segments` keeps the loop over segments, the header reading and the length check.
  Numeric, alphanumeric and Kanji decoding, the ECI number, and the bit counts per mode become private
  functions of their own.
- The new tests, and a smaller `scripts/maintainability/baseline.json`.

## Acceptance Criteria

- `scripts/maintainability/baseline.json` no longer names `qr_segments`, and has no new entries.
- Every new function is within the limits of the ratchet.
- `dist/barcode.wasm` is at most 1 KB larger than before (74,910 bytes when this was written).

## Out of Scope

- Bringing `src/qr.blood` under 400 lines.
- Other functions in the baseline.

## Risks

- A trap kills the wasm instance, so every length check must stay ahead of the reads it guards. The test
  "random bytes never trap the text decoders" covers this.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm`
- `! grep -q qr_segments scripts/maintainability/baseline.json`

## Decision/Outcome
