---
id: BD-005
title: Offer an event-based scanner API in TypeScript
area: lib
priority: P1
status: done
depends_on: []
required_context: [docs/adr/0002-typescript-layer-with-scanner-and-worker.md, README.md]
optional_context: []
estimate: L
touches_harness: true
---

## Context

The library had `detect` for one image and `scan`, an async iterator over a stream. Consumers wrote their own
throttling, repeat filtering and stop logic. The owner approved the design, ADR-0002 and the dev dependency
`typescript`.

## Must Follow

- Single shot on a live source stops at the first frame with a code, on a timeout or on `stop()`.
- Continuous scanning reports a code once per appearance; a frame event carries every result.
- `cornerPoints` always refer to the full original frame.

## Do Not

- Open or stop the camera: the caller owns the stream.
- Keep `scan`, `FORMATS`, `index.js` or `index.d.ts`.

## Deliver

- `Scanner`, typed events and options, and `detect` with `region` and `maxSize`, in `lib/`.
- An optional worker behind `createDetector({ worker: true })`.
- Checks and docs that cover `lib/`.

## Acceptance Criteria

- Both modes, every stop reason and every option have a test.
- Every browser source works with and without the worker.
- Unknown event names and formats do not compile.

## Out of Scope

Opening the camera, torch and zoom, a worker for Node, converting test and harness scripts to TypeScript.

## Risks

- Dropped frames that are not closed stall the camera.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs maintainability wasm`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered as designed: `Scanner`, typed events, `region` and `maxSize` on `detect`, and an optional worker, all in
`lib/`. The owner approved `typescript` as a dev dependency, ADR-0002, and removing `scan` and `FORMATS`.
`createDetector` now takes `{ wasm, worker }`.

- Shrinking raw pixels samples four pixels per block. Averaging whole blocks read no better and cost more time than
  the smaller frame saved.
- A video does not end when its camera tracks stop, so the scanner polls for that twice a second.
- Browsers withhold video frames from a hidden page, so scanning a video pauses there. That is kept: it saves power.
