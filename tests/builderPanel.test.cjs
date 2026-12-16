const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const { defaultBuilder, builderAdvisories, changeModel, changeFoundation, changeSQLiteProvider } = require('../dist/builder');
const { builderHtml } = require('../dist/builderHtml');
const { exportBuilder } = require('../dist/interchange');
const sent = [], opened = [];
let panel, disposed;
const settings = {};
const uri = value => ({ fsPath: value, toString: () => value });
const mock = {
  ViewColumn: { Active: 1 },
  Uri: { joinPath: (base, ...parts) => uri([base.fsPath, ...parts].join('/')), parse: uri },
  env: { openExternal: async value => { opened.push(value.toString()); return true; } },
  workspace: { workspaceFolders: [], getConfiguration: () => ({ get: key => settings[key] }), fs: {} },
  window: { createWebviewPanel: () => (panel = { webview: { cspSource: 'vscode-webview:', asWebviewUri: value => value, onDidReceiveMessage: () => ({ dispose() {} }), postMessage: async message => { sent.push(message); return true; } }, onDidDispose: callback => { disposed = callback; }, reveal() {} }), showOpenDialog: async () => [uri('C:/selected')] }
};
const original = Module._load;
Module._load = function (name, ...args) { return name === 'vscode' ? mock : original.call(this, name, ...args); };
const { BuilderPanel } = require('../dist/builderPanel');
Module._load = original;
function fixture(create = async () => true) {
  sent.length = 0; opened.length = 0;
  const store = new Map();
  const context = { extensionUri: uri('extension'), subscriptions: [], globalState: { get: (key, fallback) => store.get(key) ?? fallback, update: async (key, value) => { store.set(key, value); } } };
  const builder = new BuilderPanel(context, create); builder.show();
  const state = { ...defaultBuilder('C:/projects'), name: 'example', displayName: 'Example', description: 'Example app' };
  return { builder, state, store };
}

test('webview uses a nonce CSP, local assets, no network or inline scripts', () => {
  const html = builderHtml('vscode-webview:/webview.js', 'vscode-webview:/builder.css', 'vscode-webview:', 'random-nonce');
  assert.match(html, /default-src 'none'/);
  assert.match(html, /script-src 'nonce-random-nonce'/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /form-action 'none'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval|onclick=/);
});

test('host only opens a computed Google search; suppression persists and can be restored', async () => {
  const { builder, state: initial, store } = fixture();
  const state = changeSQLiteProvider(initial, 'native-addon');
  await builder.handle(panel, { type: 'ready' });
  assert.equal(sent.at(-1).type, 'initialize');
  assert.equal(sent.at(-1).draft.mode, 'easy');
  const advisory = builderAdvisories(state)[0];
  await builder.handle(panel, { type: 'research', state, id: advisory.id, url: 'command:workbench.action.quit' });
  assert.deepEqual(opened, [advisory.searchUrl]);
  await assert.rejects(builder.handle(panel, { type: 'research', state, id: 'evil', url: 'https://evil.example' }));
  await builder.handle(panel, { type: 'suppress', state, id: advisory.id });
  assert([...store.values()].flat().includes(advisory.id));
  await builder.handle(panel, { type: 'restoreAdvisories' });
  assert.deepEqual(sent.at(-1).suppressed, []);
});

test('host rejects forged creation data and never returns or persists bootstrap secrets', async () => {
  let input;
  const { builder, state, store } = fixture(async (value, report) => { input = value; report('Publishing'); return true; });
  await assert.rejects(builder.handle(panel, { type: 'create', state: { ...state, name: '../outside' } }));
  assert.equal(input, undefined);
  let web = changeModel(state, 'web');
  web = changeFoundation(web, 'users', 'multi');
  web = changeFoundation(web, 'adminSetup', 'password');
  await assert.rejects(builder.handle(panel, { type: 'create', state: web, password: 'weak' }));
  const password = 'a-secret-only-for-local-bootstrap';
  await builder.handle(panel, { type: 'create', state: web, password });
  assert.equal(input.bootstrapPassword, undefined);
  assert(!JSON.stringify(sent).includes(password));
  assert(!JSON.stringify([...store.values()]).includes(password));
  assert(!JSON.stringify(input.spec).includes(password));
  assert.equal(sent.at(-1).type, 'complete');
});

