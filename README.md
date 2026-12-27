# barcode-detector

A small barcode reader written in [Blood](https://github.com/anomalyco/blood) and compiled to
WebAssembly. One 75 KB file (33 KB gzipped) with no imports, no SIMD and no dependencies, plus a thin
ES module for browsers and Node.

Reads **EAN-13, EAN-8, UPC-A, Code 128 / GS1-128, QR Code** and **Data Matrix** (ECC 200), several per
image, in any quarter turn (2D codes at any angle), mirrored or not.

## Use

```js
import { createDetector } from 'barcode-detector'

const detector = await createDetector() // or pass a URL, bytes, Response or WebAssembly.Module

// ImageData, canvas, <img>, <video>, ImageBitmap, VideoFrame, Blob, or raw { data, width, height }
const codes = await detector.detect(image, { formats: ['ean_13', 'data_matrix'] })
// [{ format: 'ean_13', text: '4006381333931', bytes, gs1: false, cornerPoints: [{ x, y }, …] }]

// A camera MediaStream, a playing <video>, or a ReadableStream of any of the above
const stop = new AbortController()
for await (const codes of detector.scan(cameraStream, { signal: stop.signal })) {
  console.log(codes[0].text)
  stop.abort()
}
```

`scan` yields only frames that contain a code and skips stale frames. Leave out `formats` to look for
everything; naming fewer is faster. Node has no built-in picture decoder, so pass it raw pixels:
grey or RGBA bytes, with an optional `stride`.

## Build and test

Needs Blood 0.0.25, clang 16+ and `wasm-ld` (or Rust, whose bundled linker `build.sh` finds).

```sh
./build.sh               # dist/barcode.wasm
npm ci                   # analysers for `node scripts/agent-check.mjs full`; nothing else needs them
npm test                 # unit tests, build, 221 symbols under 18 distortions, API tests
npm run test:browser     # every browser source in headless Chromium, with a fake camera
npm run bench
node test/fixtures/generate.mjs   # rewrite the fixtures (needs zint)
```

## Size and speed

Median milliseconds for a cluttered 1280×720 grey frame, Node 26 on an arm64 Linux machine:

| Formats | ms |
|---|---:|
| 1D only | 2–3.5 |
| QR only | 2.5 |
| Data Matrix only | 3.5 |
| all | 5–6 |

`OPT=2 ./build.sh` trades a larger file for slightly faster detection.

## Limits

- 1D codes are read along straight rows and columns, so at least two scanlines must cross the whole
  code. Short codes tolerate about 20° of skew, long ones only a few degrees.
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

`src/image.blood` thresholds the image; `linear`, `qr` and `datamatrix` find and decode;
`grid` (perspective sampling), `rs` (Reed-Solomon) and `util` are shared; `root` is the export.

## License

[MIT](LICENSE)
