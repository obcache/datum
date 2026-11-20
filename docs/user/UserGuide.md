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
selecting Create Project. Creation runs locally with no account or network.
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
  below 256 KiB; resolve incompatible foundation choices before exporting again.
- GitHub failure: verify account permissions, connectivity, origin and branch state,
  then use Finish Publishing Project if the remote exists.
- Old terminals/chats: open a fresh one in the generated workspace.

Administrator settings in the builder describe the generated application, not an
account in Datum. Local passwords are written only to the project's ignored
.env.local. They still require secure implementation by the future application.
