# Agent Instructions

Datum was initialized with Reponator 0.5.0 and now carries the successor generator. Before making changes, review the project-management scaffold so the work stays aligned with the project record.

## Foundation In Startup Context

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

Use these recorded choices when interpreting the user's functional request. Update
them when the user changes direction. The selection is a specification, not a claim
that an application, auth system or deployment has already been implemented.

## Engineering Defaults In Startup Context

- Preserve constraints, ownership, interfaces and invariants when applying patterns
  from another domain. An analogy suggests a design; tests and evidence establish fit.
- Make routine reversible decisions, record assumptions and validate them. Request
  missing facts for material outcome/cost/data-loss decisions or actual credentials.
- package.json is the command surface; dist/ is the shipped artifact boundary.
- Preserve the standard build, dev, package and test script names when wiring the real stack.
- Keep runtime data and secrets outside artifacts and committed docs.
- Use established domain/auth libraries; enforce authorization at trusted boundaries.
- When asked to commit, default to a patch bump unless major/minor was requested.

## Required Startup Read

Read these files at the start of a new coding session:

- `docs/PROJECT_FOUNDATION.md`
- `PROJECT_FUNCTIONALITY.md`
- `docs/developer/project-gravity.md`
- `docs/developer/engineering-geometry.md`
- `docs/developer/workflow.md`
- `README.md`
- `package.json`
- `tools/project-mgmt/manifest.json`
- `docs/planning/To-do.md`
- `docs/dev-ledger.md`
- Relevant files under `docs/developer/`
- `docs/developer/migration.md` for the Reponator import and framework adaptations
- `docs/user/UserGuide.md` when work affects user-facing behavior

## Working Practice

As soon as the user's initial prompts establish functionality, evaluate the request,
resolve necessary clarifications or disambiguations, and write the expanded precise
description to root `PROJECT_FUNCTIONALITY.md` before substantial implementation.
Capture scope, workflows, data, acceptance criteria, exclusions, assumptions and open
questions. Link environment decisions to the foundation; keep both documents current
as later requests refine the product.

- Treat `docs/planning/To-do.md` as the active planning surface.
- Record meaningful decisions, validations, risks, and rollback notes in `docs/dev-ledger.md`.
- Update public-facing docs when behavior or workflows change.
- Use `npm run handoff` before ending long or complex sessions so future agents can resume from durable context.
- Use the package scripts as the default project-management entry points.
- Read `docs/handoffs/HANDOFF.md` when present.
- After finalizing the structure, review package.json, manifest.json, foundation and
  all docs against real files, commands and runtime assumptions. Record that review.
- Report changed files, validation, whether dist/ was rebuilt, migration changes
  and any deployment action still required.

## Versioning

Datum's version inventory is defined in `tools/project-mgmt/datum-version.js`:
root package.json, package-lock.json (top-level and root package) and VERSION.
The runtime generator version and VSIX filename derive from package.json. Keep
historical seed provenance and generated-project template versions independent.
When the layout changes, update version-sync.js/version-show.js and validate patch,
minor and major bumps in disposable copies, excluding third-party code.

<!-- datum:pm:start -->
## Project Management Integration

Read docs/developer/pm-integration.md and the supplied API/Custom contract at
session startup. Keep source planning/tasks, project details and versioned artifacts
current. PM sync runs after successful builds and packages. Report pending/conflict
warnings; keep local build results and portal-only work intact. Preserve task ID
markers through edits and completion. API credentials live only in ignored local
config; never include them in source, docs, artifacts, payloads or logs.
<!-- datum:pm:end -->
