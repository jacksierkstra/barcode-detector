---
status: accepted
---
# ADR-0002: A TypeScript layer with an event-based scanner and an optional worker

Scope: `lib/`, `package.json`, `tsconfig.json`

## Decision

- Everything around the wasm module is written in TypeScript in `lib/`. `tsc` compiles it to ES modules and
  type declarations in `dist/`. There is no bundler and no handwritten JavaScript or `.d.ts` in the package.
- `detect` reads one image. `Scanner` is the only way to follow a video or stream. It reports through typed events
  on the standard `EventTarget`.
- Closed sets of values (event types, stop reasons, modes, formats) are `as const` objects with a type of the
  same name, not `enum`: `enum` is not erasable syntax, and Node and the maintainability check strip types.
- Detection can run in a module worker, on request. There is no silent fallback when a worker cannot start.
- ADR-0001 holds: one wasm file, no imports, no SIMD, no runtime dependencies.

## Why

Every consumer of a frame iterator had to write the same throttling, repeat filtering and stop logic. Types are
part of the API, so they come from the source instead of a second file that can drift.

## Consequences

- Building needs `npm ci`: `typescript` is a dev dependency.
- The package has a second entry file, `worker.js`, that bundlers must find through `new URL(…, import.meta.url)`.
