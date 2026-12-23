# Datum: Project Functionality

Status: Implementation scope established on 2026-11-19; PM integration expanded on 2026-12-14; public workflow and delivery integration expanded on 2026-12-16.

## Goals And Scope

Datum succeeds Reponator as a desktop VS Code extension for seeding future projects
with a Durable Context Framework (DCF). Import the working implementation from
`E:/production/coding/reponator` without changing that source repository. Preserve
Datum's own foundation, planning, ledger and version identity while bringing across
the builder, compatibility rules, scaffold templates, packaging helpers and tests.

Provide Quick Start presets and a Custom layer builder for web, client/server,
local desktop and VS Code extension foundations. Capture stack, delivery, UX,
storage, access, administrator and verification decisions independently of the
application functionality that a future coding agent will implement.

## Users And Workflows

- A single local user opens **Datum: Create Project**, enters project metadata,
  selects a foundation, resolves conflicts and reviews generated outputs.
- **Create Project** works offline without a GitHub account. It exclusively reserves
  a new destination, writes the scaffold and initializes a local Git repository.
  It preserves files on failure and never overwrites an existing destination.
- The user may explicitly enable GitHub publication. Only that path requests a
  VS Code GitHub session, creates a remote, commits and publishes main. Retain
  **Datum: Finish Publishing Project** for recovery to an existing remote.
- The builder retains non-secret drafts and layout preferences. Versioned JSON
  import/export allows reuse of configurations; imported data is validated by the
  trusted extension host and never carries passwords or performs creation itself.
- The completed project opens in VS Code with a fresh terminal rooted there.
  Cancelling the builder does not create a folder or a repository.
- For GitHub publication, normalize the short remote description to one line at
  the API boundary while preserving the original description in local scaffolds
  and drafts. HTTP failures expose status, endpoint, field validation details and
  request ID without request credentials. Creation unlocks when an error occurs;
  a recovery notification must not keep the builder in its Creating state.

## Generated Project Contract

Generate AGENTS.md, foundation Markdown/JSON, an initial PROJECT_FUNCTIONALITY.md,
planning, ledger, user/developer docs, handoff/version/commit scripts and a manifest
with creation-time hashes and Datum provenance. Keep package.json as the command
surface, preserve build/dev/package/test names and reserve dist/ for artifacts.
Unknown application commands fail with instructions until implemented. Preserve
target-specific helpers (including Inno) only for projects that select those targets.

## Data And Integrations

### Repeatable Updates With Existing PM Examples (2026-12-23)

An existing `.parallax/config.example.json` or `.pm/config.example.json` must not
block Update merely because its bytes differ from the recorded scaffold hash.
These are reference examples; ignored `config.json` is the active connection.
Preserve edited or untracked examples and report their paths while updating the
remaining managed tooling. Do not claim ownership of preserved content. Refresh
an unchanged owned example when its generated defaults change, with the usual
private backup. Ownership checks tolerate UTF-8 BOM and LF/CRLF conversion without
discarding actual integration-code edits. Sync must never rewrite examples.

Verify Update -> failed/pending sync -> Update using both PM providers, legacy
missing ownership, reformatted examples and Windows line endings. The second
unchanged installation must write no files. Preserve active credentials, canonical
and external IDs, source task markers, pending records, resumable upload state and
Custom adapters. Actual modified integration code still requires review; this
change does not resolve portal conflicts, alter project matching or discard queues.
The VS Code extension/VSIX foundation and existing command names remain unchanged.

### Unified Current-Project Update And PM Recovery (2026-12-23)

Replace the two visible Add/Upgrade commands with **Datum: Update Current Project**.
Inspect the trusted selected workspace to add the framework when absent or refresh
Datum-owned framework/integration files when present. Keep legacy command IDs as
compatibility aliases only. Preserve application sources/scripts, custom documents,
credentials, canonical/source IDs and user edits; retain reviewed local backups.
An unchanged repeat update should make no redundant edits or duplicate hooks.

Infer existing PM configuration from installation metadata and project-local
.parallax/.pm files. Reuse valid saved endpoint, local/environment credentials and
Custom contract without prompting. Ask only for missing/invalid information or an
ambiguous provider/project choice. Clearly label the Parallax field as accepting
both the portal/base URL and the full API URL. Normalize supported host, subpath,
API-directory and API-script forms exactly once; validate before any request.

Preflight the connection read-only with resource/stage-aware diagnostics. Resolve
existing project IDs, source mappings and paginated authorized case-insensitive
name aliases before registering anything. A stale configured ID can be rebound
only to a verified accessible mapping or unique reviewed match during explicit
Update; a hidden/inaccessible project must not silently produce a duplicate.
Ambiguous matches require selection. Keep externalProjectId stable. Distinguish
an endpoint 404, an unregistered source lookup, an inaccessible canonical project,
authentication/permissions and a revision/source conflict in diagnostics.

