const test = require('node:test');
const assert = require('node:assert/strict');
const { rankedPresets, architectureConflicts } = require('../dist/architecture');
const { defaultFoundation, applyArchitecture, foundationConflicts } = require('../dist/foundation');
const { createScaffoldFiles } = require('../dist/scaffold');

const environment = (applicationType, hosting, databaseAvailability) => ({ applicationType, hosting, databaseAvailability, database: applicationType === 'local' ? 'sqlite' : 'postgres', selection: 'custom', frontend: applicationType === 'web' ? 'react' : 'electron', backend: applicationType === 'local' ? 'none' : 'go', connection: applicationType === 'web' ? 'same-origin' : applicationType === 'local' ? 'local-ipc' : 'https-api' });

test('presets are ranked by confirmed runtime/database support and preserve layer ownership', () => {
  for (const type of ['web', 'client-server']) {
    const go = rankedPresets(environment(type, 'go', 'postgres'));
    assert.equal(go[0].architecture.backend, 'go');
    assert.equal(go[0].architecture.database, 'postgres');
    assert.equal(rankedPresets(environment(type, 'php', 'mysql'))[0].architecture.backend, 'php');
    assert.deepEqual(rankedPresets(environment(type, 'flexible', 'both')).map(p => p.architecture.backend), ['go', 'php']);
    assert.equal(rankedPresets(environment(type, 'php', 'postgres')).length, 0);
    assert.equal(rankedPresets(environment(type, 'unknown', 'both')).length, 0);
    for (const host of ['go', 'php', 'flexible', 'static']) for (const db of ['postgres', 'mysql', 'both', 'none']) {
      for (const preset of rankedPresets(environment(type, host, db))) assert.deepEqual(architectureConflicts(preset.architecture), [], preset.id);
    }
  }
  const local = rankedPresets(environment('local', 'none', 'none'));
  assert.deepEqual(local.map(p => p.id), ['electron-local', 'tauri-local']);
});

test('generation rejects runtime, transport and multi-user conflicts instead of silently changing the stack', () => {
  const preset = rankedPresets(environment('client-server', 'go', 'postgres'))[0];
  const f = applyArchitecture(defaultFoundation(), preset.architecture, 'windows');
  assert.deepEqual(foundationConflicts(f), []);
  const broken = { ...f, architecture: { ...f.architecture, hosting: 'php' } };
  assert(foundationConflicts(broken).some(message => message.includes('does not support')));
  assert.throws(() => createScaffoldFiles({ name: 'invalid', parentPath: '.', description: 'Invalid', isPrivate: true, foundation: broken }), /Resolve foundation conflicts/);
  const local = applyArchitecture(defaultFoundation(), rankedPresets(environment('local', 'none', 'none'))[0].architecture, 'windows');
  assert(foundationConflicts({ ...local, users: 'multi' }).some(message => message.includes('back-end server')));
  assert(architectureConflicts({ ...local.architecture, connection: 'embedded' }).some(message => message.includes('IPC')));
});
