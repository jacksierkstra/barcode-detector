---
id: BD-001
title: Install the maintainability ratchet
area: harness
priority: P2
status: done
depends_on: []
required_context: []
optional_context: []
estimate: S
touches_harness: true
---

## Context

Nothing stopped complexity, size, dead code or duplication from growing. The owner asked for the
maintainability ratchet.

## Must Follow

- ADR-0001: the shipped library gains no dependency.

## Do Not

- Refactor existing code to get under a limit.

## Deliver

- `scripts/maintainability/` with its config and baseline, and a `maintainability` target.

## Acceptance Criteria

- `node scripts/maintainability/ratchet.mjs` passes, and fails on a new finding for each signal.
- `agent-check auto` runs it for changes to `src/` and `index.js`.

## Out of Scope

- Working off the baseline.

## Risks

- Blood's map and lint output can change between versions; the ratchet then fails, not passes.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs full`

## Decision/Outcome

- The owner approved two dev dependencies: `eslint` and `jscpd`. Not installed: `eslint-plugin-sonarjs`,
  `knip`, `dependency-cruiser` (too much for one shipped JS file).
- Limits and reasons are in `scripts/maintainability/config.json`. Findings that existed are in
  `baseline.json`. The unused constant `HEADER` was deleted instead of recorded.
