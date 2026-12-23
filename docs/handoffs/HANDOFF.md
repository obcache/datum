# Project Handoff

Generated: 2026-12-23T14:37:33.865Z

## Summary

Datum 0.2.4 fixes the screenshot's actual blocker: Preserved a locally edited integration file: .parallax/config.example.json. The user clarified their reconciliation description was a paraphrase and reports three projects affected. Do not claim pending uploads caused it or that the historical editing process was identified. Sync does not write reference examples. Update now preserves customized/untracked .parallax/.pm config.example.json without blocking managed client refresh or claiming a new hash; reports preserved paths; tolerates BOM/LF/CRLF for managed text ownership and avoids cosmetic rewrites. Genuine edited integration code still blocks before public writes; Custom adapters remain preserved. PROJECT_FUNCTIONALITY, plan, ledger, public README, UserGuide, PM template/generated guide, build/testing docs and manifest describe the policy. Source changes are in projectUpgrade.ts, currentProject.ts output and pmScaffold.ts guide. Seven installer regressions plus one UI regression bring all tests to 103 passing; five new regressions failed on old installer with the screenshot's error. Type checks, package/deploy checks, synchronized version inventory and diff checks passed. dist/datum-0.2.4.vsix rebuilt: 64 entries, 346317 bytes. Archive excludes private configs and both known real tokens; runtime source mirrors match. Isolated extracted-VSIX-only Parallax and Custom Update -> failed sync -> Update passed with byte-identical examples/config IDs/keys/task manifests/pending records/upload resume state; repeat installation wrote zero files. No neighboring project was modified this turn. No database/application migration. Install and reload VSIX then Update older projects. Root PM binding review warning persists; package hooks succeeded and independent delivery uploaded new unlisted artifact; seven unsupported originals remain pending. pm:collect refreshed 55 source tasks locally. No queue reset or credential changes. No commit/push requested for this phase; existing uncommitted 0.2.2/0.2.3 work remains with new 0.2.4 correction. Last actual commit is 1ca64fb on main, previously pushed to remote datum (no origin). Previous 0.2.3 work: one visible Update command, old Add/Upgrade IDs hidden aliases; valid saved local/environment credentials/URLs/Custom contracts reused; read-only inspection, base/full URL normalization, canonical identity recovery through authorized verified discovery, explicit selection for ambiguity. Reconciliation works on already-adopted projects, preserves manual portal names/text and backs up prior description; normal sync retains field conflicts. Update stages assets with --reconcile --skip-assets; build/package and pm:upload deliver separately. Curationist original evidence in ignored .tmp/curationist-404-evidence showed valid GET 200 and old adopted-client body 409, not reproduced 404. Real Curationist upgraded without prompts, 46 source tasks, all 25 prior task IDs retained, normal sync succeeded; application version/scripts and 36 dirty app files preserved. Do not overwrite app work. Root custom thin wrapper remains deliberate; generic root Update may need review. Keep actual API credentials in ignored project-local config and out of logs/artifacts. Deferred project slug/dot speculation remains out of scope. Artwork delivery stays additive reference/screenshot, never selects exclusive primary artwork role or changes existing roles. Releases remain unlisted; no publication, messaging or deletion. Preserve all private evidence/configs and durable source task markers.

## Current Branch

main

## Working Tree

M .datum/pm-integration.json
 M .gitignore
 M .parallax/tasks.json
 M PROJECT_FUNCTIONALITY.md
 M README.md
 M VERSION
 M docs/PROJECT_FOUNDATION.md
 M docs/dev-ledger.md
 M docs/developer/build.md
 M docs/developer/pm-integration.md
 M docs/developer/testing.md
 M docs/developer/versioning.md
 M docs/developer/workflow.md
 M docs/handoffs/HANDOFF.md
 M docs/integration-client/README.md
 M docs/integration-client/openapi.json
 M docs/planning/To-do.md
 M docs/user/UserGuide.md
 M package-lock.json
 M package.json
 M resources/pm/CLIENT.md
 M resources/pm/openapi.json
 M resources/pm/pm-collect.mjs
 M resources/pm/pm-sync.mjs
 M src/currentProject.ts
 M src/extension.ts
 M src/pmIntegration.ts
 M src/pmScaffold.ts
 M src/projectUpgrade.ts
 M tools/build-assets.cjs
 M tools/check-artifact.cjs
 M tools/integrations/CLIENT.md
 M tools/integrations/openapi.json
 M tools/project-mgmt/foundation.json
 M tools/project-mgmt/manifest.json
