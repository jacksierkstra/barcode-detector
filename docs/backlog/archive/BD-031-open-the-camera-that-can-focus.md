---
id: BD-031
title: Open the rear camera that can focus
area: lib
priority: P1
status: done
depends_on: []
required_context: [docs/adr/0002-typescript-layer-with-scanner-and-worker.md]
optional_context: []
estimate: M
touches_harness: true
---

## Context

On the demo page a Galaxy S25 with Chrome 159 reads the Data Matrix on a small box from a distance, but never the Code 128 above it,
`X001OKKKGR`. **Chrome opens a rear camera without autofocus.** Measured on that phone on 2027-01-02, through remote debugging:

| | `camera 2, facing back` | `camera 0, facing back` |
|---|---|---|
| Opened by `CAMERA` in `demo/camera.ts` | yes | no |
| `focusMode` it offers | `manual` | `manual`, `single-shot`, `continuous` |
| `focusDistance`, range | 0 to 0.79 | 0.1 to 4.05 |
| `zoom`, range | 1 to 8 | 1 to 8 |
| Frames with the whole Code 128 in view | 6 | 3 |
| Code 128 read from those by this library / zxing-cpp | 0 / 0 | 2 / 3 |

The frames are 1080×1920, at zoom 1 and 2, from about the same place above the box. The phone shifted a little between them.

- `getSettings()` is no help: camera 2 says `focusMode: continuous` too. Only `getCapabilities()` of an open track tells them apart.
- Asking does not help. With `facingMode: 'environment'`, each of these still opened camera 2: no size, `zoom: true`, and continuous
  focus as `ideal` or in `advanced`. Opening camera 0 by its `deviceId` worked.
- `getCapabilities()` of a device that is not open has no `focusMode`. The labels are only there once the visitor allowed a camera.
- Zoom was not needed at this distance: both readers read the Code 128 from camera 0 at zoom 1.

The owner chose a helper in the library, and for the demo a zoom of 2 at the start plus a control. That was before the cause was known.

## Must Follow

- `touches_harness` is set for additions to the browser and demo tests. No existing condition may get weaker.
- To find a camera that focuses, it has to be opened. So the helper opens the camera itself, apart from `Scanner`, which still never
  opens or stops one. The owner approved this on 2027-01-02.
- Judge a camera by its capabilities, not by its label or number: those differ per phone and browser.
- Stop each camera that is not used before opening the next: phones may allow only one at a time.
- When no rear camera offers continuous focus, or the browser does not tell, use the one that the browser chose, without an error.
- Keep the zoom within the range that the track reports.
- The code that the demo shows (`codeFor` in `demo/tuning.ts`) matches what the demo does.

## Do Not

- Open, switch, zoom or focus a camera from `Scanner`.
- Change the camera of the chart benchmark without saying so: `demo/scan.ts` also uses `openCamera`, and its runs must stay comparable.
- Loosen the decoder to read blurred pictures.

## Deliver

- One exported helper in `lib/` that opens a rear camera with continuous focus where there is one, and can set its zoom.
- The demo's camera through that helper, with a zoom control that is hidden where zoom is not supported. It starts at zoom 2, unless a
  check on the phone shows that zoom 1 reads as well; then the owner chooses.
- A camera hint that fits.
- README: the helper in the camera example, and why `facingMode` alone may give a camera that cannot focus.

## Acceptance Criteria

- On the owner's phone, the demo opens the camera that focuses, and reads both the Code 128 and the Data Matrix on the box. The outcome
  names the distance, the zoom, and how much longer starting the camera takes.
- Tests with stand-in cameras cover: the first focuses, only a later one does, none does, no capabilities, a camera that fails to open,
  and a zoom out of range. Each checks that every camera not returned was stopped.
- The demo test covers the zoom control, both shown and hidden.
- `cornerPoints` still fit the picture when zoomed.

## Out of Scope

- The sharp frame of camera 0 that we miss and zxing-cpp reads (BD-032).
- The torch, and letting the visitor choose a camera.

## Risks

- Trying cameras makes starting slower, and the picture may flicker.
- Other phones may have a rear camera with autofocus that is still a poor choice, such as a telephoto lens.
- Earlier chart runs on this phone probably used camera 2 as well. Then BD-024 and the numbers in BD-020 describe that camera.

## Dependencies

No other briefs. The last check needs the owner's phone and a deployed page.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered 2027-01-02. `openCamera` in `lib/camera.ts` opens the browser's choice of rear camera, and tries the others when that one
offers focus modes but not `continuous`. `zoomRange` and `setZoom` are separate functions, so a slider can use them too.

Checked on the Galaxy S25 with a local build, over remote debugging:

- The demo opened camera 0 by itself and read both the Code 128 and the Data Matrix, at 42 to 45 ms per frame.
- From one spot, with about 2 pixels per module at zoom 1. The distance was not measured:

| Round | Zoom 1: Code 128 / Data Matrix / frames | Zoom 2: Code 128 / Data Matrix / frames |
|---|---:|---:|
| 1 | 73 / 86 / 86 | 0 / 99 / 99 |
| 2 | 56 / 75 / 75 | 0 / 74 / 78 |
| 3 | 0 / 3 / 78 | 12 / 52 / 77 |

- At zoom 2 the Code 128 was partly outside the picture in the frame that was kept from round 1. Why round 3 was poor is not known: no
  frame of it was kept. So these numbers say little about zoom itself. The owner then chose zoom 1 for the start of the demo.
- The outlines of both codes at zoom 1, and of the Data Matrix at zoom 2, were where the codes are.
- Starting takes longer: 949 to 998 ms, against 386 to 432 ms for the browser's choice, four times each.
- Not tried: a resolution of 3840×2160, and other phones.
- The chart page still uses the browser's choice, which is camera 2 on this phone. BD-024 should decide whether it changes.
