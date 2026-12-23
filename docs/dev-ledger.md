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

### [2026-12-23] Nonblocking PM Examples During Update (Status: Complete)
Author: Codex

Summary
- User supplies the actual error: Update refuses .parallax/config.example.json
  as locally edited; this has happened on three projects. The original report
  about reconciliation was a paraphrase, not the literal error.
- The client only generates examples at creation/update; sync does not write them.
  The installer compares raw bytes to historical ownership and blocks the whole
  upgrade on an example mismatch. No evidence yet establishes who changed the
  reported files; current neighboring examples have matching ownership records
  except Datum's manually configured dogfood example, which has no ownership hash.
- Preserve customized/untracked examples without blocking runtime refresh, tolerate
  BOM/line-ending conversions, and verify Update/sync/Update retains pending work.
- The installer now reports preserved example paths without replacing their bytes
  or recording a new ownership hash. Owned examples refresh when defaults change;
  unchanged normalized text does not churn on repeat updates. Real code edits
  still stop before public writes, and Custom adapters remain project-owned.
- Updated PM template/guide, UserGuide, public README, build/testing docs and manifest.
  Version inventory and dogfood metadata now identify 0.2.4; no architecture,
  database or application migration changed. No neighboring project was modified.

Impact
- Areas/modules: src/projectUpgrade.ts, current-project workflow tests, PM docs.
- Risk: Low; no portal mutation or queue reset is required for this correction.

Validation
- [x] Five new regression scenarios failed on the old installer with the same
  example-file error; the actual-code-edit protection control passed.
- [x] npm run check; npm test: 103 tests passed. Coverage includes both providers,
  missing ownership, invalid examples, BOM/CRLF, unchanged owned examples, pending
  failures, resumable uploads, Custom adapter preservation and repeat UI commands.
- [x] npm run package; deploy:check; version:show; git diff --check passed.
  dist/datum-0.2.4.vsix rebuilt: 64 entries, 346317 bytes. Runtime mirrors match;
  private config paths and both known real credentials are absent from the archive.
- [x] Extracted-VSIX-only Parallax and Custom generation/Update -> failed sync ->
  Update passed with byte-identical examples, credentials/IDs, pending records,
  task manifests and resumable upload state. Second installation wrote zero files.
- [x] Package hooks retain Datum's existing credential-binding review warning;
  independent delivery synchronized the new unlisted artifact, seven unsupported
  originals remain queued. No PM binding reset or queue deletion was attempted.
- [x] Reviewed package scripts, manifest, foundation, docs and actual runtime paths.
  Existing foundation is unchanged. Install/reload the new VSIX for this fix.

Rollback Strategy
- Reinstall the previous VSIX; managed replacements have ignored local backups.
  Preserved examples and queued uploads remain in place.

### [2026-12-23] Unified Current-Project Update And Recovery (Status: Complete)
Author: Codex

Summary
- User reports 404 failures after Upgrade across seeded projects, provides untouched
  Curationist and requests one state-aware command that reuses saved connection data.
- Read-only evidence captured under ignored .tmp/curationist-404-evidence/. Curationist
  currently has a correctly normalized full API URL, working token and accessible
  project b1000000-0000-4000-8000-000000000001; discovery/project GET return HTTP 200.
  Its latest retained failure is HTTP 409 on project body, not a reproduced 404.
- Identified that old --adopt is skipped when state.adopted is already true.
  Preserve evidence and distinguish connection, identity, access and merge failures.

Impact
- Areas/modules: current-project command, installer, PM endpoint/identity/merge logic,
  fixture tests, generated docs and extension commands. Preserve prior upload work.
- Risk: Medium; explicit project/task reconciliation preserves manual work and IDs.

Validation
- [x] Preserved ignored before/fixed/live traces. Old copied client: capabilities
  and project GET 200, project-sync dry-run 409 without expected revision. Fixed
  copied client: project-sync dry-run 200 with explicit reconciliation revision.
- [x] All 95 tests and type checks pass: URL normalization parity, read-only
  inspection, prompt-free saved settings, missing settings, Custom reuse, stale
  IDs/state hints, ambiguous/inaccessible records, explicit re-adoption, normal
  conflict protection, idempotent updates and concurrent app/package preservation.
