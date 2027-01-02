---
id: BD-028
title: Read 2D codes in faint and grainy pictures
area: src
priority: P2
status: todo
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
