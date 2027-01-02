---
id: BD-036
title: Measure sizes that do not depend on the distance
area: demo
priority: P2
status: todo
depends_on: []
required_context: [docs/backlog/archive/BD-024-check-the-still-chart-on-a-phone.md]
optional_context: [docs/backlog/archive/BD-022-benchmark-with-a-still-chart.md]
estimate: M
---

## Context

Two runs on the same phone, from 30 and 45 cm, gave sizes that differ by 18 to 22% (BD-024, GitHub issues 9 and 10).

`splitOf` in `demo/score.ts` picks the one size with the fewest readings on the wrong side. That assumes a clean limit, and the phone has none:

| Code | Pixels per module | Read, left | Read, right |
|---|---|---:|---:|
| 1D, size 3, 30 cm | 1.7 to 2.3 | 88% | 38% |
| 1D, size 3, 45 cm | 1.4 to 1.8 | 53% | 9% |
| Data Matrix, size 4, 30 cm | 2.2 to 3.0 | 88% | 54% |
| Data Matrix, size 4, 45 cm | 1.9 to 2.4 | 54% | 29% |
| QR Code, size 3, 30 cm | 1.7 to 2.3 | 40% | 56% |

Suspected, not proven: where most readings at a size fail, the split moves to the largest size in the run, and so follows the distance. All
five sizes found are near the top of their range. Why the sides differ is unknown: focus, glare and a tilted phone are possible.

## Must Follow

- First show the cause with a test: readings with one and the same chance per size, seen from two distances.
- Say that a run has no result for a kind when its range of sizes cannot give one.

## Do Not

- Hide the difference between left and right by taking the best side only.

## Deliver

- A size per kind that does not depend on the distance, in `demo/score.ts` and the results.
- What is needed in the results to find out why left and right differ, such as where in the camera picture a code was and how tilted the chart.

## Acceptance Criteria

- In the test, ranges of 1.4 to 1.9 and 1.7 to 2.3 pixels per module give sizes within 15% of each other, or no result.
- The run in Chromium still finds the real sizes.

## Out of Scope

- Changing the chart, so its version stays 4.
- The repeat on a real phone: the owner does that afterwards. Issues 9 and 10 stay open until then.

## Risks

- A rule that fits these two runs only.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
