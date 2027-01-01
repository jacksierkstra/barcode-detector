---
id: BD-023
title: Look closer where a 1D code was almost read
area: src
priority: P1
status: todo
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
