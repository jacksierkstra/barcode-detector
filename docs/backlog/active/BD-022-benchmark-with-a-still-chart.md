---
id: BD-022
title: Replace the benchmark film with a still chart
area: demo
priority: P2
status: todo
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
- On a real phone, four runs at different distances agree within 15% on the smallest size of each kind.

## Out of Scope

- Comparing with results of the film.
- Recording frames and replaying them.

## Risks

- Shaking hands blur frames. In a simulation that moved the size found for 1D by up to 30%.

## Dependencies

BD-021, or 1D has no result. The last acceptance criterion needs the owner's phone.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
