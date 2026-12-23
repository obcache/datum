# Integration API, version 1

The API uses the native Apache/PHP/MySQL runtime and the same role, audience,
ownership and association policy as the portal. Project/task synchronization,
calendar/meeting records and messaging use the same delegated account identity.
Coding agents, Lyra/Datum, a future local tray client and Discord are clients of
this shared API. A supported API operation does not implement a tray application,
Discord bot, external notification delivery or meeting-audio upload. Use only
advertised resources; do not simulate missing operations with browser endpoints.

The API contract version is independent of the application release number.
Use capability discovery for supported operations and limits. Clients should
ignore unknown response properties and use only documented write fields/scopes.
Private table layouts and PHP functions are not the external contract.

Discovery returns effective `scopes` after intersecting the credential grants
with the account's current role; `grantedScopes` retains the configured bounds.
Neither list bypasses per-project or per-record access checks.

The machine-readable contract is `tools/integrations/openapi.json` (OpenAPI 3.1).
Its single `/api/index.php` path uses explicit `route`/`resource` query parameters,
Bearer security and reusable sync/direct-command/envelope schemas. The release
includes this contract with the local integration client outside `public_html`.

## Credentials and project bounds

Open **Account menu → Your profile → Integrations** and create a named connection.
Choose the smallest permission set and an explicit list of accessible projects.
The Permissions chevron shows/hides the list without changing granted or selected
scopes. Creation starts expanded with a selected count; saved connections start
collapsed with an allowed count.
The connection creates an integration identity/source namespace and its first
token. Copy that token before dismissing its one-time display. The server stores
only its high-entropy secret hash. Token values never belong in repository files,
URLs, chat, commit notes or browser storage.

Create/rotate credentials through the form's explicit action so the one-time
display can be copied. Draft-dismissal guards offer keep/discard rather than
issuing a new credential as a side effect of navigation.

| Scope | Supported operations |
| --- | --- |
| `projects.read` | Read permitted projects and resolve their canonical identities |
| `projects.write` | Update permitted project details |
| `projects.create` | Register a project when explicitly enabled for the integration and allowed by the account role |
| `tasks.read` | Read permitted project tasks and parent links |
| `tasks.write` | Create/update permitted project tasks |
| `task-links.write` | Update task-parent relationships subject to the graph/access rules |
| `calendar.read` | Read permitted event schedules, occurrences, participants, personal reminders and lookup options |
| `calendar.write` | Create/update permitted events, occurrence exceptions, participants, personal responses and reminders |
| `calendar.invite` | Send/re-send invitations for an event the account manages |
| `meetings.read` | Read permitted meeting agendas/notes and recording metadata |
| `meetings.write` | Save permitted meeting notes and explicitly generate task-derived agendas |
| `messaging.read` | Read permitted conversations/messages and acknowledge the account's own read position |
| `messaging.write` | Create conversations and send messages as the integration's account |
| `messaging.members` | Replace membership where the account can manage that conversation |

A token's authority is the intersection of its integration scopes/project list
and its account's current permissions. It does not provide a private-record or
role override of its own. Writable integrations initially require contribution
access to their selected projects. Registering new projects additionally needs
Operations Manager/Global Administrator and the explicit registration option;
only projects created through that integration are added by this option.

Calendar/meeting/messaging-only connections can have no project list. Selecting
any project operation still requires an explicit project list or allowed project
registration. Every project linked to an event or its tasks must be within the
token's bounds and currently readable to its account. A projectless token does
not gain access to a project-linked event because that event is organization-wide.
Conversation access follows the account's membership policy, independently of
project access. Read/write dependencies are added to the granted scope list;
clients should use the effective scopes returned by capability discovery.

Integration scope/project bounds are immutable. Create a distinct integration
when another application needs different bounds. **Issue replacement token**
retains the integration identity and source mappings; update the application,
then revoke its old credential. Token expiry is 90 days by default, selectable
from 1–365 days. Each integration supports ten currently valid credentials, and
an account can have fifty active integrations.

