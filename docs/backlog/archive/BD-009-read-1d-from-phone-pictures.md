---
id: BD-009
title: Read 1D barcodes from real phone pictures
area: src
priority: P1
status: done
depends_on: []
required_context: [src/AGENTS.md]
optional_context: [test/decode.test.mjs, test/bench.mjs]
estimate: M
---

## Context

On a Galaxy S25 the demo read QR codes but no 1D codes, neither live nor from a photo. The owner's photo of six sharp
labels reproduced it. `find_linear` measured bars in whole pixels on the thresholded bitmap, where blur, grain and
uneven light change their widths.

## Must Follow

- No new misreads: blur may cost a read, never change its text.
- No condition that `test/decode.test.mjs` covers may read worse than before.

## Do Not

- Set a focus mode in the demo: reports say Samsung phones ignore it.

## Deliver

- 1D bars measured on the grey values, in fractions of a pixel.
- The photo, cropped to the labels, as a test; tests for blur and for grain on wide bars.
- The demo and the README ask the camera for 1920×1080.

## Acceptance Criteria

- All four 1D codes in the photo are read at 1280 pixels and at 3000, the size the demo gives photos.
- The new tests fail on the old module.

## Out of Scope

- The Data Matrix in the same photo (BD-010).

## Risks

- The demo's live camera was not tested on the phone itself before closing.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

The phone was fine; the 1D decoder was too fragile. Codes read, of the four in the owner's photo, by longest side:

| | 4000 | 3000 | 2500 | 2000 | 1500 | 1280 | 1000 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Before | 1 | 0 | 3 | 3 | 0 | 0 | 0 |
| After | 4 | 4 | 3 | 4 | 4 | 4 | 1 |

- `Luma.edges` (`src/runs.blood`) puts an edge halfway between neighbouring light and dark peaks, in 1/16 pixel. QR
  still uses whole-pixel runs of the bitmap.
- Pictures over 640 pixels are also scanned at half size, repeatedly. That is what reads grain on wide bars.
- After a first read, the next line is taken closer by, so that slanted labels get their second read.
- A digit or symbol must beat the runner-up by 1/7 module. On 5,600 random blurred codes, looser limits gave up to four
  misreads and this one none; the old module gave seven on an earlier such set.
- Cost: 62,012 to 65,118 bytes (gzip 29,896 to 31,476). All formats on a cluttered 720p frame went from 4.7 to 6.6 ms,
  1D alone from 2.1 to 2.2 ms. Most of the extra is the smaller copies.
- Only the 1280-pixel crop of the photo is a test. The 3000-pixel one would add about 1 MB, so it was checked by hand;
  the grain test covers the same path.
- Not confirmed on the phone: that 1920x1080 lets its live camera read from where it can focus.
