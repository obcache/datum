# Project Handoff

Generated: 2026-11-19T16:14:41.350Z

## Summary

Datum import complete; see migration inventory and ledger. Reponator source remains unchanged. Final dist/datum-0.1.0.vsix verified: 43 entries, current browser bundle/README content (VSCE rewrites repository links), isolated generation without source dependencies. Type checks, 46 tests and five-width browser QA passed, including expanded-panel progress without draft-save loops. Temporary VS Code install/activation/builder/uninstall passed; QA processes stopped. No commit/push, live GitHub publication or database migration. Release follow-ups: authenticated GitHub, macOS/Linux, license/publisher.

## Current Branch

main

## Working Tree

D .env.example
 M .gitignore
 M AGENTS.md
 M PROJECT_FUNCTIONALITY.md
 M README.md
 M docs/PROJECT_FOUNDATION.md
 M docs/dev-ledger.md
 M docs/developer/build.md
 M docs/developer/deployment.md
 M docs/developer/handoff.md
 M docs/developer/project-gravity.md
 M docs/developer/testing.md
 M docs/developer/versioning.md
 M docs/developer/workflow.md
 M docs/manual-qa.md
 M docs/planning/To-do.md
 M docs/user/UserGuide.md
 M package.json
 M tools/project-mgmt/README.md
 M tools/project-mgmt/foundation.json
 M tools/project-mgmt/manifest.json
 D tools/project-mgmt/stack-command.js
 M tools/project-mgmt/version-show.js
 M tools/project-mgmt/version-sync.js
?? .vscode/launch.json
?? .vscode/tasks.json
?? .vscodeignore
?? THIRD_PARTY_NOTICES.md
?? docs/developer/migration.md
?? docs/handoffs/
?? package-lock.json
?? resources/
?? src/
?? tests/
?? tools/build-assets.cjs
?? tools/check-artifact.cjs
?? tools/package.cjs
?? tools/project-mgmt/datum-version.js
?? tools/watch.cjs
?? tsconfig.json
?? tsconfig.webview.json

## Recent Commits

91b52c6 chore: bootstrap project foundation

## Foundation

# Datum: Project Foundation

These selections were supplied through Reponator's project builder. They define
the implementation environment. The user's feature request supplies application
functionality. Scaffolding these decisions does not implement an application or login.

## Application Architecture

- Application type: VS Code extension
- Stack selection: preset (vscode-extension)
- Client: VS Code / TypeScript extension
- API: No hosted API
- Data: json
- Hosting: none
- Server database availability (verify at deployment): none
- Connection: Embedded / browser-local storage
- Database owner: trusted extension host; never the webview
- Deployment wiring: VSIX for the desktop extension host; no separate Electron runtime or Inno installer

## Application and delivery

- stack: VS Code / TypeScript extension
- platform: Windows / macOS / Linux desktop
- deployment: Desktop distribution
- packaging: VS Code extension (VSIX)
- connectivity: Offline-first / local operation

## UX and branding

- theme: VS Code-inspired dark
- density: Dense information workspace
- layout: Resizable workspace with collapsible panels
- primarySurface: Form / task-first workspace
- overlays: Pinnable in-window detail popovers
- chrome: Native titlebar and controls
- scrollbars: Themed scrollbars and form controls
- tray: No tray integration
- branding: Create logo, app and launcher icons
- iconStates: Distinct idle / active / warning icon states
- visualStyle: Quiet utilitarian controls
- settings: Persist settings and workspace layout

## Storage and data exchange

- storage: Local JSON files
- interchange: Versioned JSON import / export

## Users and access

- users: Single user
- authentication: No application login
- authorization: No role system
- adminSetup: No administrator account

## Verification

- testing: Unit + integration + key workflow smoke tests

## Builder Decisions And Tradeoffs

- Server constraints: not applicable; this model has no hosted service.
- Verify target deployment capabilities before release.

No maintenance advisories matched this configuration.


## Application Branding

- Display name: Datum
- Tagline: Builder wizard-generated project specifications provide a Durable Context Framework to reduce drift

## Trusted Ownership And Delivery

Datum has no application login, role system, administrator bootstrap, hosted API
or database. GitHub authentication is an optional VS Code integration selected
explicitly at creation or publishing recovery. Local creation operates offline.

The trusted extension host owns local JSON/filesystem, Git and credentials. The
webview uses a validated message bridge with a restrictive local-asset CSP and no
network or Node access. Persistent settings/drafts remain outside the VSIX.
Versioned JSON configuration import/export excludes passwords and resets publish
consent. Generated projects may select other architectures; those choices do not
change Datum's own runtime.

