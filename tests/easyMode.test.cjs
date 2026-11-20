const test = require('node:test');
const assert = require('node:assert/strict');
const { defaultBuilder, builderErrors, builderSpec, builderAdvisories, changeFoundation, changeLayer, changeModel, changeSQLiteProvider, parseBuilder } = require('../dist/builder');
const { easyCategories, easyPresets, easyPresetOptions, applyEasyPreset, matchingEasyPreset, switchBuilderMode } = require('../dist/easyMode');
const { choices, availableChoices, normalizeFoundation } = require('../dist/foundation');
const { createScaffoldFiles } = require('../dist/scaffold');
const { resolveIntegrations } = require('../dist/integrations');

function complete(state = defaultBuilder('C:/projects')) { return { ...state, name: 'quick-start-example', displayName: 'Quick Start Example', description: 'Complete project foundation', tagline: 'A new project' }; }

test('Quick Start has exactly four categories and eight complete seedable presets', () => {
  assert.deepEqual(easyCategories.map(c => c.id), ['web-only', 'web-api', 'client-server', 'local']);
  assert.equal(easyPresets.length, 8);
  const initial = complete();
  assert.equal(matchingEasyPreset(initial).id, 'local-electron');
  for (const preset of easyPresets) {
    const state = applyEasyPreset(initial, preset.id);
    assert.deepEqual(builderErrors(state), [], preset.id);
    assert.equal(matchingEasyPreset(state).id, preset.id);
    for (const key of Object.keys(choices)) assert(availableChoices(key, state.foundation).some(c => c.id === state.foundation[key]), `${preset.id}/${key}`);
    assert.deepEqual(normalizeFoundation(state.foundation), state.foundation);
    const spec = builderSpec(parseBuilder(state), []);
    const files = createScaffoldFiles(spec);
    const manifest = JSON.parse(files.find(f => f.path === 'tools/project-mgmt/manifest.json').content);
    assert.equal(manifest.foundation.architecture.frontend, preset.architecture.frontend);
    assert.equal(manifest.foundation.architecture.backend, preset.architecture.backend);
    for (const key of ['parentPath', 'name', 'displayName', 'description', 'tagline', 'isPrivate']) assert.equal(state[key], initial[key]);
  }
});

test('mode changes preserve the whole document including custom integrations, UX and access settings', () => {
  let state = applyEasyPreset(complete(), 'client-go');
  state = changeFoundation(state, 'theme', 'contrast');
  state = changeFoundation(state, 'density', 'touch');
  state = changeFoundation(state, 'users', 'multi');
  state = changeFoundation(state, 'authorization', 'hybrid');
  state.foundation.notes = 'Keep these requirements';
  const before = JSON.stringify(state);
  assert.equal(switchBuilderMode(state, 'custom').state, state);
  const custom = changeLayer(state, 'backend', 'node');
  assert.equal(matchingEasyPreset(custom), undefined);
  assert.equal(switchBuilderMode(custom, 'easy').state, custom);
  assert.equal(switchBuilderMode(custom, 'custom').state, custom);
  assert.equal(JSON.stringify(state), before);
  let local = changeSQLiteProvider(complete(), 'native-addon');
  assert.equal(matchingEasyPreset(local), undefined);
  assert.equal(switchBuilderMode(local, 'custom').state.foundation.integrations.sqliteProvider, 'native-addon');
  local = changeFoundation(local, 'packaging', 'portable');
  assert.equal(matchingEasyPreset(local), undefined);
});

test('Quick Start replacement preserves compatible UX and notes; target-incompatible chrome/tray are normalized', () => {
  let state = changeFoundation(complete(), 'theme', 'contrast');
  state = changeFoundation(state, 'density', 'balanced');
  state = changeFoundation(state, 'branding', 'provided');
  state = changeFoundation(state, 'visualStyle', 'industrial');
  state.foundation.notes = 'Branding is already approved';
  for (const preset of easyPresets) {
    const selected = applyEasyPreset(state, preset.id);
    for (const key of ['theme', 'density', 'branding', 'visualStyle', 'notes']) assert.equal(selected.foundation[key], state.foundation[key], `${preset.id}/${key}`);
    if (preset.architecture.applicationType === 'web') {
      assert.equal(selected.foundation.chrome, 'browser');
      assert.equal(selected.foundation.tray, 'none');
    }
  }
});

test('host constraints disable unsupported tiles instead of silently changing a preset', () => {
  const state = { ...complete(), serverConstraints: { enabled: true, hosting: 'php', databases: 'mysql' } };
  const options = easyPresetOptions(state);
  for (const id of ['web-go', 'client-go']) {
    assert(options.find(c => c.preset.id === id).conflicts.length);
    assert.throws(() => applyEasyPreset(state, id), /host does not support/);
  }
  for (const id of ['web-php', 'client-php', 'local-electron', 'local-tauri', 'browser-react', 'browser-static']) {
    assert.deepEqual(options.find(c => c.preset.id === id).conflicts, []);
    assert.deepEqual(builderErrors(applyEasyPreset(state, id)), []);
  }
  const staticHost = { ...state, serverConstraints: { enabled: true, hosting: 'static', databases: 'none' } };
  assert.deepEqual(easyPresetOptions(staticHost).filter(c => !c.conflicts.length).map(c => c.preset.id), ['browser-react', 'browser-static', 'local-electron', 'local-tauri']);
  const unknown = { ...state, serverConstraints: { enabled: true, hosting: 'unknown', databases: 'unknown' } };
  assert(easyPresetOptions(unknown).filter(c => ['web-api', 'client-server'].includes(c.preset.category)).every(c => c.conflicts.length));
  assert.throws(() => applyEasyPreset(state, 'not-a-preset'), /Unknown/);
});

test('browser-only presets have static artifacts and local storage without fake server auth', () => {
  for (const id of ['browser-react', 'browser-static']) {
    const state = applyEasyPreset(complete(), id);
    assert.equal(state.foundation.deployment, 'static');
    assert.equal(state.foundation.connectivity, 'offline');
    assert.equal(state.foundation.architecture.backend, 'none');
    assert.deepEqual(availableChoices('users', state.foundation).map(c => c.id), ['single']);
    assert.deepEqual(availableChoices('authentication', state.foundation).map(c => c.id), ['none']);
    const php = applyEasyPreset(state, 'web-php');
    assert.equal(php.foundation.deployment, 'shared');
    assert.equal(php.foundation.architecture.backend, 'php');
    assert.deepEqual(builderErrors(php), []);
  }
});

test('catalog selection retains resolved SQLite facts and VS Code plugins remain available in Custom', () => {
  const state = applyEasyPreset(complete(), 'local-electron');
  assert.equal(resolveIntegrations(state.foundation).sqlite.provider, 'node:sqlite');
  assert.deepEqual(builderAdvisories(state), []);
  const plugin = changeModel(switchBuilderMode(state, 'custom').state, 'plugin');
  assert.equal(plugin.foundation.packaging, 'vsix');
  assert.equal(matchingEasyPreset(plugin), undefined);
  assert.equal(switchBuilderMode(plugin, 'easy').state, plugin);
});