Password, role, workgroup and other account-access changes invalidate old tokens.
Issue a replacement to capture the account's current authorization revision.
Rotation can retain an existing namespace even if the account can no longer use
some historical scope; every request still enforces current permissions. Revoking
one token leaves other credentials active. Revoking an integration disables all
its credentials without deleting canonical portal records.

Every newly issued token, including a replacement, creates exactly one **Critical**
all-day expiry event. Its audience is everyone signed in to this portal, not
anonymous visitors to the public website. The event uses the token's UTC expiry
date and an exclusive next-day end. Its body states the exact UTC expiry,
account name and integration label, without secret/hash, granted scopes or
project details. The source link stores the token's canonical ID only.

The event is managed by credential lifecycle: ordinary calendar UI/API commands
cannot change its title, date, priority, ownership, audience or participation,
including commands made by Global Administrator. The account can still subscribe
to a personal reminder. Explicit token/client revocation cancels the related
event and queued reminders while retaining history. Natural expiry leaves the
historical event available. Rotation creates another alert; revoke the old token
when it is retired. Old tokens issued before migration 017 are not backfilled.
Credential metadata includes optional `expiryEventId`, and Profile links to it.

## Routing and authentication

No URL rewrite, reverse proxy or hosted Node process is needed:

```text
https://portal.example.test/api/index.php?route=api-v1&resource=capabilities
```

For a portal under `/team/`, retain that prefix before `api/index.php`. The
management page displays the exact API base URL. Requests use HTTPS and an
explicit header:

```http
Authorization: Bearer <private token>
Accept: application/json
```

Browser cookies, CSRF tokens, query arguments and body fields never authenticate
this external route. A signed-in browser without a Bearer header still receives
401. Credential-management requests remain normal session/Origin/CSRF-protected
portal operations at `route=integrations`. External requests do not create or
reuse a portal login session.

Apache must pass the Authorization header to PHP. The runtime checks normal and
redirected Authorization server variables plus the available header interface;
it does not provide a URL-token workaround if a host strips that header.

The shipped `.htaccess` forwards Bearer Authorization through `mod_setenvif` when
available. The API also checks the trusted PHP TLS environment (`HTTPS` or
`REQUEST_SCHEME`), not caller-supplied forwarded headers. Direct Apache TLS is
supported; the host must pass both Authorization and TLS state to PHP. Plain HTTP
is only for a canonical loopback development URL with an actual loopback caller.
Provider-specific Apache/FastCGI behavior remains a hosted rollout check.

## Operations

GET requests use the `resource` query argument. POST requests have JSON bodies.
Use `Content-Type: application/json` and `Idempotency-Key` for external mutations.
Account capabilities, project bounds and related-record access are checked again
at the trusted mutation boundary.

| Method/resource | Purpose |
| --- | --- |
| GET `capabilities` | Discover version, scopes, supported operations and limits |
| GET `projects` / `project` | List/read allowed projects with canonical IDs and revisions |
| GET `tasks` / `task` | List/read allowed project tasks with canonical IDs and revisions |
| GET `task-parents` | Read visible parent relationships |
| POST `projects` | Explicit create/update with field patches and expected revision for updates |
| POST `tasks` | Explicit create/update with field patches and expected revision for updates |
| POST `task-parents` | Replace a task's parent IDs using the expected task revision |
| POST `project-sync` | Atomically reconcile a source project/task manifest |
| GET `calendar-events` / `calendar-event` | List permitted series or read one series with participants and personal reminders |
| GET `calendar-occurrences` / `calendar-occurrence` | Read bounded materialized occurrences and their independent revisions |
| GET `calendar-options` | Read event types, priorities, participant roles and recurrence choices/limits |
| POST `calendar-events` / `calendar-occurrences` | Create/update a series or update one occurrence with expected revisions |
| POST `calendar-participants` / `calendar-reminders` | Manage permitted participation/RSVP or the account's own reminders |
| GET/POST `meetings` | Read meeting details; save notes or generate an agenda from explicit tasks |
| GET `conversations` / `conversation` / `messages` / `messaging-people` | Read permitted conversations, message history and active portal directory names |
| POST `conversations` / `messages` / `conversation-members` / `conversation-read` | Create, send, manage members or acknowledge the account's own read position |

