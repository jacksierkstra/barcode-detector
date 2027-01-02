---
id: BD-033
title: Search grainy pictures for QR Codes faster
area: src
priority: P1
status: todo
depends_on: []
required_context: [docs/backlog/archive/BD-028-read-2d-codes-in-faint-and-grainy-pictures.md]
optional_context: []
estimate: M
---

## Context

On the owner's Galaxy S25, 95% of the generated frames took up to 153 ms after BD-028, and 67 ms before it (GitHub issues 8 and 7,
same pixels). The typical frame hardly changed: 14.8 and 14.1 ms. In dim light the camera examines only a few frames per second.

Measured on a laptop, per generated frame, at commit 3f2a483:

- Of the 400 frames, 22 take more than 40 ms: 21 dim and grainy ones, and a Data Matrix with a shadow edge. Most of them do read.
- `find_qr` in `src/qr.blood` takes most of that time: 354 of 397 ms in the slowest frame. 1D takes 13 ms there and Data Matrix 40.
- Grain gives many false finders. Up to 24 are kept, and up to 60 groups of three go through `read_qr`, which tries several versions and
  searches for an alignment pattern for each.
- BD-028 added to it in two ways: the second search of a smoothed picture (slowest frame 131 ms without it, 385 with it, 2D
  formats only), and a threshold that leaves more false finders (8 to 66 ms in one easy frame, without the second search).

An experiment with `MAX_ATTEMPTS` at 10 instead of 60 read the same 140 of 192 frames with a 2D code, and the slowest took 105 ms instead of 385.
At 20 it was 180 ms. Pictures with several QR Codes were not part of it.

## Must Follow

- Measure first where the time in `read_qr` goes. Rejecting a false group early may be better than trying fewer groups.
- A picture with eight QR Codes, the most that 24 finders allow, still gives all eight.

## Do Not

- Drop the second search or raise `GRAINY` to gain time: seven of the 192 frames only read because of that search.

## Deliver

- A faster search, with the time before and after per slow frame in the outcome.
- A test with eight QR Codes in one picture, unless there is one.

## Acceptance Criteria

- `node test/frames-browser.mjs`: the time within which 95% of the frames are read is at most 60% of what it was before, on the same
  machine. No misreads, and no row reads fewer frames.
- `npm run bench` on an idle machine: at most 3% more time in any row.

## Out of Scope

- The time of 1D and Data Matrix in these frames.
- Examining more frames per second in general (BD-020).

## Risks

- The right group can rank behind false ones, so a low limit can miss a code between other print. The generated frames hold one code each.

## Dependencies

None. A new run on the owner's phone confirms the result, but is no condition for closing.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome
