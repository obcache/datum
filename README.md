# Datum

Datum is a desktop VS Code extension for seeding future projects with a
**Durable Context Framework (DCF)**: architectural decisions, discoverable commands,
planning, a development ledger and recoverable handoffs.

Datum succeeds Reponator. This repository was itself seeded by Reponator 0.5.0;
the implementation import and framework adaptations are recorded in
[the migration inventory](docs/developer/migration.md). Datum starts at 0.1.0.

## Install And Create

1. Build with npm ci and npm run package, or obtain the Datum VSIX.
2. In desktop VS Code 1.95 or later, run **Extensions: Install from VSIX** and select
   `dist/datum-<version>.vsix`, then reload when prompted.
3. Run **Datum: Create Project** from the Command Palette.
4. Enter an existing parent folder, a new repository name, display name and description.
5. Choose a Quick Start preset, or switch to Custom to refine the architecture.
6. Review conflicts and select **Create Project**.

Local creation needs Git on PATH and works without sign-in or network access.
It writes a new folder and initializes main, leaving the initial files ready for
your first implementation commit. It never overwrites an existing destination.

## Builder

Quick Start offers eight configurations in four groups: web-only, web with an API,
client/server and local desktop. Custom supports web, client/server, local desktop
and VS Code extensions, with compatible client/API/storage/connection choices.
Both modes include UX, branding, data, access, delivery and verification choices.

Compatibility conflicts block creation; maintenance advisories remain reviewable
and can be acknowledged. Research links open only when selected. Presets describe
environments and scaffold workflow; a coding agent implements the future app.

Use **Import JSON** and **Export JSON** to reuse a versioned configuration. Imports
are validated and reset GitHub publication to off. Passwords are excluded. Drafts,
builder mode, navigation, server expansion and review-panel width/visibility persist
locally. Use **Hide review** and the panel-width slider to adjust the workspace.

## Optional GitHub Publishing

Select **Publish to GitHub** to change the action to **Create & Publish**. This path
uses VS Code's GitHub authentication, creates the remote and publishes a verified
main branch. Datum has no separate application account. GitHub credentials are
never saved in the generated files, Git origin, Git config or process arguments.

If publishing fails after files are written, they remain available. Review the
Datum Output channel. If the remote exists, run **Datum: Finish Publishing Project**
and select that folder and remote URL. An existing different origin is rejected;
publication retries do not force-push. Local projects can use this command after
you create their remote yourself. Dirty committed repositories must be committed
or stashed before recovery.

The generated project opens in the current VS Code window with a fresh terminal
rooted there. Existing terminals and chats retain their directories; start a new
chat to load the generated AGENTS.md startup context.

## Generated Contract

Projects receive AGENTS.md, PROJECT_FUNCTIONALITY.md, foundation Markdown and JSON,
a manifest with creation-time hashes, user/developer guides, planning and ledger
files, handoff/version/commit tools, and stack-specific helpers where applicable.
package.json is the command surface and dist/ is the artifact boundary.
build/dev/package/test initially fail with implementation instructions.

Inno helpers are delivered only to projects selecting Inno packaging. Datum itself
uses VSIX delivery, no Electron runtime, installer, hosted API, database or tray.
Generated bootstrap passwords, when selected, live only in ignored .env.local;
applications must implement secure enrollment and rotation themselves.

## Develop

    npm ci
    npm run check
    npm test
    npm run dev
    npm run package
    npm run deploy:check
    npm run version:show
    npm run handoff

Node.js 22.13.14+ and npm are development prerequisites. Runtime uses the desktop
VS Code extension host. The bundled webview and templates need no hosted assets.
See [build](docs/developer/build.md), [testing](docs/developer/testing.md),
[versioning](docs/developer/versioning.md), [user guide](docs/user/UserGuide.md)
and [the functional specification](PROJECT_FUNCTIONALITY.md).

This import retains the upstream UNLICENSED status and local-tools publisher.
Choose a license and registered publisher before public Marketplace distribution.
Bundled icon notices are in THIRD_PARTY_NOTICES.md.