package.json is the command surface. TypeScript modules, the bundled UI, CSS,
vector/raster branding and all generator templates are built under dist/.
The only installer is dist/datum-<version>.vsix. No Electron, Inno or separate
launcher/tray process ships with Datum. Native VS Code controls host the builder;
its review panel supports persistent width and visibility controls.

## Additional User Constraints

Import the original Reponator implementation read-only, rebrand the successor as
Datum and adapt incompatible components to this foundation. The graphical builder
and review establish a form/task-first primary surface. See PROJECT_FUNCTIONALITY.md
and docs/developer/migration.md for the complete scope and deviations.

## Implemented Structure

- src/: trusted extension host, builder model/webview, generator and integrations.
- resources/: source CSS, brand marks, canonical generator docs and target helpers.
- tools/: build/watch/package checks plus retained project-management commands.
- tests/: unit/integration and workflow tests.
- docs/developer/migration.md: source inventory and framework adaptations.
- dist/: compiled runtime, copied assets and VSIX; ignored build output.

Version targets are package.json, package-lock.json root metadata and VERSION.
The runtime generator version and VSIX name derive from package.json. The original
seed manifest retains historical generator metadata and hashes.

## Decision Sources

The original example separated Electron/React/Vite/TypeScript, local SQLite, dense
VS Code dark styling, collapsible panels, pinnable in-page previews, custom chrome,
tray lifecycle, logo/icons and state variants from product-specific monitoring rules.
This foundation generalizes those environmental decisions. It does not seed the
example application's features or its transcript.