The project/task commands do not delete or archive records, change their
owner/audiences, assign project contacts/leads or administer accounts.
An omitted item is never an instruction to delete it. Direct updates require
`expectedRevision`, preventing lost updates. Use the discoverable read operations
to obtain the canonical resource and its revision before a deliberate direct edit.

For list reads, use `limit` (default 50, maximum 100) and pass the returned opaque
`data.nextCursor` as `cursor` until it is `null`. `tasks` also requires
`projectId`. A single `project`/`task` accepts `id` or a registered `externalId`;
`task-parents` accepts `taskId`. The list response is
`data: { items: [...], nextCursor }`. A direct task update, for example, is:

```json
{
  "action": "update",
  "id": "canonical-task-id",
  "expectedRevision": 4,
  "fields": { "status": "done" }
}
```

POST this to `resource=tasks` with a fresh idempotency key. Task creation uses
`action: "create"`, `projectId`, `fields.title` and an optional stable
`externalId`. Project creation uses `action: "create"`, `fields.name` and an
optional external ID, with registration enabled. Project updates use their
canonical `id`/`expectedRevision`. The parent replacement body is
`{ taskId, expectedRevision, parentIds: [...] }`. Direct write results expose
`data.project` or `data.task` as appropriate.

Success responses contain `{ apiVersion: "1", requestId, data }`. Errors contain
`{ apiVersion: "1", requestId, error: { code, message, details? } }`. The request ID
supports troubleshooting without sharing a credential. Conflict details contain
only records/fields the current principal can access. A lost or revoked target
is concealed rather than exposing private metadata.

## Atomic project/task synchronization

POST `resource=project-sync` accepts at most 50 tasks and a 1 MiB JSON body:

```json
{
  "project": { "id": "canonical-project-id" },
  "tasks": [
    {
      "externalId": "todo:stable-101",
      "fields": { "title": "Prepare the meeting demo", "status": "todo" },
      "parentExternalIds": []
    },
    {
      "externalId": "todo:stable-102",
      "fields": { "title": "Verify the repeat run", "status": "todo" },
      "parentExternalIds": ["todo:stable-101"]
    }
  ],
  "source": { "runId": "commit-workflow-001", "commit": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" },
  "dryRun": true
}
```

To register/resolve a source project, use `project.externalId` instead of `id`
and provide `project.fields.name` for initial creation. Existing project details
can be patched with `project.fields`. An integration's stable external IDs are
source identities, not record titles or document line numbers. Keep them through
renames, completion and to-do reordering. Integration-token rotation preserves
these mappings; a new integration identity has a different namespace.

Task fields are `title`, `body`, `status`, `due` and `assigneeId`. Project fields
are `name`, `body`, `priority`, `startOn` and `dueOn` within the allowed
operation policy. Task status is `todo`, `in-progress` or `done`. Dates use
`YYYY-MM-DD`; `null` deliberately clears a nullable date/assignee. Omitted
fields, parent lists and tasks are preserved. An explicit empty parent list
removes that source-managed parent relationship set. Cycle and visibility checks
still apply, and no relationship grants access to its target.

The server retains the last source baseline for mapped fields. If the source
field is unchanged and someone edits it in Parallax, that portal edit survives.
If the source changes while the portal value still matches the source baseline,
the source update applies. If both changed differently, the API returns 409 and
rolls back the entire batch. Matching source/portal edits are accepted without a
conflict. Omission does not invent a new baseline or clear manual information.

Deleted mapped targets return an explicit `deleted_target` response instead of
silently creating replacements. Do not work around conflicts/deletions by changing
external IDs, creating a fresh namespace or pretending a newer source baseline.
Review the authorized conflict details and resolve the underlying source/portal
intent deliberately.

