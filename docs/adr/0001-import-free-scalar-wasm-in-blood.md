---
status: accepted
---
# ADR-0001: One import-free, scalar WebAssembly module, written in Blood

Scope: `src/`, `Makefile`, `package.blood`

## Decision

- The detector is written in Blood and ships as a single `.wasm` file with no imports, called through one
  export, `bd_detect`.
- The build has no SIMD, so it runs on engines that lack it.
- The TypeScript layer around it (ADR-0002) targets browsers and JS runtimes. It has no dependencies.

## Why

The library has to be fast, small and run everywhere. A module without imports needs nothing from its
host. One scalar file avoids feature detection and a second artifact to test.

## Consequences

- Blood is pre-alpha: the compiler is pinned in `package.blood`, and upgrades can break the source.
- A SIMD build, native hosts and new runtime dependencies each need a new ADR. Add SIMD only when a
  benchmark (`npm run bench`) shows it is worth a second file.
