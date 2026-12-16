# Project Plan And To-Do

## Current Objective

- [~] Publish a user-facing Datum workflow story, commit the current release, then <!-- pm:todo:0009cf10-9cf3-4cb3-80fd-bd61deabb3f6 -->
  implement Parallax asset/release delivery against the updated API contract.

## Next Actions

- [x] Rewrite README around DCF, portable agent handoffs and the nearly closed <!-- pm:todo:605a6843-f040-436d-9e89-2d7a6f81edc9 -->
  DevOps loop; distinguish current sync from planned portal handoff export.
- [x] Validate and commit the current PM feature and README with a patch bump. <!-- pm:todo:9325ec85-3d5d-47ce-9060-298c451a0c5f -->
- [ ] Integrate asset/release uploads with private retry state and contract tests. <!-- pm:todo:c8baa700-9460-4d27-8fbc-9b1922b30fa3 -->
- [ ] Verify live upload idempotency after asset/release permissions are configured. <!-- pm:todo:aafc94f2-d8cf-42d4-a9ff-1fda0e6b7efb -->
- [ ] Reconcile documentation, packaged artifacts and handoff for the upload slice. <!-- pm:todo:ed6e267a-e269-4a38-9336-997132259eae -->

## Completed PM Integration

- [x] Add optional PM integration, current-project Add/Upgrade, post-build sync and <!-- pm:todo:31534112-a84e-4f88-bce7-85da6c9208ca -->
  queued assets; test with Datum, then package reusable scaffolding.

- [x] Review supplied Parallax client/contract and clarify unsupported upload/PHP <!-- pm:todo:abd5c503-f3d4-4caf-bac3-e3c18ac3a57b -->
  files, Custom adapter scope and warn-only post-build behavior with the user.
- [x] Expand PROJECT_FUNCTIONALITY.md before substantial implementation. <!-- pm:todo:58a50b64-9891-4772-a76d-4d5bceee3e67 -->
- [x] Implement credential-safe configuration and project/task/history/asset queue sync. <!-- pm:todo:bca208e2-b61e-41b3-ac54-e9f0f123ff0f -->
- [x] Add builder fields, contract selection and frontend GitHub validation. <!-- pm:todo:9e163fe2-d6af-4f17-9b70-3dc3e8c255c4 -->
- [x] Implement Add/Upgrade reconciliation and post-build hooks; dogfood in Datum. <!-- pm:todo:efa9c3eb-ec62-4c46-9153-785ccdc40bf2 -->
- [x] Update Inno naming/version defaults, docs, manifest and release tooling checks. <!-- pm:todo:8c989d2a-73f5-40f2-a87c-aa2c874a2380 -->
- [x] Run unit/integration, browser and isolated VSIX generation checks; hand off. <!-- pm:todo:769ff4ca-3ca3-443f-99fb-5b89d7606a69 -->

## Completed GitHub Fix

- [x] Inspect the screenshot and preserved milkyWay metadata read-only: description <!-- pm:todo:e758d7e3-5a7a-4081-94ae-ac59c72e3414 -->
  contains LF at character 80; GitHub formatter drops structured validation errors.
- [x] Normalize remote descriptions and preserve HTTP/field/request diagnostics. <!-- pm:todo:23f851be-6188-4e9c-b026-7dea385f9433 -->
- [x] Release the creation lock without waiting for notification dismissal. <!-- pm:todo:632763a4-bad9-47d3-8b87-68d89a139f15 -->
- [x] Add regression tests (52 passing), rebuild/verify the VSIX and document recovery. <!-- pm:todo:f605914c-f023-4c72-8b1b-17ecc21aaa6e -->

## Completed Import

- [x] Review startup scaffold and source repository; establish PROJECT_FUNCTIONALITY.md. <!-- pm:todo:91e07714-2e18-4bf1-83ca-1e2b114a2013 -->
- [x] Import implementation, tests, runtime resources and canonical generator guidance. <!-- pm:todo:5d9b4931-12fe-425a-a1c4-081c3422c991 -->
- [x] Apply Datum identity and adapt local creation, JSON interchange and packaging. <!-- pm:todo:658a3e95-8729-454f-adea-2faa5e052bd6 -->
- [x] Reconcile version tools, foundation, manifest and public/developer docs. <!-- pm:todo:31f5f182-36c7-4a69-a724-90979a67bea9 -->
- [x] Validate type checks, 46 tests, five rendered widths and packaged VSIX. <!-- pm:todo:caa5a77b-1adc-4401-9f5b-2925423af3be -->
- [x] Record results and generate a durable handoff. <!-- pm:todo:75a23597-e97f-4808-abb9-ce0e9696b0c4 -->

## Backlog

- [ ] Choose a public distribution license and Marketplace publisher before publishing. <!-- pm:todo:67fca266-192a-4f3a-ae13-625c1442f6ca -->
- [ ] Exercise authenticated GitHub creation/recovery and macOS/Linux installation <!-- pm:todo:77e6af6c-b616-4d5f-b0cf-93dfacedf67e -->
  before cross-platform public release (see docs/manual-qa.md).

## Risks And Questions

- Live GitHub publication requires an authenticated VS Code session and explicit
  user action; migration validation must not create a remote repository.
- Preserve creation-time seed hashes as historical provenance, not current hashes.

## Done

- [x] Import Reponator as Datum within the existing VS Code/offline-first framework. <!-- pm:todo:c2fa241d-63dd-47dd-a72c-81fd6fe584c2 -->
- [x] Initial project-management scaffold created by Reponator 0.5.0. <!-- pm:todo:2da71c49-c632-4966-9c71-d2ffb752e0b0 -->
