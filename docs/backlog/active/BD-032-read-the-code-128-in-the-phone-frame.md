---
id: BD-032
title: Read the Code 128 in the phone frame
area: src
priority: P2
status: todo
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
