---
id: BD-024
title: Check the still chart on a real phone
area: demo
priority: P2
status: done
depends_on: [BD-022]
required_context: [docs/backlog/archive/BD-022-benchmark-with-a-still-chart.md]
optional_context: []
estimate: S
---

## Context

Split from BD-022 on 2027-01-02: this criterion needs the owner's phone, so an agent cannot check it.

## Must Follow

- The owner does the runs, with the chart and scan page that BD-022 delivered.

## Do Not

- Replace the phone runs by a simulation or a run in Chromium.

## Deliver

- The results of four runs at different distances, in the outcome.

## Acceptance Criteria

- On a real phone, four runs at different distances agree within 15% on the smallest size of each kind.

## Out of Scope

- Changing the benchmark. If the runs do not agree, the cause goes in a new brief.

## Risks

- Shaking hands blur frames. In a simulation that moved the size found for 1D by up to 30%.

## Dependencies

BD-022, the owner's phone and a deployed page.

## Verification

- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Closed 2027-01-02: the criterion is **not met**. The sizes depend on the distance, the speed does not. The cause goes in BD-036.

The owner did two of the four runs, which already differ by more than 15%; more runs cannot bring them closer. Both with a Galaxy S25
(SM-S931B), Chrome 159, chart 4 and commit 2a9efed (GitHub issues 9 and 10):

| | 30 cm | 45 cm | Difference, of the smaller |
|---|---:|---:|---:|
| 1D, pixels per module | 2.24 | 1.83 | 22% |
| Data Matrix | 2.84 | 2.40 | 18% |
| QR Code | 2.22 | none read, over 1.88 | unknown |
| ms per frame | 52.9 | 56.1 | 6% |
| Frames per second | 13.4 | 12.7 | 6% |
| Getting the pixels, ms | 32.6 | 31.7 | 3% |
| Decoding, ms | 36.9 | 36.5 | 1% |

- The speed can be compared between runs, so these two are the measurement before BD-020.
- Further than 45 cm no frame counted. Probably the reference codes were too small to read there.
