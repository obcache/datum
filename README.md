# Datum

**Give every project durable context, and carry work forward between coding agents.**

Datum is a VS Code project builder that seeds a **Durable Context Framework
(DCF)**: a shared record of what a project is, why it works the way it does, what
needs doing, and how to continue. Optional Parallax integration connects that
record to project management, keeping projects and tasks current as work moves
from planning to execution, validation and handoff.

The result is a nearly closed DevOps loop built around a project that remembers
its own context. Change chats, agents or models without making the conversation
the only place your project's intent survives.

## Start with a project that can explain itself

Choose a Quick Start foundation or customize the stack, storage, delivery, user
access, UX and branding. Datum records those choices alongside the planning and
workflow documents your next coding agent needs.

| Project record | What it carries forward |
| --- | --- |
| `AGENTS.md` | Where an agent starts and which project records to read |
| `docs/PROJECT_FOUNDATION.md` | Architecture, environment, delivery and design decisions |
| `PROJECT_FUNCTIONALITY.md` | Product scope, behavior and acceptance criteria |
| `docs/planning/To-do.md` | Current objective, next actions, open work and completed tasks |
| `docs/dev-ledger.md` | Decisions, changes, validation, follow-ups and rollback context |
| Handoff documents | A snapshot of the current state and the next work to execute |

These files are part of the project. They travel with it, remain readable outside
a particular chat application, and give a new agent a concrete starting point.

## Durable context meets a nearly closed DevOps loop

DCF and portal synchronization reinforce each other. DCF supplies the intent,
constraints and evidence needed to do the work. Parallax gives that work shared
project and task identities, an organized backlog and a view of progress. The
handoff connects one execution session to the next.

With Parallax enabled, Datum registers or finds the project during creation and
keeps using its canonical identity. Successful builds and packages synchronize
the project's recorded details and tasks. The project brief includes functionality,
planning, development history and recent commit context; task records retain
source context and stable identities through edits and completion.

The intended cycle is:

1. **Plan in the portal.** Review a project's progress and select the tasks to tackle.
2. **Prepare a handoff.** The next portal capability is multi-selecting tasks to
   generate one aggregate handoff: shared context, scope, dependencies, acceptance
   criteria and the evidence expected when the work is done.
3. **Pass it to a coding agent.** Give the agent the handoff and the repository.
   It reads the project's durable records instead of depending on the previous chat.
4. **Execute and record.** The agent implements the work, validates the result,
   updates the to-do list and records decisions and evidence in the development ledger.
5. **Build and sync back.** The successful build triggers PM synchronization.
   Explicitly completed source tasks update their corresponding portal tasks;
   the project's context reflects the newly recorded work.
6. **Choose the next handoff.** Review the result, combine the next tasks, and
   continue with the same agent or a different one.

Project registration and project/task synchronization work today. Portal task
multi-selection and aggregate handoff export are the expected next connection in
this cycle. Build success triggers synchronization; task completion follows what
the agent has explicitly recorded, rather than assuming every task is done.

This is more useful than passing a checklist between chats: the work travels
with its purpose, boundaries, decision history and validation expectations.
The portal helps choose *what happens next*; DCF helps the next agent understand
*how to do it in this project*.

## Continue in a fresh chat, on a different model

Use the handoff with any coding agent or LLM that can read the supplied project
files. An agent that recognizes `AGENTS.md` can start there; for other tools,
explicitly ask it to read that file and the linked project records before working.

The new session can recover the recorded architecture, intended behavior, current
work, prior decisions and validation without the earlier conversation. The aim is
to make a fresh session work much like a continuation: less repeated explanation,
fewer lost decisions and a clear account of what remains. Its effectiveness grows
as agents keep the records current; undocumented decisions still need clarification.

A task handoff can therefore move between chat agents, providers and models while
the repository remains the durable source of context. You choose the agent for
the work instead of choosing it to preserve a particular chat's memory.

## Create your first project

1. Obtain the Datum `.vsix` package. In desktop VS Code 1.95 or later, run
   **Extensions: Install from VSIX**, select the package and reload when prompted.
2. Run **Datum: Create Project** from the Command Palette.
3. Enter a parent folder, a new repository name, display name and description.
4. Choose a Quick Start preset or customize the foundation, then review your choices.
5. Leave **PM Integration** as **None**, or choose **Parallax** and enter its API
   URL and integration key. Select **Create Project**.
6. Open a coding-agent session in the new project, describe what you want to build,
   and have it read `AGENTS.md` and establish the functionality before implementation.

Git must be available on your machine. Local creation with PM integration set to
None works offline without an account. Parallax needs network access and a
permitted integration key; its local sync tooling uses Node.js 24.

Datum creates a new folder and initializes a local Git repository. It preserves
existing destinations. The scaffold establishes the environment and workflow;
your coding agent implements the application you describe.

## Choose the foundation and connections you need

- **Quick Start or Custom:** eight presets across web-only, web with an API,
  client/server and local desktop foundations; Custom also supports VS Code
  extensions and individual architecture choices.
- **Reusable configurations:** import/export project settings as JSON and resume
  saved drafts. Passwords and API keys are excluded from saved drafts and exports.
- **Optional GitHub publishing:** select **Publish to GitHub** to create and publish
  through your VS Code GitHub account. **Datum: Finish Publishing Project** resumes
  publication of a preserved project when a remote is ready.
- **Parallax:** automatic registration, project/task updates after successful builds
  and packages, and retained pending work if synchronization is unavailable.
  The project ID and credentials stay in ignored project-local configuration.
- **Custom PM:** supply an API contract document. Datum includes it in the project
  with an adapter hook for your agent to implement against that system.
- **Existing projects:** **Datum: Update Current Project** detects whether to add or refresh the
  framework. It reuses saved endpoints and keys, finds an existing authorized
  Parallax project, and preserves application commands and stable identities.
  Customized configuration examples stay in place, and pending uploads survive
  the tooling update.
- **Windows delivery:** projects choosing Inno Setup receive versioned
  `projectName-version-win64.exe` defaults with per-user installation and dark styling.

## From completed work to deliverable assets

With Parallax enabled and the required project permissions, successful builds
and packages upload supported artwork, smoke-test screenshots and release binaries.
Files are verified by content hash, interrupted uploads resume, and repeat builds
reuse the same records. Artwork becomes additive project references; binaries become versioned,
unlisted release drafts. Public listing remains a separate action.

PNG/JPEG/WebP images and EXE/VSIX/ZIP/7z/RAR/ISO packages are supported by the current
portal contract. Unsupported originals, including SVG/ICO, remain in the local
pending queue. Failed uploads retain their state for retry.

Those deliverables let the same project record carry both the
work's context and its results: what changed, what was validated, what it looks
like, and which build is ready to try. Messaging and portal-generated aggregate
handoffs will extend the loop further as those workflows are connected.

For detailed usage and recovery, see the [Datum User Guide](docs/user/UserGuide.md).
