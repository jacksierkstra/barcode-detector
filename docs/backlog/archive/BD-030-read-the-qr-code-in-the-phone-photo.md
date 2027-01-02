---
id: BD-030
title: Read the QR Code in the phone photo
area: src
priority: P2
status: done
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

Delivered 2027-01-02. `phonePhoto` gives all six of its codes with `DEFAULT_FORMATS`; `test/api.test.mjs` checks that.

- **Cause:** a line is drawn directly around the code. It thickens the outer side of the finders' rings. For one finder that side was 8 pixels
  where 5.1 was expected, just over the slack of half a module, so `cross_section` in `src/qr.blood` refused it. The threshold is
  fine, so this is not the cause of BD-028.
- **Fix:** if the widths are no finder, `finder_size` tries again with the thicker outer side as thin as the other one.
- 312 pictures of turned codes with a line of 3 pixels around them, at 5 pixels per module: 304 read instead of 183. Thinner
  lines gave no trouble before either. With 4 pixels only 19 are read: `is_finder` then refuses the rows too, which was left as it is.
- Generated frames, set 1: 250 of 384 read instead of 249 (QR Code, shadow edge), no misreads. No row reads fewer.
- `npm run bench` shows no difference in time. The module grew from 78,600 to 78,699 bytes (gzip 37,054 to 37,094).
