---
id: BD-032
title: Read the Code 128 in the phone frame
area: src
priority: P2
status: done
depends_on: []
required_context: [src/AGENTS.md, docs/research/comparison-with-zxing-cpp.md]
optional_context: [docs/backlog/archive/BD-031-open-the-camera-that-can-focus.md]
estimate: M
touches_harness: true
---

## Context

A 1080×1920 frame from Chrome on a Galaxy S25, from the rear camera that focuses (BD-031), shows a whole Code 128 (`X001OKKKGR`), about
3 pixels per module and sharp to the eye. zxing-cpp 3.2.0 reads it. We do not. The owner's computer has it as
`.scratch/code128/missed-main-camera.png`, which git ignores. Of two other frames from that camera with the whole code we read both.

What was tried on it, with `code_128` only:

- Strips of 40 rows, in which every row is examined: not read. So the distance between the examined lines is not the cause.
- Scaled to 50, 75 and 150%: not read.
- Cropped to the label and turned by -1 or -2 degrees: read. Turned by -3, 1, 2 or 3: not read.

So it is close to readable. The cause is unknown: the slant, the light or the sharpening by the phone may each play a part.

Small bars are not the problem by themselves: in photos of the same label with the phone's camera app we read it down to 1.3 pixels per
module, including two sizes that zxing-cpp misses. The screenshots that led to this brief came from the camera without autofocus, and
are no longer a goal.

## Must Follow

- `touches_harness` is set for a new fixture and tests. No existing condition, limit or fixture may get weaker.
- Find out which step gives up, in `src/runs.blood`, `src/util.blood` or `src/code128.blood`, before changing anything.
- Look closer only where a line looks like a Code 128, as `like_ean` does for EAN.

## Do Not

- Lower `MARGIN`, or accept fewer agreeing lines or a wrong check symbol.
- Enlarge, turn or crop the frame to make it readable.
- Commit a picture that shows more than the label with the Code 128. On 2027-01-02 the owner approved a grey crop of just that label.

## Deliver

- The cause, and a fix in `src/`.
- A test with the grey crop of the label, and a check of the whole frame on the owner's computer.
- The README's limits, where they change.

## Acceptance Criteria

- The frame gives `X001OKKKGR` as `code_128` with `DEFAULT_FORMATS`.
- `test/misread.test.mjs` finds no misread in any format.
- `node test/frames-browser.mjs` has no misreads, and no row reads fewer frames than before.
- `npm run bench` on an idle machine: at most 10% more time for `DEFAULT_FORMATS`, in any row. The outcome has the numbers.

## Out of Scope

- Pictures from a camera that is out of focus, and choosing the camera (BD-031).
- Codes in perspective (BD-029).

## Risks

- Finding fainter edges also finds more in grain and text, which costs time and gives more chances for a misread.
- One frame is little to go on. A fix may fit only this one.

## Dependencies

No other briefs. Needs the frame on the owner's computer.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

**Cause:** the widths of the bars, not the slant. Every bar of two modules or more is about half a module too thin. Bright paper does
that; whether the phone's sharpening adds to it, one frame does not tell. The narrowest bars are not too thin: they are too pale to reach full black, and measure about right. `closest` in `src/util.blood` allows
for bars that are all equally thin, not for this mix. It then took the third `K` for another symbol, with enough margin, so the check
symbol was wrong; on other lines the stop was the one in doubt. `Luma.edges` finds all runs, and the quiet zones are fine.

**Built:** when a line has a Code 128 start behind a quiet zone but gives no text, `code128_evened` in `src/code128.blood` looks for
the stop and moves all edges by the same distance, so that the stop's four bars become 8 of its 13 modules. Then the line is decoded
once more. It is what `even_out` does for EAN. `MARGIN`, the number of agreeing lines and the check symbol are as before; the second
try needs more than twice the margin (`1 / 3` instead of `1 / 7` of a module). `closest` now takes the margin, and reads the number of
modules off its table.

**Measured:**
- The whole frame gives `X001OKKKGR` with `DEFAULT_FORMATS`, next to its Data Matrix. With 0 to 39 rows cut off the top, so that
  other lines are examined, it reads 40 of 40 times (was 0). The label turned by up to 4 degrees and the frame at 50 to 150% read too.
- `test/misread.test.mjs` passes. `test/frames-browser.mjs` has no misreads, and every row reads as many frames as before.
- `npm run bench`, median of four alternating runs of the old and new module, for `DEFAULT_FORMATS`: +2.5% for the Code 128 frame
  (9.51 to 9.75 ms), -1.0 to +0.1% for the others. For the 1D formats alone: +5.2% for Code 128, at most +1.1% for the others. The load
  average was 2 to 4, so the machine was not quite idle.
- The module grew by 1.7 KB (0.6 KB gzipped).

**Left out:**
- Reading lines closer together where one looks like a Code 128: almost every line through this label reads now.
- The README's limits: none changed. Only the module's size did.

**Surprises:**
- The second try is skipped when the bars are less than a fifth of a module off. Without that, random blurred codes with good
  bars were misread more often: 16 of 49,000. With it there were 4, as many as before. With bars 0.2 to 0.5 modules
  too thin or too fat there were 187 misreads in 294,000 (was 168), while far more were read: at blur 0.4 and bars half a module too thin,
  100% instead of 93%.
- A margin of half a module instead of a third gives fewer misreads, but leaves a gap of 18 rows in the middle of this label. A tight
  crop was then reported as two labels.
- Blurring the frame a little more (`magick -blur 0x1`) still makes it unreadable.
