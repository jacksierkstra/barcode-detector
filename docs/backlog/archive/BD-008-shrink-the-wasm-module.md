---
id: BD-008
title: Shrink the wasm module without losing functionality
area: src
priority: P2
status: done
depends_on: []
required_context: [src/AGENTS.md, build.sh, docs/adr/0001-import-free-scalar-wasm-in-blood.md]
optional_context: [test/bench.mjs]
estimate: M
touches_harness: true
---

## Context

`dist/barcode.wasm` is 75,897 bytes (33,515 gzipped, 29,271 with brotli), of which 71.7 KB is code. The linker pads
every relocated number to five bytes, and each overflow and bounds check carries its own source location.

`touches_harness` is set because the build gets a script in `scripts/`, tested by the `harness-tests` check.

## Must Follow

- Every overflow and bounds check stays. Only the record of where it failed may go.
- Keep a source change only if it saves at least 200 bytes raw, does not grow the gzip size, and leaves
  `npm run bench` within noise.

## Do Not

- Add a dependency, such as `binaryen`.
- Use `@overflow(wrap)` to save bytes: a bug would continue with a wrong number.
- Write through `.blood/bin/wasm-ld` on an old checkout: there it is a symlink to Rust's linker.

## Deliver

- `build.sh` links without padding and strips trap locations; `KEEP_TRAPS=1` keeps them.
- `scripts/strip-traps.mjs` with tests.
- Smaller code in `src/`, where that pays off.

## Acceptance Criteria

- `dist/barcode.wasm` is under 67,000 bytes and still has no imports and no SIMD.
- The build fails, rather than shipping an unstripped or broken file, when the pattern no longer matches.

## Out of Scope

- One module per format, which ADR-0001 rules out.

## Risks

- A Blood upgrade can change how checks are compiled. The script then fails the build.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo harness-tests`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

`dist/barcode.wasm` went from 75,897 to 62,012 bytes (gzip 33,515 to 29,896, brotli 29,271 to 26,377). Speed is
unchanged at 720p and 2160p.

| Change | Raw after | Gzip after |
|---|---:|---:|
| `--compress-relocations`, through a linker wrapper that `build.sh` writes to `.blood/bin/wasm-ld` | 70,540 | 32,922 |
| `scripts/strip-traps.mjs` | 65,740 | 30,806 |
| Source: EAN matching and symbol checks shared, Data Matrix placement in a table, `DM_SIZES` as `u16`, blob outlines built when needed, one function to write output words and one to add runs | 62,012 | 29,896 |

- Old and new modules gave identical results, corners included, on 1,935 random distorted, noisy or cluttered frames.
- Tried and left out: `Vec<u8>` for `Vec<bool>` (larger), removing `@inline` (no change), slicing the window in
  `is_finder` and `code128_symbol`, and a shared constructor for `Found` (each under 200 bytes).
- `--compress-relocations` does not combine with `--symbols`. For function names, call `blood build` with the real
  linker in `BLOOD_WASM_LD`.
- The maintainability baseline went from 23 to 20 entries.
