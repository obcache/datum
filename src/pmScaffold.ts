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
  postbuild: 'node tools/integrations/pm-sync.mjs --after-build',
  postpackage: 'node tools/integrations/pm-sync.mjs --after-build'
} : {};
export const pmIgnore = '\n# Private PM credentials, state and pending uploads\n.parallax/config.json\n.parallax/state.json\n.parallax/pending.json\n.parallax/asset-queue.json\n.parallax/*.lock\n.parallax/*.tmp\n.pm/config.json\n.pm/state.json\n.pm/pending.json\n.pm/asset-queue.json\n.pm/*.lock\n.pm/*.tmp\n.datum-backups/\n';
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

Creation runs an initial sync automatically when PM integration is selected.
The first sync resolves configured projectId/externalProjectId, then an unambiguous
authorized project name, or registers this project. The canonical ID is saved in
private config. Multiple name matches stop for explicit ID selection. Create/Add/Upgrade
uses --adopt once to bind existing task/project revisions; normal builds never
refresh revisions to force an overwrite. Treat HTTP 409 as a reviewable conflict.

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
path, content hash and package version in the private asset-queue.json. The supplied
API has no asset/release upload endpoints: these entries stay pending until a
compatible upload contract is supplied. Do not invent private website endpoints.
Never include local config/secrets in a release payload. Update artifact metadata
after every successful build/package and when approved artwork/screenshots change.
`;
}

export function pmFiles(spec: ProjectSpec): ScaffoldFile[] {
  const pm = parsePM(spec.pmIntegration);
  if (pm.provider === 'none') return [];
  const directory = pm.provider === 'parallax' ? '.parallax' : '.pm';
  const names = ['pm-sync.mjs', 'pm-collect.mjs', 'parallax-sync.mjs', 'openapi.json', 'CLIENT.md', ...(pm.provider === 'custom' ? ['pm-custom.mjs'] : [])];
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
