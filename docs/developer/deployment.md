# VSIX Delivery

Run npm run check, npm test and npm run package. The distribution is
`dist/datum-<package-version>.vsix`. deploy:check validates the unpackaged runtime;
inspect the actual archive as well when changing the package allowlist.

Install with Extensions: Install from VSIX in desktop VS Code, reload and run
Datum: Create Project. For an isolated smoke test, use a separate VS Code user-data
and extensions directory. Datum can coexist with Reponator because its extension,
command, settings and state identities are distinct. Settings are not automatically
migrated from Reponator. Disable the old extension if its commands cause confusion.

The installed package contains package.json, README, third-party notices and dist/.
Runtime templates are read from dist/assets, so generation must work from an
unpacked VSIX without this source checkout or node_modules. No database migration,
server deployment, Electron runtime, Inno installer or separate API is involved.

Marketplace publication is a separate owner action. UNLICENSED and local-tools
are retained from the unpublished upstream project; select a license and registered
publisher before distributing publicly. This migration does not publish or push.
Rollback by uninstalling Datum and reinstalling an earlier VSIX; projects already
created are independent and remain on disk. User state is kept outside the VSIX.
