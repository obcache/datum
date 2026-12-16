const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const cp = require('node:child_process');
const Module = require('node:module');
const { defaultBuilder, changeModel } = require('../dist/builder');
const { exportBuilder, importBuilder } = require('../dist/interchange');
const { parseDraft } = require('../dist/builderPreferences');
const { gitEnvironment } = require('../dist/gitProcess');
const { createScaffoldFiles } = require('../dist/scaffold');

test('versioned interchange validates format and compatibility, strips secrets and resets publishing', () => {
  const state = { ...defaultBuilder('C:/projects'), publishToGitHub: true, password: 'do-not-export', token: 'do-not-export' };
  state.foundation.password = 'do-not-export';
  const text = exportBuilder(state);
  assert(!text.includes('do-not-export'));
  const restored = importBuilder(text);
  assert.equal(restored.publishToGitHub, false);
  assert.deepEqual(restored.foundation, parseDraft({ document: state }).document.foundation);
  for (const text of ['null', '{}', '{', JSON.stringify({ format: 'datum-project', schemaVersion: 999 }), ' '.repeat(262145)]) assert.throws(() => importBuilder(text));
  const invalid = defaultBuilder(); invalid.foundation.architecture.frontend = 'static';
  assert.throws(() => importBuilder(exportBuilder(invalid)), /Incompatible/);
});

test('draft preferences whitelist fields and constrain layout without retaining credentials', () => {
  const draft = parseDraft({ document: { ...defaultBuilder(), password: 'secret' }, mode: 'easy', reviewWidth: 10000, reviewCollapsed: true, serverExpanded: true, activeSection: 'ux', password: 'secret' });
  assert.equal(draft.reviewWidth, 480);
  assert.equal(draft.reviewCollapsed, true);
  assert.equal(draft.serverExpanded, true);
  assert.equal(draft.activeSection, 'ux');
  assert(!JSON.stringify(draft).includes('secret'));
  assert.equal(parseDraft({ document: defaultBuilder(), reviewWidth: NaN }).reviewWidth, 292);
});

const calls = [];
const store = new Map();
const vscode = {
  ConfigurationTarget: { Global: 1 }, ProgressLocation: { Notification: 1 },
  Uri: { file: fsPath => ({ fsPath }) },
  workspace: { workspaceFolders: [], getConfiguration: () => ({ get() {}, update: async (...args) => calls.push(['setting', ...args]) }) },
  authentication: { getSession: async () => { calls.push(['auth']); throw new Error('No online session allowed in this test'); } },
  commands: { executeCommand: async (...args) => calls.push(['command', ...args]) },
  window: { withProgress: async (_options, task) => task({ report() {} }), showErrorMessage: async message => { calls.push(['error', message]); } }
};
const original = Module._load;
Module._load = function (name, ...args) { return name === 'vscode' ? vscode : original.call(this, name, ...args); };
const { createProject } = require('../dist/extension');
Module._load = original;
const context = { globalState: { get: key => store.get(key), update: async (key, value) => store.set(key, value) } };
const output = { appendLine: text => calls.push(['output', text]), show() {} };
const git = (root, ...args) => cp.execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', env: gitEnvironment(), windowsHide: true }).trim();

test('actual creation runs offline, reserves a new folder and initializes main without touching parent Git', async t => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-offline-'));
  t.after(() => fs.rm(parent, { recursive: true, force: true }));
  git(parent, 'init', '--initial-branch=parent');
  calls.length = 0;
  const input = { spec: { name: 'offline', parentPath: parent, description: 'Offline smoke', isPrivate: true, foundation: changeModel(defaultBuilder(), 'plugin').foundation } };
  assert.equal(await createProject(context, output, input, () => {}), true, JSON.stringify(calls));
  assert.equal(input.bootstrapPassword, undefined);
  assert(!calls.some(call => call[0] === 'auth'));
  const root = path.join(parent, 'offline');
  assert.equal(git(root, 'branch', '--show-current'), 'main');
  assert.equal(git(root, 'remote'), '');
  assert.equal(git(parent, 'branch', '--show-current'), 'parent');
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'tools/project-mgmt/manifest.json'), 'utf8'));
  assert.equal(manifest.generator, 'datum');
  assert.equal(manifest.generatorVersion, require('../package.json').version);
  assert.equal(calls.find(call => call[0] === 'command')[2].fsPath, root);
  const before = await fs.readFile(path.join(root, 'README.md'), 'utf8');
  assert.equal(await createProject(context, output, input, () => {}), false);
  assert.equal(await fs.readFile(path.join(root, 'README.md'), 'utf8'), before);
  assert(calls.some(call => call[0] === 'error' && call[1].includes('already exists')));
});

