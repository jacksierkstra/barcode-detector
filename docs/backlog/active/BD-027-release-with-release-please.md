---
id: BD-027
title: Release to npm with release-please
area: release
priority: P2
status: in_progress
depends_on: [BD-007]
required_context: [docs/backlog/archive/BD-007-publish-to-npm.md]
optional_context: []
estimate: S
---

## Context

A release took two hand-edited versions, a commit and a tag, and had no changelog. The owner asked on 2027-01-02 for the release
pipeline of `jacksierkstra/checkr` (release-please, then npm) and for badges in the README.

## Must Follow

- Publishing stays in `publish.yml`, which npm trusts by name, without a token.
- `package.blood` and `package.json` get the same version in the release pull request.

## Do Not

- Run dependencies' code in the job that may publish.

## Deliver

- The release pull request, the workflow that publishes after its merge, and the badges.

## Acceptance Criteria

- release-please opens a pull request that changes both versions and has a changelog since 0.2.2.
- After the owner merges it, `npm view @jacksierkstra/barcode-detector version` shows that version.

## Out of Scope

- commitlint: checkr runs it on pull requests, and here commits go straight to `main`.

## Risks

- GitHub must allow Actions to create pull requests in this repository.
- The release is tagged before its tests run, as in checkr. If they fail, the version exists on GitHub but not on npm.

## Dependencies

The owner merges the release pull request.

## Verification

- `node scripts/agent-check.mjs auto`
- `npm view @jacksierkstra/barcode-detector version`

## Decision/Outcome
