---
id: BD-035
title: Read Data Matrix codes across a shadow edge
area: src
priority: P2
status: done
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

Delivered 2027-01-02. Data Matrix with a shadow edge: 8 of 12 (steps 1 to 4), was 5. QR Code there stays at 9. No other row
changed; no misreads; 281 of 384 frames read.

**Cause**, seen in the thresholded picture of each missed frame: a band of paper just inside the shadow comes out as ink. It crosses the
white border and the code, and joins both to the dark surroundings. Two things in `binarize` (`src/image.blood`) make it:

- A block without contrast took the mean of the blocks above and to the left if it was darker than that. Paper to the right of a shadow
  edge is, and passed it on to the next block. This went one way only, so a shadow on the left did no such harm.
- The 5x5 mean takes in the lit blocks, which darkens another 16 pixels or so.

**Fix**, for the first: `follow` runs from both corners and the lower mean wins. Ink has light on both sides, paper in a shadow on one.

**Speed.** One more blob in the clutter at 640x360 then looked like a solid L, and cost 13% in that cell of `npm run bench`. So `border_score` in
`src/datamatrix.blood` now stops once too much of the border is wrong, with the same result. Best of three runs each, in turns, on a laptop that was not
fully idle: at most 2.7% more time in any cell, and 3 to 11% less for Data Matrix in clutter. The module grew from 82,205 to 82,665 bytes (gzip 38,512 to 38,675).

**Left out: the second cause.** Capping the means in the 5x5 window at the lightest pixel of the block, if that lowers the threshold to under
three quarters of that pixel, read 10 of 12 Data Matrix and 12 of 12 QR Code frames, and lost none. But it reads frames of step 6, which
`test/frames-browser.mjs` expects not to read and this brief leaves out. To use it, first give the shadow edge a harder last step (a new set version).
Without the limit of three quarters it breaks large QR finders and blurred codes.

**Surprises.**

- Where the small arrays of `binarize` lie in memory matters: one more copy of `means` made the QR Code column of the bench 20% slower. Hence
  `near` is used again, and `means` holds bytes.
- In a wider test (668 QR Code and 541 Data Matrix pictures of each kind, outside the repo) Data Matrix in a shadow went from 159 to 183, and blurred
  QR Codes from 384 to 406, where 26 that were read are lost. Faint print lost a few: 492 to 489 and 276 to 271.
- With a white border of two modules and less than 40% of the light left, most angles of the edge are still missed.