test('publication requires an explicit flag and authentication failure creates no local folder', async t => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-opt-in-'));
  t.after(() => fs.rm(parent, { recursive: true, force: true }));
  calls.length = 0;
  const input = { spec: { name: 'online', parentPath: parent, description: 'Online smoke', isPrivate: true, publishToGitHub: true }, bootstrapPassword: 'transient' };
  assert.equal(await createProject(context, output, input, () => {}), false);
  assert.equal(input.bootstrapPassword, undefined);
  assert(calls.some(call => call[0] === 'auth'));
  await assert.rejects(fs.access(path.join(parent, 'online')));
});

test('failed publication unlocks creation before notification dismissal while preserving its Open Project action', async t => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-notification-'));
  const { GitHubClient } = require('../dist/github');
  const originalSession = vscode.authentication.getSession;
  const originalNotice = vscode.window.showErrorMessage;
  const originalUser = GitHubClient.prototype.getCurrentUser;
  const originalAvailable = GitHubClient.prototype.assertRepositoryAvailable;
  const originalCreate = GitHubClient.prototype.createRepository;
  let chooseNotice;
  t.after(async () => {
    chooseNotice?.(undefined);
    vscode.authentication.getSession = originalSession;
    vscode.window.showErrorMessage = originalNotice;
    GitHubClient.prototype.getCurrentUser = originalUser;
    GitHubClient.prototype.assertRepositoryAvailable = originalAvailable;
    GitHubClient.prototype.createRepository = originalCreate;
    await fs.rm(parent, { recursive: true, force: true });
  });
  vscode.authentication.getSession = async () => ({ accessToken: 'test-token' });
  GitHubClient.prototype.getCurrentUser = async () => ({ login: 'example' });
  GitHubClient.prototype.assertRepositoryAvailable = async () => {};
  GitHubClient.prototype.createRepository = async () => { throw new Error('GitHub POST /user/repos failed (HTTP 422): Repository.description: invalid control character'); };
  vscode.window.showErrorMessage = (message, ...actions) => {
    calls.push(['error', message, actions]);
    return new Promise(resolve => { chooseNotice = resolve; });
  };
  calls.length = 0;
  const input = { spec: { name: 'preserved', parentPath: parent, description: 'Audio\npresets', isPrivate: false, publishToGitHub: true } };
  let timeout;
  try {
    const result = await Promise.race([
      createProject(context, output, input, () => {}),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Creation is waiting for notification dismissal')), 3000); })
    ]);
    assert.equal(result, false);
  } finally { clearTimeout(timeout); }
  const root = path.join(parent, 'preserved');
  const metadata = JSON.parse(await fs.readFile(path.join(root, 'tools/project-mgmt/manifest.json'), 'utf8'));
  assert.equal(metadata.project.description, 'Audio\npresets');
  assert.equal(input.bootstrapPassword, undefined);
  assert.equal(git(root, 'remote'), '');
  assert.deepEqual(calls.find(call => call[0] === 'error')[2], ['Open Project']);
  chooseNotice('Open Project');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.find(call => call[0] === 'command')[2].fsPath, root);
});

