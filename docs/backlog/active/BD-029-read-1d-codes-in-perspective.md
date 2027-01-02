---
id: BD-029
title: Read 1D codes in strong perspective
area: src
priority: P2
status: todo
depends_on: []
required_context: [docs/research/comparison-with-zxing-cpp.md]
optional_context: []
estimate: M
---

## Context

Of the generated frames in perspective we read 8 of 12 with an EAN-13 and 6 of 12 with a Code 128. zxing-cpp reads 12 and 10. We miss
all frames from step 5 (EAN-13) and step 4 (Code 128) on; the steps are in `demo/frame-set.ts`.

Perspective makes the modules on one side of the code narrower than on the other, and slants the bars. Not examined: which of the two
stops us.

## Must Follow

- Find the cause before changing anything.
- No misreads in `test/misread.test.mjs`, which must not get weaker.

## Do Not

- Accept codes with a lower margin or fewer agreeing lines to reach the numbers.

## Deliver

- The cause, a fix, and a test with a picture that was missed.
- The README's limits, where they change.

## Acceptance Criteria

- `node test/frames-browser.mjs` reads at least 10 of 12 frames in perspective with an EAN-13 and 8 of 12 with a Code 128, without
  misreads, and no row reads fewer frames than before.
- `npm run bench` on an idle machine: at most 10% more time for the 1D formats, in any row.

## Out of Scope

- Data Matrix in perspective (4 of 12, zxing 8).
- Codes turned further than now.

## Risks

- Widths that may vary along a line give more room for misreads, most of all in formats without a strong checksum.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
