# Reponator To Datum Import

Reviewed 2026-11-19 from E:/production/coding/reponator at commit
b2e3720b30c671996960a5c6922ed49af7d76938 (Reponator 0.5.0, clean working tree).
The source repository is read-only throughout this migration. Datum retains its
own 0.1.0 version, Git history, remote and project-management record.

## Imported Components

| Component | Datum location | Treatment |
| --- | --- | --- |
| Extension activation, destination checks, terminal/workspace handoff | src/extension.ts, validation.ts, workspace.ts, pathPreferences.ts | Datum commands/state; local creation default |
| Architecture, foundation, compatibility and integration resolution | src/architecture.ts, foundation.ts, integrations.ts, builder.ts, easyMode.ts | Preserved target behavior; publishing choice added |
| Builder host, HTML and bundled browser UI | src/builderPanel.ts, builderHtml.ts, webview/; resources/builder/ | Datum identity; JSON interchange, durable drafts and layout controls |
| Native input wizard and shared input types | src/input.ts, architectureWizard.ts, wizardUi.ts, types.ts | Preserved supporting implementation; graphical command remains primary |
| GitHub REST, isolated Git environment and publish recovery | src/github.ts, git.ts, gitProcess.ts, process.ts | Retained only for explicit publish/recovery workflows |
| Scaffold templates, local bootstrap secrets | src/scaffold.ts, projectDocs.ts, localSecrets.ts | Datum provenance in future seeds; secret isolation preserved |
| Target-project Inno definitions and helpers | src/inno.ts; resources/inno/ | Generated only for selected Inno projects; no installer for Datum |
| Canonical DCF, geometry, workflow and builder design | resources/docs/ | Active Datum branding; planned rename/obsolete milestone prose reconciled |
| Original automated suite | tests/ (10 upstream suites) | Imported, rebranded and extended for adaptations |
| Compiler configs, pinned npm lock, watch tooling, third-party notices | root configs; tools/watch.cjs; THIRD_PARTY_NOTICES.md | Integrated with Datum command surface; notices preserved |

## Framework Adaptations

- Original creation always required GitHub. Datum defaults to offline local Git
  initialization without an author or commit; explicit publishing preserves auth,
  remote checks, initial commit and safe recovery. No separate Datum login exists.
- Original resources/docs were read outside dist and VSIX defaulted to the repo
  root. Build copies all runtime assets into dist/assets, and packaging emits only
  a self-contained dist/datum-<version>.vsix with a strict allowlist.
- The imported builder retained tab-local drafts only. Datum adds host-side
  whitelisted durable state, versioned JSON import/export, review collapse/width
  and server expansion preferences. Passwords never enter these representations.
- Datum's own foundation, AGENTS.md, PROJECT_FUNCTIONALITY.md, project-management
  tools, plan and ledger were retained and reconciled rather than replaced with
  another application's generated scaffold. Generic release tooling is specialized
  to actual Datum version targets while generated-project helpers remain generic.
- New vector brand assets provide idle/active/warning tab icons and a rasterized
  extension icon. There is no launcher/tray process because VS Code hosts Datum.
- Datum's resolved primary surface is forms/tasks. Removed its unused root admin
  environment example and stack-command placeholder; generated projects retain
  their own conditional enrollment guidance and unimplemented stack commands.

## Excluded Items And Provenance

No source .git history/config, node_modules, compiled dist, old VSIX archives,
local secrets, runtime state or external remote actions were copied. The upstream
.vscode/extensions.json self-recommendation was omitted because Datum is not yet
registered on the Marketplace; Datum adds its own F5 launch/task configuration. The original
README informed Datum's own public and user docs. Original publisher/license status
is retained for local distribution; owner selection is required for Marketplace.
The seed manifest's generator and creation-time hashes remain historical facts.
Its implementation/layout fields describe the current Datum repository. Future
projects identify their generator as datum and derive its version at runtime.

## Validation And Rollback

See docs/dev-ledger.md for executed checks and limitations. Roll back by reverting
the import changes and removing only the new files, or reinstall an earlier VSIX.
No source repository, remote repository, database or external deployment is changed.
