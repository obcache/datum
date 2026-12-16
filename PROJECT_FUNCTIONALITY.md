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
pending asset/release queue. Asset upload is deferred until its API contract exists.

Add **Datum: Add to Current Project** and **Datum: Upgrade Current Project**. Both
operate on the selected trusted workspace, collect PM settings, discover/bind its
remote identity and reconcile current/history task and project context. Add
installs the optional integration onto an existing project. Upgrade refreshes
Datum-owned integration files and instructions without replacing application
scripts, user docs, local credentials, stable task IDs or canonical project ID.
Use marked instruction sections, backups and an ownership/version manifest to
make changes reviewable and repeatable. Conflicting user edits require review.

Datum is the first integration consumer and is validated before seeding the client
into new projects. Local mock-contract tests require no live credentials. A live
Datum test requires the actual API URL and a locally supplied token.

### Contract Decisions And Exclusions

- The user confirmed that the supplied API currently supports project/task sync;
  queue assets/binaries until an upload/release contract is provided.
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
   and Add/Upgrade idempotency pass integration tests against a local mock API.
10. Generated project clients run from an isolated VSIX without the Datum checkout;
    Inno helpers emit projectName-version-win64.exe with least-access/dark defaults.

## Exclusions And Assumptions

No Electron runtime or installer for Datum, hosted backend, mandatory account,
unrelated redesign, application implementations in generated projects, automatic
Marketplace publication, source-repository changes or commit/push are included.
Datum began at 0.1.0; PM integration is packaged as 0.2.0 for clean installed
extension upgrades. No commit or push is implied. Git is a local prerequisite.
Existing Reponator settings remain separate
because Datum has its own extension identity. Preserve the upstream unpublished
licensing status until the owner selects a distribution license.

## Foundation And Change History

The environment and delivery contract is in docs/PROJECT_FOUNDATION.md. Track the
import inventory, deviations, evidence and rollback in docs/developer/migration.md
and docs/dev-ledger.md. No material open questions prevent this reversible import.
