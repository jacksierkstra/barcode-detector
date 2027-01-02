---
id: BD-031
title: Focus and zoom the camera for small 1D codes
area: lib
priority: P1
status: todo
depends_on: []
required_context: [docs/adr/0002-typescript-layer-with-scanner-and-worker.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

On the demo page a Galaxy S25 with Chrome reads the Data Matrix on a small box from a distance, but never the Code 128 above it,
`X001OKKKGR`. Three screenshots, which are only on the owner's computer, show why. The sizes and blur are estimates, from fitting the
known text to the grey values:

| Shot | Camera pixels per module | Blur (sigma) | This library | zxing-cpp | zbar |
|---|---:|---:|---|---|---|
| far | 1.85 | 0.5 modules, 0.9 pixels | no | only when enlarged 2 or 4 times | no |
| middle | 2.8 | 1.1 modules, 3 pixels | no | no | no |
| near | 3.8 | 1.3 modules, 5 pixels | no | no | no |

- Of generated pictures of the same code at 1.85 pixels per module, we read 20 of 20 with a blur of 0.5 modules and 0 of 20 with 0.7.
  The far shot is on that edge, the others are far past it.
- Coming closer adds more blur than pixels. The code must get larger while the phone stays where it can focus.
- `CAMERA` in `demo/camera.ts` asks only for the rear camera and 1920×1080, not for a focus mode or a zoom.

Three photos of the same box with the phone's own camera app, also only on the owner's computer, are sharp: main lens (5.4 mm, f/1.8),
no zoom, 3000×4000. We read the Code 128 in all three, and in the two closer ones also when shrunk to 810×1080, at 1.3 and 2
pixels per module. The box fills 36% and 57% of the width of those two. In the middle and near screenshots it fills about 45% and 62%,
if the browser's 9:16 picture is cut from the same 3:4 one. So at about the distance where the browser's picture is blurred, the
phone can focus. **The browser's focus is the first suspect**, before zoom or resolution.

Not known: whether the browser uses the same lens and which focus mode, whether it was still focusing (the screenshots were taken within
6 seconds, while the phone moved), which zoom it offers, and whether that zoom adds detail.

The owner chose a helper in the library, and for the demo a zoom of 2 at the start plus a control.

## Must Follow

- `touches_harness` is set for additions to the browser and demo tests. No existing condition may get weaker.
- Measure on the phone first: what `getCapabilities()` and `getSettings()` of the track say about `focusMode`, `focusDistance`, `zoom`
  and size, and which camera it is. Then hold the phone still for some seconds at each distance, and scan the same label at zoom 1, at zoom 1 with continuous focus, at zoom 2, and at zoom 1 in 3840×2160. Choose from
  those results.
- The helper works on a camera that the caller opened. The library still never opens or stops one.
- A browser or camera without control of focus or zoom keeps working as now, without an error.
- Keep the zoom within the range that the track reports.
- The code that the demo shows (`codeFor` in `demo/tuning.ts`) matches what the demo does.

## Do Not

- Zoom or focus from `Scanner` by itself.
- Change the camera of the chart benchmark: `demo/scan.ts` also uses `openCamera`, and its runs must stay comparable.
- Loosen the decoder to read the blurred shots.

## Deliver

- The measurements, in the outcome.
- One exported helper in `lib/` that asks a camera for continuous focus and a zoom, and tells which zoom is in effect and its range.
- The demo's camera at zoom 2 where supported, or at what the measurements favour, with a zoom control that is hidden otherwise.
- A camera hint that fits: stay back and zoom in, instead of only moving back.
- README: the helper in the camera example, and why zooming from a distance beats coming closer.

## Acceptance Criteria

- On the owner's phone, the demo reads the Code 128 on the box and still reads its Data Matrix. The outcome names the distance and zoom.
- Tests with a stand-in track cover: focus and zoom supported, only one of them, neither, a zoom out of range, and a refused constraint.
- The demo test covers the zoom control, both shown and hidden.
- `cornerPoints` still fit the picture when zoomed.

## Out of Scope

- Reading the far shot without zoom. zxing-cpp reads it when enlarged, so there is a gap in `src/` (BD-032).
- Choosing between several rear cameras, and the torch.

## Risks

- Zoom may only enlarge pixels, without more detail. The alternative is a higher resolution, with four times the pixels to examine.
- The camera may already focus continuously, and still choose the carpet or focus too slowly. Then a focus mode changes nothing, and
  zoom, resolution or another way to focus must help.
- Zoom 2 halves the width of the view, so large codes need more distance.

## Dependencies

No other briefs. Measuring needs the owner's phone and a deployed page.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
