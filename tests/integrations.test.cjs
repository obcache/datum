const test = require('node:test');
const assert = require('node:assert/strict');
const { defaultBuilder, changeModel, changeLayer, changeFoundation, changeSQLiteProvider, reconcileBuilder, parseBuilder, builderAdvisories, builderErrors, builderSpec } = require('../dist/builder');
const { resolveIntegrations, sqliteProviderChoices } = require('../dist/integrations');
const { createScaffoldFiles } = require('../dist/scaffold');

function complete(state = defaultBuilder('C:/projects')) {
  return { ...state, name: 'integration-example', displayName: 'Integration Example', description: 'A new application.' };
}

function sqliteServer(type = 'client-server', backend = 'go') {
  let state = changeModel(complete(), type);
  state = reconcileBuilder({ ...state, serverConstraints: { enabled: true, hosting: 'flexible', databases: 'sqlite' }, foundation: { ...state.foundation, architecture: { ...state.foundation.architecture, selection: 'custom', presetId: undefined, backend } } });
  return changeLayer(state, 'database', 'sqlite');
}

test('Electron-local SQLite resolves to node:sqlite with no native-addon risk or mutation', () => {
  const state = complete();
  const before = JSON.stringify(state);
  const resolved = resolveIntegrations(state.foundation);
  assert.equal(resolved.sqlite.provider, 'node:sqlite');
  assert.equal(resolved.sqlite.owner, 'electron-main');
  assert.equal(resolved.sqlite.source, 'default');
  assert.equal(resolved.sqlite.requiresExternalNativeAddon, false);
  assert(resolved.sqlite.requirements.some(r => r.includes('37.2.3')));
  assert(resolved.sqlite.requirements.some(r => r.includes('packaged/runtime host')));
  assert.deepEqual(builderAdvisories(state), []);
  assert.deepEqual(builderErrors(state), []);
  assert.equal(JSON.stringify(state), before);
  assert.deepEqual(resolveIntegrations(state.foundation), resolved);
});

test('explicit external addons enable their own risk; choosing built-in removes only that risk', () => {
  let state = changeFoundation(complete(), 'connectivity', 'sync');
  const independent = builderAdvisories(state).find(w => w.id.startsWith('sync:'));
  assert(independent);
  state = changeSQLiteProvider(state, 'native-addon');
  assert.equal(resolveIntegrations(state.foundation).sqlite.source, 'explicit');
  const native = builderAdvisories(state).find(w => w.id.startsWith('native-sqlite:'));
  assert(native);
  assert.match(native.id, /electron-main:native-addon$/);
  state = changeSQLiteProvider(state, 'node:sqlite');
  assert.equal(resolveIntegrations(state.foundation).sqlite.source, 'explicit');
  assert.deepEqual(builderAdvisories(state).map(w => w.id), [independent.id]);
  state = changeSQLiteProvider(state, 'auto');
  assert.equal(resolveIntegrations(state.foundation).sqlite.source, 'default');
  assert.deepEqual(builderAdvisories(state).map(w => w.id), [independent.id]);
});

test('Electron with remote SQLite resolves server ownership, not a local native driver', () => {
  const state = sqliteServer();
  assert.equal(state.foundation.architecture.frontend, 'electron');
  assert.deepEqual(builderErrors(state), []);
  const sqlite = resolveIntegrations(state.foundation).sqlite;
  assert.equal(sqlite.owner, 'server-runtime');
  assert.equal(sqlite.provider, 'runtime-driver');
  assert.equal(sqlite.requiresExternalNativeAddon, false);
  assert.equal(sqliteProviderChoices(state.foundation).length, 1);
  assert.deepEqual(builderAdvisories(state).map(w => w.title), ['Server SQLite concurrency']);
  assert.throws(() => changeSQLiteProvider(state, 'node:sqlite'), /incompatible/);
});

test('Node-server built-in SQLite does not short-circuit concurrency or cross-origin risks', () => {
  let state = sqliteServer('web', 'node');
  state = changeLayer(state, 'connection', 'https-api');
  assert.deepEqual(builderErrors(state), []);
  const sqlite = resolveIntegrations(state.foundation).sqlite;
  assert.equal(sqlite.owner, 'node-server');
  assert.equal(sqlite.provider, 'node:sqlite');
  assert(sqlite.requirements.some(r => r.includes('22.13.0')));
  assert.deepEqual(builderAdvisories(state).map(w => w.title), ['Server SQLite concurrency', 'Cross-origin authentication']);
});

