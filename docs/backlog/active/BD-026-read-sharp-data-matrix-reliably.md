---
id: BD-026
title: Read easy Data Matrix codes in every frame
area: src
priority: P2
status: todo
depends_on: [BD-025]
required_context: []
optional_context: []
estimate: M
---

## Context

The generated frames of BD-025 show that an easy Data Matrix (`Hello`, 12×12, 10 pixels per module) is read or missed by
chance. Frames with a lens blur of only 1.5 to 3.5 pixels are missed in 4 of 8 cases. The same frame is read after a shift of a
quarter pixel, a turn of 1° or without grain, while other surroundings rarely matter. The other three codes do not have this.

## Must Follow

- Find the cause before changing anything: which step of `src/datamatrix.blood` gives up on a missed frame.

## Do Not

- Change the frames or their version to make them readable.

## Deliver

- The cause, a fix, and a test with a picture that was missed.

## Acceptance Criteria

- `node test/frames-browser.mjs` reads the first three steps of "out of focus" for Data Matrix in all frames, without misreads, and no
  row reads fewer frames than before.

## Out of Scope

- Data Matrix in strong perspective or deep shadow.

## Risks

- More attempts cost time in frames without a code: compare `npm run bench` on an idle machine.

## Dependencies

BD-025, for the frames.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