Selection guidance: [Electron security](https://www.electronjs.org/docs/latest/tutorial/security/),
[SQLite deployment tradeoffs](https://www.sqlite.org/whentouse.html),
[OWASP authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).


## Planning Snapshot

# Project Plan And To-Do

## Current Objective

- [x] Import Reponator as Datum within the existing VS Code/offline-first framework.

## Next Actions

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

- [x] Initial project-management scaffold created by Reponator 0.5.0.


## Dev Ledger Tail

# Dev Ledger

This ledger is the development journal and changelog source for the project. Use it to preserve decisions, rationale, validation, rollback plans, and handoff context.

## Purpose

- Track meaningful development progress before and after commits.
- Preserve why a change was made, not only what changed.
- Keep rollback and follow-up tasks close to the work that created them.
- Provide source material for commit messages, release notes, and session handoffs.

## How To Use

- Add an entry for behavior changes, build changes, dependency updates, infrastructure work, or important investigations.
- Use `Status: Planned`, `Status: Draft`, or `Status: Complete`.
- Set entries to `Complete` when they should be considered ready for commit/release tooling.
- Include validation commands and rollback notes whenever practical.

## Entry Template

### [YYYY-MM-DD] Entry Title (Status: Planned)
Author: <name/initials>

Summary
- What changed and why.

Impact
- Areas/modules: <paths or systems>
- Risk: Low | Medium | High

Validation
- [ ] Command or manual check.

Follow-ups
- [ ] Remaining work.

Rollback Strategy
- How to revert or disable the change.

## Entries

### [2026-11-19] Import Reponator As Datum (Status: Complete)
Author: Codex

Summary
- Reviewed the clean Reponator 0.5.0 source at b2e3720b30c671996960a5c6922ed49af7d76938.
  Imported its extension, graphical/native builders, architecture/compatibility and
  integration rules, scaffold templates, GitHub/Git recovery, workspace handoff,
  target-project Inno helpers, canonical guidance, pinned tooling and 10 test suites.
- Applied Datum commands, settings, UI, icons and future-generator provenance.
  Preserved Datum's seeded 0.1.0 version and its original DCF project record.
- Adapted mandatory GitHub creation to default offline local Git initialization;
  publishing is explicit. Local creation does not invent an author or initial commit.
- Added host-validated versioned JSON interchange and separate durable draft/layout
  preferences. Imports reset publishing; passwords are whitelisted out of persistence.
  Clear successful drafts before workspace opening can replace the extension host.
  Draft saves stop during creation/completion so details-panel events cannot turn
  progress renders into repeated save/error messages or restore a completed draft.
- Built all runtime templates/assets under dist/assets. VSIX output is under dist/;
  strict VSCE selection excludes source maps, development files and nested VSIX files.
  Archive inspection caught VSCE's negated-include semantics; narrowed the include
  patterns and added a regression test using VSCE's actual file selection API.
- Specialized root version tooling to package.json, lockfile root metadata and
  VERSION; runtime generator version and VSIX names derive from package.json.
- Reconciled package scripts, manifest, foundation, AGENTS.md, public/user/developer
  docs and the migration inventory against actual paths and runtime ownership.
  Resolved the primary surface to forms/tasks. Removed the unused root admin
  environment example and stack-command placeholder; future seeds retain theirs.

Impact
- Areas/modules: src, resources, tests, tools, package/config files and documentation.
- Risk: Medium (new extension identity and optional publication branch).
- Reponator source, Datum Git history/origin and all external remotes are unchanged.
- No database/schema migrations. Legacy builder documents default missing publish
  flags to false; Reponator settings stay separate. New interchange format is v1.
- Datum stays VS Code/TypeScript, offline-first, single-user, no login/API/database,
  no tray, no Electron runtime and no Inno installer. Other architectures are seeds.

Validation
- [x] npm ci --no-audit --no-fund (294 packages from imported lockfile).
- [x] npm run check; npm test: 46 passing tests including offline nested-repo creation,
  destination refusal, credentials, JSON boundaries, persistence and version bumps.
- [x] Patch/minor/major version bumps in disposable copies; dependency/template
  versions and historical seed provenance remain unchanged.
- [x] npm run dev watch smoke: extension and webview watchers started with zero errors;
  resource-copy process and watcher tree cleaned up afterward.
- [x] Playwright with the actual bundle/CSP and a mock VS Code bridge at localhost:
  page identity/content, eight presets, Custom VS Code model, local/publish action,
  JSON actions, review collapse/width persistence and local submission. Viewports:
  1440x1000, 1100x900, 900x900, 640x900, 480x900. No browser warnings/errors or overlays.
  Desktop/narrow screenshots inspected; temporary evidence stays outside the repo.
  Browser plugin unavailable; reused installed Playwright without new dependencies.
- [x] npm run package and deploy:check. Inspected the 43-entry VSIX; isolated extraction
  generated 33-file VS Code and 38-file Inno seeds with no source/resources checkout
  or node_modules, confirming all required runtime templates are in the artifact.
- [x] Installed VSIX in temporary VS Code 1.147.0 profile, activated the packaged
  extension, verified both Datum commands and opened/closed the builder tab;
  uninstalled afterward. CLI/test-runner deprecation diagnostics were from VS Code.
- [x] npm run version:show; git diff --check; source repository remains clean.
- [x] Structure review: package scripts, manifest current layout, own foundation,
  version inventory and docs all describe the actual VSIX runtime. Manifest seed
  hashes retain their documented historical creation-time scope.

Follow-ups
- [ ] Manually exercise authenticated GitHub HTTP creation/recovery before release;
  automated Git publication tests use local remotes and do not create a live repo.
- [ ] Test installation and workflows on macOS/Linux before cross-platform release.
- [ ] Select a public license and registered publisher before Marketplace publication.
- [ ] No commit, push or public distribution was requested or performed.

Rollback Strategy
- Revert this import and remove only the added files, or uninstall Datum/reinstall
  an earlier VSIX. Generated projects remain independent on disk. Reponator remains
  available untouched. No remote deployment or data migration needs rollback.

### [2026-11-19] Initial Project Bootstrap (Status: Complete)
Author: reponator

Summary
- Created the initial project-management, documentation, handoff, and versioning scaffold.

Impact
- Areas/modules: docs, tools/project-mgmt, package.json
- Risk: Low

Validation
- [x] Run `npm run version:show` (validated during Datum import).
- [x] Run `npm run handoff` (recorded during Datum import).

Follow-ups
- [x] Replace README outline text with project-specific content (Datum import).
- [x] Add build, test, and deployment commands (Datum VSIX commands).
- [x] Update version tooling for all real version locations (Datum import).
- [x] Reconcile package.json, manifest.json, foundation and docs (Datum import).

Rollback Strategy
- Revert the initial scaffold commit or remove generated workflow files.

## Changelog

Committed ledger entries can be moved here by project tooling.

## Rollback Task Template

### Rollback: <Title/ID>

Prereqs
- Current branch/commit: <ref>
- Backups/snapshots: <paths or links>

Steps
- [ ] Step 1.
- [ ] Step 2.

Verification
- [ ] Build/test pass: <commands>
- [ ] Manual checks: <list>

Restore Plan
- Outline how to recover if the rollback fails.


## Next Session

Read AGENTS.md and its startup documents. Validate current state before editing.
