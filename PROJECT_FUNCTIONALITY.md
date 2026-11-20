# Datum: Project Functionality

Status: Implementation scope established on 2026-11-19.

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

The extension host owns filesystem, Git, JSON interchange and optional GitHub
operations. The webview sends validated requests through a restricted bridge; it
has no credentials, Node access or network connection. VS Code settings/state hold
preferences; exported files are local versioned JSON. Bootstrap passwords for
generated applications remain transient until written to ignored .env.local.
Datum itself has no application login, roles, hosted API, server database or tray.

## Acceptance Criteria

1. Commands, settings, UI, generated instructions and generator metadata use Datum.
   Original Reponator provenance remains documented explicitly.
2. Local creation never requests authentication or makes network calls; optional
   publication and safe recovery retain the original Git boundary checks.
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

## Exclusions And Assumptions

No Electron runtime or installer for Datum, hosted backend, mandatory account,
unrelated redesign, application implementations in generated projects, automatic
Marketplace publication, source-repository changes or commit/push are included.
Keep Datum at its seeded 0.1.0 version; a source import is not a requested release
commit. Git is a local prerequisite. Existing Reponator settings remain separate
because Datum has its own extension identity. Preserve the upstream unpublished
licensing status until the owner selects a distribution license.

## Foundation And Change History

The environment and delivery contract is in docs/PROJECT_FOUNDATION.md. Track the
import inventory, deviations, evidence and rollback in docs/developer/migration.md
and docs/dev-ledger.md. No material open questions prevent this reversible import.
