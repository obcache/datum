const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const Module = require('node:module');
const child = require('../dist/process');
const { installProject } = require('../dist/projectUpgrade');
const { defaultFoundation } = require('../dist/foundation');
const inputs = [], selections = [], calls = [], logs = [], warnings = [];
const mock = {
  ProgressLocation: { Notification: 1 },
  workspace: { isTrusted: true, workspaceFolders: [], fs: {} },
  window: {
    showQuickPick: async options => { calls.push(['pick']); return selections.shift() ?? options[0]; },
    showInputBox: async options => { calls.push(['input', options.title]); return inputs.shift(); },
    showOpenDialog: async () => { throw new Error('A saved Custom contract must be reused'); },
    showWarningMessage: async value => warnings.push(value),
    withProgress: async (_options, fn) => fn({ report() {} })
  }
};
const originalLoad = Module._load;
Module._load = function (name, ...args) { return name === 'vscode' ? mock : originalLoad.call(this, name, ...args); };
const { configureCurrentProject } = require('../dist/currentProject');
Module._load = originalLoad;
const output = { appendLine: value => logs.push(value), show() {} };
async function fixture(t, config = true) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-current-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'sample', version: '2.0.0', scripts: { build: 'keep-existing-build' } }));
  if (config) { await fs.mkdir(path.join(root, '.parallax')); await fs.writeFile(path.join(root, '.parallax/config.json'), JSON.stringify({ schemaVersion: 1, apiUrl: 'https://pm.example.test/api/index.php?route=api-v1', apiKey: 'saved-private-key', externalProjectId: 'datum:original', projectId: 'canonical' })); }
  mock.workspace.workspaceFolders = [{ uri: { scheme: 'file', fsPath: root } }];
  inputs.length = selections.length = calls.length = logs.length = warnings.length = 0;
  const originalExec = child.execFile;
  t.after(() => { child.execFile = originalExec; });
  child.execFile = async (_command, args, options) => {
    if (_command !== 'node') return originalExec(_command, args, options);
    calls.push(['exec', args]);
    if (args.includes('--inspect')) return { stdout: JSON.stringify({ project: { id: 'canonical', name: 'Sample' }, projects: [], matches: [], unavailableId: false, canCreate: false }), stderr: '' };
    return { stdout: 'PM sync complete.', stderr: '' };
  };
  return root;
}