Explicit Update must actually reconcile an already-adopted installation; the old
--adopt branch must not be silently skipped. Preserve manual project description
and task fields using reviewed source/portal baselines rather than refreshing
revisions to force overwrite on unattended builds. Normal builds continue to retain
conflicts. Updates must not duplicate tasks when an integration namespace changes.
Keep project reconciliation independent of binary delivery; no public publication.

Use E:/Production/Coding/curationist as the supplied untouched repro. Capture its
initial config/client/state evidence before changing it. Current read-only discovery
finds a valid full API URL and accessible canonical project (HTTP 200); its latest
pending file records a project-body HTTP 409. Do not claim the reported historical
404 reproduced until a traced request establishes it. Validate the fixed workflow
in copies first, then upgrade the supplied project and verify real project/task sync
without exposing secrets, creating duplicate portal projects or changing its app.

### Public Product Story And Portable Agent Handoffs

Keep the root README focused on using Datum: installation, project creation,
foundation choices, portable context, PM options and current feature boundaries.
Remove maintainer build/test/release commands, import history and implementation
inventories from that public entry point; retain developer guidance under docs/.

Explain the synergy between DCF and a nearly closed DevOps loop. The repository
preserves foundation, functionality, explicit tasks, decisions, validation and
handoffs; Parallax organizes synchronized project/task progress. A fresh coding
agent can receive a handoff and read those files without the previous chat.
This is model/provider independent for agents able to read the supplied material,
not a guarantee of identical performance or recovery of undocumented context.

Describe the intended portal workflow: multi-select tasks, export an aggregate
handoff with scope, dependencies, acceptance criteria, context and validation,
deliver it to an agent, execute and record the work, then build and synchronize
the updated task status/context. Portal multi-selection/aggregate handoff export
is an expected next capability, not implemented by Datum's current client.
Build success triggers sync; source records, not the build alone, declare tasks
complete. Distinguish current project/task sync from future handoff export and
asset/release delivery. Documentation must not advertise planned routes as working.

After the README update and a patch-version commit, implement project asset and
release uploads using the updated Parallax contract discovered under
E:/Production/Coding/snbparallax. Preserve existing task/project identity. Honor
advertised file formats, byte/chunk limits, scopes, source idempotency and access
bounds. Persist canonical upload/asset/release IDs and recovery state privately,
retain failed items for retry, and avoid duplicate remote records on unchanged
builds or lost responses. Binary dry runs must not send bytes. Registering a
release must not publish/list it publicly or change project media placement.
Messaging/calendar and the portal's aggregate-handoff UI are outside this slice.
Live upload verification needs locally configured asset/release scopes; never
request or print the token in chat. Test contract behavior with local fixtures.

### Optional Project Management Integration

The builder adds **PM Integration** with None (default), Parallax and Custom. A
non-None selection shows API URL and a masked API Key field. Parallax uses the
provided docs/integration-client Node client and OpenAPI contract. Custom copies
a selected contract document into the scaffold and provides an explicit adapter
hook for that API; contract prose is never executed as code.

Credentials are transient in the builder, excluded from persisted drafts, JSON
exports, generated manifests/instructions and shipped artifacts. At creation/setup,
store the supplied key with URL and canonical project ID in ignored local
.parallax/config.json (Custom: .pm/config.json), with owner-only file mode where
supported. Credential-free examples and source task manifests may be committed.
Environment credentials may override local keys. No token is put in a PHP runtime,
URL, argv, output, screenshot or external project/task payload.

After each successful build, PM sync runs automatically when configured. A failed
or unavailable sync produces a visible warning, retains pending work and leaves
the successful build successful. Explicit pm:sync commands report sync failures
through their exit status. None retains fully local behavior. No creation or
sync is implied by merely switching integration type or importing a configuration.

Creation invokes the initial PM sync automatically when an integration is selected.
First sync discovers an existing authorized project by configured ID/external ID
or an unambiguous matching identity, or registers a new project. Persist its
canonical ID to the private config. Never silently choose between ambiguous
matches or use a new revision to bypass a source/portal conflict. Use capability
discovery, stable source IDs, idempotency and bounded batches (50 tasks/1 MiB per
provided contract). Respect portal-only tasks and omitted fields; never infer
deletion from omission. Completed source tasks become done, without inventing
completion from an old commit message.

Project/task synchronization projects repository metadata, functionality, planning,
meaningful ledger context and commit history into an agent-readable PM record.
Task identities persist through rename, reorder and completion. Legacy history
supports reconciliation/context, while explicit current task sources govern status.
Discover logo/artwork/screenshot and distribution artifacts using bounded paths,
record relative path, kind, content hash and release version, and keep an idempotent
pending asset/release queue. The 2026-12-16 delivery slice uses the updated contract
for verified chunk uploads, image references and unlisted release drafts. Preserve
unsupported formats and failed deliveries pending. Delivery can proceed using the
saved canonical project ID even while a project/task conflict remains unresolved.

