# Project Builder Design

## Quick Start And Custom Modes

Recorded: 2026-11-19. Imported builder design; adapted for Datum 0.1.0.
This section describes Datum's UI, not features to implement in seeded
applications. Quick Start and Custom share the existing complete foundation model.

### Requested Experience

- Default new project creation to **Quick Start** mode.
- Show a tiled collection of complete, curated stack presets, organized into
  exactly four application categories rather than a sequence of layer questions.
- Provide a conspicuous **Quick Start / Custom** mode selector, available in both modes.
- **Custom** exposes the existing complete builder, retaining its layer editing,
  optional server constraints, UX/access/delivery controls and live review.
- UX design and branding choices are available in **both** modes. Quick Start simplifies
  stack selection; it does not remove control over the application's presentation.
- A primary workflow is **Quick Start preset -> Custom adjustments**: select a
  pre-engineered stack, then refine that exact configuration rather than starting
  over with a blank or unrelated custom build.

| Quick Start category | Application boundary |
| --- | --- |
| Web-only | Browser application without a hosted application API; static delivery and browser-local storage where applicable. |
| Web front-end with back-end API | Browser UI connected to a server-owned API and its storage. |
| Client-server | Installed/local client connected to a back-end API; include both request-driven/stateless PHP and long-running Go service stack variants. |
| Local client only | Installed application with device-local storage and no required back-end server. |

These four presentation categories need not become four new internal architecture
enum values. In particular, split the existing web model by whether it has a hosted
API. Preserve VS Code plug-in support in Custom; do not invent a fifth Quick Start category
without a later product decision. API process lifecycle and application/session
state are separate concerns; choosing Go must not implicitly require stateful sessions.

### Implementation Acceptance Criteria

- A tile selects a coherent complete foundation, not just client/API labels:
  applicable storage/provider, transport, hosting assumptions, delivery and other
  existing foundation defaults must agree.
- Retain required project/repository details and the existing explicit creation
  action. Selecting a tile or switching modes must not create files or a repository.
- Carry the entire selected Quick Start preset into Custom as a prepopulated, editable
  build, including resolved integration settings and UX/branding selections.
  Switching to Custom alone must not reset, replace or regenerate its choices.
  Retain project details and compatible selections when changing modes.
- Expose UX/branding configuration in Quick Start as well as Custom, using the same
  underlying foundation fields. A stack tile provides defaults, not a lock on UX;
  selecting or editing a stack must preserve compatible explicit UX preferences.
- If a custom configuration has no exact Quick Start preset equivalent, do not silently
  overwrite it or mislabel it as a matching preset. Make replacement explicit.
- Reuse the same integration resolution, compatibility validation, advisory engine,
  secret handling, publishing and generated foundation/documentation in both modes.
- Respect supplied server limitations when presenting compatible presets. In
  particular, distinguish request-driven PHP hosting from hosts that can run a
  persistent Go API process.
- Keep the existing dense, VS Code-themed visual language. Tiles are selectable
  stack choices; the mode switch remains a prominent, mutually exclusive control.

### Delivered Scope And Validation

The initial catalog has two presets per category: React/IndexedDB and static
HTML/CSS/TypeScript; React/Go/PostgreSQL and React/PHP/PDO/MySQL; Electron/Go/PostgreSQL
and Electron/PHP/PDO/MySQL; Electron/SQLite and Tauri/SQLite. These are complete
configuration presets, not runnable application starter templates. Code generation
for the selected application's functionality remains outside this release.

`src/easyMode.ts` defines the catalog, compatibility and complete preset application.
Tiles reuse canonical architecture preset identities where available and validate
complete candidates with the shared foundation engine, with explicit browser-only
definitions for static/client-local delivery. Browser-only applications
have no API, static artifacts and no pretend server-enforced authentication. PHP
deployment and Go process requirements remain distinct. Integration resolution,
validation and publishing are shared with Custom.

Preset matching compares the core architecture, storage/provider, transport,
platform, packaging, deployment and connectivity contract. Shared UX/access
preferences do not alter the base stack match. Nonmatching custom state is retained
on a mode switch; replacing it requires an accessible confirmation dialog with
Cancel and Escape support. Compatible presentation choices and project details
survive explicit replacement. VS Code plug-ins remain in Custom.

