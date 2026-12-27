---
id: BD-006
title: Publish a demo page on GitHub Pages
area: demo
priority: P2
status: done
depends_on: []
required_context: [docs/adr/0002-typescript-layer-with-scanner-and-worker.md, README.md]
optional_context: []
estimate: L
touches_harness: true
---

## Context

Trying the library means cloning it and installing a pre-alpha compiler. The owner approved a demo page, its
sections, the printed-label look, and a GitHub Actions workflow that deploys it on every push to `main`.

## Must Follow

- The demo uses the library as a consumer does: `import … from 'barcode-detector'`, on the files in `dist/`.
- Barcode text is untrusted: never markup, never opened by itself.
- The camera opens only after a click and stops when the visitor leaves it. Images never leave the browser.

## Do Not

- Change `src/` or `lib/`. Report a library bug instead of working around it.
- Tell visitors to `npm install barcode-detector`: that name belongs to another project.
- Load anything from another host.

## Deliver

- `demo/`, built into `site/` by `npm run build:demo`.
- A Pages workflow that tests, builds and deploys.
- A browser test of the built page, and checks and docs that cover `demo/`.

## Acceptance Criteria

- Without permissions or clicks, the page reads all six formats from a moving scene.
- Camera and image files work, with and without the worker.
- The shown code matches the chosen settings.
- The torture test shows both readable and unreadable codes.

## Out of Scope

Publishing to npm, sample photographs, comparison with the browser's own `BarcodeDetector`.

## Risks

- Headless Chromium says nothing about iOS Safari; the owner tests the camera on a phone.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered `demo/`, built into `site/`, and `.github/workflows/pages.yml`, the first CI. It runs the raw check commands and
deploys only when they pass. Blood is installed by a pinned checksum.

- The symbol renderer moved from `test/render.mjs` to `demo/symbol.ts`, so the page and the tests distort alike.
- A fixture with the page's own address was added: the page shows it so that visitors can open it on a phone.
- The scene pauses out of view, so browser tests need a window tall enough to show it.
- Seen once and never again in about 25 loads: a load on a busy machine in which the scene did not start. Cause unknown.
