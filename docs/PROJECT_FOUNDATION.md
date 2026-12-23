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
