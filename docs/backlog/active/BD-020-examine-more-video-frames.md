---
id: BD-020
title: Examine more video frames per second on phones
area: lib
priority: P2
status: todo
depends_on: [BD-022, BD-024]
required_context: [docs/adr/0002-typescript-layer-with-scanner-and-worker.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

A Galaxy S25 with Chrome 159 examined 11.6 frames per second of a 1080×1920 camera at 60 fps, with `maxFps: 30` and the
worker (GitHub issue 3). That is a frame every 86 ms:

| Part | ms |
|---|---:|
| Getting the pixels out of the video | 30 |
| Decoding | 24 |
| Examining a frame, measured during the film | 59 |
| The rest: waiting between frames | 27 |

The first two were measured separately, after the film, so they do not add up exactly.

- **Pixels:** for a `<video>`, `pack` in `lib/worker-detector.ts` makes an `ImageBitmap`. The worker draws it on a canvas
  and reads back RGBA. For a `VideoFrame` in a YUV format, `lumaOf` in `lib/pixels.ts` copies only the grey plane. A
  `VideoFrame` can be made from a `<video>`, which may open that route to cameras. Untested: on a phone the frame may be in
  a format that `lumaOf` does not take.
- **Waiting:** at 60 fps the next camera frame should come within 17 ms. The cause of the 27 ms is unknown. `videoFrames` in
  `lib/frames.ts` asks for the next frame only after the previous one is done and `pace` has passed.

- **Measured before the change:** the two runs in BD-024's outcome, 12.7 and 13.4 frames per second.
- **Comparison on the phone:** the owner chose on 2027-01-02 to measure through the published benchmark. `demo/routes.ts` runs after the
  chart and compares the picture that the library takes now, a `VideoFrame` of the video, and the camera's own stream. Its lines are in the issue.

## Must Follow

- `touches_harness` is set for additions to the scanner and browser tests. No existing condition may get weaker.
- Measure on a phone before choosing a solution, and find the cause of the waiting before changing `frames.ts`.
- Browsers without `VideoFrame`, or with a format that `lumaOf` does not take, keep working as now.
- Close every `VideoFrame`: cameras stall when too many stay open.
- `cornerPoints` stay pixels of the frame as the video shows it, also when the phone is turned.

## Do Not

- Change the public API, or examine more frames than `maxFps` allows.
- Examine two frames at a time to hide the waiting.

## Deliver

- The grey route for `<video>` and camera sources, with and without the worker, if it is faster on a phone.
- The cause of the waiting, and a fix if it is in `lib/`.
- The README's advice on speed, where it changes.
- `demo/routes.ts` and what uses it are gone, once the choice is made.

## Acceptance Criteria

- Benchmark runs on the same phone and chart version, before and after, show fewer ms per frame and more frames per second. The
  outcome has both. A part that brings no gain is left out, and the outcome says so.
- No card that was read before is missed after.
- Browser tests cover a video on the new route and on the old one, with the same texts and corner points.

## Out of Scope

- The decoding time in `src/`.

## Risks

- The grey plane of a camera can have a smaller range of values than the RGBA picture, which may matter for faint codes.
- Phones deliver rotated frames, and a `VideoFrame` may not have that rotation applied.

## Dependencies

BD-022 and BD-024, for runs that can be compared. Measuring needs the owner's phone and a deployed page.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
