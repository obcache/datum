const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { installProject } = require('../dist/projectUpgrade');
const { createScaffoldFiles, writeScaffoldFiles } = require('../dist/scaffold');
const { writePMConfig } = require('../dist/pmScaffold');
const { defaultFoundation } = require('../dist/foundation');
const digest = content => createHash('sha256').update(content).digest('hex');
const read = (root, name) => fs.readFile(path.join(root, name), 'utf8');
const write = (root, name, content) => fs.writeFile(path.join(root, name), content);
async function fixture(t, provider = 'parallax') {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-example-update-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const directory = provider === 'parallax' ? '.parallax' : '.pm';
  const spec = { name: 'sample', description: 'Sample', isPrivate: true, foundation: defaultFoundation('vscode-extension'),
    pmIntegration: { provider, apiUrl: 'https://pm.example.test', ...(provider === 'custom' ? { contract: { name: 'contract.md', content: '# Custom API' } } : {}) } };
  await writeScaffoldFiles(root, createScaffoldFiles(spec));
  await writePMConfig(root, spec, 'example-update-private-key');
  const config = JSON.parse(await read(root, `${directory}/config.json`));
  config.projectId = 'canonical-project';
  await write(root, `${directory}/config.json`, JSON.stringify(config, null, 2) + '\n');
  return { root, directory, spec, config };
}

test('Update accepts BOM/CRLF conversions of owned examples and genuinely older managed code', async t => {
  const { root, directory, spec } = await fixture(t);
  const name = `${directory}/config.example.json`, seedFile = 'tools/project-mgmt/manifest.json';
  const seedBefore = await read(root, seedFile);
  const seed = JSON.parse(seedBefore);
  const previous = '// Previous generated tooling\nexport const previous = true;\n';
  for (const name of ['tools/integrations/pm-sync.mjs', 'tools/project-mgmt/todo.js']) {
    seed.files.find(file => file.path === name).sha256 = digest(previous);
    await write(root, name, '\uFEFF' + previous.replace(/\n/g, '\r\n'));
  }
  await write(root, seedFile, JSON.stringify(seed));
  const historicalSeed = await read(root, seedFile);
  await write(root, name, '\uFEFF' + (await read(root, name)).replace(/\n/g, '\r\n'));
  const next = { ...spec, pmIntegration: { ...spec.pmIntegration, apiUrl: 'https://pm.example.test/api/index.php?route=api-v1' } };
  const result = await installProject(root, next);
  assert(result.changed.includes(name)); assert.deepEqual(result.preserved, []);
  assert(!(await read(root, 'tools/integrations/pm-sync.mjs')).includes('previous = true'));
  assert(!(await read(root, 'tools/project-mgmt/todo.js')).includes('previous = true'));
  assert.equal(await read(root, seedFile), historicalSeed);
  assert.deepEqual((await installProject(root, next)).changed, []);
});

for (const provider of ['parallax', 'custom']) {
  test(`${provider}: customized examples never block repeated Update or become claimed managed content`, async t => {
    const { root, directory, spec } = await fixture(t, provider);
    await installProject(root, spec);
    const name = `${directory}/config.example.json`, configBefore = await read(root, `${directory}/config.json`);
    const metadataBefore = JSON.parse(await read(root, '.datum/pm-integration.json'));
    const example = JSON.parse(await read(root, name));
    example.apiUrl = 'https://documented.example.test'; example.localNote = 'Keep project-specific documentation';
    const customized = '\uFEFF' + JSON.stringify(example, null, '\t').replace(/\n/g, '\r\n') + '\r\n';
    await write(root, name, customized);
    const adapter = provider === 'custom' ? 'tools/integrations/pm-custom.mjs' : undefined;
    if (adapter) await write(root, adapter, 'export async function sync() { return { projectId: "custom-project" }; }\n');
    const result = await installProject(root, spec);
    assert(result.preserved.includes(name)); assert(!result.changed.includes(name));
    assert.equal(await read(root, name), customized);
    assert.equal(await read(root, `${directory}/config.json`), configBefore);
    assert.equal(JSON.parse(await read(root, '.datum/pm-integration.json')).files[name], metadataBefore.files[name]);
    const repeat = await installProject(root, spec);
    assert.deepEqual(repeat.changed, []); assert(repeat.preserved.includes(name));
    if (adapter) assert((await read(root, adapter)).includes('custom-project'));
  });
}