Provide **Datum: Update Current Project** for selected trusted workspaces. It adds
the framework when absent or refreshes owned files, reuses saved connection
settings, discovers/binds an existing PM project and reconciles project/task
context. Preserve application scripts, customized helpers/docs, private keys,
source markers and canonical IDs. Prior Add/Upgrade IDs forward to the same
automatic operation. Use marked sections, ownership hashes and private backups;
refuse conflicting integration edits and concurrent file changes.

Datum is the first integration consumer and is validated before seeding the client
into new projects. Local mock-contract tests require no live credentials. A live
Datum test requires the actual API URL and a locally supplied token.

### Contract Decisions And Exclusions

- The original bundle supported project/task sync only. Its assets/binaries stayed
  queued until the updated upload/release contract was found on 2026-12-16.
- Follow the updated contract's supported formats, scopes, project bounds,
  checksum/chunk limits and explicit publication boundary. Do not expose a public
  listing or placement as a side effect of automatic builds.
- The user selected copying a Custom contract document plus an adapter hook.
- The user selected warnings/pending work instead of failing successful builds.
- The supplied bundle has no config.example.php or tools.example.json; it contains
  a Node client and tasks.example.json. Do not invent a PHP endpoint/runtime or
  undocumented upload route. A future PHP template can be incorporated when supplied.
- Sync uses an optional external API; Datum still has no hosted API or application
  login. Build/development Node tooling is independent of a seeded app's production
  runtime, including PHP/shared-hosting targets.

### Validation And Windows Delivery Defaults

Validate GitHub-bound descriptions in the frontend before submission; explain
single-line requirements and retain host-side normalization as defense in depth.
For Inno targets, derive the filename from the repository/project name and root
package version as projectName-version-win64.exe. Keep numeric major.minor.patch,
per-user installation, PrivilegesRequired=lowest and WizardStyle=modern dark
(Inno 6.6+). Generate these defaults for appropriate future projects; Datum itself
remains a VSIX, with no Electron or Inno runtime.

The extension host owns filesystem, Git, JSON interchange and optional GitHub
operations. The webview sends validated requests through a restricted bridge; it
has no Node access or network connection and does not persist credentials. VS Code settings/state hold
preferences; exported files are local versioned JSON. Bootstrap passwords for
generated applications remain transient until written to ignored .env.local.
Datum itself has no application login, roles, hosted API, server database or tray.

## Acceptance Criteria

1. Commands, settings, UI, generated instructions and generator metadata use Datum.
   Original Reponator provenance remains documented explicitly.
2. Local creation with PM set to None never requests authentication or makes
   network calls; explicitly selected PM/publication use their own trusted
   boundaries. Publication and recovery retain the original Git boundary checks.
3. All imported presets, compatibility checks, secret handling and scaffold workflows
   pass automated tests, with new tests for local creation and JSON interchange.
4. Build, dev, test, package and deploy:check are real package scripts. A self-contained
   VSIX and all required runtime templates/assets are produced under dist/.
5. Version tooling synchronizes only Datum's real first-party version locations;
   patch, minor and major bumps are verified in disposable copies.
6. Documentation, manifest, foundation, plan, ledger and handoff match the result.
7. Multiline descriptions produce safe single-line GitHub payloads. Mock HTTP
   tests exercise successful creation and detailed validation/auth failures;
   recovery notifications remain usable after creation has returned failure.
8. None/Parallax/Custom UI, masked credentials, contract selection and frontend
   validation work in Quick Start and Custom modes and pass rendered smoke checks.
9. Build hooks, registration/discovery/ID persistence, stable task completion,
   history reconciliation, conflicts/retries, pending queues, credential exclusion
   and Update idempotency pass integration tests against a local mock API.
10. Generated project clients run from an isolated VSIX without the Datum checkout;
    Inno helpers emit projectName-version-win64.exe with least-access/dark defaults.
11. Public README explains DCF/portal synergy and portable agent handoffs while
    separating current capabilities from planned aggregate portal handoff export.
12. Verified asset/release upload tests cover checksums, resumable chunks, lost
    responses, stable identities, supported formats/scopes/limits, manual metadata,
    conflict retention and dry runs without binary writes. Releases stay unlisted.

## Exclusions And Assumptions

No Electron runtime or installer for Datum, hosted backend, mandatory account,
unrelated redesign, application implementations in generated projects, automatic
Marketplace publication or changes to the imported source repository are included.
Datum began at 0.1.0; PM integration is packaged as 0.2.0 for clean installed
extension upgrades. The explicit 2026-12-16 release request produced commit
1ca64fb and its GitHub push; the later upload build is 0.2.2, unified Update is
0.2.3 and repeatable example-file handling is 0.2.4. Git is a local prerequisite.
Existing Reponator settings remain separate
because Datum has its own extension identity. Preserve the upstream unpublished
licensing status until the owner selects a distribution license.

## Foundation And Change History

The environment and delivery contract is in docs/PROJECT_FOUNDATION.md. Track the
import inventory, deviations, evidence and rollback in docs/developer/migration.md
and docs/dev-ledger.md. No material open questions prevent this reversible import.
