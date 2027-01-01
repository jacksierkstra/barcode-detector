---
id: BD-023
title: Look closer where a 1D code was almost read
area: src
priority: P1
status: done
depends_on: [BD-021]
required_context: [src/AGENTS.md, docs/adr/0003-formats-without-a-checksum.md]
optional_context: [docs/backlog/archive/BD-021-read-ean-with-thin-bars.md]
estimate: M
touches_harness: true
---

## Context

`scan_lines` in `src/linear.blood` reads one of every `lines / 96` lines. In a phone's 1080×1920 frame that is every 20th row, so
a code of 60 rows gets three tries, of which two must agree. It only takes lines closer together after a first read.

In 10 frames of a Galaxy S25, with 5 or 6 EAN-13 codes each, this library reads 19 codes since BD-021. With every row examined it
reads 27, and zbar reads 20. Neither way gave this library a wrong code.

## Must Follow

- `touches_harness` is set for new tests and fixtures. No existing condition, limit or fixture may get weaker.
- Look closer only where a line looks like a code, for example when the guards of an EAN fit but its digits do not. Most lines
  of most frames have nothing.

## Do Not

- Examine every line of every picture.
- Accept fewer agreeing lines.

## Deliver

- Closer lines around a code that was almost read, in both directions.
- A test with a code that is low in a tall picture.

## Acceptance Criteria

- In the same 10 frames, clearly more than 19 codes are read and nothing is read that is not there.
- `test/misread.test.mjs` finds no misread in any format.
- `npm run bench` is at most 10% slower for `DEFAULT_FORMATS`. The outcome has the numbers.

## Out of Scope

- QR and Data Matrix.

## Risks

- More lines are more chances that two wrong reads agree.
- Text and other fine patterns may look like a code often enough to cost time.

## Dependencies

BD-021. The 10 frames are only on the owner's computer, in `.scratch/frames/`, which git ignores. Everything outside the
barcodes is blanked. `node .scratch/ean/frames.mjs` counts the codes.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered 2027-01-02. When a line has the guards and quiet zones of an EAN or UPC but no readable digits (`like_ean` in
`src/ean.blood`), `scan_lines` takes the next line closer by, as it already did after a first read.

- In the 10 frames, 24 codes are read instead of 19, none wrong. With every row examined it is 27.
- 200 blurred codes in pictures of 1920 rows: 149 read instead of 103. `test/misread.test.mjs` has this case.
- On 15,000 harder ones, 7,874 were read instead of 6,703, with 2 misreads instead of none, both of thin bars. That is no more per
  code read than in low pictures, where every row was always examined: 17 in 49,253.
- Tried against those and left out, because neither changed the misreads: refusing a code when the plain and the corrected
  bars disagree, and a stricter margin for the plain reading when the middle guard is uneven.
- Cost for `DEFAULT_FORMATS` at 720p: 8% for a picture with an EAN-13, up to 3% for others. The module grew from 78,112 to 78,424
  bytes (gzip 36,837 to 36,979).
- Other lines also split grainy labels in other places, and `grain on wide bars` in `test/decode.test.mjs` then got one label twice.
  `covered` in `src/linear.blood` now keeps the longest reading of a label from both sizes of the picture, instead of the first. Of
  396 grainy pictures, 3 give a label twice; before this brief it was 31.
- Only EAN and UPC get this. Code 128 and the formats on request still need a first read.
