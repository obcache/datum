const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { parallaxApiURL } = require('../dist/pmIntegration');
const { installProject } = require('../dist/projectUpgrade');
const { defaultFoundation } = require('../dist/foundation');
const runtime = () => import(pathToFileURL(path.resolve(__dirname, '../resources/pm/pm-sync.mjs')).href);
const key = 'pm-recovery-test-private-key';
async function fixture(t, config = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-pm-recovery-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, '.parallax')); await fs.mkdir(path.join(root, 'docs/planning'), { recursive: true });
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'sample', version: '3.2.1', scripts: { build: 'node app-build.cjs' } }));
  await fs.writeFile(path.join(root, 'docs/planning/To-do.md'), '# Current work\n- [ ] Keep this task\n');
  await fs.writeFile(path.join(root, '.parallax/config.json'), JSON.stringify({ schemaVersion: 1, apiUrl: 'https://pm.example.test', apiKey: key, externalProjectId: 'datum:stable-source', ...config }));
  return root;
}
function portal() {
  const state = { project: { id: 'canonical', name: 'Sample', revision: 3, body: 'Human prefix\n<!-- datum-pm-context -->\nStale generated notes\n<!-- /datum-pm-context -->\nHuman suffix' }, tasks: new Map(), posts: [], available: undefined, project404: false, external404: true };
  const response = (data, status = 200) => new Response(JSON.stringify(status === 200 ? { apiVersion: '1', data } : { apiVersion: '1', error: { message: data } }), { status });
  state.fetch = async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer ' + key); assert.equal(options.redirect, 'error');
    const query = new URL(url).searchParams, resource = query.get('resource');
    if (resource === 'capabilities') return response({ resources: ['project-sync'], features: { atomicSync: true }, scopes: ['projects.read', 'projects.write', 'projects.create', 'tasks.read', 'tasks.write'], limits: { pageSize: 100 } });
    if (resource === 'project') return state.project404 || (query.has('id') && query.get('id') !== state.project.id) || (query.has('externalId') && state.external404) ? response('Unavailable', 404) : response(state.project);
    if (resource === 'projects') return response({ items: state.available || [state.project], nextCursor: null });
    if (resource === 'tasks') return response({ items: [...state.tasks.values()], nextCursor: null });
    assert.equal(resource, 'project-sync');
    const body = JSON.parse(options.body); state.posts.push(body);
    assert.equal(body.project.id, 'canonical');
    if (body.project.fields && body.project.expectedRevision === undefined && state.sourceBody !== undefined && state.project.body !== state.sourceBody && body.project.fields.body !== state.sourceBody) return response('Review source/portal conflict', 409);
    if (body.project.expectedRevision !== undefined) assert.equal(body.project.expectedRevision, state.project.revision);
    if (!body.dryRun) {
      if (body.project.fields) { Object.assign(state.project, body.project.fields); state.sourceBody = body.project.fields.body; state.project.revision++; }
      for (const task of body.tasks) state.tasks.set(task.externalId, { ...task, id: state.tasks.get(task.externalId)?.id || 'stable-task', revision: 1, projectId: 'canonical' });
    }
    return response({ project: state.project, tasks: [] });
  };
  return state;
}

test('extension and standalone PM clients normalize base/full/API-directory URLs exactly once', async () => {
  const { apiURL } = await runtime();
  for (const [input, expected] of [
    ['https://pm.example.test', 'https://pm.example.test/api/index.php?route=api-v1'],
    ['https://pm.example.test/?route=api-v1', 'https://pm.example.test/api/index.php?route=api-v1'],
    ['https://pm.example.test/team/', 'https://pm.example.test/team/api/index.php?route=api-v1'],
    ['https://pm.example.test/team.v1/', 'https://pm.example.test/team.v1/api/index.php?route=api-v1'],
    ['https://pm.example.test/team/api/', 'https://pm.example.test/team/api/index.php?route=api-v1'],
    ['https://pm.example.test/api/index.php/', 'https://pm.example.test/api/index.php?route=api-v1'],
    ['https://pm.example.test/api/index.php/api/index.php', 'https://pm.example.test/api/index.php?route=api-v1'],
    ['https://pm.example.test/team/api/index.php?route=api-v1', 'https://pm.example.test/team/api/index.php?route=api-v1']
  ]) {
    assert.equal(apiURL(input), expected); assert.equal(parallaxApiURL(input), expected);
    assert.equal(apiURL(expected), expected); assert.equal(parallaxApiURL(expected), expected);
  }
  for (const input of ['https://user:secret@pm.example.test', 'https://pm.example.test/?token=secret', 'https://pm.example.test/?route=browser', 'https://pm.example.test/index.html']) {
    assert.throws(() => apiURL(input)); assert.throws(() => parallaxApiURL(input));
  }
});

