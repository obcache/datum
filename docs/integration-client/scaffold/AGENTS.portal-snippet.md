# Optional Parallax commit workflow

Use this section in a project's agent instructions after configuring its Parallax
integration. The connection is optional; normal project work must still function
without an API token or reachable portal.

Read the supplied `tools/integrations/openapi.json` and integration client README
before changing the synchronization contract. Use only advertised resources,
scopes and limits; the browser's private session routes are not this API.

- Keep `.parallax/tasks.json` as an explicit projection of project to-do entries.
  Each task has one stable `externalId` assigned once, such as `todo:task-001`.
  Preserve it through title changes, reordering, completion and movement between
  documentation sections. Do not derive identity from a title or line number.
- A to-do entry may include a marker such as `<!-- portal:todo:task-001 -->` to
  connect its prose to the manifest. Reuse existing markers instead of generating
  new IDs whenever the wording changes.
- Include only source-controlled fields the project intends to maintain. Omitted
  fields/tasks are preserved. Use `null` only when deliberately clearing a field,
  and an empty `parentExternalIds` only when deliberately removing parent links.
- Before committing, review the to-do list and commit notes and update the manifest
  with actual task changes. Do not invent completion, dates or assignees. Keep
  unrelated portal-only tasks and private material out of the source projection.
- After a successful commit, with a privately supplied `PARALLAX_API_TOKEN`, run:

  ```text
  node tools/integrations/parallax-sync.mjs --dry-run
  node tools/integrations/parallax-sync.mjs
  ```

  The command records the current Git commit and a deterministic run ID. Preserve
  the same manifest/commit/run ID when retrying a lost response. Every commit
  workflow must report whether portal synchronization succeeded.
- If the API returns a conflict, stop the portal update and report it. Preserve
  both source and portal edits for review. Do not replace stable IDs, create a new
  integration identity, retarget tasks or retry with an invented newer baseline
  to bypass a conflict. A failed synchronization must not undo the source commit.
- Never put API credentials in manifests, URLs, commit notes, chat, screenshots or
  source control. The CLI reads a dedicated environment variable and performs no
  credential writes. Do not print it or enable shell/network tracing that exposes it.
- This workflow creates/updates project/task data and parent links only. It does
  not delete omitted tasks, manage account roles, send messages, upload audio,
  publish releases or change website placement.
