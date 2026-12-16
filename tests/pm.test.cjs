const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const cp = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { createScaffoldFiles, writeScaffoldFiles } = require('../dist/scaffold');
const { defaultFoundation } = require('../dist/foundation');
const { defaultBuilder, parseBuilder, builderErrors } = require('../dist/builder');
const { exportBuilder } = require('../dist/interchange');
const { writePMConfig } = require('../dist/pmScaffold');
const { installProject } = require('../dist/projectUpgrade');
const runtime = () => import(pathToFileURL(path.resolve(__dirname, '../resources/pm/pm-sync.mjs')).href);
const collector = () => import(pathToFileURL(path.resolve(__dirname, '../resources/pm/pm-collect.mjs')).href);
const spec = { name: 'sample', displayName: 'Sample', parentPath: '.', description: 'Sample project', isPrivate: true, foundation: defaultFoundation('vscode-extension'), pmIntegration: { provider: 'parallax', apiUrl: 'https://pm.example.test' } };
const secret = 'local-test-api-key-not-for-source';
async function fixture(t, count = 2) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-pm-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, 'docs/planning'), { recursive: true });
  await fs.mkdir(path.join(root, '.parallax'));
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'sample', version: '1.2.3', scripts: { build: 'node build.js' } }));
  await fs.writeFile(path.join(root, 'docs/planning/To-do.md'), '# Current work\n\n' + Array.from({ length: count }, (_, index) => `- [ ] Task ${index + 1}`).join('\n') + '\n');
  await fs.writeFile(path.join(root, '.parallax/config.json'), JSON.stringify({ schemaVersion: 1, apiUrl: 'https://pm.example.test/api/index.php?route=api-v1', apiKey: secret, externalProjectId: 'datum:sample' }));
  return root;
}
function portal() {
  const state = { project: null, tasks: new Map(), posts: [], requests: [], fail: false, loseResponse: false, creates: 0 };
  const response = (data, status = 200) => new Response(JSON.stringify(status === 200 ? { apiVersion: '1', data } : { apiVersion: '1', error: { message: data } }), { status });
  state.fetch = async (url, options) => {
    const resource = new URL(url).searchParams.get('resource');
    state.requests.push(resource);
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer ' + secret);
    if (resource === 'capabilities') return response({ resources: ['project-sync', 'projects', 'project', 'tasks'], features: { atomicSync: true }, limits: { syncTasks: 50, requestBytes: 1048576, pageSize: 100 } });
    if (resource === 'project') return state.project ? response(state.project) : response('Not found', 404);
    if (resource === 'projects') return response({ items: state.project ? [state.project] : [], nextCursor: null });
    if (resource === 'tasks') return response({ items: [...state.tasks.values()], nextCursor: null });
    assert.equal(resource, 'project-sync');
    if (state.fail) return response('Conflict: review manual edits', 409);
    const body = JSON.parse(options.body);
    assert(!options.body.includes(secret));
    assert(body.tasks.length <= 50);
    state.posts.push(body);
    if (body.dryRun) return response({ project: state.project || { id: 'dry-project', revision: 1 }, tasks: [] });
    if (!state.project) { state.creates++; state.project = { id: 'project-1', revision: 1, externalId: body.project.externalId, ...body.project.fields }; }
    else Object.assign(state.project, body.project.fields);
    for (const task of body.tasks) {
      const old = state.tasks.get(task.externalId);
      state.tasks.set(task.externalId, { id: old?.id || 'task-' + (state.tasks.size + 1), revision: (old?.revision || 0) + 1, projectId: 'project-1', externalId: task.externalId, fields: { ...old?.fields, ...task.fields } });
    }
    if (state.loseResponse) { state.loseResponse = false; throw new Error('Response lost after commit'); }
    return response({ project: state.project, tasks: [] });
  };
  return state;
}

test('PM scaffolding defaults to None and never includes the API key in public files/drafts/exports', async t => {
  assert.equal(defaultBuilder().pmIntegration.provider, 'none');
  const state = { ...defaultBuilder(), pmIntegration: { ...spec.pmIntegration, apiKey: secret }, pmApiKey: secret };
  assert(!JSON.stringify(parseBuilder(state)).includes(secret));
  assert(!exportBuilder(state).includes(secret));
  const files = createScaffoldFiles(spec);
  for (const file of files) assert(!file.content.includes(secret), file.path);
  assert(files.some(file => file.path === 'tools/integrations/parallax-sync.mjs'));
  assert(files.find(file => file.path === 'AGENTS.md').content.includes('pm-integration.md'));
  assert(JSON.parse(files.find(file => file.path === 'package.json').content).scripts.postbuild.includes('--after-build'));
  assert(!files.some(file => file.path === '.parallax/config.json'));
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-pm-config-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await writeScaffoldFiles(root, files); await writePMConfig(root, spec, secret);
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8')).apiKey, secret);
  assert((await fs.readFile(path.join(root, '.gitignore'), 'utf8')).includes('.parallax/config.json'));
  assert((await fs.readFile(path.join(root, '.gitignore'), 'utf8')).includes('.parallax/*.tmp'));
  await assert.rejects(writePMConfig(root, spec, secret), /EEXIST/);
});

