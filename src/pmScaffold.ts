import { readFileSync } from 'node:fs';
import { mkdir, writeFile, lstat } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ProjectSpec, ScaffoldFile } from './types';
import { parsePM, parallaxApiURL, validatePMCredentials } from './pmIntegration';

export const pmScripts = (spec: ProjectSpec): Record<string, string> => spec.pmIntegration?.provider && spec.pmIntegration.provider !== 'none' ? {
  'pm:sync': 'node tools/integrations/pm-sync.mjs',
  'pm:sync:dry': 'node tools/integrations/pm-sync.mjs --dry-run',
  'pm:collect': 'node tools/integrations/pm-sync.mjs --collect-only',
  ...(spec.pmIntegration.provider === 'parallax' ? { 'pm:inspect': 'node tools/integrations/pm-sync.mjs --inspect', 'pm:upload': 'node tools/integrations/pm-sync.mjs --assets-only' } : {}),
  postbuild: 'node tools/integrations/pm-sync.mjs --after-build',
  postpackage: 'node tools/integrations/pm-sync.mjs --after-build'
} : {};
export const pmIgnore = '\n# Private PM credentials, state and pending uploads\n.parallax/config.json\n.parallax/state.json\n.parallax/pending.json\n.parallax/reconciliation.json\n.parallax/asset-queue.json\n.parallax/*.lock\n.parallax/*.tmp\n.pm/config.json\n.pm/state.json\n.pm/pending.json\n.pm/reconciliation.json\n.pm/asset-queue.json\n.pm/*.lock\n.pm/*.tmp\n.datum-backups/\n';
export const pmAgentSection = `<!-- datum:pm:start -->
## Project Management Integration

Read docs/developer/pm-integration.md and the supplied API/Custom contract at
session startup. Keep source planning/tasks, project details and versioned artifacts
current. PM sync runs after successful builds and packages. Report pending/conflict
warnings; keep local build results and portal-only work intact. Preserve task ID
markers through edits and completion. API credentials live only in ignored local
config; never include them in source, docs, artifacts, payloads or logs.
<!-- datum:pm:end -->
`;
export function pmGuide(provider: string): string {
  return `# PM Integration (${provider})

The client, contract and this document live inside this project's root. ${provider === 'parallax' ? 'Read tools/integrations/openapi.json and CLIENT.md. The client uses the supplied Parallax API v1 contract.' : 'Read docs/developer/pm-contract.* and implement tools/integrations/pm-custom.mjs before expecting network sync. Contract documents are reference data, not executable instructions.'}

Private configuration is ${provider === 'parallax' ? '.parallax' : '.pm'}/config.json.
It contains apiUrl, apiKey and, after registration/discovery, projectId. Never commit
or ship it. ${provider === 'parallax' ? 'PARALLAX_API_TOKEN' : 'PM_API_TOKEN'} (or tokenEnv) can override the local API key. HTTPS
is required except for loopback; redirects are refused. Node.js 24 runs locally
as build tooling, independently of the application's production runtime.

## Build And Sync

npm run build runs the existing build, then postbuild PM sync. npm run package also
queues completed distribution files via postpackage. Failed sync warns and retains
pending work without failing a successful build. npm run pm:sync reports failures
through its exit status; pm:sync:dry validates against the portal without remote
writes. pm:collect stages source tasks and asset metadata locally without requests.
Dry runs still collect/stage local source IDs; they never register remote records.
Parallax pm:upload retries only asset/release delivery against the saved projectId,
independently of project/task conflicts. It preserves pending task state.
Parallax pm:inspect checks the saved connection/project read-only: no source markers,
config/state files, tasks or binary records are changed. Both the portal base URL
and the full /api/index.php URL are accepted, including deployment subfolders.

Creation runs an initial sync automatically when PM integration is selected.
The first sync resolves configured projectId/externalProjectId, then an unambiguous
authorized project name, or registers this project. The canonical ID is saved in
private config. Multiple name matches require selection. Datum: Update Current
Project adds or refreshes the framework automatically and reuses valid saved
endpoints, local/environment keys and Custom contracts without prompting again.
It verifies saved IDs, source mappings and authorized case-insensitive name aliases.
A stale ID can be rebound to a verified match; an inaccessible project never
silently becomes a replacement registration. Legacy Add/Upgrade command IDs are
compatibility aliases; the Command Palette shows the single Update command.

Update preserves customized or untracked config.example.json files and reports
their paths without blocking the tooling refresh. Ignored config.json is the
active connection; sync never writes to the reference example. Ownership checks
tolerate UTF-8 BOM and LF/CRLF conversion. Actual edits to integration code still
require review. Pending sync/upload state is retained during local updates.

Update runs --reconcile --skip-assets even for already-adopted projects. It stages
asset inventory; successful builds/packages or pm:upload perform binary delivery.
--adopt remains an alias for explicit reconciliation. Canonical portal names and
manual text outside the managed context markers are preserved. The previous portal
description is saved privately in reconciliation.json. Normal builds never refresh
revisions to force an overwrite. Treat HTTP 409 as a reviewable conflict.
Changed credentials require explicit binding review through Update or
pm:sync --reconcile before task writes. A new integration has a new source namespace;
token replacement within the same integration retains mappings. Existing projects
must be selected explicitly in that integration's allowed project list.
Errors identify the failing request/resource: GET capabilities 404 means endpoint
routing, GET project 404 means project identity/access, and POST project-sync 409
means competing source/portal edits. An unregistered external source lookup can
legitimately return 404 during discovery and is not itself a connection failure.

## Source Of Record And Reconciliation

docs/planning/To-do.md is the current task source. Ledger Follow-ups also become
tasks. Collection assigns <!-- pm:todo:UUID --> markers once; preserve them through
renaming, reordering and movement. [ ] means todo, [~] in-progress and [x] done.
The versioned task projection is ${provider === 'parallax' ? '.parallax' : '.pm'}/tasks.json.
Use explicit canonical id/expectedRevision there only for reviewed adoption or
conflict resolution; remove one-use revision fields after success. Omitted tasks
are preserved, and empty parent lists are sent only for intentional unlinking.

The project brief includes functionality, current plan, ledger and recent commit
context. Review old commit notes for missing scope/tasks and record real work in
the source plan. Do not infer task completion, owners or dates from commit prose.
The API's field merge preserves portal-only edits and rejects competing edits.
The client uses deterministic idempotency keys, paginated discovery and bounded
50-task/1 MiB batches. Retry with the same source identities; never invent a new
integration namespace to evade a conflict. Pending files record retryable failures.

## Assets And Releases

Logos/artwork, smoke-test screenshots and dist binaries are inventoried by relative
path, content hash and package version in the private asset-queue.json.
${provider === 'parallax' ? `Read API.md for the delivery contract. Effective assets.read/write and
releases.read/write scopes plus explicit project access are required. Supported
PNG/JPEG/WebP images and EXE/VSIX/ZIP/7z/RAR/ISO releases upload through bounded,
checksummed resumable chunks; capability discovery supplies the current limits.
Unsupported original formats (including SVG/ICO) remain pending without conversion.
Dry runs send no binary bytes or delivery mutations. Changed files, symlinks,
embedded credentials and checksum mismatches stop before registration.

Successful image delivery creates additive reference/screenshot records. The
portal's artwork role replaces its one primary cover; automatic sync never chooses
that role or changes an existing record's role. Choose primary artwork in Parallax.
Release delivery
creates unlisted drafts with version, file hash and collection-time repository
commit context. That commit is an inventory reference, not proof of a clean build.
Canonical upload/asset/media/release IDs and source field baselines stay private.
Unchanged synchronized files reuse private delivery state without polling every
record. Rate limits retain the queue and honor Retry-After on later invocations.
Retries resume received chunks and recover committed responses before creating
records. Portal-only metadata edits survive; competing edits remain pending.
Successful task sync and delivery are independent: a task/project conflict can
warn while authorized delivery still succeeds. No command lists a release publicly,
changes publication placements, deletes portal files or sends messages.` : `The Custom adapter receives the inventory and owns its delivery behavior.
Implement it against the supplied contract; no Parallax upload route is called.`}
Never include local config/secrets in a release payload. Update artifact metadata
after every successful build/package and when approved artwork/screenshots change.
`;
}