?? docs/integration-client/API.md
?? resources/pm/API.md
?? resources/pm/pm-connection.mjs
?? resources/pm/pm-deliver.mjs
?? tests/currentProject.test.cjs
?? tests/pm-delivery.test.cjs
?? tests/pm-recovery.test.cjs
?? tests/projectUpgrade.test.cjs
?? tools/integrations/API.md

## Recent Commits

1ca64fb feat: add Parallax sync and document the portable agent handoff cycle
98ad7de cutover from https://github.com/obcache/reponator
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
network or Node access. Masked keys are transient inputs forwarded to the host. Persistent settings/drafts remain outside the VSIX.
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

## Optional external PM automation

Datum uses Parallax for its own project/task sync. New projects default to None.
PM is an outbound build-tool integration, not a hosted Datum API or login.
Private config/state are inside the project root and excluded from Git/artifacts.
Creation and successful builds sync project/tasks; unavailable sync warns and keeps
pending changes. Parallax supports verified, scoped asset uploads and unlisted
release drafts; unsupported formats remain queued. Custom
providers receive a reference contract and adapter hook. See docs/developer/pm-integration.md.

Datum: Update Current Project adds/upgrades the framework in a trusted workspace,
reusing saved connection data and verifying PM identity before reconciliation.
Legacy Add/Upgrade command IDs remain aliases. Project application/runtime and
version inventory remain owned by that project; installation never replaces them.


## Planning Snapshot

# Project Plan And To-Do

## Current Objective

- [x] Make Update repeatable when existing PM config examples differ from ownership hashes. <!-- pm:todo:8fc8a717-839a-48bd-90e2-970f0161eb39 -->

- [x] Fix existing-project PM recovery and deliver one state-aware Update command. <!-- pm:todo:64a9e51a-b7b4-424c-893c-8eb40c1148a1 -->

- [x] Publish a user-facing Datum workflow story, commit the current release, then <!-- pm:todo:0009cf10-9cf3-4cb3-80fd-bd61deabb3f6 -->
  implement Parallax asset/release delivery against the updated API contract.

## Next Actions

- [x] Reproduce example-file blocking with pending sync and Windows formatting changes. <!-- pm:todo:f84da099-8ca6-4c66-837a-a5166656b7b6 -->
- [x] Preserve custom examples, tolerate text encoding changes and keep code-edit protection. <!-- pm:todo:e8959b0e-c95f-4d95-854d-ad9a6bceea71 -->
- [x] Validate repeat Update/sync flows and package a corrected VSIX with durable context. <!-- pm:todo:f58b6fb6-2816-40c8-bf11-caff21ab2d44 -->

- [x] Capture Curationist evidence and trace the actual failure without altering it. <!-- pm:todo:5e442a50-6b60-4d08-bb01-b2a5af6ca662 -->
- [x] Implement connection/identity recovery and explicit conflict-safe reconciliation. <!-- pm:todo:69954cd1-9521-4858-ab84-f37d040c81f8 -->
- [x] Merge Add/Upgrade with saved settings reuse and compatibility aliases. <!-- pm:todo:12fe84dd-d16a-4b17-afbe-7965760b1192 -->
- [x] Validate fixtures, copied Curationist state, live recovery and packaged extension. <!-- pm:todo:50891082-e8da-4214-adfe-0ee0ba5181ed -->
- [x] Update user/developer docs, manifest, ledger and handoff. <!-- pm:todo:f130bc15-8f96-470e-8eda-afa7fe9ae577 -->

