# Manual QA

Before public distribution, run these in a desktop VS Code Extension Development
Host or a separate profile with the packaged Datum VSIX:

- Open Datum: Create Project; confirm branding, Quick Start and Custom models.
- Close and reopen the builder; confirm non-secret draft/layout persistence.
- Create a local project with connectivity unavailable and no GitHub session;
  confirm no authentication prompt, main initialized, fresh terminal and foundation.
- Check the new project's AGENTS.md, functionality starter, foundation, manifest,
  workflow tools and version identity. Existing destinations must be refused.
- Export/import JSON and check passwords excluded, invalid files rejected, publishing
  reset to off and destination review required before creation.
- Check idle/active/warning tab icons, review collapse/width, narrow panels and keyboard.
- If deliberately testing live publication, explicitly select Publish to GitHub;
  verify origin/upstream/clean main and recovery after a controlled failure.
- Install/uninstall the VSIX in an isolated profile; confirm templates require no
  source checkout, external runtime or runtime node_modules.

Automated tests cover host-bridge behavior and Git recovery with local remotes.
Rendered mock-bridge browser QA does not substitute for authenticated GitHub or
manual install/start/uninstall verification. See the ledger for checks performed.