Adopting an existing task uses its canonical `id` plus its exact
`expectedRevision` alongside the stable task `externalId`. Initial project field
adoption and deliberate conflict resolution may also include `expectedRevision`.
An exact expected revision authorizes the reviewed source field values instead
of automatic three-way merging for that request. Remove this one-use resolution
field after success. An unattended agent must not fetch and resubmit new
revisions to force a source value over an unreviewed portal edit.

Project/task writes, parent relationships, source mappings and provenance commit
in one transaction. A failure leaves no partial batch. `dryRun: true` executes
the same authorization, merge and domain validation, then rolls back: no records,
mappings, provenance or idempotency response are persisted. IDs for newly planned
records are provisional. Dry-run and apply requests use different keys/bodies.

The sync result's `data` includes the canonical project, tasks with external IDs,
canonical IDs/revisions and action labels, `dryRun`, `runId` and a
`summary` of `created`, `updated`, `unchanged` and `preserved` counts. These are
the records the client should link to, not reconstructed title searches.

## Retries and limits

Use a bounded `Idempotency-Key` header for every write. The same integration/key
and canonical request body replay the committed response; a different body with
the same key returns 409. Credentials and current project access are revalidated
before replay. Keep the same key/body when retrying a lost response. A new source
commit/change is a new operation with a new key. Idempotency is not permission to
overwrite a later manual edit.

## Calendar and meetings

`calendar-events` lists series using `limit`/`cursor`, optionally `projectId`.
`calendar-event` accepts canonical `id` or an integration-scoped `externalId` and
returns `data: { event, participants, reminders }`. Participants expose only
authorized names/status; another person's response reason remains restricted.
Meeting notes are deliberately separate from this schedule response.

Create with POST `calendar-events`:

```json
{
  "action": "create",
  "externalId": "meeting:weekly-review",
  "fields": {
    "title": "Weekly project review",
    "type": "meeting",
    "priority": "normal",
    "scope": "personal",
    "timezone": "America/Chicago",
    "allDay": false,
    "start": "2026-12-18T09:00",
    "end": "2026-12-18T10:00",
    "projectIds": [],
    "taskIds": []
  }
}
```

An update adds `id` or registered `externalId`, `expectedRevision`, and a `fields`
patch. Optional event fields mirror the native scheduling model: body,
`state` (`scheduled`, `completed`, `cancelled`), group/explicit audiences, tags,
detail mode and structured recurrence. Priorities are lookup codes `low`,
`normal`, `high`, `critical`; omitted priority on creation means Normal.
`systemSource` and all identity/permission output fields are read-only.
Stable event external IDs survive token rotation, with tombstones for a deleted
mapped target. This is explicit CRUD, not the task manifest's three-way merge.

Timed start/end input is local wall time in the explicit IANA timezone, on
ten-minute steps with seconds 00. Ambiguous times require the intended
`startOffsetMinutes`/`endOffsetMinutes`; nonexistent wall times are rejected.
All-day input uses calendar dates and an exclusive end. Recurrence accepts
frequency/interval/until/weekday fields. Replacing a recurring schedule requires
`replaceSchedule: true`; historical generations keep their identities/snapshots.

GET `calendar-occurrences` requires `eventId`, inclusive `from`, exclusive `to`
and optional display `timezone`; windows are at most 366 days and are paginated.
It materializes that authorized bounded window before returning `items` and
`nextCursor`. A single occurrence uses GET `calendar-occurrence&id=...`.
POST `calendar-occurrences` uses `action: "update"`, occurrence `id`, its
`expectedRevision` and `fields`. The occurrence revision differs from the root
event revision. Independent details may override title/body/type/priority;
shared details are edited on the series. Source-managed token events stay locked.

`calendar-participants` uses `action` add/update/remove/invite/respond. Adding
requires `eventId`, the event's `expectedRevision` and `participant` with one
`userId` or `contactId`, role and optional explicit `canEdit`. Other actions use
`participantId` and the participant's `expectedRevision`. Update `fields` contains
role/canEdit; respond contains response/reason and optional occurrenceId.
Only the invitee can respond. Pending invitations queue the existing scheduler's
system delivery; no email/Discord side effect is performed. External contacts
are listed only. Edit shares never confer access to linked records.

