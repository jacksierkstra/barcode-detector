---
id: BD-007
title: Publish the package to npm
area: release
priority: P2
status: done
depends_on: []
required_context: [README.md]
optional_context: []
estimate: S
touches_harness: true
---

## Context

Using the library means building it with a pre-alpha compiler. The owner asked for it on npm. The name
`barcode-detector` belongs to another project there, so the package is `@jacksierkstra/barcode-detector`.

## Must Follow

- Publish only from a tag that equals the version, after every CI check.
- No long-lived npm token: use trusted publishing.

## Do Not

- Run dependencies' code in the job that may publish.

## Deliver

- Package metadata, `.github/workflows/publish.yml`, and the shared `.github/actions/verify`.
- Install and release instructions.

## Acceptance Criteria

- The packed file installs in an empty project and reads a barcode.
- `npm view @jacksierkstra/barcode-detector` shows a version that the workflow published.

## Out of Scope

Automatic version bumps and changelogs.

## Risks

- npm accepts a trusted publisher only for an existing package, so the owner publishes the first version by hand.
- The trusted publisher expires unless it publishes within 2 days.

## Dependencies

The owner's npm account.

## Verification

- `node scripts/agent-check.mjs auto`
- `npm view @jacksierkstra/barcode-detector version`

## Decision/Outcome

The package is `@jacksierkstra/barcode-detector`. The owner published 0.2.0 by hand; `publish.yml` published 0.2.1 from its
tag, without a token and with provenance.

- `verify` is a composite action, so the demo and publish workflows run the same checks.
- `prepack` rebuilds `dist/`, so a stale build cannot be packed.
- npm answers 404 for a few minutes after it accepts the first version of a new package.