Quick Start mode defaults on new tabs. Drafts preserve mode, selections and active section;
legacy drafts without mode metadata reopen in Custom without modification. Optional
server requirements are collapsed in Quick Start and can constrain the catalog while a
local stack is selected. No draft stores bootstrap passwords. The internal `easy`
mode identifier remains stable for draft compatibility; user-facing labels use
Quick Start to emphasize speed without implying a user's skill level.

Automated tests exercise all eight complete, seedable foundations, compatibility
filtering, mode invariants, UX preservation and resolved integration facts. Rendered
QA covers all tile selections, mode round-trips, mismatch confirmation/cancel/Escape,
server filters, draft migration, secret non-persistence, explicit-only creation and
failure recovery across desktop/narrow viewports. Browser QA uses the real UI bundle
with a mocked VS Code bridge; live GitHub creation is not part of these checks.

## Builder Surface

Datum: Create Project opens a dedicated VS Code webview editor tab. Its dark
default uses editor theme tokens, compact controls and high-contrast borders.
Section navigation, an editable definition and a live review replace the sequential
Quick Pick flow described in earlier versions. No repository is created while editing.

The current component model has one required client, an optional hosted API
(required for client/server), one optional persistence layer and a transport contract.
Adding/removing or changing a component recalculates dependent choices and shows
adjustments in the status bar. Editing a ranked preset makes it a custom build.
This is not yet a multi-service topology editor.

Server constraints are optional. When disabled, flexible hosting and unknown database
availability are explicitly recorded assumptions, not verified facts. When enabled,
runtime/database filters apply and unknown required capabilities block creation.
Local-only and desktop VS Code plug-in models have no hosted API. VS Code plug-ins
use TypeScript, extension-host persistence and VSIX packaging, not Inno or a separate
Electron application. Other plug-in hosts are deferred pending user requirements.

Maintenance advisories are distinct from blocking errors. Each curated rule has a
stable technology/model/OS-specific identifier and a computed Google research query.
Suppression is stored in extension global state, can be restored, and never bypasses
validation. Seeded foundation docs retain acknowledged tradeoffs for later agents.
The compatibility model is a curated starting point, not a complete ecosystem solver.

### Integration Resolution Before Advisories

The state engine resolves component ownership and implementation defaults before
the advisory engine evaluates risk. `src/integrations.ts` is the extension point
for these decisions; it produces facts, rationale and implementation requirements,
not advisory suppressions. New integration families should add typed resolutions
there instead of building a growing list of warning-specific exceptions.

For SQLite, resolve the data owner first: an Electron client with a remote SQLite
API does not own a local Node SQLite driver. For Node-owned SQLite, Automatic uses
`node:sqlite`; an explicit external native addon overrides that default. Native
packaging advisories require the resolved external-addon capability and its actual
owner. They no longer match Electron + SQLite names alone. Server SQLite write
concurrency remains an independent risk even with the built-in provider.

Resolution is pure and recomputed after state changes and again on the host.
Drafts store whitelisted choices, not trusted capability claims. Old drafts without
provider settings migrate to Automatic. Scaffold snapshots record the resolver
schema, ownership, provider, rationale and runtime requirements; AGENTS.md embeds
the same decisions so implementation does not silently switch to a different driver.
Runtime prerequisites are implementation constraints, not proof of a live probe.

The host validates whitelisted messages again before creation. UI state never carries
bootstrap passwords into persisted drafts. CSP allows only packaged styles/scripts
with a nonce; the UI cannot fetch network data or execute arbitrary commands.
Research opens only host-computed HTTPS Google URLs after an explicit user action.
GitHub authentication and publication are optional in Datum. Local creation is
the default; the workspace handoff is shared by both paths.

## What The Example Prompt Establishes

The supplied example starts with implementation-environment and presentation
choices before describing the product's monitoring behavior. Datum captures
the reusable decisions and leaves the functional request for the first coding prompt.

| Example element | Wizard field / seeded expectation |
| --- | --- |
| Electron, React, Vite, TypeScript | Stack |
| Local SQLite database | Storage, migration and backup boundary |
| VS Code dark styling | Theme |
| Maximum information per screen | Density |
| Collapse and expand | Workspace panel layout |
| Pinnable hover popups inside the page | Overlay interaction, with focus/touch equivalents |
| App name distinct from repository folder | Application display name |
| Mostly residing in the system tray | Tray lifecycle, restore and explicit Quit |
| Generated logo and launcher/tray icon | Branding and derived icon assets |
| Different tray icon for active work | Idle/active/warning icon-state preference |
| Custom titlebar and window controls | Desktop window chrome |
| Custom scrollbar and matching controls | Scrollbar/control styling |
| Settings screen with persisted defaults | Settings policy |
| Central interactive graph | Primary working surface |
| Surrounding industrial gauges | Panel layout and instrument visual style |
| Click-open detailed view | In-window overlay policy |
| Export and load JSON from another installation | Interchange format, schema and provenance |
| Later installer request | Packaging and target platform |