test('Datum patch, minor and major bumps synchronize explicit version targets and preserve template/dependency versions', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-version-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, 'tools/project-mgmt'), { recursive: true });
  for (const name of ['datum-version', 'version-sync', 'version-show', 'version-bump']) await fs.copyFile(path.join(__dirname, '../tools/project-mgmt', name + '.js'), path.join(root, 'tools/project-mgmt', name + '.js'));
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ version: '0.1.0' }));
  await fs.writeFile(path.join(root, 'package-lock.json'), JSON.stringify({ version: '0.1.0', packages: { '': { version: '0.1.0' }, 'node_modules/example': { version: '9.9.9' } } }));
  await fs.writeFile(path.join(root, 'VERSION'), '0.1.0');
  await fs.mkdir(path.join(root, 'resources'));
  await fs.writeFile(path.join(root, 'resources/package.json'), '{"version":"7.7.7"}');
  for (const [mode, expected] of [['patch', '0.1.1'], ['minor', '0.2.0'], ['major', '1.0.0']]) {
    cp.execFileSync(process.execPath, ['tools/project-mgmt/version-bump.js', mode], { cwd: root, windowsHide: true });
    const lock = JSON.parse(await fs.readFile(path.join(root, 'package-lock.json'), 'utf8'));
    assert.equal(lock.version, expected); assert.equal(lock.packages[''].version, expected);
    assert.equal(lock.packages['node_modules/example'].version, '9.9.9');
    assert.equal((await fs.readFile(path.join(root, 'VERSION'), 'utf8')).trim(), expected);
    assert.equal(JSON.parse(await fs.readFile(path.join(root, 'resources/package.json'), 'utf8')).version, '7.7.7');
    const shown = cp.execFileSync(process.execPath, ['tools/project-mgmt/version-show.js'], { cwd: root, encoding: 'utf8', windowsHide: true });
    assert(shown.includes('package-lock.json packages[""]: ' + expected));
  }
});

test('all generated active branding uses Datum and generated projects retain distinct version identity', () => {
  const files = createScaffoldFiles({ name: 'branding', description: 'Brand smoke', isPrivate: false });
  for (const file of files) assert.doesNotMatch(file.content, /Reponator|reponator|planned successor name for Datum/, file.path);
  assert.equal(JSON.parse(files.find(file => file.path === 'package.json').content).version, '0.1.0');
});

test('creating a Parallax project automatically registers it through the scaffold client and persists its ID privately', async t => {
  const http = require('node:http');
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-create-pm-'));
  const token = 'creation-test-key-with-no-real-authority';
  const priorToken = process.env.PARALLAX_API_TOKEN;
  process.env.PARALLAX_API_TOKEN = '';
  let registrations = 0;
  const server = http.createServer((request, response) => {
    const resource = new URL(request.url, 'http://localhost').searchParams.get('resource');
    response.setHeader('Content-Type', 'application/json');
    if (request.headers.authorization !== 'Bearer ' + token) { response.statusCode = 401; response.end(JSON.stringify({ error: { message: 'Wrong test credential' } })); return; }
    const send = data => response.end(JSON.stringify({ apiVersion: '1', data }));
    if (resource === 'capabilities') return send({ resources: ['project-sync', 'projects', 'project'], features: { atomicSync: true }, limits: { syncTasks: 50, requestBytes: 1048576, pageSize: 100 } });
    if (resource === 'project') { response.statusCode = 404; response.end(JSON.stringify({ apiVersion: '1', error: { message: 'Not found' } })); return; }
    if (resource === 'projects') return send({ items: [], nextCursor: null });
    if (resource === 'project-sync') { registrations++; request.resume(); request.on('end', () => send({ project: { id: 'created-project', revision: 1 }, tasks: [] })); return; }
    response.statusCode = 400; response.end('{}');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { priorToken === undefined ? delete process.env.PARALLAX_API_TOKEN : process.env.PARALLAX_API_TOKEN = priorToken; await new Promise(resolve => server.close(resolve)); await fs.rm(parent, { recursive: true, force: true }); });
  const apiUrl = `http://127.0.0.1:${server.address().port}/api/index.php?route=api-v1`;
  const input = { spec: { name: 'created-pm', displayName: 'Created PM', parentPath: parent, description: 'Automatic PM registration', isPrivate: true, foundation: changeModel(defaultBuilder(), 'plugin').foundation, pmIntegration: { provider: 'parallax', apiUrl } }, pmApiKey: token };
  calls.length = 0;
  assert.equal(await createProject(context, output, input, () => {}), true);
  const root = path.join(parent, 'created-pm');
  const config = JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8'));
  assert.equal(config.projectId, 'created-project'); assert.equal(config.apiKey, token);
  assert.equal(registrations, 1); assert.equal(input.pmApiKey, undefined);
  assert(!JSON.stringify(calls).includes(token));
  assert.equal(git(root, 'check-ignore', '.parallax/config.json'), '.parallax/config.json');
});
