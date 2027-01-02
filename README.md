# barcode-detector

[![CI and demo page](https://github.com/jacksierkstra/barcode-detector/actions/workflows/pages.yml/badge.svg)](https://github.com/jacksierkstra/barcode-detector/actions/workflows/pages.yml)
[![Release](https://github.com/jacksierkstra/barcode-detector/actions/workflows/publish.yml/badge.svg)](https://github.com/jacksierkstra/barcode-detector/actions/workflows/publish.yml)
[![npm](https://img.shields.io/npm/v/@jacksierkstra/barcode-detector)](https://www.npmjs.com/package/@jacksierkstra/barcode-detector)
[![License](https://img.shields.io/github/license/jacksierkstra/barcode-detector)](LICENSE)

A small barcode reader written in [Blood](https://github.com/anomalyco/blood) and compiled to
WebAssembly, with a typed, event-based API in TypeScript for browsers and Node. The WebAssembly file is 81 KB
(38 KB gzipped) with no imports and no SIMD; the compiled TypeScript adds 10 KB gzipped. No dependencies.

**[Try the demo](https://jacksierkstra.github.io/barcode-detector/)** with your camera or an image.

Reads **EAN-13, EAN-8, UPC-A, Code 128 / GS1-128, QR Code** and **Data Matrix** (ECC 200), several per
image, in any quarter turn (2D codes at any angle), mirrored or not. **Code 39**,
**Interleaved 2 of 5** (also ITF-14), **Codabar**, **Code 93** and **Code 11** are read only when `formats` names them.

```sh
npm install @jacksierkstra/barcode-detector
```

## Scan a camera or video

```ts
import { BarcodeFormat, createDetector, EventType, openCamera, ScanMode, Scanner, StopReason } from '@jacksierkstra/barcode-detector'

const detector = await createDetector({ worker: true })
const scanner = new Scanner(detector, { mode: ScanMode.Single, formats: [BarcodeFormat.Ean13], timeout: 10_000 })

scanner.addEventListener(EventType.Detect, ({ barcodes }) => console.log(barcodes[0].text))
scanner.addEventListener(EventType.Error, ({ error }) => console.error(error))
scanner.addEventListener(EventType.Stop, ({ reason }) => {
  if (reason === StopReason.Timeout) console.log('nothing found')
  camera.getTracks().forEach((track) => track.stop())
})

const camera = await openCamera()
scanner.start(camera)
```

`openCamera({ width, height })` opens a rear camera at 1920×1080 or the size you give, one with autofocus if the browser tells
which has it. `getUserMedia` with just `facingMode: 'environment'` may give one without: Chrome on a Galaxy S25 does, and
its picture of a small barcode stays blurred at any useful distance. Finding the right one means opening the cameras one by one.

Small codes need distance to be sharp and zoom to be large enough. `zoomRange(camera)` gives the `min`, `max` and `step`, or
`undefined` if the camera cannot zoom. `setZoom(camera, 2)` zooms within that range, and does nothing without one.

`start` takes a camera `MediaStream`, a `<video>`, a `ReadableStream` of images, or one image. The scanner never
opens or stops the camera. While the page is hidden, the browser delivers no video frames, so scanning a camera or
video pauses; `timeout` keeps running. A stopped scanner can start again, with any source. `detector.close()` ends the worker
and frees the memory.

| Mode | Behaviour |
|---|---|
| `ScanMode.Continuous` (default) | Goes on until the source ends, the timeout passes or you call `stop()` |
| `ScanMode.Single` | Stops at the first frame with a barcode |

| Event | Field | Fires |
|---|---|---|
| `EventType.Detect` | `barcodes` | Continuous: when barcodes come into view, once per appearance. Single: once, with all barcodes of the frame |
| `EventType.Frame` | `barcodes`, `duration` | After every examined frame, also without barcodes. Use it to draw an overlay |
| `EventType.Error` | `error` | When the source or detector fails. `Stop` follows |
| `EventType.Stop` | `reason` | Once per run, with a `StopReason`: `Found`, `Ended`, `Timeout`, `Stopped` or `Error` |

In continuous mode a barcode counts as gone after `repeatAfter` ms (default 1000) out of view. Two labels with the
same format and text count as one in `Detect`; `Frame` has both.

## Read one image

```ts
// ImageData, canvas, <img>, <video>, ImageBitmap, VideoFrame, Blob, or raw { data, width, height }
const barcodes = await detector.detect(image, { formats: [BarcodeFormat.Ean13] })
// [{ format: 'ean_13', text: '4006381333931', bytes, gs1: false, cornerPoints: [{ x, y }, …] }]
```

`cornerPoints` are pixels of the original frame, whatever the options. Node has no built-in picture decoder, so
pass it raw pixels: grey or RGBA bytes, with an optional `stride`.

`lib/types.ts` documents every option. `createDetector({ wasm })` takes a URL, bytes, a `Response` or a
`WebAssembly.Module` when `barcode.wasm` is not next to the script.

## Save resources

All but `maxFps` and `worker` also work on `detect`.

| Option | Effect |
|---|---|
| `maxFps` (default 15) | Half the frames is half the work |
| `region` | Examines only a part, in fractions: `{ x: 0, y: 0.25, width: 1, height: 0.5 }` |
| `maxSize` | Shrinks frames to this many pixels on the longest side. Keep at least 2.5 pixels per module (the narrowest bar or square); below that, codes get missed |
| `formats` (default `DEFAULT_FORMATS`) | 1D, QR and Data Matrix each cost time. One 1D format costs as much as all of them |
| `worker: true` | Same work, but off the page's thread, so the page stays smooth. Browsers only |

A lower camera resolution in `getUserMedia` saves more than `maxSize`, because the smaller frame is also cheaper to
read. Without a size, browsers may pick 640×480: a phone then has to come closer to a barcode than it can focus.

## Build and test

Needs Blood 0.0.25, Node, `make`, clang 16+ and `wasm-ld` (or Rust, whose bundled linker the `Makefile` finds).

```sh
npm ci                   # TypeScript and the analysers
npm run build            # dist/: barcode.wasm, ES modules and type declarations
npm test                 # unit tests, build, type checks, every fixture under 18 distortions, phone pictures, random blurred codes, API and scanner tests
npm run test:browser     # every browser source and the demo page in headless Chromium, with a fake camera
npm run build:demo       # site/: the demo page, from dist/
npm run bench
node test/fixtures/generate.mjs   # rewrite the fixtures (needs zint)
```

## Size and speed

Median milliseconds for a cluttered 1280×720 grey frame, Node 26 on an arm64 Linux machine:

| Formats | ms |
|---|---:|
| 1D in `DEFAULT_FORMATS` | 2–4.5 |
| QR only | 2.5 |
| Data Matrix only | 3.5 |
| `DEFAULT_FORMATS` | 6.5–9 |

`DEFAULT_FORMATS`, by frame size and option. `region` is the middle quarter of the frame, `maxSize` half its width:

| Frame | ms | `region` | `maxSize` |
|---|---:|---:|---:|
| 1280×720 grey | 6.6 | 3.7 | 4.1 |
| 1920×1080 grey | 12.1 | 5.6 | 6.6 |
| 1920×1080 RGBA | 15.1 | 6.8 | 9.9 |
| 3840×2160 RGBA | 46.5 | 16.7 | 30.6 |

`make OPT=2` trades a larger file for slightly faster detection. The build removes the source location that
Blood records before each trap; `make KEEP_TRAPS=1` keeps it, for debugging.

## Benchmark your phone

Two pages measure different things. Both can submit the results as a GitHub issue.

| Page | Measures | Needs |
|---|---|---|
| [Generated frames](https://jacksierkstra.github.io/barcode-detector/frames.html) | Which codes are read in bad light, blur, glare, at an angle and so on, misreads, and the decoding time | Only the phone, with WebGL 2, for about a minute |
| [Chart](https://jacksierkstra.github.io/barcode-detector/benchmark.html) | The smallest code that the camera and the detector read together, and the time per camera frame | A computer that shows the chart |

**Generated frames:** the graphics chip draws the same 400 frames every time. Compare results of the same set (`demo/frame-set.ts`)
only. The results have a hash of all pixels: if it differs too, the chips rounded differently, which can change a frame at the
edge of readable. Times leave out getting pixels from a camera. `node test/frames-browser.mjs` does the same on a computer.

**Chart:** move the phone slowly closer and further away; after about 15 seconds it reports the smallest size it read of 1D, QR
and Data Matrix codes, in camera pixels per module. Compare results of the same chart version (`demo/chart.ts`) only.

## Limits

- 1D codes are read along straight rows and columns, so at least two scanlines must cross the whole
  code. Short codes tolerate about 20° of skew, long ones only a few degrees.
- In perspective, the modules at one end of a 1D code may be about half as wide as at the other (EAN, UPC), or two thirds
  (Code 128, Code 93).
- Code 39 has no checksum that a reader can rely on, so it needs more proof: three agreeing scanlines, a full quiet zone
  inside the image on both sides, and at least three characters. A check digit, if there is one, stays in the text. Full ASCII
  pairs such as `+A` are not turned into `a`.
- Interleaved 2 of 5 (`itf`) needs the same proof with at least six digits, and lines that agree over three modules in a row,
  because its start and stop also occur inside a code. If white paper or glare covers one end, the rest can still look
  like a complete, shorter code: check the length if you know it. A check digit stays in the text.
- Codabar needs the same proof as Code 39, with at least three characters between its start and stop letters. The letters,
  A to D, are part of the text.
- Code 93 always has two check characters, which are verified and left out of the text. Its shift pairs are turned into
  full ASCII. Codes that are split over several symbols are not joined.
- Code 11 may have no, one or two check digits, and nothing in the symbol tells which. They stay in the text, which has at
  least four characters. If the last two are right check digits, two agreeing scanlines with full quiet zones are enough;
  otherwise it needs the proof of Interleaved 2 of 5, for the same reason. In one part of a slanted code
  out of 121, the last two digits happen to be right, so a tilted code can, rarely, give a shorter text: check the
  length if you know it.
- Large QR codes (version 13 and up) can fail under strong perspective.
- Not supported: light-on-dark codes, curved surfaces, heavy blur, and other formats.
- Blood is pre-alpha. The compiler version is pinned in `package.blood`; expect work when upgrading.

## Without JavaScript

The module exports `memory`, `blood_alloc(size, align)`, `blood_free(ptr, size)`,
`__wasm_call_ctors()` (call once, first) and:

```
bd_detect(pixels, pixels_len, width, height, stride, channels, formats, out, out_len) -> i32
```

It returns the number of records in `out`, `-1` for bad arguments or `-2` if `out` is too small.
`src/root.blood` documents the record layout and format bits.

## Layout

`src/image.blood` thresholds the image for `qr` and `datamatrix`; `runs` measures bars and spaces; `linear`, `qr` and `datamatrix` find codes;
`ean`, `code128`, `code39`, `itf`, `codabar`, `code93` and `code11` decode for `linear`;
`grid` (perspective sampling), `rs` (Reed-Solomon) and `util` are shared; `root` is the export.

In `lib/`, `scanner` runs the modes and events, `frames` follows live sources, `pixels` turns a source into pixels,
`wasm` calls the module, and `worker-detector` and `worker` are the two sides of the worker.

`demo/` is the demo page. `.github/workflows/pages.yml` tests, builds and publishes it on every push to `main`.
Both workflows run `.github/actions/verify`, which installs Blood with a fixed checksum, so change that with the version
in `package.blood`.

## Release

[release-please](https://github.com/googleapis/release-please) keeps a pull request open with the next version and its changelog,
made from the commits on `main`: `fix` and `perf` raise the patch version, `feat` the minor version, and a `!` marks a breaking
change, which also raises the minor version until 1.0. Merging it is the release: `.github/workflows/publish.yml` tags the commit,
tests it and publishes it to npm.

## License

[MIT](LICENSE)
