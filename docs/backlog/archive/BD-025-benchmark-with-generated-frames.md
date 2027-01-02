---
id: BD-025
title: Benchmark with frames that the phone generates
area: demo
priority: P2
status: done
depends_on: [BD-022]
required_context: [docs/backlog/archive/BD-022-benchmark-with-a-still-chart.md]
optional_context: []
estimate: L
touches_harness: true
---

## Context

The chart needs a second screen and a steady hand, and its results vary with distance, light and shaking. The owner decided on
2027-01-02 to add a benchmark of the phone's processing alone: its GPU generates scenes with barcodes in different light,
surroundings and poses, and the page measures how many it reads and how fast. The chart stays.

## Must Follow

- `touches_harness` is set for the new tests and their place in the checks. No existing condition may get weaker.
- WebGL2, without a fallback on the CPU.
- One thing makes a frame hard; everything else in it stays easy, so that a miss has one cause.
- Light, shadow and blur are computed in linear light and encoded after that: this makes bars look thin, as in BD-021.
- Results carry the version of the set and a hash of the pixels, because GPUs may round differently.
- Only the detector is timed, not painting or reading back.

## Do Not

- Change the chart, its run, or `src/`. Decoder bugs that the frames show get their own brief.
- Measure the camera.

## Deliver

- The set of frames, the painter and the page `demo/frames.html`, linked from the demo and the chart's page.
- Per code and condition what was read, misreads apart from misses, and the median and 95th percentile of the time.
- Tests in Node and in Chromium. The latter prints the reads, to compare decoder changes without a phone.

## Acceptance Criteria

- A full run in Chromium ends by itself without misreads, and two runs give the same pixel hash.
- The easiest step of every condition is read and the hardest is not, except for turned 2D codes.

## Out of Scope

- BD-020: these times leave out getting pixels from a video.

## Risks

- The scenes only hold effects we thought of. The phone pictures in `test/fixtures/` and the chart still cover real cameras.

## Dependencies

BD-022. A run on a real phone needs the owner and a deployed page.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered 2027-01-02. `demo/frames.html` draws and reads 400 frames of 1080×1920: 4 codes × 8 conditions × 6 steps × 2
surroundings, and 16 without a barcode. `frame-set.ts` is the list, `frame-shader.ts` and `frame-painter.ts` draw it,
`frame-score.ts` scores it.

- After a change to the frames or the shader: raise `SET_VERSION` and update the hash in `test/frames.test.mjs`. That hash does not
  cover the symbols that `demo/build.mjs` picks or the code in `frame-painter.ts`; the pixel hash of a run does.
- Set 1 on a laptop with an Adreno X1-85: 245 of 384 read, no misreads, pixels `c40f7015`, the same in every run.
- Software rendering gave other pixels in all 50 sampled frames, but the same reads.
- Out of focus, 35% of an EAN-13 is dark at a blur of 3.5 pixels, where 47% is black: the thin bars of BD-021.
- One criterion is met in part: of the easiest out-of-focus Data Matrix frames, one of two is read. That is the decoder (BD-026), so
  the browser test asks for one of the two in every row.
- The browser test runs two browsers at once. Its times are therefore not a measure of speed.
- Galaxy S25 with Chrome 159 (GitHub issue 4): 245 of 384 read, no misreads, and the same counts as the laptop in every row. Median
  14.1 ms, 95% within 66.2 ms. Pixels `96703672`, so that chip rounds differently.
- A second run on that phone (GitHub issue 7, before the fix of BD-026) gave the same pixels, the same counts in every row and the
  same median.
- `report.ts` has what both benchmark pages do with results. It took over parts of `scan.ts` and `scan.html`.
