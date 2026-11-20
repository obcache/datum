# Testing Guide

Run npm run check and npm test. Node's test runner exercises architecture and
compatibility, Quick Start/Custom transitions, provider resolution, whitelisted
messages, password exclusion, scaffold hashes, generated workflow tools, Git
publication/recovery against temporary local bare remotes, and workspace handoff.
Datum-specific coverage includes offline creation in a nested Git repository,
no authentication on the local path, opt-in authentication failure, JSON formats,
size/compatibility checks, persistent drafts and patch/minor/major version targets.

The Inno test uses a fake compiler to validate the generated helper invocation and
real rasterized assets. It does not claim a signed Windows installer was built.
GitHub HTTP publication requires an explicitly selected authenticated VS Code
workflow; automated migration validation must not create a live remote repository.

For rendered QA, serve the actual dist/webview.js, dist/assets/builder/builder.css
and builderHtml shell with a mocked acquireVsCodeApi bridge. Exercise mode/preset
selection, project fields, local/publish controls, JSON actions, review layout,
persistence and submission at desktop and narrow extension-panel widths. Check
page identity, meaningful content, console health, CSP and screenshots. Temporary
browser scripts and screenshots stay outside the repository. Browser plugin was
not available during migration, so Playwright was used without adding dependencies.

Run npm run package and inspect/extract the resulting VSIX. In an isolated folder,
load dist/scaffold and generate both VS Code and Inno foundations using only package
contents. Check exclusion of node_modules, source, credentials and nested VSIX files.
Repeat manual host installation/workflows in docs/manual-qa.md before distribution.
