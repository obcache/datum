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

For an existing trusted workspace, run **Datum: Update Current Project**. It adds
the framework when absent or refreshes managed tooling when already installed.
Valid saved portal/API URLs, local or environment keys, and Custom contracts are
reused without asking again. Only missing settings or an ambiguous project choice
need input. Base-host URLs and full API URLs are both supported.

The command verifies the connection, searches authorized existing projects, retains
a working canonical ID, and repairs stale IDs only through verified discovery or
your explicit selection. It never creates a replacement merely because a saved
project is inaccessible. Ensure existing projects are selected in the integration
access list. Case-insensitive exact names and recorded repository aliases support
discovery; ambiguous matches require your choice.

Update explicitly reconciles the project even if an earlier installation was marked
adopted. The canonical portal name and manual text outside Datum?s managed context
are preserved; the previous description is backed up privately. Ordinary builds
retain competing edits for review. Source task conflicts are reported without
forcing them away. Backups stay in .datum-backups/. Customized framework helpers
are preserved; edited integration runtime files require review.

An edited or older untracked config.example.json is preserved and listed in Datum
Output without blocking Update. The active settings remain in ignored config.json.
Sync never changes the example. Windows line endings and UTF-8 BOM alone do not
count as integration-code edits. Pending records and resumable uploads remain
queued while the local tooling is updated.

Update synchronizes project/task history and stages asset inventory. Successful
builds/packages deliver images/binaries; pm:upload retries delivery independently.
The former Add/Upgrade command IDs remain compatibility aliases for existing
keybindings, while the Command Palette exposes the single Update command.

Builds/packages run PM sync after success. A failed sync warns and keeps pending
work; npm run pm:sync retries explicitly, pm:sync:dry validates remote behavior and
pm:collect stages local metadata. Preserve task-ID comments when editing checklists;
checking a task complete updates the same portal task. Conflicts preserve both sides.

Assets and distribution files are inventoried in a private asset-queue.json.
Parallax uploads supported images/packages after successful builds and packages,
resumes verified chunks after interruption, and reuses canonical records on retries.
Images become additive reference/screenshot records; binaries become unlisted release drafts.
Automatic sync preserves the primary cover and existing media roles.
Public listing, publication placement and messaging are separate actions.

The integration needs assets.read/write and releases.read/write plus access to the
existing project. Registration permission alone does not grant access to pre-existing
projects. Unsupported SVG/ICO and other formats remain queued without conversion.
Use npm run pm:upload to retry delivery independently of project/task conflicts;
add -- --dry-run to check without sending binary bytes. New integration credentials
require explicit Update or pm:sync --reconcile review before task writes, preserving
source identities across different integration namespaces. Existing portal metadata
is preserved; competing field changes remain pending for review.

No PHP runtime is required locally. Details and exact file paths are in
docs/developer/pm-integration.md.

To inspect a connection without changing files or portal data, run npm run pm:inspect.
Errors identify the request/resource: GET capabilities 404 points to the API path;
GET project 404 points to canonical identity/access; POST project-sync 409 is a
source/portal conflict. An absent external source lookup alone can be normal
before initial binding. Don?t replace a working API key to resolve a project 404.
