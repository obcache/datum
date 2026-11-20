const test = require('node:test');
const assert = require('node:assert/strict');
const { defaultBuilder, changeModel, changeLayer, changeFoundation, changeSQLiteProvider, reconcileBuilder, builderPresets, selectBuilderPreset, builderErrors, builderAdvisories, builderSpec, parseBuilder, layerChoices } = require('../dist/builder');
const { createScaffoldFiles } = require('../dist/scaffold');

function complete(state = defaultBuilder('C:\\projects')) {
  return { ...state, name: 'example-app', displayName: 'Example App', description: 'A fresh application.', tagline: 'Example tagline' };
}

test('unconstrained builds recommend Go/Postgres without claiming server verification', () => {
  let state = changeModel(complete(), 'web');
  assert.equal(state.serverConstraints.enabled, false);
  assert.equal(state.foundation.architecture.databaseAvailability, 'unknown');
  assert.equal(state.foundation.architecture.capabilitiesAssumed, true);
  assert.equal(builderPresets(state)[0].id, 'react-go');
  assert.deepEqual(builderErrors(state), []);
  const spec = builderSpec(parseBuilder(state), []);
  const files = createScaffoldFiles(spec);
  assert.match(files.find(f => f.path === 'docs/PROJECT_FOUNDATION.md').content, /not supplied; runtime\/database capabilities are assumptions/);
  state = reconcileBuilder({ ...state, serverConstraints: { enabled: true, hosting: 'unknown', databases: 'unknown' } });
  assert(builderErrors(state).some(e => /Confirm hosting/.test(e)));
  assert.throws(() => builderSpec(state, []));
});

test('host constraints filter presets and layers; component removal and additions reconcile dependents', () => {
  let state = changeModel(complete(), 'web');
  state = reconcileBuilder({ ...state, serverConstraints: { enabled: true, hosting: 'php', databases: 'mysql' }, foundation: { ...state.foundation, architecture: { ...state.foundation.architecture, selection: 'custom', presetId: undefined } } });
  assert.deepEqual(builderPresets(state).map(p => p.id), ['php']);
  assert.deepEqual(layerChoices(state, 'backend').map(p => p.id), ['php', 'none']);
  assert.throws(() => changeLayer(state, 'backend', 'go'), /incompatible/);
  state = selectBuilderPreset(state, 'php');
  assert.deepEqual(builderErrors(state), []);
  state = changeLayer(state, 'backend', 'none');
  assert.equal(state.foundation.architecture.connection, 'embedded');
  assert.equal(state.foundation.architecture.database, 'indexeddb');
  state = changeLayer(state, 'database', 'none');
  assert.equal(state.foundation.storage, 'none');
  state = changeLayer(state, 'backend', 'php');
  assert.equal(state.foundation.architecture.connection, 'same-origin');
  state = changeLayer(state, 'database', 'mysql');
  assert.equal(state.foundation.storage, 'mysql');
  assert.equal(state.foundation.architecture.selection, 'custom');
  assert.deepEqual(builderErrors(state), []);
  assert.throws(() => builderSpec({ ...state, foundation: { ...state.foundation, architecture: { ...state.foundation.architecture, backend: 'go' } } }, []));
});

test('VS Code plug-in model seeds extension-host/VSIX boundaries without a standalone installer', () => {
  const state = changeModel(complete(), 'plugin');
  assert.equal(state.foundation.architecture.frontend, 'vscode');
  assert.equal(state.foundation.packaging, 'vsix');
  assert.equal(state.foundation.platform, 'desktop');
  assert.equal(state.foundation.tray, 'none');
  assert.deepEqual(builderErrors(state), []);
  const files = createScaffoldFiles(builderSpec(state, []));
  assert(!files.some(f => f.path.endsWith('.iss')));
  assert.match(files.find(f => f.path === 'AGENTS.md').content, /trusted extension host/);
});

test('advisories have deterministic, combination-specific Google links and survive acknowledgment in docs', () => {
  let state = changeSQLiteProvider(complete(), 'native-addon');
  const warning = builderAdvisories(state)[0];
  assert.match(warning.title, /Electron \+ SQLite/);
  assert.equal(new URL(warning.searchUrl).hostname, 'www.google.com');
  assert.match(new URL(warning.searchUrl).searchParams.get('q'), /Electron SQLite/);
  const files = createScaffoldFiles(builderSpec(state, [warning.id]));
  assert.match(files.find(f => f.path === 'docs/PROJECT_FOUNDATION.md').content, /suppressed in the builder; tradeoff still applies/);
  assert.deepEqual(builderErrors(state), []);
  state = changeFoundation(state, 'platform', 'linux');
  assert.notEqual(builderAdvisories(state)[0].id, warning.id);
  assert.notEqual(state.foundation.packaging, 'inno');
  assert.throws(() => changeFoundation(state, 'packaging', 'inno'));
});

test('webview documents are whitelisted and malformed or incompatible submissions fail closed', () => {
  const state = complete();
  const parsed = parseBuilder({ ...state, password: 'not-to-be-saved', arbitrary: { command: 'evil' }, foundation: { ...state.foundation, password: 'also-not-saved' } });
  assert(!JSON.stringify(parsed).includes('not-to-be-saved'));
  assert(!JSON.stringify(parsed).includes('evil'));
  assert.throws(() => parseBuilder({ ...state, isPrivate: 'false' }));
  assert.throws(() => parseBuilder({ ...state, foundation: { ...state.foundation, packaging: 'unknown' } }));
  assert.throws(() => builderSpec({ ...state, name: '../escape' }, []));
  assert.throws(() => builderSpec({ ...state, description: '' }, []));
  const forged = { ...state, foundation: { ...state.foundation, architecture: { ...state.foundation.architecture, backend: 'node' } } };
  assert.throws(() => builderSpec(parseBuilder(forged), ['everything']));
  const sharedLocal = { ...state, foundation: { ...state.foundation, users: 'multi' } };
  assert.throws(() => builderSpec(sharedLocal, []), /back-end server/);
});
