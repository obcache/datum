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