- [x] Curationist real Update passed with no settings prompts: 46 source tasks,
  all 25 prior canonical task IDs retained, 49 total portal tasks after new source
  work was added. Key/project/source IDs, application scripts/version and 36
  pre-existing app-file edits preserved. Pending state cleared. Repeat Update
  changed zero public files; normal task sync returned HTTP 200 without revision
  overrides. Asset inventory staged; its application dist was not rebuilt.
- [x] Datum 0.2.3 built/packaged; isolated VS Code activation verified the new
  visible command, hidden legacy aliases and builder opening. Manifest, foundation,
  scripts and user/developer docs reconciled. Runtime key/URL boundaries retained.
- [x] Datum dogfood dry run of explicit reconciliation passed (51 tasks). Its
  earlier credential-binding review remains pending for actual application; normal
  package hooks report that warning and keep successful builds/artifact delivery.
- [x] A late live repeat hit a transient project-sync POST timeout. Pending state
  and identities were retained. Allow 60 seconds for that atomic POST (reads keep
  15 seconds; explicit overrides remain honored) and a bounded five-minute parent
  Update process. Retried successfully without duplicate tasks or new credentials.

Follow-ups
- [ ] Install the new VSIX and run Update on older seeded projects. <!-- pm:todo:d25f6210-006e-4eaf-a784-9956366824ec -->

Rollback Strategy
- Reinstall the prior VSIX or restore only reviewed Datum-managed file backups;
  preserve private config and portal records. No destructive portal rollback.

### [2026-12-16] Verified Parallax Asset And Release Delivery (Status: Complete)
Author: Codex

Summary
- After release commit 1ca64fb, integrate the deployed Parallax 0.8.1 upload/media/
  release contract from the nearby source repository (read-only). Preserve private
  queue state, canonical project/task IDs, content hashes and manual portal edits.
- Resume verified, bounded chunks; create additive project media and unlisted release drafts.
  Preserve unsupported formats pending; no public placement/listing or messaging.
- Add an assets-only retry for delivery independently of the existing project-body
  conflict. Credential changes require explicit task-binding review before normal
  task writes so a new integration namespace cannot duplicate historical work.
- User deferred the naming/duplicate-project observation; no naming, slug or portal
  matching changes are in this slice.
- Live testing exposed an undocumented native constraint: artwork is an exclusive
  cover slot, and the initial icon test replaced its own earlier artwork references.
  Corrected automatic images to additive reference/screenshot roles and preserve
  existing roles. Repaired eight test-created deleted references using the same
  uploaded bytes; preserved the current cover and asked the user about selection.
  Added regression coverage with a pre-existing primary artwork record.
- Live rate limiting retained completed IDs/parts. Persist Retry-After across
  collection and skip unchanged synchronized delivery records to reduce requests.

Impact
- Areas/modules: PM collector/transport/delivery, generated tooling/docs, API bundle,
  retry state and artifact checks. No database migration or changes to Parallax source.
- Risk: Medium; explicitly authorized private binary uploads and metadata writes.

Validation
- [x] Eight delivery fixture tests cover checksums, chunk/finish/metadata lost
  responses, stable IDs, limits/scopes/formats, secrets, changed files/symlinks,
  rate-limit/backoff persistence, manual edits, primary artwork and binary dry runs.
- [x] Type checks and all 75 tests passed. Isolated None/Parallax/Custom generation
  and the complete upload client passed from the packaged VSIX.
- [x] Live uploads and repeated sync verified nine image records and four unlisted
  release drafts. Thirteen canonical ID pairs remained stable; newest binary
  round-trip SHA-256/size passed. Existing user-published 0.3.0 release preserved.
  Seven SVG/ICO originals remain pending as unsupported; no format conversion.
- [x] Version inventory synchronized at 0.2.2. Rebuilt 63-entry VSIX; public
  credential scan passed for 127 files and archive. Manifest, foundation, command
  surface and docs reviewed against actual resources and runtime assumptions.
- [x] Normal task writes retain a binding-review warning after new credentials;
  the earlier project-body conflict is also unresolved. Asset-only delivery works
  independently. No name/slug matching changes or task-duplicate repair attempted.