test('frontend validation catches multiline GitHub descriptions and invalid PM endpoints/contracts', () => {
  const base = { ...defaultBuilder('C:/projects'), name: 'sample', displayName: 'Sample', description: 'One\ntwo' };
  assert(!builderErrors(base).some(error => error.includes('single line')));
  assert(builderErrors({ ...base, publishToGitHub: true }).some(error => error.includes('single line')));
  for (const apiUrl of ['http://pm.example.test', 'https://user:secret@pm.example.test', 'https://pm.example.test/?token=secret']) assert(builderErrors({ ...base, pmIntegration: { provider: 'parallax', apiUrl } }).some(error => /HTTPS|credentials/.test(error)));
  assert(builderErrors({ ...base, pmIntegration: { provider: 'custom', apiUrl: 'https://pm.example.test' } }).some(error => error.includes('contract')));
});

test('task markers survive rename/reorder/completion; remote project ID persists and repeat sync does not duplicate', async t => {
  const root = await fixture(t); const pm = portal(); const { syncProject } = await runtime();
  await fs.writeFile(path.join(root, 'docs/dev-ledger.md'), '# Dev Ledger\n\n## Entry Template\n\nFollow-ups\n- [ ] Remaining work.\n\n## Entries\n\n### Actual entry\n\nFollow-ups\n- [~] Actual follow-up\n');
  await fs.mkdir(path.join(root, 'assets/brand'), { recursive: true }); await fs.writeFile(path.join(root, 'assets/brand/logo.svg'), '<svg/>');
  const first = await syncProject({ root, fetch: pm.fetch });
  assert.equal(first.projectId, 'project-1'); assert.equal(first.queuedAssets, 1);
  const config = JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8'));
  assert.equal(config.projectId, 'project-1'); assert.equal(config.apiKey, secret);
  const before = [...pm.tasks.keys()];
  const todo = path.join(root, 'docs/planning/To-do.md');
  const lines = (await fs.readFile(todo, 'utf8')).split('\n');
  const changed = lines.map(line => line.replace('[ ] Task 1', '[x] Renamed task'));
  await fs.writeFile(todo, [changed[0], changed[1], changed[3], changed[2], changed[4]].join('\n'));
  await syncProject({ root, fetch: pm.fetch }); await syncProject({ root, fetch: pm.fetch });
  assert.equal(pm.creates, 1); assert.equal(pm.tasks.size, 3);
  assert.deepEqual([...pm.tasks.keys()].sort(), before.sort());
  assert([...pm.tasks.values()].some(task => task.fields.title === 'Renamed task' && task.fields.status === 'done'));
  assert([...pm.tasks.values()].some(task => task.fields.title === 'Actual follow-up' && task.fields.status === 'in-progress'));
  assert(![...pm.tasks.values()].some(task => task.fields.title === 'Remaining work.'));
  assert(!pm.requests.some(resource => /asset|release|messag/.test(resource)));
});

test('sync batches more than 50 tasks without truncation and preserves recovery identity after a lost response', async t => {
  const root = await fixture(t, 107); const pm = portal(); const { syncProject } = await runtime();
  pm.loseResponse = true;
  await assert.rejects(syncProject({ root, fetch: pm.fetch }), /Response lost/);
  await syncProject({ root, fetch: pm.fetch });
  assert.equal(pm.creates, 1); assert.equal(pm.tasks.size, 107);
  assert(pm.posts.every(post => post.tasks.length <= 50));
  const config = JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8'));
  assert.equal(config.projectId, 'project-1');
});

test('conflicts retain pending work; post-build reports a warning and a successful exit', async t => {
  const root = await fixture(t); const pm = portal(); const { syncProject, runSyncCLI } = await runtime();
  await syncProject({ root, fetch: pm.fetch }); pm.fail = true;
  const logs = [];
  const code = await runSyncCLI(['--after-build'], { root, fetch: pm.fetch, log: line => logs.push(line) });
  assert.equal(code, 0); assert(logs[0].includes('warning'));
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.parallax/pending.json'), 'utf8')).pending, true);
  assert(!JSON.stringify(logs).includes(secret));
  assert.equal(await runSyncCLI([], { root, fetch: pm.fetch, log() {} }), 1);
});