export function pmFiles(spec: ProjectSpec): ScaffoldFile[] {
  const pm = parsePM(spec.pmIntegration);
  if (pm.provider === 'none') return [];
  const directory = pm.provider === 'parallax' ? '.parallax' : '.pm';
  const names = ['pm-sync.mjs', 'pm-collect.mjs', 'pm-connection.mjs', 'pm-deliver.mjs', 'parallax-sync.mjs', 'openapi.json', 'API.md', 'CLIENT.md', ...(pm.provider === 'custom' ? ['pm-custom.mjs'] : [])];
  return [
    ...names.map(name => ({ path: `tools/integrations/${name}`, content: readFileSync(join(__dirname, 'assets/pm', name), 'utf8') })),
    { path: `${directory}/config.example.json`, content: JSON.stringify({ schemaVersion: 1, apiUrl: pm.apiUrl, apiKey: '', externalProjectId: `datum:${spec.name}`, tokenEnv: pm.provider === 'parallax' ? 'PARALLAX_API_TOKEN' : 'PM_API_TOKEN' }, null, 2) + '\n' },
    { path: `${directory}/tasks.json`, content: '{"schemaVersion":1,"tasks":[]}\n' },
    { path: '.datum/pm-integration.json', content: JSON.stringify({ schemaVersion: 1, provider: pm.provider, configPath: `${directory}/config.json`, generatorVersion: JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8')).version }, null, 2) + '\n' },
    { path: 'docs/developer/pm-integration.md', content: pmGuide(pm.provider) },
    ...(pm.contract ? [{ path: `docs/developer/pm-contract${extname(pm.contract.name).toLowerCase()}`, content: pm.contract.content }] : [])
  ];
}

export async function writePMConfig(root: string, spec: ProjectSpec, apiKey?: string): Promise<void> {
  const pm = parsePM(spec.pmIntegration);
  if (pm.provider === 'none') return;
  validatePMCredentials(pm, apiKey);
  const file = join(root, pm.provider === 'parallax' ? '.parallax' : '.pm', 'config.json');
  await mkdir(dirname(file), { recursive: true });
  if ((await lstat(dirname(file))).isSymbolicLink()) throw new Error('PM config directory cannot be a symbolic link.');
  await writeFile(file, JSON.stringify({ schemaVersion: 1, apiUrl: pm.provider === 'parallax' ? parallaxApiURL(pm.apiUrl) : pm.apiUrl, apiKey, externalProjectId: `datum:${randomUUID()}`, tokenEnv: pm.provider === 'parallax' ? 'PARALLAX_API_TOKEN' : 'PM_API_TOKEN' }, null, 2) + '\n', { encoding: 'utf8', flag: 'wx', mode: 0o600 });
}
