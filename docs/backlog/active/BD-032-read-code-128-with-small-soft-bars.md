---
id: BD-032
title: Read Code 128 with small, soft bars
area: src
priority: P2
status: todo
depends_on: []
required_context: [src/AGENTS.md, docs/research/comparison-with-zxing-cpp.md]
optional_context: [docs/backlog/active/BD-031-focus-and-zoom-the-camera.md]
estimate: M
touches_harness: true
---

## Context

In the far screenshot of BD-031, a Code 128 (`X001OKKKGR`) has about 1.85 camera pixels per module, or 1.5 in the screenshot, and a
blur of about 0.5 modules. We do not read it at any size tried, from 1 to 4 times the screenshot. zxing-cpp 3.2.0 reads it in the
cropped label enlarged 1.5, 2 or 4 times and in the whole view enlarged 2 times, but not at the screenshot's own size or at the
camera's (1.22 times), and never with `-fast`.

Found by repeating the steps of `Luma.edges` (`src/runs.blood`) and `closest` (`src/util.blood`) in JavaScript on the cropped label:

- **Edges are lost.** The code has 73 bars and spaces, and its quiet zones make 75 runs. Most rows give fewer: thin bars next to each
  other merge, because the grey between them changes less than `SWING` asks.
- **A lower `SWING` is not enough.** With 36 or 20 instead of 72, the best row has 10 of the 12 symbols before the stop right, instead
  of 9, before `MARGIN` is applied. Dropping the rule of a third of the last swing changes nothing.
- **Blur and size alone do not explain it.** We read 20 of 20 generated codes with the same text, size and blur, with light grain.

- **Small bars are fine when sharp.** In photos of the same label with the phone's camera app, shrunk to several sizes, we read it down
  to 1.3 pixels per module. zxing-cpp misses two of those that we read, and reads none that we miss. Those photos are sharper than the
  browser's video, so they do not stand in for a camera frame.

Not known: what else differs in the screenshot (uneven print, sharpening by the phone, scaling, JPEG), and whether the camera's own
frame has the same problem.

## Must Follow

- `touches_harness` is set for a new fixture and tests. No existing condition, limit or fixture may get weaker.
- Start from a camera frame of this label, not from the screenshot, which was scaled and compressed. Ask the owner for one, taken
  without zoom. First check whether we and zxing-cpp read that frame.
- Find out what makes the frame differ from the generated codes before changing anything.
- Look closer only where a line looks like a Code 128, as `like_ean` does for EAN.

## Do Not

- Lower `MARGIN`, or accept fewer agreeing lines or a wrong check symbol.
- Enlarge whole frames.
- Commit a picture that shows more than the label, or without the owner's approval.

## Deliver

- The cause, and a fix in `src/` if the camera frame holds the code.
- A test with the frame, or the finding that the frame has lost the code or is already read.
- The README's limits, where they change.

## Acceptance Criteria

- The frame gives `X001OKKKGR` as `code_128` with `DEFAULT_FORMATS`, or the outcome shows why there is nothing to fix.
- `test/misread.test.mjs` finds no misread in any format.
- `node test/frames-browser.mjs` has no misreads, and no row reads fewer frames than before.
- `npm run bench` on an idle machine: at most 10% more time for `DEFAULT_FORMATS`, in any row. The outcome has the numbers.

## Out of Scope

- The middle and near screenshots: no reader tried reads their Code 128.
- The camera's focus and zoom (BD-031).
- Codes in perspective (BD-029).

## Risks

- Finding fainter edges also finds more in grain and text, which costs time and gives more chances for a misread.
- With the focus and zoom of BD-031 this case may become rare on phones that support it. It stays useful for other cameras and for pictures.

## Dependencies

No other briefs. Needs a camera frame from the owner. The screenshots are only on the owner's computer.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
