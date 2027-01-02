---
id: BD-034
title: Read Data Matrix codes in perspective
area: src
priority: P2
status: done
depends_on: []
required_context: [docs/research/comparison-with-zxing-cpp.md]
optional_context: []
estimate: M
---

## Context

Data Matrix in perspective is the weakest row of the generated frames: 4 of 12, on the owner's phone too (GitHub issue 8). zxing-cpp reads 8.
We read steps 1 and 2 and nothing after that.

The far corner, opposite the solid L, has no ink to find it by. `opposite` in `src/datamatrix.blood` estimates it from the tangents along the
dotted sides, and only looks at ink up to 1.2 to 1.3 times the length of the L's sides. In perspective the corner lies further out:

| Step | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|---:|
| Far corner, in lengths of the bottom side | 1.08 | 1.17 | 1.30 | 1.53 | 1.93 | 2.66 |

In all eight missed frames `is_solid_l` accepts the right L, and the far corner is then put too close: at 0.8 lengths in step 3 and 0.95 in step 4.
With that corner the dotted sides match the right size, 12x12, for 50%, where `read_quad` asks 75%. So no size is tried, and `tune`, which moves the corner, never runs.

Raising both limits is not the fix. At 1.6 three of the four frames that read now were lost, at 2.2 all four, and no frame was won.

## Must Follow

- Find out first why the estimate is too close, and why higher limits make it worse.

## Do Not

- Accept a weaker solid L, border or error correction to read more frames.

## Deliver

- The cause, a fix, and a test with a picture that was missed.

## Acceptance Criteria

- `node test/frames-browser.mjs` reads at least 8 of 12 Data Matrix frames in perspective. No misreads, and no row reads fewer frames.
- `npm run bench` on an idle machine: at most 5% more time in any row.

## Out of Scope

- Steps 5 and 6. `test/frames-browser.mjs` expects step 6 not to read.
- QR Codes in perspective, and Data Matrix across a shadow edge (BD-035).

## Risks

- Ink further out may belong to print next to the code.
- More corners to try cost time on everything that looks like a solid L.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

**Cause.** `opposite` took the outermost ink in a box of 1.2 by 1.2 lengths and dropped every blob that reached outside it. From
step 3 on those are the modules next to the far corner, so the tangents rested on ink inside the symbol, at 0.79 lengths instead
of 1.30. Higher limits fail because the white border is only 3 modules, a quarter of a length: print beyond it is then the outermost ink.

**Fix.** `slope_of` turns a line around the end of each solid side, from the inside out, and stops at the first line clear of ink.
It needs no limit on how far the corner lies, and stops before it meets other print. It replaces the search through the spans.
The second try is the same corner with both lines turned back by 1.5 pixels; it replaces the guess that the symbol is a parallelogram.

- Data Matrix in perspective: 8 of 12 (steps 1 to 4), was 4. The other Data Matrix rows are unchanged; no misreads.
- `npm run bench`, best of three runs: at most 2.5% more time in any cell. The module is 0.7 KB smaller.
- 44 symbols at 5 angles, 5 tilts and 8 kinds of picture: 8340 of 8800 read, was 5146, no misreads. The old code lost most
  tilted codes in grain or near other print. 30 pictures that it read are lost.

**Surprises.** The line skips the first seventh of the side: a corner that is 1.5 pixels off still touches the end of the solid L,
and the slope then overshoots by modules. It has 67 probes, not the 41 of `is_solid`, which fell in step with the dots of an 88x88
symbol. A third corner to try costs 6 to 25% more time in cluttered frames, so keep it at two. A `tune` that settles in the middle
of equally good places read slightly more in the wide test; left out, because nothing here needs it.
