const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');
let scenario = {};
let reviewCount = 0;
let passwordPrompts = 0;
let prompts = [];
let hostingPrompts = 0;
const config = {};
const updates = [];
const vscode = {
  ConfigurationTarget: { Global: 1 },
  QuickInputButtons: { Back: {} },
  workspace: { getConfiguration: () => ({ get: key => config[key], update: async (key, value, target) => { config[key] = value; updates.push({ key, value, target }); } }), workspaceFolders: [] },
  window: {
    showInputBox: async options => {
      prompts.push(options);
      if (options.password) { passwordPrompts++; return 'custom-private-password-123'; }
      if (options.prompt === 'Project / GitHub repository name') return 'sample';
      if (options.prompt === 'Project description') return 'Sample app';
      return options.value || 'admin';
    },
    createQuickPick: () => {
      let accept, hide;
      const subscription = { dispose() {} };
      const picker = {
        selectedItems: [], activeItems: [],
        onDidAccept: fn => (accept = fn, subscription),
        onDidHide: fn => (hide = fn, subscription),
        onDidTriggerButton: () => subscription,
        dispose() {}, hide: () => hide(),
        show: () => queueMicrotask(() => {
          prompts.push({ title: picker.title, ids: picker.items.map(item => item.id) });
          if (scenario.cancel) return hide();
          let id;
          if (picker.title === 'Application type') id = scenario.type || 'local';
          if (picker.title === 'Hosting capabilities') id = scenario.resolveConflict && hostingPrompts++ === 0 ? 'unknown' : scenario.host || 'go';
          if (picker.title === 'Server database availability') id = scenario.db || 'postgres';
          if (picker.title === 'Choose a stack') id = scenario.custom ? 'custom' : undefined;
          if (picker.title.startsWith('Custom stack: back-end')) id = scenario.api || 'node';
          if (picker.title.startsWith('Project foundation')) id = scenario.multi && reviewCount++ === 0 ? '3' : 'create';
          if (picker.title.includes(': users ')) id = 'multi';
          if (picker.title.includes(': authentication ')) id = 'local';
          if (picker.title.includes(': authorization ')) id = 'hybrid';
          if (picker.title.includes(': adminSetup ')) id = 'password';
          picker.selectedItems = [picker.items.find(item => item.id === id) || picker.activeItems[0] || picker.items[0]];
          accept();
        })
      };
      return picker;
    }
  }
};
const original = Module._load;
Module._load = function (name, ...args) { return name === 'vscode' ? vscode : original.call(this, name, ...args); };
const { collectProjectSpec } = require('../dist/input');
const { rememberParentPath, suggestedParentPath } = require('../dist/pathPreferences');
Module._load = original;

function reset(value = {}) { scenario = value; reviewCount = 0; passwordPrompts = 0; prompts = []; hostingPrompts = 0; }

test('local branch asks OS/storage, offers Electron SQLite, then runs UX before review', async () => {
  reset(); config.defaultProjectPath = path.resolve('projects');
  const input = await collectProjectSpec();
  assert.equal(input.spec.foundation.stack, 'electron');
  assert.equal(input.spec.foundation.storage, 'sqlite');
  assert.equal(input.spec.foundation.architecture.applicationType, 'local');
  assert.equal(input.bootstrapPassword, undefined);
  assert.equal(passwordPrompts, 0);
  const titles = prompts.map(prompt => prompt.title);
  assert(titles.indexOf('Application type') < titles.indexOf('Client operating system'));
  assert(titles.indexOf('Local storage') < titles.indexOf('Choose a stack'));
  assert(titles.findIndex(title => title?.startsWith('UX and branding:')) < titles.findIndex(title => title?.startsWith('Project foundation')));
  assert(!titles.includes('Hosting capabilities'));
});

test('web branch ranks Go/Postgres and shared hosting ranks PHP/PDO/MySQL', async () => {
  for (const [host, db, stack] of [['go', 'postgres', 'react-go'], ['php', 'mysql', 'php']]) {
    reset({ type: 'web', host, db });
    const input = await collectProjectSpec();
    assert.equal(input.spec.foundation.stack, stack);
    assert.equal(input.spec.foundation.platform, 'browser');
    assert(!prompts.some(prompt => prompt.title === 'Client operating system'));
  }
});

test('client/server multi-user choices retain hosted storage and collect a masked local-only password', async () => {
  reset({ type: 'client-server', multi: true });
  const input = await collectProjectSpec();
  assert.equal(input.spec.foundation.stack, 'electron-go');
  assert.equal(input.spec.foundation.users, 'multi');
  assert.equal(input.spec.foundation.storage, 'postgres');
  assert.equal(input.spec.foundation.authorization, 'hybrid');
  assert.equal(input.bootstrapPassword, 'custom-private-password-123');
  assert(!JSON.stringify(input.spec).includes(input.bootstrapPassword));
  assert.equal(passwordPrompts, 1);
});

test('custom stack collects each applicable layer and connection', async () => {
  reset({ type: 'web', host: 'flexible', custom: true, api: 'node' });
  const input = await collectProjectSpec();
  assert.equal(input.spec.foundation.stack, 'custom');
  assert.equal(input.spec.foundation.architecture.backend, 'node');
  assert.equal(input.spec.foundation.architecture.connection, 'same-origin');
  assert(prompts.some(prompt => prompt.title === 'Custom stack: client layer'));
  assert(prompts.some(prompt => prompt.title === 'Custom stack: data storage'));
});

test('last validated parent path persists globally; first use defaults to the workspace parent', async () => {
  delete config.lastProjectPath; delete config.defaultProjectPath;
  const parent = path.resolve('projects');
  vscode.workspace.workspaceFolders = [{ uri: { fsPath: path.join(parent, 'existing-app') } }];
  assert.equal(suggestedParentPath(), parent);
  await rememberParentPath(path.resolve('different-projects'));
  assert.equal(updates.at(-1).target, vscode.ConfigurationTarget.Global);
  reset();
  await collectProjectSpec();
  assert.equal(prompts.find(prompt => prompt.prompt === 'Project parent folder').value, config.lastProjectPath);
  vscode.workspace.workspaceFolders = [];
});

test('an invalid configuration routes through conflict resolution before creation', async () => {
  reset({ type: 'web', custom: true, api: 'go', resolveConflict: true });
  const input = await collectProjectSpec();
  assert(prompts.some(prompt => prompt.title === 'Resolve a configuration conflict'));
  assert.equal(input.spec.foundation.architecture.hosting, 'go');
});

test('cancelling a picker cancels creation without saving a new path', async () => {
  reset({ cancel: true });
  const count = updates.length;
  assert.equal(await collectProjectSpec(), undefined);
  assert.equal(updates.length, count);
});
