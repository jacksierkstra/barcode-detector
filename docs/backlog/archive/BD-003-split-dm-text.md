---
id: BD-003
title: Split dm_text and dm_triplets by encoding
area: src
priority: P2
status: done
depends_on: []
required_context: [src/AGENTS.md, src/datamatrix.blood, src/decode_tests.blood]
optional_context: [scripts/maintainability/config.json]
estimate: S
touches_harness: true
---

## Context

In `src/datamatrix.blood`, `dm_text` has 33 branches (limit 15) and 359 expressions (limit 300).
`dm_triplets`, which only `dm_text` calls, has 28 branches: it decodes C40, Text and X12 in one loop.

`touches_harness` is set only because the fix removes entries from the ratchet's baseline, which is a
protected path. In a batch run the owner must approve it with `approveHarness: ["BD-003"]`.

## Must Follow

- Behaviour stays identical, including the cases that return `.None`.
- Before changing either function, add tests to `src/decode_tests.blood` for what no fixture covers: a
  Base 256 segment of 250 bytes or more, both macros (codewords 236 and 237), structured append (233),
  and one- and two-byte ECI numbers (241). They must pass on the old code.
- Change the baseline only with `node scripts/maintainability/ratchet.mjs --shrink`.

## Do Not

- Change the signature of `dm_text`; `decode_dm` and the tests call it.
- Change a limit or any other file in `scripts/`.

## Deliver

- In `src/datamatrix.blood`: `dm_text` keeps the loop over codewords and picks the encoding. Base 256 and
  the ECI number become private functions, as EDIFACT (`dm_edifact`) already is.
- `dm_triplets` keeps the loop and the unlatch; turning a value into a character moves to private
  functions, with X12 apart from C40 and Text.
- The new tests, and a smaller `scripts/maintainability/baseline.json`.

## Acceptance Criteria

- `scripts/maintainability/baseline.json` no longer names `dm_text` or `dm_triplets`, and has no new
  entries.
- Every new function is within the limits of the ratchet.
- `dist/barcode.wasm` is at most 1 KB larger than before (74,910 bytes when this was written).

## Out of Scope

- Three-byte ECI numbers (first byte 192 or higher). They are wrong today: codewords 241, 192, 2, 1 give
  16384 instead of 16637. Keep the result as it is and do not pin it in a test; BD-004 fixes it.
- Bringing `src/datamatrix.blood` under 400 lines, and `dm_codewords`.

## Risks

- A trap kills the wasm instance, so every length check must stay ahead of the reads it guards. The test
  "random bytes never trap the text decoders" covers this.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm`
- `! grep -qE 'dm_text|dm_triplets' scripts/maintainability/baseline.json`

## Decision/Outcome

- `dm_text` keeps the loop, ASCII, the macros and the flags. New private functions in
  `src/datamatrix.blood`: `dm_eci`, `dm_base256`, `triplet_char`, `x12_char` and `dm_segment`.
- `dm_segment` was not in the plan; without it `dm_text` still had 18 branches. It picks the encoding, skips
  structured append (233) and reader programming (234), and refuses undefined codewords.
- `dm_text` and `dm_triplets` have exactly 15 branches, the limit: one more branch in either needs another split.
- `dm_triplets` handles FNC1 and the upper shift itself. FNC1 leaves a pending upper shift in place, as before.
- `dm_eci` still gets three-byte numbers wrong, on purpose; BD-004 fixes that.
- The new tests passed on the old code. They also cover Text and X12, which was not asked. In a scratch copy,
  not committed, the old and new `dm_text` gave the same result for 480,000 random inputs.
- The baseline went from 28 to 25 entries. `dist/barcode.wasm` went from 75,299 bytes (after BD-002) to 75,811.
- Left out: `src/datamatrix.blood` stays over 400 lines.