- [x] Rewrite README around DCF, portable agent handoffs and the nearly closed <!-- pm:todo:605a6843-f040-436d-9e89-2d7a6f81edc9 -->
  DevOps loop; distinguish current sync from planned portal handoff export.
- [x] Validate and commit the current PM feature and README with a patch bump. <!-- pm:todo:9325ec85-3d5d-47ce-9060-298c451a0c5f -->
- [x] Integrate asset/release uploads with private retry state and contract tests. <!-- pm:todo:c8baa700-9460-4d27-8fbc-9b1922b30fa3 -->
- [x] Verify live upload idempotency after asset/release permissions are configured. <!-- pm:todo:aafc94f2-d8cf-42d4-a9ff-1fda0e6b7efb -->
- [x] Reconcile documentation, packaged artifacts and handoff for the upload slice. <!-- pm:todo:ed6e267a-e269-4a38-9336-997132259eae -->

## Completed PM Integration

- [x] Add optional PM integration, current-project Add/Upgrade, post-build sync and <!-- pm:todo:31534112-a84e-4f88-bce7-85da6c9208ca -->
  queued assets; test with Datum, then package reusable scaffolding.

- [x] Review supplied Parallax client/contract and clarify unsupported upload/PHP <!-- pm:todo:abd5c503-f3d4-4caf-bac3-e3c18ac3a57b -->
  files, Custom adapter scope and warn-only post-build behavior with the user.
- [x] Expand PROJECT_FUNCTIONALITY.md before substantial implementation. <!-- pm:todo:58a50b64-9891-4772-a76d-4d5bceee3e67 -->
- [x] Implement credential-safe configuration and project/task/history/asset queue sync. <!-- pm:todo:bca208e2-b61e-41b3-ac54-e9f0f123ff0f -->
- [x] Add builder fields, contract selection and frontend GitHub validation. <!-- pm:todo:9e163fe2-d6af-4f17-9b70-3dc3e8c255c4 -->
- [x] Implement Add/Upgrade reconciliation and post-build hooks; dogfood in Datum. <!-- pm:todo:efa9c3eb-ec62-4c46-9153-785ccdc40bf2 -->
- [x] Update Inno naming/version defaults, docs, manifest and release tooling checks. <!-- pm:todo:8c989d2a-73f5-40f2-a87c-aa2c874a2380 -->
- [x] Run unit/integration, browser and isolated VSIX generation checks; hand off. <!-- pm:todo:769ff4ca-3ca3-443f-99fb-5b89d7606a69 -->

## Completed GitHub Fix

- [x] Inspect the screenshot and preserved milkyWay metadata read-only: description <!-- pm:todo:e758d7e3-5a7a-4081-94ae-ac59c72e3414 -->
  contains LF at character 80; GitHub formatter drops structured validation errors.
- [x] Normalize remote descriptions and preserve HTTP/field/request diagnostics. <!-- pm:todo:23f851be-6188-4e9c-b026-7dea385f9433 -->
- [x] Release the creation lock without waiting for notification dismissal. <!-- pm:todo:632763a4-bad9-47d3-8b87-68d89a139f15 -->
- [x] Add regression tests (52 passing), rebuild/verify the VSIX and document recovery. <!-- pm:todo:f605914c-f023-4c72-8b1b-17ecc21aaa6e -->

## Completed Import

- [x] Review startup scaffold and source repository; establish PROJECT_FUNCTIONALITY.md. <!-- pm:todo:91e07714-2e18-4bf1-83ca-1e2b114a2013 -->
- [x] Import implementation, tests, runtime resources and canonical generator guidance. <!-- pm:todo:5d9b4931-12fe-425a-a1c4-081c3422c991 -->
- [x] Apply Datum identity and adapt local creation, JSON interchange and packaging. <!-- pm:todo:658a3e95-8729-454f-adea-2faa5e052bd6 -->
- [x] Reconcile version tools, foundation, manifest and public/developer docs. <!-- pm:todo:31f5f182-36c7-4a69-a724-90979a67bea9 -->
- [x] Validate type checks, 46 tests, five rendered widths and packaged VSIX. <!-- pm:todo:caa5a77b-1adc-4401-9f5b-2925423af3be -->
- [x] Record results and generate a durable handoff. <!-- pm:todo:75a23597-e97f-4808-abb9-ce0e9696b0c4 -->

