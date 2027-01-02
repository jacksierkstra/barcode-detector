# AGENTS.md

## Project
A barcode detector: a Blood library compiled to one WebAssembly file (`dist/barcode.wasm`, not
committed), and a small TypeScript layer (`lib/`) for browsers and Node. It must stay small, fast and free of
runtime dependencies. Usage, limits and layout: `README.md`.

## Instruction priority
1. This file
2. Nested `AGENTS.md` in the directory you are working in
3. The task brief (`docs/backlog/active/`)
4. ADRs (`docs/adr/`), then `README.md`
5. Existing code and nearby tests

Higher wins on **rules**: what to do, how, and what never to do. On **facts** — a path, a name, a
command, what the code does today — the repository wins over every doc, this file included. A doc
that names something the code does not have is stale: follow the code, and fix the stale line in
the same change or report it (file and line). **If two sources disagree on a rule — or docs and code
disagree on a constraint relevant to your change — stop and report it. Do not pick one.**

**must** / **never** are absolute. **should** is a strong default; deviating requires a stated
reason. **may** is optional. Conditional qualifiers ("when affected") scope a rule to changes that
touch that concern — they are not discretion to skip a guardrail.

## Read order
1. This file. 2. The nested `AGENTS.md` for the area you touch. 3. The brief, then only the docs its
`required_context` names.

Never read for orientation: `dist/`, `site/`, `.blood/`, `test/fixtures/fixtures.json`, `docs/backlog/archive/`.

**Stop reading when you know:** the task goal, the affected area, the constraints that apply, the
files you will change, and the verification command.

## Boundaries
- The wasm module has no imports and no SIMD (`docs/adr/`; `test/api.test.mjs` enforces it).
- Runtime dependencies stay at zero, in `package.blood` and `package.json` (`guardrails`).
- Detection and decoding live in `src/`. `lib/` handles sources, scheduling, events and turning bytes
  into text (ADR-0002).
- `demo/` imports `@jacksierkstra/barcode-detector` as a consumer does, and loads nothing from other hosts.

## Generated files — never hand-edit
| File | Regenerate with |
| --- | --- |
| `scripts/guardrails/npm-dependencies.json`, `scripts/guardrails/blood-dependencies.json` | `node scripts/guardrails/check.mjs --update` (`generated` checks them) |
| `scripts/maintainability/baseline.json` | `node scripts/maintainability/ratchet.mjs --shrink` (only removes entries) |
| `package-lock.json` | `npm install` |
| `test/fixtures/fixtures.json` | `node test/fixtures/generate.mjs` (needs `zint`, so no check compares it) |
| `CHANGELOG.md`, `.release-please-manifest.json`, the version in `package.json`, `package-lock.json` and `package.blood` | the release pull request of release-please (README, Release) |

## Git
Commit directly on `main`. Never create a branch unless explicitly told to. Commit only when asked;
push only when asked. The commit type (`feat`, `fix`, `perf`, `!`) decides the next version and is in the changelog.

## Verification
```
node scripts/agent-check.mjs <target...> [--dry-run] [--require-scope] [--verbose]
```
Each check prints exactly `NAME_PASS (Ns)` or `NAME_FAIL (Ns)`. Grep the marker; never interpret
prose. Never pipe output to a file in the repo; never load passing output into context. On failure,
re-run only the smallest failing target with `--verbose`, fix, re-run it, then close with `auto`.

**`auto` closes every task.** It maps the uncommitted paths to the checks they can break (first
match wins; unmapped paths run everything) and always runs the cheap repo-wide checks.

| You changed | Smallest target |
| --- | --- |
| Blood tests only | `blood maintainability` |
| Other `src/*.blood` files | `blood maintainability wasm demo` |
| `lib/`, `demo/` | `maintainability wasm demo` |
| `test/` | `wasm demo` |
| Briefs | `tasks` |
| Docs | `structure` |
| Dependencies or versions | `guardrails generated` |
| `scripts/`, `.github/`, `.claude/` | `harness-tests` |

Explicit-only (never run by `auto` or `full`): `browser`, after a change to how
`lib/` reads images, video or streams, to the worker, or to `demo/` (needs Chromium). For speed claims, run
`npm run bench` on an idle machine.

