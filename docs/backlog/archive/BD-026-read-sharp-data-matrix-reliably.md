---
id: BD-026
title: Read easy Data Matrix codes in every frame
area: src
priority: P2
status: done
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

Delivered 2027-01-02. All frames of the first four steps of "out of focus" are read.

- **Cause:** `read_blob` in `src/datamatrix.blood`. When the blob is only the solid L, its simplified outline has 4 or 5 corners,
  depending on a pixel. With 4, the one at the end of a line of the L was taken for the corner opposite the L. The "side" to it ran
  over solid ink, so the symbol was refused as a box with a line around it.
- **Fix:** `is_opposite` accepts the fourth corner only if it lies opposite the L. Otherwise the corner is estimated, as with 5.
- Generated frames, set 1, same pixels: 249 of 384 read instead of 245, no misreads. Data Matrix out of focus went from 5 to 8
  of 12 and turned from 11 to 12. No row reads fewer.
- `npm run bench` shows no difference in time. The module grew from 78,424 to 78,600 bytes (gzip 36,975 to 37,054).
- `test/api.test.mjs` turns a blurred code in 33 small steps, of which 3 were missed. `test/frames-browser.mjs` now asks for both
  easiest frames in every row, instead of one of the two.