## Backlog

- [ ] Review Datum project/task bindings after the new integration namespace and <!-- pm:todo:f47b83e8-886c-4079-b741-a6113e52ce0b -->
  resolve the retained project-brief conflict when the user is ready.

- [ ] Choose a public distribution license and Marketplace publisher before publishing. <!-- pm:todo:67fca266-192a-4f3a-ae13-625c1442f6ca -->
- [ ] Exercise authenticated GitHub creation/recovery and macOS/Linux installation <!-- pm:todo:77e6af6c-b616-4d5f-b0cf-93dfacedf67e -->
  before cross-platform public release (see docs/manual-qa.md).

## Risks And Questions

- Live GitHub publication requires an authenticated VS Code session and explicit
  user action; migration validation must not create a remote repository.
- Preserve creation-time seed hashes as historical provenance, not current hashes.

## Done

- [x] Import Reponator as Datum within the existing VS Code/offline-first framework. <!-- pm:todo:c2fa241d-63dd-47dd-a72c-81fd6fe584c2 -->
- [x] Initial project-management scaffold created by Reponator 0.5.0. <!-- pm:todo:2da71c49-c632-4966-9c71-d2ffb752e0b0 -->


## Dev Ledger Tail

ersion bump.

Validation
- [x] npm run check and npm test: 52 passing tests, including mocked HTTP payloads,
  structured errors and the unresolved-notification/Open Project regression.
- [x] npm run package/deploy:check; inspected the 51-entry VSIX and confirmed its
  GitHub/extension modules match the current build. Isolated generation passed
  without source dependencies; no source/maps/nested archives were included.
- [x] Manifest reconciled with all 13 test files; version:show and diff --check pass.
- [x] Refreshed handoff. The earlier inspection was read-only. At completion the
  pictured milkyWay path was no longer present, so its current contents could not
  be rechecked; this task did not change that destination.

Follow-ups
- [ ] Confirm any next live failure using the newly exposed HTTP/field details. <!-- pm:todo:dc2dd35c-1c52-453d-b74b-27e76a1bb7d3 -->
- [ ] If no remote exists for the preserved scaffold, create an empty GitHub repo <!-- pm:todo:20637069-4540-436b-9cdb-052d80a338e5 -->
  and use Datum: Finish Publishing Project; live remote writes were not requested.

Rollback Strategy
- Revert the HTTP formatting/error and notification changes, or reinstall the prior
  VSIX. Existing local projects need no rollback or migration.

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
- [ ] Manually exercise authenticated GitHub HTTP creation/recovery before release; <!-- pm:todo:4f043c9c-6ce9-43fa-b610-2f61d9e1ead2 -->
  automated Git publication tests use local remotes and do not create a live repo.
- [ ] Test installation and workflows on macOS/Linux before cross-platform release. <!-- pm:todo:d1ce0a2d-1237-4e74-836f-f933bb7c2a46 -->
- [ ] Select a public license and registered publisher before Marketplace publication. <!-- pm:todo:7b9759eb-7e15-472e-a7aa-39b41b119d8f -->
- [ ] No commit, push or public distribution was requested or performed. <!-- pm:todo:7687ee76-40bf-49e4-b5aa-9018032de0bf -->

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
- [x] Replace README outline text with project-specific content (Datum import). <!-- pm:todo:0cb1bc87-0a6e-41e5-ad1b-dcd04027959f -->
- [x] Add build, test, and deployment commands (Datum VSIX commands). <!-- pm:todo:3afbd085-2fef-4ffb-ae6c-ae9cfeb0a900 -->
- [x] Update version tooling for all real version locations (Datum import). <!-- pm:todo:9705ed21-2e96-4385-933a-8cdbee52f29e -->
- [x] Reconcile package.json, manifest.json, foundation and docs (Datum import). <!-- pm:todo:4fe11993-edc6-4264-bdb4-08abac6805b5 -->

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
