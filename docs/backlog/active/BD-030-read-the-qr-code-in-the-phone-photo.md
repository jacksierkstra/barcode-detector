---
id: BD-030
title: Read the QR Code in the phone photo
area: src
priority: P2
status: todo
depends_on: []
required_context: [docs/research/comparison-with-zxing-cpp.md]
optional_context: [docs/backlog/archive/BD-010-read-the-data-matrix-in-the-phone-photo.md]
estimate: S
---

## Context

`test/fixtures/phone-photo.grey.gz` (`phonePhoto` in `test/render.mjs`) shows a QR Code that says
`https://jacksierkstra.github.io/barcode-detector/`. We miss it, also when asked for `qr_code` only. zxing-cpp reads it: version 3, with
corners at about (314, 189), (250, 92), (348, 30) and (410, 128), so 4 pixels per module and turned. The cause is unknown.

## Must Follow

- Find out which step of `src/qr.blood` gives up, before changing anything.

## Do Not

- Crop, scale or brighten the picture to make it readable.

## Deliver

- The cause, a fix, and a test with the whole photo.

## Acceptance Criteria

- `phonePhoto` gives the text above as `qr_code`, and still gives its other codes, with `DEFAULT_FORMATS`.
- `node test/frames-browser.mjs` has no misreads, and no row reads fewer frames than before.

## Out of Scope

- The generated frames that are missed (BD-028).

## Risks

- The cause may be the threshold. Then it belongs in BD-028, and this photo becomes one of its tests.

## Dependencies

None. BD-028 may have the same cause.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
