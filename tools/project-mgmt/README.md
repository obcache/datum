# Project Management Tools

Datum's workflow tools were seeded by Reponator and reconciled with this extension.

## Files

- `manifest.json` preserves seed provenance and records the current source/runtime layout.
- `ledger.js` reads `docs/dev-ledger.md` and can print a commit message from Complete entries.
- `todo.js` lists and appends Markdown planning tasks in `docs/planning/To-do.md`.
- `handoff.js` creates a durable handoff summary under `docs/handoffs/`.
- `version-show.js`, `version-sync.js`, and `version-bump.js` keep project version values aligned.
- `datum-version.js` defines Datum's explicit version targets; generated-project
  templates retain their own generic version helpers.
- `commit-release.js` bumps the requested version part, commits, and pushes when a remote exists.

## Common Commands

```powershell
npm run todo
npm run todo:add -- "Write first milestone"
npm run ledger:message
npm run handoff
npm run version:show
npm run commit -- "initial release"
```
