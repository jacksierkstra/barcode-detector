---
id: BD-028
title: Read 2D codes in faint and grainy pictures
area: src
priority: P2
status: done
depends_on: []
required_context: [docs/research/comparison-with-zxing-cpp.md]
optional_context: []
estimate: L
---

## Context

The largest gap with zxing-cpp. Of the generated frames of QR Code and Data Matrix together, we read 13 of 24 that are dim and grainy
and 11 of 24 with faint print. zxing reads 20 of 24 in both. The codes are large in these frames (8 and 10 pixels per module), so there are
many pixels to tell a module from grain.

Both formats use the picture that `binarize` in `src/image.blood` makes, and read a module from one pixel of it (`sample` in
`src/grid.blood`). Not examined: whether the codes are lost in the threshold, in finding them, or in reading the modules.

## Must Follow

- Find out per missed frame which step gives up, before changing anything. QR Code and Data Matrix may differ.

## Do Not

- Change the frames or their version to make them readable.

## Deliver

- The causes, a fix, and a test for each cause with a picture that was missed.

## Acceptance Criteria

- `node test/frames-browser.mjs` reads at least 9 of 12 frames in each of these rows: dim and grainy, and faint print, for QR Code and
  Data Matrix. No misreads, and no row reads fewer frames than before.
- `npm run bench` on an idle machine: at most 10% more time with all formats, in any row.

## Out of Scope

- 1D codes, which do not use `binarize`.
- The time that dim and grainy frames take, unless the fix changes it.

## Risks

- A threshold that follows small differences turns grain in empty paper into ink, which costs time and can hide the quiet zone.
- Shadow edges depend on the same threshold.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered 2027-01-02. Faint print and dim and grainy: QR Code reads 10 of 12 in both, Data Matrix 9 and 10.

- **Cause, faint print** (13 missed frames, both formats): the threshold. `binarize` in `src/image.blood` called a block flat below a
  contrast of 42 and put its threshold 100 grey values lower. Ink and paper differ by 69 down to 10 there, so from a few modules
  to all of them came out white, first along the edge of the code.
- **Cause, dim and grainy** (11 missed frames): finding. The threshold is right, but single pixels are not. They break up the rows through
  the QR finders (0 to 2 of 3 found) and the outline and solid L of the Data Matrix. From step 5 on, 12% of the modules are wrong too, as each is
  read from one pixel. The last step (27%) stays out of reach.
- **Fix, threshold:** what is flat, and how far below it the threshold goes, now follows from the grain of the picture (`grain_of`, the median
  difference between neighbouring pixels) and the strongest contrast within two blocks (`contrast_near`), not from the whole picture.
- **Fix, grain:** if a grainy picture gives no 2D code, `detect` in `src/root.blood` averages 3x3 pixels and searches again.
- Tried and rejected: smoothing every grainy picture (loses codes below 4 pixels per module), and a threshold that
  ignores the contrast nearby (loses blurred codes of 3 and 4 pixels per module; the "blurred" decode test catches it).
- Generated frames, set 1, same pixels: 270 of 384 read instead of 250, no misreads, no row reads fewer. QR Code small and both formats
  out of focus gained as well.
- `npm run bench`, all formats, best of three runs each on a laptop that was not fully idle: 0 to 5% more time. The module grew from
  78,699 to 80,346 bytes (gzip 37,094 to 37,946).

Left as it is:

- A grainy picture without a readable 2D code is searched twice: 95% of the generated frames take up to 168 ms instead of 99.
- The second search only runs if the first found nothing, so a large code in grain is still missed next to a small one that is read.
- A faint Data Matrix with only its two modules of white between it and dark print is mostly missed; one more module is enough.
