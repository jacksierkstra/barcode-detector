---
id: BD-018
title: Add a benchmark page for phones
area: demo
priority: P2
status: in_progress
depends_on: []
required_context: []
optional_context: []
estimate: M
touches_harness: true
---

## Context

Scan times from real phones should be comparable. The site is static, so the computer that shows the barcodes and the phone
cannot talk to each other. The computer therefore plays a fixed film, and the phone learns the film's clock from barcodes at
its start. Aiming and reaction time stay out of the results. The owner approved this method on 2027-01-01.

## Must Follow

- `touches_harness` is set for the new test in `CHECKS` and the workflow, one fixture, and the EAN encoder that
  `test/misread.test.mjs` now shares with the demo. No existing condition, limit or fixture may get weaker.
- A code that was not read is a miss, never a time. A run with a bad clock gives no results.
- Once the page is announced, any change to the cards, their drawing or the timing needs a new `SET` in `demo/film.ts`.

## Do Not

- Create the issue from the page: that needs a token or a server. The page fills in GitHub's form, and the visitor submits it.

## Deliver

- `demo/benchmark.html` for the computer, `demo/scan.html` for the phone, and a link from the demo page.
- Results per card and per run, as a filled-in GitHub issue and as text to copy.

## Acceptance Criteria

- Every card is read from the stage itself, without a camera.
- A whole film in Chromium, with the computer's page as the phone's camera, reads every card in every round.
- On a real phone, the easy cards are read in nearly every frame, and the hard ones are neither all read nor all missed.
  Set 01 failed this: a Galaxy S25 read everything (GitHub issue 2), and its times only showed the frame rate. Otherwise the drawings, distance or timing change before the page is announced.

## Out of Scope

- Formats outside `DEFAULT_FORMATS`.
- Collecting or comparing the issues.

## Risks

- Screen brightness, refresh rate, moiré and room light still influence the results.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs maintainability wasm demo harness-tests`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
