---
id: BD-022
title: Replace the benchmark film with a still chart
area: demo
priority: P2
status: done
depends_on: [BD-019, BD-021]
required_context: [docs/backlog/archive/BD-019-benchmark-by-module-size.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

Holding a phone still at a screen for two minutes is tedious and gives uneven results. The owner decided on 2027-01-02 to replace
the film by one still picture, and no longer needs the time to the first read.

A prototype showed every size at once, between two large QR codes. From their corners the phone knows, for every frame, how many
camera pixels per module each code has, so the distance may change during a run. Findings:

- A run took 9 to 18 seconds for 80 usable frames.
- In 1,664 simulated comparisons, 17 codes were read only alone and 17 only in the chart: they do not get in each other's way.
- Two runs with the last chart gave 2.36 and 2.35 camera pixels per module for Data Matrix, and 2.65 and 2.81 for QR. 1D gave
  nothing because of BD-021.
- Scales that do not fit whole screen pixels give bars with grey edges.
- An old chart in a tab that was not reloaded spoiled two runs unnoticed.

## Must Follow

- `touches_harness` is set for the tests of the benchmark, which follow the chart.
- Whole scales only, and each size on the left and on the right.
- The chart's version is in its reference codes, and the phone refuses another version.
- A frame counts only if both reference codes were read, and a code only if it is completely in view.

## Do Not

- Keep the film, its clock or the limits on distance next to the chart.

## Deliver

- The chart in `demo/benchmark.html` and a run that ends by itself in `demo/scan.html`.
- Per kind, the size that best divides read from not read, and the share of readings on the wrong side of it.
- Milliseconds per frame, frames per second and the cost of a frame, which BD-020 needs.
- The faint and the turned code.

## Acceptance Criteria

- Every code is read from the chart itself, without a camera.
- A run in Chromium, with a chart that moves closer and further away as the camera, finds the real sizes.

## Out of Scope

- Comparing with results of the film.
- Recording frames and replaying them.
- Runs on a real phone: BD-024.

## Risks

- Shaking hands blur frames. In a simulation that moved the size found for 1D by up to 30%.

## Dependencies

BD-021, or 1D has no result.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered 2027-01-02. The film, its clock and the limits on distance are gone.

- `demo/chart.ts` is chart version 4: 960×655 pixels, two QR reference codes, UPC-A and QR version 10 at scales 2 and 3, Data
  Matrix 20×20 at 2, 3 and 4, each size left and right, and a faint EAN-13 and a turned EAN-8. Prototypes had versions up to 3.
- After a change to the chart: raise `VERSION`, run `node test/fixtures/generate.mjs` (the reference codes come from there) and
  update the hash in `test/benchmark.test.mjs`.
- A run ends after 80 usable frames. Nothing forces the phone to move: held still, it sees only the whole scales, so the size
  found is coarse. The results show the range of sizes that each code had.
- A faint code (grey 200) is not read when black codes are beside it on the same rows, so it has rows of its own.
- In 24 simulated frames for each of three blurs, 10 codes were read only alone and 6 only in the chart.
- In Chromium the camera hides codes below a known size. The run found 2.10, 2.49 and 2.80 where 2.1, 2.5 and 2.8 were real.
- The computer's page has no Start button. Its button hides the explanation and the code for the phone, which would cost time.
- `test/fixtures/` got three symbols: both reference codes and a sixth Data Matrix step.
- Left over: `demo/clock.ts` has only the EAN-13 encoder, because `test/misread.test.mjs` imports it from there. That test is
  not one of the benchmark, so this brief did not touch it. The encoder belongs in `test/`.