test('legacy unowned or malformed examples are preserved without blocking the managed runtime', async t => {
  const { root, directory, spec } = await fixture(t);
  const name = `${directory}/config.example.json`, seedFile = 'tools/project-mgmt/manifest.json';
  const seed = JSON.parse(await read(root, seedFile));
  seed.files = seed.files.filter(file => file.path !== name);
  await write(root, seedFile, JSON.stringify(seed));
  await write(root, name, '{ old project reference example, not active configuration }\n');
  const result = await installProject(root, spec);
  assert(result.preserved.includes(name));
  assert((await read(root, name)).includes('old project reference'));
  assert(!Object.hasOwn(JSON.parse(await read(root, '.datum/pm-integration.json')).files, name));
  assert.deepEqual((await installProject(root, spec)).changed, []);
});

for (const customized of [false, true]) {
test(`Update -> failed sync -> Update preserves ${customized ? 'customized' : 'owned'} examples, upload resume state and identities`, async t => {
  const { root, directory, spec, config } = await fixture(t);
  await installProject(root, spec);
  const name = `${directory}/config.example.json`;
  if (customized) {
    const example = JSON.parse(await read(root, name)); example.localNote = 'Keep this example';
    await write(root, name, JSON.stringify(example, null, '\t') + '\n');
  }
  await fs.mkdir(path.join(root, 'dist'));
  await write(root, 'dist/sample-0.1.0.zip', 'pending binary fixture');
  const { collectProject } = await import(pathToFileURL(path.resolve(__dirname, '../resources/pm/pm-collect.mjs')).href);
  await collectProject(root, path.join(root, directory));
  const queue = JSON.parse(await read(root, `${directory}/asset-queue.json`));
  queue.assets[0].upload = { id: 'upload-in-progress', receivedChunks: [0] };
  queue.assets[0].assetId = 'retained-asset'; queue.retryAfter = '2026-12-24T00:00:00Z';
  await write(root, `${directory}/asset-queue.json`, JSON.stringify(queue, null, 2) + '\n');
  await installProject(root, spec);
  const exampleBefore = await read(root, name), tasksBefore = await read(root, `${directory}/tasks.json`);
  const { runSyncCLI } = await import(pathToFileURL(path.resolve(__dirname, '../resources/pm/pm-sync.mjs')).href);
  const logs = [];
  assert.equal(await runSyncCLI(['--after-build', '--skip-assets'], { root, env: {},
    fetch: async () => new Response(JSON.stringify({ error: { message: 'Service temporarily unavailable' } }), { status: 503 }), log: line => logs.push(line) }), 0);
  assert(logs.some(line => line.includes('503')));
  const pendingBefore = await read(root, `${directory}/pending.json`);
  assert.equal(JSON.parse(pendingBefore).pending, true);
  const queueBefore = await read(root, `${directory}/asset-queue.json`);
  assert.equal(JSON.parse(queueBefore).assets[0].upload.id, 'upload-in-progress');
  const repeat = await installProject(root, spec);
  assert.deepEqual(repeat.changed, []); assert.equal(repeat.preserved.includes(name), customized);
  assert.equal(await read(root, name), exampleBefore);
  assert.equal(await read(root, `${directory}/tasks.json`), tasksBefore);
  assert.equal(await read(root, `${directory}/pending.json`), pendingBefore);
  assert.equal(await read(root, `${directory}/asset-queue.json`), queueBefore);
  const active = JSON.parse(await read(root, `${directory}/config.json`));
  for (const key of ['apiKey', 'projectId', 'externalProjectId']) assert.equal(active[key], config[key]);
});
}

test('actual edits to an integration client still stop Update before public files are changed', async t => {
  const { root, spec } = await fixture(t);
  await fs.appendFile(path.join(root, 'tools/integrations/pm-sync.mjs'), '\n// Project-specific behavior\n');
  const packageBefore = await read(root, 'package.json');
  await assert.rejects(installProject(root, spec), /locally edited integration file.*pm-sync.mjs/);
  assert.equal(await read(root, 'package.json'), packageBefore);
  assert((await read(root, 'tools/integrations/pm-sync.mjs')).includes('Project-specific behavior'));
});