test('dry-run leaves the portal unmodified and Custom scaffolding copies contract plus an explicit adapter hook', async t => {
  const root = await fixture(t); const pm = portal(); const { syncProject } = await runtime();
  await syncProject({ root, fetch: pm.fetch, dryRun: true });
  assert.equal(pm.creates, 0); assert.equal(pm.tasks.size, 0);
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8')).projectId, undefined);
  const custom = createScaffoldFiles({ ...spec, pmIntegration: { provider: 'custom', apiUrl: 'https://custom.example.test', contract: { name: 'contract.md', content: '# Custom API contract' } } });
  assert.equal(custom.find(file => file.path === 'docs/developer/pm-contract.md').content.trim(), '# Custom API contract');
  assert(custom.some(file => file.path === 'tools/integrations/pm-custom.mjs'));
});

test('Add/Upgrade preserve application scripts, credentials and task IDs, and refuse locally edited owned clients', async t => {
  const root = await fixture(t); const config = JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8'));
  config.projectId = 'existing-project'; await fs.writeFile(path.join(root, '.parallax/config.json'), JSON.stringify(config));
  await fs.writeFile(path.join(root, 'AGENTS.md'), '# Existing project rules\n');
  await installProject(root, spec, undefined, 'add');
  await installProject(root, spec, undefined, 'upgrade');
  const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '1.2.3'); assert.equal(pkg.scripts.build, 'node build.js');
  assert.equal(pkg.scripts.postbuild.split('pm-sync.mjs').length - 1, 1);
  assert((await fs.readFile(path.join(root, 'AGENTS.md'), 'utf8')).startsWith('# Existing project rules'));
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8')).projectId, 'existing-project');
  const todo = path.join(root, 'docs/planning/To-do.md');
  await fs.writeFile(todo, (await fs.readFile(todo, 'utf8')).replace('[ ] Task 1', '[~] Task 1'));
  assert(cp.execFileSync(process.execPath, ['tools/project-mgmt/todo.js'], { cwd: root, encoding: 'utf8', windowsHide: true }).includes('[~] Task 1'));
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8')).apiKey, secret);
  const helper = path.join(root, 'tools/integrations/pm-sync.mjs');
  await fs.appendFile(helper, '\n// Local user customization\n');
  await assert.rejects(installProject(root, spec, undefined, 'upgrade'), /locally edited/);
  assert((await fs.readFile(helper, 'utf8')).includes('Local user customization'));
});

test('ambiguous project matches and symlink config paths stop before unsafe writes', async t => {
  const root = await fixture(t); const pm = portal(); const { syncProject } = await runtime();
  const original = pm.fetch;
  pm.fetch = async (url, options) => new URL(url).searchParams.get('resource') === 'projects' ? new Response(JSON.stringify({ apiVersion: '1', data: { items: [{ id: 'one', name: 'sample' }, { id: 'two', name: 'Sample' }], nextCursor: null } })) : original(url, options);
  await assert.rejects(syncProject({ root, fetch: pm.fetch }), /Multiple Parallax projects/);
  assert.equal(pm.creates, 0);
  const { apiURL } = await runtime();
  assert.equal(apiURL('https://pm.example.test/team'), 'https://pm.example.test/team/api/index.php?route=api-v1');
  await fs.symlink(path.join(root, '.parallax'), path.join(root, '.linked'), 'junction');
  await assert.rejects(syncProject({ root, config: '.linked/config.json', fetch: pm.fetch }), /symbolic link/);
});

test('explicit existing-project adoption preserves the manual brief and binds task IDs without duplication', async t => {
  const root = await fixture(t, 1); const pm = portal(); const { syncProject } = await runtime();
  pm.project = { id: 'project-1', revision: 4, name: 'sample', body: 'Keep the human-written brief.' };
  const remoteTask = { id: 'old-task', revision: 3, projectId: 'project-1', fields: { title: 'Task 1', status: 'todo' } };
  const original = pm.fetch;
  pm.fetch = async (url, options) => {
    const resource = new URL(url).searchParams.get('resource');
    if (resource === 'project' && new URL(url).searchParams.has('externalId')) return new Response(JSON.stringify({ apiVersion: '1', error: { message: 'No external mapping yet' } }), { status: 404 });
    if (resource === 'tasks') return new Response(JSON.stringify({ apiVersion: '1', data: { items: [remoteTask], nextCursor: null } }));
    return original(url, options);
  };
  await syncProject({ root, fetch: pm.fetch, adopt: true });
  assert(pm.project.body.startsWith('Keep the human-written brief.'));
  assert.equal(pm.posts[0].project.expectedRevision, 4);
  assert.equal(pm.posts[0].tasks[0].id, 'old-task');
  assert.equal(pm.posts[0].tasks[0].expectedRevision, 3);
  await syncProject({ root, fetch: pm.fetch });
  assert.equal(pm.posts.at(-1).project.expectedRevision, undefined);
  assert(pm.project.body.startsWith('Keep the human-written brief.'));
});

