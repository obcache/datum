# Project Plan And To-Do

## Current Objective

- [ ] Diagnose the reported GitHub creation failure and fix metadata/diagnostics
  and the builder's notification-dependent Creating state.

## Next Actions

- [x] Inspect the screenshot and preserved milkyWay metadata read-only: description
  contains LF at character 80; GitHub formatter drops structured validation errors.
- [ ] Normalize remote descriptions and preserve HTTP/field/request diagnostics.
- [ ] Release the creation lock without waiting for notification dismissal.
- [ ] Add regression tests, rebuild the VSIX and document safe recovery.

## Completed Import

- [x] Review startup scaffold and source repository; establish PROJECT_FUNCTIONALITY.md.
- [x] Import implementation, tests, runtime resources and canonical generator guidance.
- [x] Apply Datum identity and adapt local creation, JSON interchange and packaging.
- [x] Reconcile version tools, foundation, manifest and public/developer docs.
- [x] Validate type checks, 46 tests, five rendered widths and packaged VSIX.
- [x] Record results and generate a durable handoff.

## Backlog

- [ ] Choose a public distribution license and Marketplace publisher before publishing.
- [ ] Exercise authenticated GitHub creation/recovery and macOS/Linux installation
  before cross-platform public release (see docs/manual-qa.md).

## Risks And Questions

- Live GitHub publication requires an authenticated VS Code session and explicit
  user action; migration validation must not create a remote repository.
- Preserve creation-time seed hashes as historical provenance, not current hashes.

## Done

- [x] Import Reponator as Datum within the existing VS Code/offline-first framework.
- [x] Initial project-management scaffold created by Reponator 0.5.0.
