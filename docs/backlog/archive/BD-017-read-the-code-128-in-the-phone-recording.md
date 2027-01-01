---
id: BD-017
title: Read the Code 128 in the phone recording
area: src
priority: P3
status: dropped
depends_on: []
required_context: [src/AGENTS.md]
optional_context: [docs/backlog/archive/BD-009-read-1d-from-phone-pictures.md]
estimate: S
---

## Context

The recording also shows a Code 128, "NATIONWIDE BARCODE", which is supported but was not read. Its narrowest bars are about
2 pixels wide there, and many bars are grey instead of black, probably because the website shows the picture too small. Neither
this library nor zbar reads it from the video frames. The recording is a compressed copy of what the camera saw, so it does not
prove what the library was given.

## Must Follow

- Start from a photo or camera frame, not from the recording. Ask the owner for one.
- No new misreads.

## Do Not

- Loosen the ambiguity margin in `src/linear.blood` to get this one code.

## Deliver

- A finding: whether the picture on the website still holds the code, judged from a screenshot of it.
- If it does, a test with a real frame and a fix.

## Acceptance Criteria

- The code is read, or the outcome shows that the source picture has lost it.

## Out of Scope

- The five formats of BD-012 to BD-016.

## Risks

- There may be nothing to fix.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Dropped 2027-01-01 by the owner, without an investigation. There was no photo or camera frame to start from, so whether the
picture on the website still holds the code is not known. Nothing in `src/` changed.