`calendar-reminders` add uses eventId/expectedRevision/minutesBefore and optional
allDayTime in ten-minute steps; remove uses reminderId/expectedRevision. They
change only the current account's subscription, not the event or another user.

GET `meetings` takes `eventId` and optional `occurrenceId`, returning event,
occurrence and meeting fields. POST uses the root `expectedRevision` and action
`notes` with agenda/notes or `generate-agenda` with explicit taskIds. Omitting
notes/agenda preserves that value. Task-derived agenda generation remains a
series operation with audience checks. Recording metadata contains no session-only
download URL; attaching/uploading meeting audio is still a future contract.

## Messaging

`conversations`, `messages` and `messaging-people` use opaque `limit`/`cursor`
pagination. A cursor belongs to its resource and, for message history, its
conversation. GET `messages` requires `conversationId`; GET `conversation`
uses `id`. Directory results contain active portal-account IDs/names, not email
addresses, external-contact endpoints or the entire workspace snapshot.

POST `conversations` accepts `{ action: "create", name, memberIds }`. POST
`messages` accepts `{ conversationId, body }` and sends as the delegated account,
never an arbitrary supplied author. POST `conversation-members` accepts
`{ conversationId, expectedRevision, memberIds }` as the desired full membership
set; only its owner/Global Administrator can manage members. Membership updates
advance the conversation revision. Omitted members are deliberately removed,
unlike omitted tasks in source synchronization.

POST `conversation-read` accepts `{ conversationId, throughMessageId? }` and
advances only this account's read position. Supplying the last displayed message
ID avoids acknowledging later unseen arrivals. The endpoint uses messaging.read,
not membership-administration authority. Every mutation uses Idempotency-Key and
the same dry-run/provenance envelope as other JSON commands. Replaying a send
does not duplicate a message; access and membership-management rights are checked
again before a saved response is returned.

Messages are persisted portal communication. Polling a message list is not a
push-notification transport, Discord bridge or permission to impersonate another
person. Such clients can now use these documented resources under their own
delegated account token.

The default request budget is 60 requests per token per minute, configurable by
the operator through `integration_requests_per_minute`. Honor rate-limit headers
and retry delays instead of busy looping. Bounded list reads require deliberate
pagination; clients must not assume a single page is a complete workspace.
Use the capabilities response for the supported request/list limits.

## Coding-agent scaffold and demonstration

The dependency-free Node client and project instruction/example files are under
`tools/integrations/`. Copy the client plus `.parallax` scaffold into a project,
provide a private token environment variable, and keep stable to-do IDs in its
manifest. The CLI includes the current Git commit and a deterministic run ID,
sends a deterministic idempotency key and writes no local credential/state files.

```text
node tools/integrations/parallax-sync.mjs --print-payload
node tools/integrations/parallax-sync.mjs --dry-run
node tools/integrations/parallax-sync.mjs
```

Use the scaffold's Friday demonstration sequence to prove create, unchanged
retry, rename without duplication, manual-edit preservation, atomic conflict and
credential revocation. An unavailable portal does not undo a source commit; the
agent reports the synchronization failure and retries the same operation safely.

## Project files, releases and publication

The project delivery scopes are assets.read/write, releases.read/write,
public-copy.read/write and publication.read/write. Each operation requires a
selected project plus the account's current native authority. A Global-owned
credential still cannot reference a file from a project outside its bounds.
Studio music/video, general Library attachments and meeting recordings are
separate resources and are not accepted by this project transport.

| Resource | Read | JSON command |
| --- | --- | --- |
| assets / asset | Paginated files or one file, projectId required | Uploads create files |
| asset-content | GET authenticated bytes with projectId and id | No mutation; send Bearer in header |
| uploads | Status by id or client-local externalId | start, finish, cancel |
| project-media | List by projectId, or one image reference by id/externalId | create, update, delete |
| releases / release | List by projectId, or one release by id/externalId | create/update drafts |
| release-listing | Read current state through release | Explicit listed flag |
| public-copy | Current fields and project revision | Patch public descriptions/links/tags |
| publication | Placements and native readiness checks | Explicit placement flags/order |

