---
id: BD-019
title: Make benchmark results independent of distance
area: demo
priority: P2
status: done
depends_on: [BD-018]
required_context: [docs/backlog/archive/BD-018-benchmark-page.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

Two runs on a Galaxy S25 (GitHub issues 2 and 3) show that a code is read in nearly every frame or in none, and that the
number of camera pixels per module decides which. That number is the card's scale times the size of the stage in the camera
picture, so distance shifts the result. The second run was at size 0.80. The phone asks for 0.85 to 1.10, but accepted it.

| Camera pixels per module | Read | Not read |
|---|---|---|
| 1D | 2.3 (small UPC-A) | 1.6 and below |
| QR, version 10 | 2.4 | 2.0 |
| Data Matrix, turned 30° | 3.7 | 2.4 |

The table mixes two sets, and different symbols per format. The limits lie somewhere in the gaps.

## Must Follow

- `touches_harness` is set for the tests of the benchmark. They follow the new set; no other test changes.
- New cards mean a new `SET` in `demo/film.ts` and a new hash in `test/benchmark.test.mjs`.
- Every card still reads from the stage itself, without a camera.

## Do Not

- Widen the distance limits to accept more runs.
- Correct a result for distance by calculation: show what was measured, per size.

## Deliver

- A run whose size is outside the limits, at the start or the end of the film, gives no results. The phone says so during
  the opening clock, not after the whole film, and tells which way to move.
- Camera pixels per module for each card, on the page and in the issue.
- Set 03: one easy card per format, and in place of the small and tiny cards a series of sizes per kind of code (1D, QR, Data Matrix)
  from about 2 to 4 pixels per module, with the smallest steps inside the gaps above. Keep the faint and the turned card.
- The smallest size that was read for each kind, in the results.

## Acceptance Criteria

- Tests cover a run that starts too far away, one that ends too close, and the pixels per module of a card.
- The film takes two minutes at most, and a whole run in Chromium passes.
- On a real phone, two runs at clearly different distances within the limits agree on the smallest size read, to one step of the series.

## Out of Scope

- Making the detector read smaller codes. If Data Matrix turns out to need clearly more pixels than QR, write a brief for it.
- Comparing with results of sets 01 and 02.

## Risks

- A phone camera that delivers only 720 pixels across cannot reach the minimum size upright. Its visitor needs a clear message.
- Each size needs its own text, so it may need new fixtures from zint.

## Dependencies

BD-018. The last acceptance criterion needs the owner's phone and a deployed page.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered 2027-01-02, except the last acceptance criterion: no two phone runs were compared. The owner found two minutes of
holding still too tedious and chose a still chart instead. BD-022 replaces the film and takes over that criterion.

- Set 03 has 21 cards and takes 117 seconds. Within a series only the size differs: UPC-A at 1.7 to 2.8 stage pixels per module,
  QR version 10 at 2 to 3, and Data Matrix 20×20 at 2.1 to 4.4, all upright.
- A size counts as read when at least half of the frames with it in view were read.
- From the shortest distance the smallest steps are 1.9 (1D) and 2.2 (QR) camera pixels. A phone that reads those has reached
  the end of the series, and the results say so.
- The computer's Start button is a Stop button during the film, so a run at the wrong distance can start again at once.
- A camera picture narrower than 816 pixels does not hold the film at the minimum size. The phone then asks to be turned.
