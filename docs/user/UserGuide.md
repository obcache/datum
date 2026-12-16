# Datum User Guide

## Create Locally

Install the Datum VSIX in desktop VS Code and ensure Git is on PATH. Run
**Datum: Create Project**. Enter an existing writable parent folder and a new
repository name, display name and description. The last validated parent is saved
in datum.lastProjectPath; datum.defaultProjectPath supplies a first-use override.
Otherwise Datum starts from the open workspace's parent or your home directory.

Choose one of eight Quick Start foundations or switch to Custom for individual
layers, including a VS Code extension. Switching modes preserves your choices.
Replacing an unmatched custom stack requires an in-builder confirmation. Review
UX, access, delivery and test preferences. Resolve blocking conflicts before
selecting Create Project. With PM set to None and publishing off, creation runs
locally with no account or network.
It initializes main without fabricating a Git author or making an initial commit.

The new workspace opens with its foundation and a terminal rooted in the new
folder. Start a fresh coding-agent conversation to read AGENTS.md and turn the
initial functional request into PROJECT_FUNCTIONALITY.md before implementation.

## Reuse And Arrange Configurations

Export JSON writes a datum-project format, version 1 configuration using a Save
As dialog. Import JSON opens a local file, validates known fields and compatibility,
and replaces the builder configuration. Imports always turn publishing off and
never create anything until you select Create. Review the imported parent path
and project name. Invalid, incompatible and oversized files leave the draft intact.
No bootstrap password is exported, saved in a draft or returned by the host.

Drafts survive editor recreation and closing/reopening Datum. Review width,
review visibility, active section, mode and server expansion are saved locally.
Passwords must be entered again after recreation or a failed operation. Successful
creation clears the draft. The review panel can be hidden or resized with its
width slider. Navigation to Review reopens a hidden panel.

## Publish When Wanted

Select Publish to GitHub and choose private/public visibility. Create & Publish
requests a VS Code GitHub session only when invoked. GitHub is optional; Datum
has no application login. Remote creation and publishing need connectivity and
your GitHub repository permissions.

The remote repository's short description is flattened to one line before sending
it to GitHub. Multiline text in the local project documentation and builder draft
is preserved. HTTP errors show the status, endpoint, field validation details and
GitHub request ID when supplied, so a rejected field can be identified directly.

If a remote was created but publication failed, run Datum: Finish Publishing
Project, select the existing folder and its GitHub HTTPS clone URL. The command
retains origin, refuses a conflicting origin and publishes without force-pushing.
A local project with an unborn main can also be published to an existing remote.
A project with commits must have a clean working tree on main first.

## Recovery

- Existing destination: choose a new name or parent. Datum never overwrites it.
- Creation error after reservation: local files stay in place. Open the folder and
  review the Datum Output channel; do not retry creation over that folder.
- Missing Git: install Git and ensure the VS Code extension host can find it.
- Invalid import: use a Datum export with format datum-project and schemaVersion 1,
  below 1 MiB; resolve incompatible foundation choices before exporting again.
- GitHub failure: verify account permissions, connectivity, origin and branch state,
  then use Finish Publishing Project if the remote exists.
- Failed remote creation with an existing local scaffold: keep the local folder.
  Create an empty repository on your GitHub account without a README, license or
  .gitignore, then run Datum: Finish Publishing Project on the preserved folder
  with that repository's HTTPS clone URL. Do not run Create over the same folder.
- Creating remains displayed after an error in an older build: dismiss the error
  notification, then install/reload the updated extension. Current builds release
  the creation lock immediately while retaining the notification's Open Project action.
- Old terminals/chats: open a fresh one in the generated workspace.

Administrator settings in the builder describe the generated application, not an
account in Datum. Local passwords are written only to the project's ignored
.env.local. They still require secure implementation by the future application.

## PM Integration

Leave PM Integration as None for a local project with no PM requests. Select Parallax
and enter the portal/API URL and masked API Key to register/sync automatically at
creation. Later builds update the same record; the canonical projectId is stored
with apiUrl/apiKey in ignored .parallax/config.json inside the project root.
The key is cleared after submission/recreation and never saved in a builder draft
or exported configuration. Enter it again when reopening an unfinished builder.

Custom asks for a contract document, copied to docs/developer/pm-contract.*. It
provides tools/integrations/pm-custom.mjs for a coding agent to implement against
that document. The default hook warns until implemented; it does not guess routes.

For an existing trusted workspace, use Datum: Add to Current Project. Use Datum:
Upgrade Current Project to refresh managed tooling. Both ask for PM settings, keep
an existing local key if you leave the masked field blank, discover the matching
project and reconcile source tasks/history. Backups stay in .datum-backups/.
Ambiguous matches or locally edited managed clients are reported for review.

Builds/packages run PM sync after success. A failed sync warns and keeps pending
work; npm run pm:sync retries explicitly, pm:sync:dry validates remote behavior and
pm:collect stages local metadata. Preserve task-ID comments when editing checklists;
checking a task complete updates the same portal task. Conflicts preserve both sides.

Assets and distribution files are inventoried in a local asset-queue.json. Uploads
and messaging await an API contract and are not attempted by this build. No PHP
runtime is required by the supplied Node integration client. Details and exact file
paths are in docs/developer/pm-integration.md.