Follow-ups
- [ ] Portal aggregate-handoff export and messaging remain separate future work. <!-- pm:todo:19dc93c9-532f-4aac-b452-db3eb9bcea25 -->

Rollback Strategy
- Reinstall 0.2.1 or disable PM delivery; retain queue/source identities and canonical
  records. Do not delete portal files/releases as an automatic rollback.

### [2026-12-16] Public Workflow Story And PM Release Commit (Status: Complete)
Author: Codex

Summary
- Rewrote the public README around project creation, DCF, portable agent context
  and its synergy with a nearly closed DevOps loop. Removed maintainer commands,
  import/version history and implementation inventories from the public entry.
- Explained task selection, aggregate handoff, execution, recorded validation,
  build-triggered sync and the next handoff. Portal aggregate-handoff export is
  explicitly expected work; existing sync reflects recorded source completion.
- Described fresh-chat/model/provider handoffs through repository records without
  promising recovery of undocumented decisions or identical model performance.
- Prepared the current staged PM feature plus README for the requested commit;
  follow the project's default patch bump to 0.2.1. Keep upload implementation after this
  commit as requested. Developer build/deployment guidance remains under docs/.
- Read-only discovery found Parallax 0.8.1 with advertised upload/release routes
  and the updated contract at E:/Production/Coding/snbparallax. Current Datum
  credentials have project/task scopes only; requested local credential setup for
  the later asset/release test without receiving a token in chat.

Impact
- Areas/modules: README, functionality, user guide, planning, ledger and release
  version inventory; commit includes the previously staged PM implementation.
- Risk: Low for the README changes. No database migration or portal UI change.

Validation
- [x] npm run check and npm test: all 67 tests passed; version inventory agrees
  at 0.2.1. No runtime implementation changed during the README phase.
- [x] npm run package/deploy:check: rebuilt 61-entry VSIX carries the public README
  and synchronized patch version. Reviewed README links/audience and manifest paths
  against package commands/foundation; maintainer guidance remains under docs/.
- [x] Staged/artifact secret exclusion and diff whitespace checks passed.
- [x] Requested release commit 1ca64fb completed and subsequently pushed to datum/main
  when the user asked about the GitHub README. Handoff records the separate upload phase.
- [x] postbuild/postpackage reported an HTTP 409 on the project body: portal and
  source both changed. Preserved the remote edit and retained private pending state;
  do not silently refresh revisions to overwrite it. Successful output is intact.

Follow-ups
- [ ] Implement verified asset/release delivery after the README release commit. <!-- pm:todo:35c9c932-c7fa-4d1d-8a8e-eb8eee101860 -->

Rollback Strategy
- Revert the README/release commit or reinstall the earlier VSIX. Retain private
  project IDs, credentials and queued deliverables for the upload phase.

### [2026-12-14] Optional PM Integration And Current-Project Lifecycle (Status: Complete)
Author: Codex

Summary
- Added None/Parallax/Custom selection, conditional API URL and masked API Key,
  Custom contract document selection, and frontend GitHub single-line validation.
  Keys are transient in the webview and stored only in ignored project-local config.
- Reused the supplied Parallax request builder/OpenAPI contract. Added capability
  discovery, project registration/binding and canonical ID persistence, paginated
  reconciliation, stable task markers, completion updates, parent ordering, bounded
  batches, deterministic requests and retained pending conflicts/transport failures.
- Initial creation syncs automatically. postbuild/postpackage update PM after
  successful output and warn without failing successful builds. None stays local.
- Added Add to Current Project / Upgrade Current Project: preserve application
  scripts, IDs and credentials; back up changed public files; reject edited owned
  clients; use explicit initial revision adoption and preserve manual project text.
- Added project-context collection from functionality, plan, ledger and commit
  history, plus content-hashed artwork/screenshot/release queues. No asset, release
  or messaging endpoint is called until the user supplies the later API contract.
- User clarified Custom = contract plus adapter hook, unavailable sync = warning,
  and assets = queue until upload routes exist. Supplied bundle contains no PHP
  template; keep the client as local Node tooling rather than inventing a PHP API.
