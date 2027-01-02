---
id: BD-035
title: Read Data Matrix codes across a shadow edge
area: src
priority: P2
status: todo
depends_on: []
required_context: [docs/backlog/archive/BD-028-read-2d-codes-in-faint-and-grainy-pictures.md]
optional_context: [docs/research/comparison-with-zxing-cpp.md]
estimate: M
---

## Context

Of the generated frames with a shadow edge across the code, Data Matrix reads 5 of 12, on the owner's phone too (GitHub issue 8). QR Code
reads 9, and zxing-cpp read 6 Data Matrix codes.

`find_data_matrix` in `src/datamatrix.blood` starts from connected dark pixels. In all seven missed frames (one of step 3, all of steps 4 to 6) the middle
of the code lies in a shape that spans nearly the whole picture, and in no other but a loose part of the code in one frame. The code has joined
the shaded surroundings, so its own outline and solid L are never looked at. In the frame of step 3 that does read, the code lies on a white page with print.

The likely place is `binarize` in `src/image.blood`: near the edge the light side raises the mean of the 5x5 blocks, so paper just inside the
shadow comes out dark, as a band across the quiet zone and the code. That was read from the code, not measured.

## Must Follow

- Confirm in the thresholded picture of each missed frame what joins the code to its surroundings, before changing anything.

## Do Not

- Undo what BD-028 gained in faint print and in grain.

## Deliver

- The cause, a fix, and a test with a picture that was missed.

## Acceptance Criteria

- `node test/frames-browser.mjs` reads at least 8 of 12 Data Matrix frames with a shadow edge. No misreads, and no row reads fewer frames.
- `npm run bench` on an idle machine: at most 5% more time in any row.

## Out of Scope

- Step 6, which `test/frames-browser.mjs` expects not to read.
- 1D codes, which do not use `binarize`.

## Risks

- QR Code uses the same threshold, so every 2D row can change.
- 8 is a target that zxing-cpp does not reach either. If it proves out of reach, stop and report what was won.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