test('creation lock survives closing/reopening the editor tab and unlocks after failure', async () => {
  let finish;
  const { builder, state } = fixture(async () => new Promise(resolve => { finish = resolve; }));
  const pending = builder.handle(panel, { type: 'create', state });
  await new Promise(resolve => setImmediate(resolve));
  await assert.rejects(builder.handle(panel, { type: 'create', state }), /already running/);
  disposed(); builder.show();
  await builder.handle(panel, { type: 'ready' });
  assert.equal(sent.at(-1).busy, true);
  finish(false); await pending;
  assert.equal(sent.at(-1).type, 'error');
  await builder.handle(panel, { type: 'browse' });
  assert.equal(sent.at(-1).path, 'C:/selected');
});

test('host persists sanitized drafts across panels and imports/exports JSON through explicit dialogs', async () => {
  const { builder, state, store } = fixture();
  const draft = { document: { ...state, password: 'never-save' }, mode: 'easy', activeSection: 'ux', reviewWidth: 350, reviewCollapsed: true };
  await builder.handle(panel, { type: 'saveDraft', draft });
  assert(!JSON.stringify([...store.values()]).includes('never-save'));
  disposed(); builder.show();
  await builder.handle(panel, { type: 'ready' });
  assert.equal(sent.at(-1).draft.document.name, state.name);
  assert.equal(sent.at(-1).draft.reviewWidth, 350);
  assert.equal(sent.at(-1).draft.reviewCollapsed, true);
  await builder.handle(panel, { type: 'create', state });
  await builder.handle(panel, { type: 'ready' });
  assert.equal(sent.at(-1).draft.document.name, '');
  assert.equal(sent.at(-1).draft.reviewWidth, 350);
  let written;
  mock.Uri.file = uri;
  mock.window.showSaveDialog = async () => uri('C:/export.json');
  mock.workspace.fs.writeFile = async (_file, content) => { written = Buffer.from(content).toString('utf8'); };
  await builder.handle(panel, { type: 'export', state: { ...state, password: 'never-export' } });
  assert.equal(JSON.parse(written).format, 'datum-project');
  assert(!written.includes('never-export'));
  mock.workspace.fs.stat = async () => ({ size: 10000 });
  mock.workspace.fs.readFile = async () => Buffer.from(exportBuilder({ ...state, publishToGitHub: true }));
  await builder.handle(panel, { type: 'import' });
  assert.equal(sent.at(-1).type, 'imported');
  assert.equal(sent.at(-1).state.publishToGitHub, false);
  mock.workspace.fs.readFile = async () => Buffer.from('{');
  await assert.rejects(builder.handle(panel, { type: 'import' }), /Invalid JSON/);
  mock.workspace.fs.stat = async () => ({ size: 2000000 });
  await assert.rejects(builder.handle(panel, { type: 'import' }), /1 MiB/);
});

test('PM credentials cross the host boundary only transiently and stay out of replies/drafts', async () => {
  let captured;
  const { builder, state, store } = fixture(async input => { captured = input; return true; });
  state.pmIntegration = { provider: 'parallax', apiUrl: 'https://pm.example.test' };
  await assert.rejects(builder.handle(panel, { type: 'create', state }), /API key/);
  const secret = 'masked-pm-key-not-for-state';
  await builder.handle(panel, { type: 'saveDraft', draft: { document: { ...state, pmApiKey: secret }, mode: 'easy' } });
  await builder.handle(panel, { type: 'create', state, pmApiKey: secret });
  assert.equal(captured.pmApiKey, undefined);
  assert(!JSON.stringify(sent).includes(secret));
  assert(!JSON.stringify([...store.values()]).includes(secret));
  assert(!JSON.stringify(captured.spec).includes(secret));
});