test('read-only inspection discovers an existing project without staging source IDs, credentials or state', async t => {
  const root = await fixture(t); const pm = portal(); const { runSyncCLI } = await runtime(); const logs = [];
  const beforeConfig = await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8');
  const beforePlan = await fs.readFile(path.join(root, 'docs/planning/To-do.md'), 'utf8');
  assert.equal(await runSyncCLI(['--inspect'], { root, fetch: pm.fetch, log: value => logs.push(value) }), 0);
  const result = JSON.parse(logs[0]); assert.equal(result.project.id, 'canonical'); assert.equal(result.matchedBy, 'name');
  assert(!logs.join('').includes(key)); assert.equal(pm.posts.length, 0);
  assert.equal(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8'), beforeConfig);
  assert.equal(await fs.readFile(path.join(root, 'docs/planning/To-do.md'), 'utf8'), beforePlan);
  assert.deepEqual(await fs.readdir(path.join(root, '.parallax')), ['config.json']);
});

test('explicit reconciliation recovers a stale canonical ID by verified name and preserves credentials/source identity', async t => {
  const root = await fixture(t, { projectId: 'retired-project' }); const pm = portal(); const { syncProject } = await runtime();
  await syncProject({ root, fetch: pm.fetch, adopt: true, skipAssets: true });
  const config = JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8'));
  assert.equal(config.projectId, 'canonical'); assert.equal(config.externalProjectId, 'datum:stable-source'); assert.equal(config.apiKey, key);
  assert.equal(pm.posts.length, 1); assert.equal(pm.posts[0].project.id, 'canonical'); assert.equal(pm.posts[0].project.externalId, undefined);
});

test('an inaccessible saved project never becomes an automatic replacement registration', async t => {
  const root = await fixture(t, { projectId: 'hidden-project' }); const pm = portal(); pm.available = []; pm.project404 = true;
  const { syncProject, inspectProject } = await runtime();
  const inspection = await inspectProject({ root, fetch: pm.fetch }); assert.equal(inspection.unavailableId, true); assert.equal(inspection.projects.length, 0);
  await assert.rejects(syncProject({ root, fetch: pm.fetch, adopt: true }), /explicit project access|unavailable.*404/);
  assert.equal(pm.posts.length, 0);
});

test('endpoint and credential errors identify their resource while an unmapped external ID can still discover a project', async t => {
  const root = await fixture(t); const { inspectProject } = await runtime();
  for (const status of [404, 401, 403]) {
    await assert.rejects(inspectProject({ root, fetch: async () => new Response(JSON.stringify({ apiVersion: '1', error: { message: 'Denied' } }), { status }) }), new RegExp('HTTP ' + status + ' at GET capabilities'));
  }
  const result = await inspectProject({ root, fetch: portal().fetch }); assert.equal(result.project.id, 'canonical');
});

test('already-adopted projects genuinely reconcile on Update and later unattended conflicts remain protected', async t => {
  const root = await fixture(t, { projectId: 'canonical' }); const pm = portal(); const { syncProject } = await runtime();
  await fs.writeFile(path.join(root, '.parallax/state.json'), JSON.stringify({ adopted: true, lastSuccess: '2026-12-15T00:00:00Z', projectPrefix: 'Old prefix\n<!-- datum-pm-context -->\n' }));
  await syncProject({ root, fetch: pm.fetch, adopt: true, skipAssets: true });
  assert.equal(pm.posts[0].project.expectedRevision, 3); assert(pm.project.body.startsWith('Human prefix\n')); assert(pm.project.body.endsWith('\nHuman suffix'));
  assert(!pm.project.body.includes('Stale generated notes'));
  const taskId = [...pm.tasks.values()][0].id;
  await syncProject({ root, fetch: pm.fetch, skipAssets: true });
  assert.equal(pm.posts.at(-1).project.expectedRevision, undefined); assert.equal([...pm.tasks.values()][0].id, taskId); assert.equal(pm.tasks.size, 1);
  pm.project.body = pm.project.body.replace('Human prefix', 'Edited portal prefix');
  await fs.appendFile(path.join(root, 'docs/planning/To-do.md'), '\nNew source details\n');
  await assert.rejects(syncProject({ root, fetch: pm.fetch, skipAssets: true }), /409/);
  await syncProject({ root, fetch: pm.fetch, adopt: true, skipAssets: true });
  assert(pm.project.body.startsWith('Edited portal prefix\n')); assert(pm.project.body.endsWith('\nHuman suffix'));
  const backup = JSON.parse(await fs.readFile(path.join(root, '.parallax/reconciliation.json'), 'utf8')); assert(backup.projectBefore.body.startsWith('Edited portal prefix'));
});

test('a repeat local installation is idempotent and environment credentials remain outside private JSON', async t => {
  const root = await fixture(t); const spec = { name: 'sample', description: 'Sample', isPrivate: true, foundation: defaultFoundation('vscode-extension'), pmIntegration: { provider: 'parallax', apiUrl: 'https://pm.example.test' } };
  const first = await installProject(root, spec); assert.equal(first.operation, 'added');
  const second = await installProject(root, spec); assert.equal(second.operation, 'upgraded'); assert.deepEqual(second.changed, []);
  const configFile = path.join(root, '.parallax/config.json'); const config = JSON.parse(await fs.readFile(configFile, 'utf8')); delete config.apiKey; config.tokenEnv = 'DATUM_RECOVERY_TEST_TOKEN'; await fs.writeFile(configFile, JSON.stringify(config));
  process.env.DATUM_RECOVERY_TEST_TOKEN = key;
  try { await installProject(root, spec); assert(!JSON.parse(await fs.readFile(configFile, 'utf8')).apiKey); }
  finally { delete process.env.DATUM_RECOVERY_TEST_TOKEN; }
});

test('framework refresh updates untouched helpers while preserving custom helpers and seed provenance', async t => {
  const root = await fixture(t); const { createHash } = require('node:crypto');
  await fs.mkdir(path.join(root, 'tools/project-mgmt'), { recursive: true });
  const legacy = '// Original generated helper\n';
  await fs.writeFile(path.join(root, 'tools/project-mgmt/todo.js'), legacy);
  await fs.writeFile(path.join(root, 'tools/project-mgmt/version-sync.js'), '// Project-specific version inventory\n');
  const seed = JSON.stringify({ generator: 'datum', generatorVersion: '0.1.0', generatedAt: '2026-11-19T00:00:00Z', files: ['todo.js', 'version-sync.js'].map(name => ({ path: 'tools/project-mgmt/' + name, sha256: createHash('sha256').update(legacy).digest('hex') })) });
  await fs.writeFile(path.join(root, 'tools/project-mgmt/manifest.json'), seed);
  const spec = { name: 'sample', description: 'Sample', isPrivate: true, foundation: defaultFoundation('vscode-extension'), pmIntegration: { provider: 'parallax', apiUrl: 'https://pm.example.test' } };
  const result = await installProject(root, spec);
  assert.equal(result.operation, 'upgraded'); assert(result.preserved.includes('tools/project-mgmt/version-sync.js'));
  assert.notEqual(await fs.readFile(path.join(root, 'tools/project-mgmt/todo.js'), 'utf8'), legacy);
  assert.equal(await fs.readFile(path.join(root, 'tools/project-mgmt/version-sync.js'), 'utf8'), '// Project-specific version inventory\n');
  assert.equal(await fs.readFile(path.join(root, 'tools/project-mgmt/manifest.json'), 'utf8'), seed);
});

test('a concurrent package edit is preserved and aborts Update before public files change', async t => {
  const root = await fixture(t); const file = path.join(root, 'package.json'); const originalRead = fs.readFile;
  let edited = false;
  fs.readFile = async (target, ...args) => {
    const result = await originalRead(target, ...args);
    if (String(target) === file && !edited) {
      edited = true; const pkg = JSON.parse(result); pkg.scripts.userAdded = 'preserve-this-concurrent-edit'; await fs.writeFile(file, JSON.stringify(pkg));
    }
    return result;
  };
  try {
    const spec = { name: 'sample', description: 'Sample', isPrivate: true, foundation: defaultFoundation('vscode-extension'), pmIntegration: { provider: 'parallax', apiUrl: 'https://pm.example.test' } };
    await assert.rejects(installProject(root, spec), /changed during Update/);
  } finally { fs.readFile = originalRead; }
  assert.equal(JSON.parse(await fs.readFile(file, 'utf8')).scripts.userAdded, 'preserve-this-concurrent-edit');
  await assert.rejects(fs.access(path.join(root, '.datum/pm-integration.json')));
});

test('read-only inspection respects explicitly disabled PM integration', async t => {
  const root = await fixture(t); await fs.mkdir(path.join(root, '.datum'));
  await fs.writeFile(path.join(root, '.datum/pm-integration.json'), JSON.stringify({ provider: 'none' }));
  const { inspectProject } = await runtime();
  const result = await inspectProject({ root, fetch: async () => { throw new Error('None must not make requests'); } });
  assert.equal(result.skipped, true);
});

test('a previously linked project reuses its saved state identity instead of registering after a missing config ID', async t => {
  const root = await fixture(t); const pm = portal(); const { inspectProject, syncProject } = await runtime();
  pm.project.name = 'An intentionally different portal name';
  await fs.writeFile(path.join(root, '.parallax/state.json'), JSON.stringify({ adopted: true, projectId: 'canonical', lastSuccess: '2026-12-15T00:00:00Z' }));
  assert.equal((await inspectProject({ root, fetch: pm.fetch })).project.id, 'canonical');
  await syncProject({ root, fetch: pm.fetch, adopt: true, skipAssets: true });
  const config = JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8')); assert.equal(config.projectId, 'canonical');
  assert.equal(pm.posts[0].project.fields.name, 'An intentionally different portal name'); assert.equal(pm.posts[0].project.externalId, undefined);
});

test('Custom connection inspection never guesses a Parallax capability route', async t => {
  const root = await fixture(t); await fs.mkdir(path.join(root, '.datum'));
  await fs.writeFile(path.join(root, '.datum/pm-integration.json'), JSON.stringify({ provider: 'custom', configPath: '.pm/config.json' }));
  const { inspectProject } = await runtime();
  await assert.rejects(inspectProject({ root, fetch: async () => { throw new Error('Unexpected request'); } }), /adapter contract/);
});

test('project reconciliation has a longer request budget while explicit timeout overrides remain honored', async () => {
  const { createAPI } = await import(pathToFileURL(path.resolve(__dirname, '../resources/pm/pm-connection.mjs')).href);
  const durations = [], original = AbortSignal.timeout;
  AbortSignal.timeout = milliseconds => { durations.push(milliseconds); return original(milliseconds); };
  try {
    const request = async () => new Response(JSON.stringify({ apiVersion: '1', data: { ok: true } }));
    const call = createAPI({ apiUrl: 'https://pm.example.test', token: key, request });
    await call('capabilities'); await call('project-sync', 'POST', { dryRun: true }); await call('uploads', 'POST', { action: 'finish', id: 'upload' });
    await createAPI({ apiUrl: 'https://pm.example.test', token: key, request, timeoutMs: 1234 })('project-sync', 'POST', { dryRun: true });
    assert.deepEqual(durations, [15000, 60000, 15000, 1234]);
  } finally { AbortSignal.timeout = original; }
});