Polling cadence, sample buffers, warning thresholds, automatic logging state
transitions, hardware/network fields, time-range selections and machine inventory
are product functionality. Datum does not invent or seed those behaviors.
Specific gauge values and chart annotations also remain feature requirements.

## Application-Type Workflow

After supplying project/repository details and the application tagline, select:

1. Web application: optionally constrain hosting capabilities and server databases.
2. Local client plus server: select client OS and optional server constraints.
3. Local client only: select client OS and local storage.
4. VS Code plug-in: desktop extension host, local storage and VSIX delivery.

Then select a ranked preset or a custom stack. Presets fix the technologies and
connection contract; custom stacks ask each applicable client, API, storage and
connection layer. Offer React + Go + PostgreSQL first on compatible web hosts,
Electron + Go API + PostgreSQL for compatible desktop/server projects, and
PHP + PDO + MySQL or Electron + PHP API + MySQL on PHP/PDO/MySQL hosts.
For local-only projects offer Electron + SQLite, and Tauri + SQLite for a distinct
native-webview delivery option. Do not rank an unsupported preset as recommended.

All UX, access and delivery selections are editable sections on the same page.
Configuration conflicts appear in live review and must be resolved before generation.
Unknown hosting/database capabilities block generation when the user has explicitly
enabled server constraints; unconstrained builds record deployment assumptions.

The path prompt uses datum.lastProjectPath saved in global extension settings
after path validation. Before a value has been saved, use defaultProjectPath or the
current workspace's parent directory. Resolve a typed relative path against the
open workspace rather than the extension host's process directory.

## Other Foundation Decisions

The wizard also captures single-user, shared organization or tenant scope;
application accounts versus identity-provider login; roles, groups or groups
assigning roles; admin identity and bootstrap policy; connectivity; deployment;
verification scope; and freeform environment constraints.

Section navigation permits editing any group without advancing through steps.
Reconfiguring the application updates dependent runtime/delivery defaults. Existing
compatible UX preferences are retained. Changing a preset layer selects Custom.
Users/auth update admin choices; incompatible multi-user or authentication
combinations are reported as conflicts and are not dismissible.
Browser-only static apps do not offer a direct server database or pretend to provide
server-enforced authentication. Multi-user storage requires a server database/API.

These are curated starting points, not a claim that one technology is always best.
The foundation records selections rather than silently installing frameworks.
The user can revise decisions in docs and machine-readable foundation as the
application evolves.

## Startup And Durable Context

Root AGENTS.md embeds the selected options and a concise set of operating rules.
It directs a new session to read the full foundation, workflow, gravity, geometry,
PROJECT_FUNCTIONALITY.md, manifest, planning, ledger and relevant developer/user docs. Referenced documents
must be read; linked files are not automatically expanded into startup context.
The source transcript is reference material and is not copied into generated repos.

After structure finalization, reconciliation is a named planning task: update
package scripts, manifest paths, docs and version tools for the real application.
The initial functional prompts must be evaluated and expanded into
PROJECT_FUNCTIONALITY.md after necessary clarifications, before substantial coding.

## Adapting The Structural Reference

The engineering geometry guide retains reconstructable relationships, layered
views, boundary crossings, overlap as an interface, governed feedback and evidence
over self-justifying explanations. It translates them into engineering decisions,
examples and failure checks. Source-specific rituals and encapsulation mechanics
are absent from the generated guide. It operates as reasoning support under the
user's requirements, rather than as an authority over them.

## Secrets And Recovery

Bootstrap credentials are separate from ProjectSpec and all generated public
files. Only a username/policy enters the foundation. Optional passwords go to
ignored .env.local, and application enrollment must consume/rotate them.

Git operations select the exact working directory and strip inherited Git
repository selectors. Origin is attached before the initial commit. Publishing
uses the VS Code session only for the duration of the Git operation. Recovery
preserves local data, never force-pushes and refuses to silently replace a
different origin. Workspace opening happens after progress ends and the destination
host creates a fresh terminal with an explicit CWD.
