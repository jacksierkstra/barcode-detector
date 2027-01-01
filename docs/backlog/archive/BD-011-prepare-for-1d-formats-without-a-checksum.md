---
id: BD-011
title: Prepare for 1D formats without a checksum
area: src
priority: P1
status: done
depends_on: []
required_context: [src/AGENTS.md]
optional_context: [docs/adr/0002-typescript-layer-with-scanner-and-worker.md, docs/backlog/archive/BD-009-read-1d-from-phone-pictures.md]
estimate: M
---

## Context

The owner needs every barcode in a phone recording of 2027-01-01 (`Screen_Recording_20270101_200420_Chrome.mp4`, in the
owner's Downloads folder, not in the repo): Codabar, Code 11, Code 128, Interleaved 2 of 5,
Code 39 and Code 93. BD-012 to BD-016 add the five that are not supported. They share the groundwork in this brief.

The owner decided on 2027-01-01:

- Codes without a check digit are reported, but only with extra proof. This replaces the rule in `src/AGENTS.md` that
  every decoder verifies a checksum or error correction.
- The five new formats are scanned only when `formats` names them. The demo turns all formats on.

`src/linear.blood` has 379 lines and the limit is 400, so it has no room for another decoder.

## Must Follow

- The six existing formats give the same results, and stay the default when `formats` is left out.
- Extra proof means all of: more agreeing lines than the two that verified codes need, a full quiet zone on both sides that the image edge does not replace, a minimum length per format, and no line in the same place that reads another text.

## Do Not

- Apply the extra proof to formats that always have a checksum.
- Add a format here: an id without a decoder is dead code.

## Deliver

- An ADR with both decisions, and the rule in `src/AGENTS.md` changed to match.
- `src/linear.blood` split: scanning lines and confirming reads apart from the EAN/UPC and Code 128 decoders, so that a new format is one new file and one call.
- A default set of formats in `lib/wasm.ts`, used when `formats` is left out, and described in `lib/types.ts`.
- The demo passes `formats` whenever the selection differs from the library's default, not only when a box is off.
- A misread test in `test/`: random codes with blur and noise, where a new format adds only an encoder. BD-009 used such a script, but it was not kept.

## Acceptance Criteria

- `npm run bench` for the existing formats stays within noise.
- The misread test reports no wrong text for EAN-13 and Code 128.
- The extra proof is delivered with its first user, BD-012, if `blood lint --dead` refuses it here.

## Out of Scope

- An API field that tells whether a code had a check digit.
- New formats.

## Risks

- More lines for proof means slanted or low labels are missed more often.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

- ADR-0003 records both decisions; `src/AGENTS.md` refers to it.
- `src/linear.blood` only finds and confirms. `src/ean.blood` and `src/code128.blood` decode. A new format is a file
  and a line in `read_at`. Results are identical to the old module, corners included, on 301 test frames.
- `DEFAULT_FORMATS` is exported, and the demo compares its selection with it.
- `test/misread.test.mjs`: 2,800 random codes per format at seven strengths of blur, no misreads. It runs in the `wasm`
  check and in CI, and batch runs may not change it without approval.
- The extra proof moved to BD-012, its first user: here it would be dead code.
- The module went from 66,364 to 66,811 bytes (gzip 32,143 to 32,252).
- Two Code 128 functions over the complexity limit were split, so the maintainability baseline lost two entries.
