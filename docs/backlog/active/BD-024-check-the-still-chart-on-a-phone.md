---
id: BD-024
title: Check the still chart on a real phone
area: demo
priority: P2
status: todo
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