`auto` rule table, generated from `RULES` in `scripts/agent-check.config.mjs`. After changing `RULES`,
replace it with the output of `node scripts/agent-check.mjs --print-rules`; the always-on
`rules-table` check fails while the two differ.

<!-- BEGIN:agent-check-rules -->
| Paths | Runs | Why |
| --- | --- | --- |
| `^docs\/` | always-on only | docs and backlog; always-on checks cover them |
| `^LICENSE$` | always-on only | licence text, not built |
| `^[^/]+\.md$` | always-on only | root docs; always-on structure check covers them |
| `(^\|\/)(AGENTS\|CLAUDE)\.md$` | always-on only | nested agent docs; always-on structure check covers them |
| `^\.scratch\/` | always-on only | owner scratch notes, not built |
| `^src\/[^/]+_tests\.blood$` | `blood`, `maintainability` | Blood tests are not in the module |
| `^src\/.*\.blood$` | `blood`, `maintainability`, `wasm`, `demo` | library source |
| `^lib\/.*\.ts$` | `maintainability`, `wasm`, `demo` | TypeScript library |
| `^demo\/` | `maintainability`, `wasm`, `demo` | demo page; the JS tests share its symbol renderer |
| `^test\/` | `wasm`, `demo` | JS tests and fixtures; the demo shows some of them |
| `^scripts\/` | everything | harness scripts |
| `^\.github\/` | everything | the workflow runs these checks |
| `^\.claude\/` | everything | harness commands |
| `^(package\.blood\|package\.json\|package-lock\.json\|tsconfig\.json\|Makefile\|\.gitignore)$` | everything | shared build config |
<!-- END:agent-check-rules -->

CI (`.github/actions/verify/action.yml`, used by both workflows) runs the raw commands from `CHECKS`, never `agent-check`. Change both together.

## Maintainability
The ratchet (`node scripts/maintainability/ratchet.mjs`; run `npm ci` once first) fails new complexity,
size, dead-code and duplication findings. Never add to its baseline to pass; fix or report.

1. **Small units:** a function does one thing and fits on a screen; split by responsibility.
2. **Flat control flow:** early returns and lookup tables, nesting of 4 levels at most.
3. **One place per concept:** search before writing a function; extract on the second copy.
4. **Delete what you replace** in the same change: callers, tests, config, docs.
5. **No dead code:** nothing unused, nothing commented out.
6. **Respect the layers:** the format decoders share `grid`, `rs`, `image` and `util`, never each other.
7. **Deep over shallow:** a small interface over real behaviour; no wrapper that only forwards.
8. **Never game the metric:** no disable comments, baseline entries or moves out of measured paths.

## Definition of Done
The change is complete, every rule above holds, the targeted check passes, then `auto` passes.
**No leftovers:** nothing the change made unused survives it. That covers orphaned files, dead exports,
the old side of a migration, commented-out code, debug output, and TODOs without a brief id.
Leftovers older than your change go in a brief, not into your diff.
Report exactly — `Targets selected` is the `AGENT_CHECK_TARGETS:` line from the run, copied verbatim:

```md
Verification complete.

- Targeted check: PASS
- Scoped verification (`auto`): PASS
- Targets selected: <the AGENT_CHECK_TARGETS line from the run, verbatim>
- Passing output was not loaded into context
- No verification logs were created
```

Guardrails: never edit a baseline in `scripts/guardrails/` to make a check pass. A plain `--update`
only drops removed entries; accepting an addition needs `--update --approve=<brief-id>` naming the
brief that the owner approved it in. Without that, report the violation instead.

## Work tracking
Tasks are briefs in `docs/backlog/`. Read `docs/backlog/AGENTS.md` before you write, close or
batch-run a brief, or supersede an ADR. Half-formed ideas go in `docs/DRAFTS.md`, which carries its
own protocol.

**Docs cleanup:** after a change that alters behaviour, run `/docs-cleanup <paths touched>`.

## Harness improvement
If a task exposes stale docs, a broken command, or a missing guardrail, fix it in the same change.
If you cannot, report the exact gap — file, line, and what is wrong.
