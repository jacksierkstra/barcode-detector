---
id: BD-021
title: Read EAN and UPC codes whose bars look too thin
area: src
priority: P1
status: done
depends_on: []
required_context: [src/AGENTS.md, docs/adr/0003-formats-without-a-checksum.md]
optional_context: [docs/backlog/archive/BD-009-read-1d-from-phone-pictures.md]
estimate: M
touches_harness: true
---

## Context

A Galaxy S25 filmed a chart of EAN-13 codes on a screen (the prototype for BD-022). One code was never read in 160 tries, at up
to 3.35 camera pixels per module, although every bar is visible in the saved frames. zbar reads it in three of the six
frames, this library in none. zbar also reported two codes that were not on the chart.

Bright paper eats into the bars. In one frame, bars of two and three modules came out 0.57 to 0.66 module too narrow, bars of one
module only 0.10, and spaces 0.26 to 0.36 too wide. `ean_digit` in `src/ean.blood` compares plain widths. `closest` in
`src/util.blood`, for Code 128 and 93, also compares edge-to-similar-edge distances, which hardly change when all bars get
thinner. Those distances alone do not tell 1 from 7 or 2 from 8.

A second code on the chart was missed in the whole frame but read from a crop of the same pixels. The cause is unknown.

## Must Follow

- `touches_harness` is set for new fixtures and tests. No existing condition, limit or fixture may get weaker.
- Test with real frames, cropped to the barcodes: the frames also show the owner's screen and desk.
- Write the failing test first.

## Do Not

- Trade misses for misreads: no random code may be misread, with normal, thin or fat bars.

## Deliver

- EAN-13, EAN-8 and UPC-A that read with evenly thin or fat bars.
- The cause of the code that only reads from a crop, and a fix or a brief for it.
- Thin and fat bars in `test/misread.test.mjs`.

## Acceptance Criteria

- The code that was never read is read from a real frame, in a test.
- In the saved frames, more codes are read than before and nothing is read that is not there. The outcome has both counts.
- `test/misread.test.mjs` finds no misread in any format.

## Out of Scope

- Bars that differ in thickness within one code, such as print defects.
- The formats that are only read on request.

## Risks

- Edge distances and widths together may still confuse 1 with 7 and 2 with 8 under blur, and two such mistakes can pass the
  checksum.
- The module grows, and every line of a picture goes through this code.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered 2027-01-02. A lens blurs light, but pixels hold encoded values, and that alone makes bars next to bright paper thin.

- When the plain widths give no code, `Symbol.even_out` in `src/ean.blood` moves every edge by the same distance, until the bars
  and spaces of the middle guard are equally wide, and the digits are read again with a stricter margin.
- Only the middle guard tells. Next to the quiet zone, blur makes a bar 20 to 40% wider, and a correction that used the outer
  guards gave a misread.
- EAN-13 codes in 12 frames of a Galaxy S25: 10 read before, 18 after, none wrong. zbar read 21 and gave 4 wrong ones.
- On 172,800 random codes, from sharp to too blurred to read: 35 misreads before, 36 after. Most are thin bars at a blur of half
  a module, and the plain reading gave them before too. At light blur, thin bars went from 92 to 100% read and fat ones from 76 to
  99.6%.
- Rejected: the distances of `closest`, and finding edges in linear light. The first gave misreads. The second read other codes than
  this one, 20 of 25 together, but every line would be measured twice.
- A code that read from a crop but not from the whole frame had too few lines through it: BD-023.
- Cost: 76,831 to 78,112 bytes (gzip 36,454 to 36,837). A frame with an EAN-13 takes 2 to 4% longer, others the same.
