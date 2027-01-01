---
id: BD-010
title: Read the Data Matrix in the phone photo
area: src
priority: P3
status: done
depends_on: [BD-009]
required_context: [src/AGENTS.md]
optional_context: [test/render.mjs]
estimate: M
---

## Context

`test/fixtures/phone-photo.grey.gz` (`phonePhoto` in `test/render.mjs`) also shows a sharp Data Matrix, "Hello", that
is not read. In the full photo it was read only at 4000 pixels after a strong blur, which points at the monitor's
pixel grid breaking up the modules. BD-009 left it out because it uses another decoder.

The QR code in the same crop is not read either, before or after BD-009, though larger versions of the photo give it.

## Must Follow

- No new misreads.

## Do Not

- Slow down `npm run bench` for Data Matrix by more than a quarter.

## Deliver

- A Data Matrix search that reads the symbol in the photo, and a test for it.

## Acceptance Criteria

- `phonePhoto` gives "Hello" as `data_matrix`.

## Out of Scope

- 1D codes. QR too, unless the cause turns out to be the shared thresholding in `src/image.blood`.

## Risks

- None known.

## Dependencies

BD-009.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

The cause was not the monitor's pixel grid. The photographed page had a thin dark line drawn around the symbol, half
over its outer modules, so the search saw four solid sides and rejected it as a frame.

- `read_blob` (`src/datamatrix.blood`) now handles a shape that is solid all round: `within_outline` measures the
  line and moves the corners to its middle. It gives up unless the two sides of the L are thicker than the line, which
  is also what keeps QR finders cheap to reject.
- The search for such a line uses the outline's own fourth corner instead of assuming a parallelogram, so tilted
  symbols work too.
- Checked by hand, not kept as tests: the photo cropped at 64 offsets is read every time; all 38 Data Matrix fixtures
  with a 2 to 4 pixel line, at 5 pixels per module, are read plain, turned, tilted, mirrored and noisy, except one
  8-row symbol under a 3 pixel line. No misreads there, nor on 6,000 grids of random modules.
- Cost: 65,118 to 66,364 bytes (gzip 31,476 to 32,143). Data Matrix in `npm run bench` is about 3% slower.
- The photo test is in `test/api.test.mjs`, because batch runs may not change `test/decode.test.mjs`.
- The QR code in the photo has the same kind of line around it and is still not read. Whether the line is the reason
  was not checked; the thresholding, the only cause this brief would have covered, was not behind the Data Matrix miss.