test('Update infers an existing connection and never asks for its saved endpoint or key', async t => {
  const root = await fixture(t);
  await configureCurrentProject(output);
  assert(!calls.some(call => ['pick', 'input'].includes(call[0])));
  let config = JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8'));
  assert.equal(config.apiKey, 'saved-private-key'); assert.equal(config.externalProjectId, 'datum:original'); assert.equal(config.projectId, 'canonical');
  assert(!JSON.stringify(calls).includes('saved-private-key')); assert(!logs.join('').includes('saved-private-key'));
  await configureCurrentProject(output);
  assert(logs.some(line => line.includes('0 files updated')));
  assert.equal(JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8')).scripts.build, 'keep-existing-build');
});

test('Update adds the framework to a fresh project and asks only for missing PM settings', async t => {
  const root = await fixture(t, false); selections.push('Parallax'); inputs.push('https://pm.example.test', 'new-private-key');
  await configureCurrentProject(output);
  assert.equal(calls.filter(call => call[0] === 'input').length, 2);
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8')).apiKey, 'new-private-key');
  assert(logs.some(line => line.includes('framework added'))); assert(await fs.readFile(path.join(root, 'AGENTS.md'), 'utf8'));
});

test('Update offers explicit project selection for ambiguity without asking again for credentials', async t => {
  const root = await fixture(t); const originalExec = child.execFile;
  child.execFile = async (command, args, options) => args.includes('--inspect') ? { stdout: JSON.stringify({ projects: [{ id: 'first', name: 'Sample' }, { id: 'second', name: 'SAMPLE' }], matches: [], canCreate: false }), stderr: '' } : originalExec(command, args, options);
  selections.push({ label: 'SAMPLE', id: 'second' });
  await configureCurrentProject(output);
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.parallax/config.json'), 'utf8')).projectId, 'second');
  assert(!calls.some(call => call[0] === 'input'));
});

test('PM failures remain visible after local update instead of masquerading as successful synchronization', async t => {
  await fixture(t); const originalExec = child.execFile;
  child.execFile = async (command, args, options) => {
    if (args.includes('--reconcile')) throw new Error('Parallax HTTP 404 at GET project: unavailable to this integration');
    return originalExec(command, args, options);
  };
  await configureCurrentProject(output);
  assert.equal(warnings.length, 1); assert(logs.some(line => line.includes('HTTP 404 at GET project')));
  assert(!calls.some(call => call[0] === 'input'));
});

test('the Update command preserves a modified example and queued uploads across repeated sync failures', async t => {
  const root = await fixture(t);
  await configureCurrentProject(output);
  const name = '.parallax/config.example.json', exampleFile = path.join(root, name);
  const example = JSON.parse(await fs.readFile(exampleFile, 'utf8')); example.localNote = 'Project documentation';
  const content = JSON.stringify(example, null, '\t') + '\n'; await fs.writeFile(exampleFile, content);
  const pending = '{"pending":true,"error":"Earlier sync failed"}\n';
  const queue = '{"assets":[{"path":"dist/app.zip","upload":{"id":"existing-upload"}}]}\n';
  await fs.writeFile(path.join(root, '.parallax/pending.json'), pending);
  await fs.writeFile(path.join(root, '.parallax/asset-queue.json'), queue);
  const originalExec = child.execFile;
  child.execFile = async (command, args, options) => {
    if (args.includes('--reconcile')) throw new Error('Parallax HTTP 503 at GET capabilities');
    return originalExec(command, args, options);
  };
  for (let attempt = 0; attempt < 2; attempt++) await configureCurrentProject(output);
  assert.equal(warnings.length, 2);
  assert(logs.some(line => line.includes('Preserved customized project files: ' + name)));
  assert(logs.some(line => line.includes('0 files updated')));
  assert.equal(await fs.readFile(exampleFile, 'utf8'), content);
  assert.equal(await fs.readFile(path.join(root, '.parallax/pending.json'), 'utf8'), pending);
  assert.equal(await fs.readFile(path.join(root, '.parallax/asset-queue.json'), 'utf8'), queue);
  assert(!calls.some(call => call[0] === 'input'));
});

test('Custom updates reuse the saved contract, endpoint and key without a document picker', async t => {
  const root = await fixture(t, false);
  const spec = { name: 'sample', description: 'Sample', isPrivate: true, foundation: defaultFoundation('vscode-extension'), pmIntegration: { provider: 'custom', apiUrl: 'https://custom.example.test', contract: { name: 'contract.md', content: '# Contract\nKeep the saved interface.' } } };
  await installProject(root, spec, 'saved-custom-key');
  await configureCurrentProject(output);
  assert(!calls.some(call => ['input', 'pick'].includes(call[0])));
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.pm/config.json'), 'utf8')).apiKey, 'saved-custom-key');
});

test('correcting an invalid endpoint reuses the key and inspects the corrected config after installation', async t => {
  const root = await fixture(t); const file = path.join(root, '.parallax/config.json');
  const config = JSON.parse(await fs.readFile(file, 'utf8')); config.apiUrl = 'https://pm.example.test/index.html'; await fs.writeFile(file, JSON.stringify(config));
  inputs.push('https://pm.example.test'); const originalExec = child.execFile;
  child.execFile = async (command, args, options) => {
    if (args.includes('--inspect')) assert.equal(JSON.parse(await fs.readFile(file, 'utf8')).apiUrl, 'https://pm.example.test/api/index.php?route=api-v1');
    return originalExec(command, args, options);
  };
  await configureCurrentProject(output);
  assert.deepEqual(calls.filter(call => call[0] === 'input').map(call => call[1]), ['Parallax portal or API URL']);
  assert.equal(JSON.parse(await fs.readFile(file, 'utf8')).apiKey, 'saved-private-key');
});

test('an explicitly disabled integration stays disabled without prompting or contacting the portal', async t => {
  const root = await fixture(t); await fs.mkdir(path.join(root, '.datum'));
  await fs.writeFile(path.join(root, '.datum/pm-integration.json'), JSON.stringify({ schemaVersion: 1, provider: 'none' }));
  await configureCurrentProject(output);
  assert(!calls.some(call => ['pick', 'input', 'exec'].includes(call[0])));
  assert.equal(JSON.parse(await fs.readFile(path.join(root, '.datum/pm-integration.json'), 'utf8')).provider, 'none');
});