Every metadata command uses fields, optional source/dryRun and Idempotency-Key.
Project content commands require expectedProjectRevision from the current project
or child DTO; release updates/listing additionally require expectedRevision from
the release. Patch omissions preserve current fields. Release preparation cannot
set listed; use release-listing with publication.write. Placement/listing also
needs the native Site/Global publication capability and current project access.
Readiness remains enforced before placements can be enabled. Changes to content
already selected for a public project may appear through its existing placements.

Use stable externalId for media/release creation and resolve it within the same
integration namespace. Re-creating a registered identity conflicts; use its
canonical ID/revision for an explicit update. Deleted targets retain tombstones.
There is no inferred deletion or title matching.

### Verified binary upload

1. POST uploads with action=start, projectId, stable externalId, purpose=image
   or installer, fileName, fileSize, expectedSha256 and optional chunkBytes.
   Use a distinct source ID when the file's bytes/name change.
2. Honor returned chunkBytes/totalChunks. POST each raw part to resource=upload-chunks
   with id and zero-based index query parameters. Send application/octet-stream,
   X-Chunk-SHA256, Bearer and a stable Idempotency-Key for that part. Parts may
   arrive out of order; reusing a part index with different bytes is rejected.
3. GET uploads to resume from received indices. POST uploads action=finish only
   after all parts exist. The server verifies complete size/checksum/signature,
   registers private bytes and commits the response receipt atomically with DB
   metadata. Lost responses replay without creating another asset.
4. Attach an image through project-media or installer through releases, then
   explicitly list/publish when appropriate. Upload/finish does not publish.

Image types are PNG/JPEG/WebP, up to 8 MiB with existing dimension limits.
Release packages accept EXE, VSIX, ZIP, 7z, RAR and ISO, up to the configured limit
(256 MiB by default). They retain the `installer` purpose/kind and are stored as
downloadable bytes, without extraction, mounting or execution. Capabilities advertises
limits; unsupported formats must not be renamed or uploaded under a false type. Chunk payloads
are bounded by the host's negotiated limit. Ordinary JSON remains limited to1 MiB.
The optional `uploadFormats` capability property lists image and `installer`
extensions without dots, so clients can discover the accepted package suffixes.

Sessions belong to one integration client, even when two clients have the same
account owner. A replacement token for that client can resume; another client
cannot take over. Every stage/replay rechecks current account, project and scope.
Binary operations reject dryRun; metadata commands support rolled-back previews.
On a failed DB receipt verified private parts/final bytes are retained for retry;
staging cleanup occurs after commit. Explicit cancellation and bounded expiry
cleanup remove unregistered temporary bytes without deleting registered assets.
No file paths, database storage keys or credentials are returned.

## Upgrade and backup

Deploy matched 0.8.0 static client/private PHP code and apply all migrations through
020_integration_messaging.sql after a
complete database/private-file backup. The API's metadata and private request
history belong in that backup, not the code ZIP or repository. Keep old archives.
Receipts, source baselines and provenance are protected operational history;
mapping tombstones intentionally retain source identity after canonical deletion.
Do not treat deletion of a portal record as a purge of the source repository or
private transaction history. A separate retention/redaction policy is future work.
The existing one-minute scheduler remains unchanged; API calls are request-driven.
No production credentials are needed to build or test the package.

This external contract does not expose the browser's complete workspace snapshot
or reuse browser sessions as service credentials. Future resource adapters must
use this same scoped/delegated policy, canonical identities and explicit
publication/privacy rules rather than adding a separate application-specific API.

Protocol references: [Bearer Authorization headers](https://www.rfc-editor.org/rfc/rfc6750),
[OWASP REST access/transport guidance](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)
and [Apache Authorization forwarding](https://httpd.apache.org/docs/2.4/en/mod/mod_setenvif.html).
