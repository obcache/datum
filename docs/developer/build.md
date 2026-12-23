# Build Guide

Use Node.js 24 with npm and Git on PATH. Desktop VS Code 1.95+ hosts Datum.

- npm ci installs development tooling from package-lock.json.
- npm run check type-checks the extension and browser bundle separately.
- npm run build compiles TypeScript, bundles the webview with Lucide and copies
  resources into dist/assets; it also rasterizes the vector extension logo.
- npm run dev watches TypeScript, the webview and resource assets. Use F5 with the
  provided launch configuration to open an Extension Development Host.
- npm run package validates runtime assets and creates dist/datum-<version>.vsix.
- npm run deploy:check checks assets, versions and representative generation.

src/ is implementation source. resources/docs contains generator doctrine;
resources/inno contains target-project helpers; resources/builder contains CSS;
resources/brand contains idle/active/warning vector marks. dist/ contains the only
shipped runtime assets. The package allowlist excludes source, development tools,
tests, maps, local data and nested VSIX archives. No runtime npm dependencies or
standalone Node installation are needed by an installed Datum extension.

Canonical developer guidance for Datum lives under docs/developer. Generator
guidance under resources/docs is intentionally separate; reconcile shared principles
when editing either copy. Rebuild after changing resources. New target applications
still get explicit placeholder build commands until their own implementation.

## Optional PM lifecycle

postbuild and postpackage invoke the configured PM client after successful output.
The supplied client warns and retains pending state if the portal is unavailable.
Unit tests use compile directly and mock the API; they never require live credentials.
Creation also invokes an initial sync. Runtime resources/pm is bundled under
dist/assets/pm; root tools/integrations uses the same source for Datum dogfooding.
The build mirrors the public contract/transport reference into tools/integrations.
Private .parallax/.pm configs and state never enter the distribution.

Parallax delivery uses the verified chunk-upload/media/release contract. It runs
after task sync and can still run independently when task sync is pending.
pm:upload targets the saved canonical project ID without task/project writes.
Delivery creates unlisted release drafts; it never changes public publication.

Datum 0.2.3 exposes one Update Current Project command. Legacy Add/Upgrade IDs
remain hidden aliases. Update reuses valid saved settings, preflights with the
bundled client?s read-only --inspect mode, upgrades owned files, then runs explicit
--reconcile --skip-assets. Builders/packages still handle binary delivery.

Connection reads use a 15-second request budget; atomic project-sync POSTs use
60 seconds by default. Update?s child process allows up to five minutes for
bounded batches. Transport failures retain pending work and stable identities;
retry rather than creating new project/source IDs.

Datum 0.2.4 preserves changed or untracked PM config examples without blocking
Update, reports preserved paths in Output, and normalizes BOM/line endings when
checking managed text ownership. Sync never rewrites the examples. Actual client
code edits still require review; pending records and upload resume state survive.