test('source parent tasks precede children across batches and duplicate markers stop before API writes', async t => {
  const root = await fixture(t, 51); const pm = portal(); const { syncProject } = await runtime(); const { collectProject } = await collector();
  const collected = await collectProject(root, path.join(root, '.parallax'));
  const tasks = collected.manifest.tasks;
  tasks[0].parentExternalIds = [tasks[50].externalId];
  await fs.writeFile(path.join(root, '.parallax/tasks.json'), JSON.stringify({ schemaVersion: 1, tasks }));
  await syncProject({ root, fetch: pm.fetch });
  const sent = pm.posts.flatMap(post => post.tasks).map(task => task.externalId);
  assert(sent.indexOf(tasks[50].externalId) < sent.indexOf(tasks[0].externalId));
  const file = path.join(root, 'docs/planning/To-do.md'); const source = await fs.readFile(file, 'utf8');
  const line = source.split('\n').find(line => line.includes('<!-- pm:'));
  await fs.appendFile(file, '\n' + line + '\n');
  const count = pm.posts.length;
  await assert.rejects(syncProject({ root, fetch: pm.fetch }), /Duplicate task ID/);
  assert.equal(pm.posts.length, count);
});

test('Custom adapters use their own credential instead of an unrelated Parallax environment token', async t => {
  const root = await fixture(t, 1);
  await fs.mkdir(path.join(root, '.pm')); await fs.mkdir(path.join(root, '.datum')); await fs.mkdir(path.join(root, 'tools/integrations'), { recursive: true });
  await fs.writeFile(path.join(root, '.datum/pm-integration.json'), JSON.stringify({ provider: 'custom', configPath: '.pm/config.json' }));
  await fs.writeFile(path.join(root, '.pm/config.json'), JSON.stringify({ schemaVersion: 1, apiUrl: 'https://custom.example.test', apiKey: secret }));
  await fs.writeFile(path.join(root, 'tools/integrations/pm-custom.mjs'), `export async function sync({config}) { if(config.apiKey !== ${JSON.stringify(secret)}) throw new Error('Wrong provider credential'); return {projectId:'custom-project', tasks:1}; }`);
  const { syncProject } = await runtime();
  const result = await syncProject({ root, env: { PARALLAX_API_TOKEN: 'unrelated-provider-token' } });
  assert.equal(result.projectId, 'custom-project');
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.pm/pending.json'), 'utf8')).pending, false);
});

test('release queue derives versions from binary names and excludes private configuration', async t => {
  const root = await fixture(t, 1); const { collectAssets } = await collector();
  await fs.mkdir(path.join(root, 'dist'));
  await fs.writeFile(path.join(root, 'dist/sample-1.2.0-win64.exe'), 'MZ fixture');
  await fs.writeFile(path.join(root, 'dist/sample-1.1.0.vsix'), 'archive fixture');
  const result = await collectAssets(root, path.join(root, '.parallax'), '1.2.3');
  assert.equal(result.assets.find(asset => asset.path.endsWith('.exe')).version, '1.2.0');
  assert.equal(result.assets.find(asset => asset.path.endsWith('.vsix')).version, '1.1.0');
  assert(result.assets.every(asset => asset.kind === 'release' && asset.sha256.length === 64));
  assert(!JSON.stringify(result).includes(secret));
});

test('unknown or misspelled CLI flags never turn an intended preview into remote writes', async t => {
  const root = await fixture(t); const pm = portal(); const { runSyncCLI } = await runtime(); const logs = [];
  assert.equal(await runSyncCLI(['--dryrun'], { root, fetch: pm.fetch, log: line => logs.push(line) }), 1);
  assert.equal(await runSyncCLI(['--print-payload'], { root, fetch: pm.fetch, log: line => logs.push(line) }), 1);
  assert.equal(await runSyncCLI(['--help'], { root, fetch: pm.fetch, log: line => logs.push(line) }), 0);
  assert.equal(pm.requests.length, 0);
  assert(logs.some(line => line.includes('no request was sent')));
});
