# Development And Operations Workflow

## Start A Session

Read root AGENTS.md, docs/PROJECT_FOUNDATION.md, PROJECT_FUNCTIONALITY.md, package.json,
tools/project-mgmt/manifest.json, the planning file and recent ledger entries.
Read project gravity and engineering geometry before making architectural choices.
Resume from docs/handoffs/HANDOFF.md when present.

## Establish The Application

As soon as the initial prompts define the functionality, evaluate the request and
resolve necessary clarifications/disambiguations. Expand root PROJECT_FUNCTIONALITY.md
with goals, scope, actors, workflows, state transitions, data/integrations, exclusions,
assumptions and observable acceptance criteria before substantial implementation.
Keep it current as the product definition changes, referring to the foundation
for environmental decisions rather than duplicating them.

Translate the foundation into the real stack and source layout. Preserve project
management commands when adding application scripts and dependencies. Implement
build, dev, package and test commands plus deployment checks using the chosen toolchain.
Preserve these four exact package.json names across stacks. Until then,
placeholder commands must fail and identify the work required.

Use dist/ as the distribution boundary, with runtime assets in the locations the
packaged program expects. Data, logs, user settings and credentials are not build
artifacts. Make database migrations explicit and test backup/restore when relevant.

## Reconcile After Structure Is Finalized

- Review package.json commands and dependencies against real source and runtime.
- Update the manifest and foundation if any files, assumptions or decisions changed.
- Adapt version-sync.js and version-show.js to all first-party version locations:
  installer definitions, application manifests, native metadata and workspace packages.
- Leave dependency/library versions and vendored code untouched by project bumps.
- Verify a patch bump in a disposable copy, including lockfile root metadata.
- Update README, build/deployment/testing guides and user documentation.
- Record the review and validation in the ledger; close the planning task.

## Validate And Release

Datum itself ships as a VSIX under dist/. Inno helpers in resources/inno are
templates for generated projects only. Run npm run check, npm test, npm run package
and inspect the installed artifact boundary before a release. Read build.md,
deployment.md and testing.md for exact commands and validation limits.

Run focused checks while editing and the selected release checks before delivery.
Test a built artifact, including install/start/uninstall and native assets when
applicable. Freeform requests to commit imply a patch bump; explicit major/minor
requests override that default. Use the package commit scripts after verification.
Do not publish to an external service unless the user has requested that action.

## Preserve Continuity

Keep planning tasks small and ledger entries explicit about decisions, evidence,
risks and rollback. Run npm run handoff before a long session ends. Final reports
state changed files, checks, artifact rebuild status, migration changes and any
deployment action still needed. These records must permit a new session to resume
without a full conversation transcript.

## Trusted Boundaries

Datum has no application account or administrator bootstrap. Its optional GitHub
session belongs to VS Code. The extension host owns filesystem, Git, credentials
and JSON validation. The webview has no network or Node access. Passwords for
generated applications never enter saved drafts, interchange documents or messages
back to the webview. resources/docs/DEVOPS_WORKFLOW.md carries the conditional
bootstrap guidance delivered to projects that select application authentication.

<!-- datum:pm:start -->
## Project Management Integration

Read docs/developer/pm-integration.md and the supplied API/Custom contract at
session startup. Keep source planning/tasks, project details and versioned artifacts
current. PM sync runs after successful builds and packages. Report pending/conflict
warnings; keep local build results and portal-only work intact. Preserve task ID
markers through edits and completion. API credentials live only in ignored local
config; never include them in source, docs, artifacts, payloads or logs.
<!-- datum:pm:end -->

## Existing Projects

Use Datum: Update Current Project to add or upgrade the framework automatically.
Keep saved API endpoints/keys and stable source IDs. Read-only connection preflight
distinguishes routing from canonical project access and synchronization conflicts.
Explicit reconciliation refreshes only managed context while preserving freeform
portal text/name; normal build hooks do not refresh revisions to force conflicts.
