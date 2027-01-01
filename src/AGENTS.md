# src — the Blood library

Root rules: [AGENTS.md](../AGENTS.md). What each file does: [README.md](../README.md), "Layout".

Blood is new and changes fast, so do not write it from memory. `blood guide` has the syntax,
`blood guide std` the library, and `blood guide ffi` the WebAssembly rules.

## What goes wrong untold

- Indexes and lengths are `u64`; pixel coordinates are `i64`. Convert with `.to_u64()` after the bounds check.
- Integer overflow and out-of-range indexes trap, and a trap kills the wasm instance. Narrowing casts
  such as `.to_u8()` silently keep the low bits.
- A test title is a definition: `test "sum"` clashes with `fn sum`.
- `priv fn Type.method` is visible only in its own file. A `priv` free function is visible to the whole namespace.
- Set `BLOOD_CPU=-mno-simd128` only for the wasm build (the `Makefile` does). It breaks `blood test`.
- `dbg` prints nothing on wasm. To trace, run the code natively from a scratch copy outside the repo.

## Size

- Use `ranked` and `same_bytes` from `src/util.blood`, not `sort_by` and `.eq`: `std` compiles those again
  for every use, which was a third of the module.
- A trap in `dist/barcode.wasm` does not record where it happened. To find out, run `make KEEP_TRAPS=1`.
- `make` prints the raw and gzip size. Report both when a change moves them by more than 1 KB.

## Contracts with other files

- Format ids and the record layout in `src/root.blood` are read by `lib/wasm.ts` (`FORMATS`, `readResults`).
  Change both sides together.
- A misread is worse than a miss. A decoder verifies the checksum or error correction before it reports; a format that
  may lack one needs the extra proof of ADR-0003.

Check: `node scripts/agent-check.mjs blood wasm`
