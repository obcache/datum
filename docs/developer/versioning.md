# Versioning Guide

Datum begins at 0.1.0 independently of Reponator 0.5.0. package.json is the source
of truth. tools/project-mgmt/datum-version.js defines the complete first-party
version inventory: package.json, package-lock.json (top-level and root-package
metadata) and VERSION. Runtime generatorVersion reads the extension package.json;
the package script derives its VSIX filename from the same value.

npm run version:show reports every target and fails on mismatches.
npm run version:sync aligns them. version:bump:patch, version:bump:minor and
version:bump:major change only those targets. Tests run all three in disposable
copies and confirm template/dependency versions remain untouched. Rebuild and
repackage after a version change; old dist files are not rewritten by version sync.

The seed manifest generatorVersion is historical Reponator provenance and must
not be bumped. Generated projects start at their own 0.1.0 with generic version
helpers that future agents adapt to the selected stack. Template literals are not
Datum release-version locations.

A request to commit implies a patch bump unless a major/minor bump is specified.
The existing commit scripts bump, stage all changes, commit and push when a remote
exists. Run them only when that release action is requested. No commit is part of
the initial import request. The build/package/check/test names remain stable.

## PM and installer versions

The PM feature is Datum 0.2.0. PM config/OpenAPI schema versions are independent of
release versions. Installed integration generatorVersion records the tooling revision
and updates during installation/upgrade; historical scaffold provenance stays fixed.
PM release queue entries record the binary filename version when available, otherwise
the current package version. Inno defaults to projectName-major.minor.patch-win64.exe;
its compiler helper reads package.json and synchronizes setup.iss before compilation.

The requested README/PM checkpoint is 0.2.1 (commit 1ca64fb, pushed to main).
The subsequent upload-enabled build is 0.2.2. Private upload/asset/media/release
identities are independent of application versions and survive rebuilds/retries.

The unified Update/recovery release is 0.2.3. Refresh installed managed tooling once
with Datum: Update Current Project; original project/package versions and seed
provenance remain independent. Older Add/Upgrade keybindings forward to Update.