test('resolution changes with storage/owner, clears inapplicable overrides and preserves non-SQLite risks', () => {
  let state = changeSQLiteProvider(complete(), 'native-addon');
  state = changeLayer(state, 'frontend', 'tauri');
  assert.equal(state.foundation.integrations.sqliteProvider, 'auto');
  assert.equal(resolveIntegrations(state.foundation).sqlite.provider, 'runtime-driver');
  assert.deepEqual(builderAdvisories(state).map(w => w.title), ['Tauri system webviews']);
  state = changeLayer(state, 'database', 'none');
  assert.equal(resolveIntegrations(state.foundation).sqlite, null);
  assert.deepEqual(builderAdvisories(state).map(w => w.title), ['Tauri system webviews']);
  state = changeModel(state, 'plugin');
  state = changeLayer(state, 'database', 'sqlite');
  assert.equal(resolveIntegrations(state.foundation).sqlite.owner, 'extension-host');
  assert.deepEqual(builderAdvisories(state), []);
  state = changeSQLiteProvider(state, 'native-addon');
  assert.deepEqual(builderAdvisories(state).map(w => w.title), ['VS Code + native SQLite']);
  state = changeLayer(state, 'database', 'json');
  assert.equal(state.foundation.integrations.sqliteProvider, 'auto');
  assert.equal(resolveIntegrations(state.foundation).sqlite, null);
});

test('old drafts migrate to automatic; derived capabilities are not trusted across the host boundary', () => {
  const state = complete();
  const old = JSON.parse(JSON.stringify(state));
  delete old.foundation.integrations;
  const migrated = parseBuilder(old);
  assert.equal(migrated.foundation.integrations.sqliteProvider, 'auto');
  assert.deepEqual(builderAdvisories(migrated), []);
  assert.throws(() => parseBuilder({ ...old, foundation: { ...old.foundation, integrations: { sqliteProvider: 'invented-driver' } } }));
  const forged = changeSQLiteProvider(state, 'native-addon');
  forged.foundation.resolvedIntegrations = { schemaVersion: 1, sqlite: { provider: 'node:sqlite', requiresExternalNativeAddon: false }, decisions: [] };
  const parsed = parseBuilder(forged);
  assert.equal(parsed.foundation.resolvedIntegrations, undefined);
  assert(builderAdvisories(parsed).some(w => w.id.startsWith('native-sqlite:')));
  const incompatible = sqliteServer();
  incompatible.foundation.integrations = { sqliteProvider: 'node:sqlite' };
  assert.throws(() => builderSpec(parseBuilder(incompatible), []), /database-owning runtime/);
});

test('seeded agent instructions, docs, JSON and manifest agree on the resolved provider', () => {
  const state = complete();
  const spec = builderSpec(parseBuilder(state), []);
  const files = createScaffoldFiles(spec);
  const get = name => files.find(f => f.path === name).content;
  assert.match(get('AGENTS.md'), /SQLite provider: node:sqlite \(default\)/);
  assert.match(get('AGENTS.md'), /Do not add better-sqlite3\/sqlite3/);
  assert.match(get('docs/PROJECT_FOUNDATION.md'), /SQLite owner: electron-main/);
  assert.doesNotMatch(get('docs/PROJECT_FOUNDATION.md'), /### Electron \+ SQLite packaging/);
  for (const value of [JSON.parse(get('tools/project-mgmt/foundation.json')), JSON.parse(get('tools/project-mgmt/manifest.json')).foundation]) {
    assert.deepEqual(value.resolvedIntegrations, resolveIntegrations(state.foundation));
    assert.equal(value.integrations.sqliteProvider, 'auto');
  }
  const stale = { ...spec, foundation: { ...spec.foundation, resolvedIntegrations: { schemaVersion: 1, sqlite: null, decisions: [] } } };
  assert.equal(JSON.parse(createScaffoldFiles(stale).find(f => f.path === 'tools/project-mgmt/foundation.json').content).resolvedIntegrations.sqlite.provider, 'node:sqlite');
});