- Dogfooded using the user-supplied Parallax URL and a locally entered ignored key.
  All files live inside Datum's root. The incorrect-looking adjacent path was a
  rendering ambiguity; filesystem verification confirmed only datum/.parallax/.
- Parallax capability and dry-run checks passed. Live registration returned project
  245f8734-19c4-4153-afcf-a04d12f87f90. A repeat sync preserved all 33 task IDs;
  completing a real source implementation task changed the same portal task to done.
- Updated Inno defaults to repository-name/version/win64.exe; least-access per-user
  and modern dark directives remain enforced. Package as Datum 0.2.0 for upgrade.

Impact
- Areas/modules: builder, creation/current-project commands, scaffolding, PM client,
  build/package hooks, private local JSON, generated docs and Windows packaging.
- Risk: Medium (explicitly enabled remote project/task writes). No remote messages,
  deletion, role changes, asset uploads or binary publishing are performed.
- Private configs/state/queues/backups are ignored and excluded from VSIX; public
  examples/contracts and stable task projections are versioned. No database migration.
- Existing drafts without PM metadata default to None. Export/import remains schema
  v1 with optional PM metadata, no keys; the size limit is now 1 MiB for contracts.

Validation
- [x] Live API capability discovery (v1, application 0.6.0, six advertised scopes).
- [x] Live dry run, initial registration, repeat identity preservation and task closure.
- [x] Desktop 1440x1000 / narrow 480x900 Playwright checks: PM modes/fields, URL
  validation, masked keys, secret-free state/export, Custom contract, description
  normalization and submission. No console errors; screenshots inspected outside repo.
- [x] Type checks and all 67 tests; in-progress
  task CLI, new-project auto registration, provider isolation, release versions and
  actual compiled Inno win64/least-access/dark checks passed. postbuild/postpackage
  performed successful live updates to the same Datum project.
- [x] VSIX isolation: None/Parallax/Custom scaffolds and client collection passed.
  Real key/private configs, source/maps and nested archives are excluded. Isolated
  VS Code install/activation verified all four commands and builder opening; uninstalled.
- [x] Package scripts, source/tool/resource manifest, foundation and docs reconciled.
  Config/state/queue and crash-safe temporary files are ignored; key exclusion
  checks passed across 122 public source files and the packaged archive.
  Version targets are synchronized at 0.2.0; handoff updated.
- [x] Ledger collection excludes the introductory example. Explicitly closed the
  example task created during dogfooding; real follow-ups keep their stable IDs.

Follow-ups
- [ ] Integrate messaging routes; asset/release delivery completed in 0.2.2. <!-- pm:todo:f4cffad5-c6d4-46e9-a10a-000792394544 -->
- [ ] Verify user-created test project registration with the 0.2.0 installed build. <!-- pm:todo:d0db4699-2e37-4223-afa6-fc20f0d8c3e7 -->

Rollback Strategy
- Reinstall the earlier VSIX or revert this feature's code/hooks. Disable PM hooks
  to stop outbound synchronization; retain private config/IDs for later reuse.
  Remote project/task records are retained; no destructive rollback is attempted.

### [2026-12-14] GitHub Description Validation And Failure Recovery (Status: Complete)
Author: Codex

Summary
- Investigated the reported milkyWay creation failure. Read its preserved manifest
  without editing the project: the 161-character description contains LF at index
  80, between "editing" and "presets". Existing code sent it unchanged to GitHub
  and displayed only the API's top-level message/documentation URL.
- Treat the newline as the likely trigger, not a confirmed historical HTTP error:
  that response's status and structured details were not retained by the old build.
- Normalize whitespace/control characters only in the outgoing GitHub description;
  preserve original text in local scaffolds and drafts. Add HTTP status, endpoint,
  field details and request ID to error messages without request credentials.
- Remove notification dismissal from the creation completion path. A failed create
  returns and unlocks immediately; its asynchronous Open Project action still works.
- Update functional acceptance criteria, testing and recovery documentation.

Impact
- Areas/modules: src/github.ts, src/extension.ts, GitHub/creation tests and docs.
- Risk: Low; GitHub metadata formatting and failure reporting only.
- No changes to the existing milkyWay folder, remote repositories or credentials.
- No new dependencies, database/data migrations or release-version bump.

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
