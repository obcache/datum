const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
const hash = value => createHash('sha256').update(value).digest('hex');
const runtime = () => import(pathToFileURL(path.resolve(__dirname, '../resources/pm/pm-sync.mjs')).href);
const key = 'private-upload-fixture-key';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWZkAAAAASUVORK5CYII=', 'base64');

async function fixture(t, { images = true, release = true } = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-pm-delivery-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, '.parallax'));
  await fs.mkdir(path.join(root, 'docs/planning'), { recursive: true });
  await fs.writeFile(path.join(root, 'docs/planning/To-do.md'), '# Work\n- [ ] A source task\n');
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'sample', version: '1.2.3' }));
  await fs.writeFile(path.join(root, '.parallax/config.json'), JSON.stringify({ schemaVersion: 1, apiUrl: 'https://pm.example.test/api/index.php?route=api-v1', apiKey: key, projectId: 'project-1', externalProjectId: 'datum:sample' }));
  if (images) { await fs.mkdir(path.join(root, 'assets/brand'), { recursive: true }); await fs.writeFile(path.join(root, 'assets/brand/logo.png'), png); }
  if (release) { await fs.mkdir(path.join(root, 'dist')); const bytes = Buffer.alloc(150000, 97); bytes.write('MZ'); await fs.writeFile(path.join(root, 'dist/sample-1.2.3-win64.exe'), bytes); }
  return root;
}

function portal() {
  const state = { project: { id: 'project-1', name: 'Sample', revision: 1 }, uploads: new Map(), assets: new Map(), media: new Map(), releases: new Map(), requests: [], chunks: [], loseChunk: false, loseFinish: false, loseMetadata: false };
  state.capabilities = { resources: ['project-sync', 'projects', 'project', 'tasks', 'uploads', 'upload-chunks', 'asset', 'project-media', 'releases', 'release'], scopes: ['projects.read', 'projects.write', 'tasks.read', 'tasks.write', 'assets.read', 'assets.write', 'releases.read', 'releases.write'], features: { atomicSync: true, projectUploads: true, binaryDryRun: false }, limits: { uploadChunkBytes: 65536, imageBytes: 8388608, installerBytes: 268435456, syncTasks: 50 }, uploadFormats: { image: ['png', 'jpg', 'jpeg', 'webp'], installer: ['exe', 'vsix', 'zip', '7z', 'rar', 'iso'] } };
  const response = (data, status = 200) => new Response(JSON.stringify(status === 200 ? { apiVersion: '1', data } : { apiVersion: '1', error: { message: data } }), { status });
  const missing = () => response('Not found', 404);
  state.fetch = async (url, options) => {
    const query = new URL(url).searchParams;
    const resource = query.get('resource');
    assert.equal(options.headers.Authorization, 'Bearer ' + key);
    assert.equal(options.redirect, 'error');
    const body = options.body && !Buffer.isBuffer(options.body) ? JSON.parse(options.body) : options.body;
    state.requests.push({ resource, method: options.method, body });
    if (options.method === 'POST') { assert(options.headers['Idempotency-Key']); assert(!Buffer.from(options.body).includes(Buffer.from(key))); }
    if (resource === 'capabilities') return response(state.capabilities);
    if (resource === 'project') return response(state.project);
    if (resource === 'tasks' || resource === 'projects') return response({ items: [], nextCursor: null });
    if (resource === 'project-sync') return response({ project: state.project, tasks: [] });
    if (resource === 'asset') return state.assets.has(query.get('id')) ? response(state.assets.get(query.get('id'))) : missing();
    if (resource === 'uploads' && options.method === 'GET') {
      const upload = [...state.uploads.values()].find(item => item.id === query.get('id') || item.externalId === query.get('externalId'));
      return upload ? response({ upload }) : missing();
    }
    if (resource === 'uploads' && body.action === 'start') {
      assert.equal(body.projectId, 'project-1'); assert.equal(body.dryRun, undefined);
      assert(![...state.uploads.values()].some(upload => upload.externalId === body.externalId), 'Duplicate start');
      const upload = { ...body, id: 'upload-' + (state.uploads.size + 1), state: 'active', totalChunks: Math.ceil(body.fileSize / body.chunkBytes), received: [], assetId: null };
      delete upload.action; state.uploads.set(upload.id, upload); return response({ upload });
    }
    if (resource === 'upload-chunks') {
      assert(Buffer.isBuffer(body)); assert.equal(options.headers['Content-Type'], 'application/octet-stream');
      assert.equal(options.headers['X-Chunk-SHA256'], hash(body));
      const upload = state.uploads.get(query.get('id')); const index = Number(query.get('index'));
      assert(upload); assert(index < upload.totalChunks); assert(body.length <= 65536);
      assert(!upload.received.some(part => part.index === index), 'Unnecessary chunk retransmission');
      upload.received.push({ index, sha256: hash(body) }); state.chunks.push({ id: upload.id, index, bytes: body });
      if (state.loseChunk && index === 1) { state.loseChunk = false; throw new Error('Lost chunk response'); }
      return response({ upload, index, sha256: hash(body) });
    }
    if (resource === 'uploads' && body.action === 'finish') {
      const upload = state.uploads.get(body.id);
      const bytes = Buffer.concat(state.chunks.filter(part => part.id === upload.id).sort((a, b) => a.index - b.index).map(part => part.bytes));
      assert.equal(bytes.length, upload.fileSize); assert.equal(hash(bytes), upload.expectedSha256);
      const asset = { id: 'asset-' + (state.assets.size + 1), projectId: 'project-1', kind: upload.purpose, sha256: hash(bytes), fileName: upload.fileName, fileSize: bytes.length, fileReady: true };
      state.assets.set(asset.id, asset); upload.state = 'complete'; upload.assetId = asset.id;
      if (state.loseFinish) { state.loseFinish = false; throw new Error('Lost finish response'); }
      return response({ upload, asset });
    }
    const records = resource === 'project-media' ? state.media : state.releases;
    if (['project-media', 'release'].includes(resource) && options.method === 'GET') {
      const record = [...records.values()].find(item => item.id === query.get('id') || item.externalId === query.get('externalId'));
      return record ? response(record) : missing();
    }
    if (['project-media', 'releases'].includes(resource) && options.method === 'POST') {
      assert.equal(body.expectedProjectRevision, state.project.revision);
      assert(!('listed' in body.fields)); assert(!('publishedOn' in body.fields));
      if (resource === 'project-media' && body.fields.role === 'artwork') {
        for (const [id, previous] of records) if (previous.fields.role === 'artwork' && id !== body.id) records.delete(id);
      }
      let record;
      if (body.action === 'create') {
        assert(![...records.values()].some(record => record.externalId === body.externalId), 'Duplicate metadata');
        record = { id: resource + '-' + (records.size + 1), projectId: 'project-1', revision: 1, externalId: body.externalId, fields: { ...body.fields, ...(resource === 'releases' ? { listed: false } : {}) } };
        records.set(record.id, record);
      } else { record = records.get(body.id); if (resource === 'releases') assert.equal(body.expectedRevision, record.revision); Object.assign(record.fields, body.fields); record.revision++; }
      state.project.revision++; record.projectRevision = state.project.revision;
      if (state.loseMetadata) { state.loseMetadata = false; throw new Error('Lost metadata response'); }
      return response({ project: state.project, [resource === 'project-media' ? 'media' : 'release']: record });
    }
    throw new Error('Unexpected API resource: ' + resource);
  };
  return state;
}

test('verified image/release delivery is automatic and repeated sync preserves canonical records and manual fields', async t => {
  const root = await fixture(t); const pm = portal(); const { syncProject } = await runtime();
  const cover = { id: 'manual-cover', projectId: 'project-1', fields: { role: 'artwork', assetId: 'manual-cover-file', alt: 'Keep the existing primary artwork' } };
  pm.media.set(cover.id, cover);
  const first = await syncProject({ root, fetch: pm.fetch });
  assert.equal(first.deliveredAssets, 2); assert.equal(first.queuedAssets, 0);
  assert.equal(pm.uploads.size, 2); assert.equal(pm.assets.size, 2); assert.equal(pm.media.size, 2); assert.equal(pm.releases.size, 1);
  assert.equal(pm.media.get(cover.id), cover);
  const media = [...pm.media.values()].find(item => item.externalId); assert.equal(media.fields.role, 'reference'); media.fields.alt = 'Human-curated artwork description';
  const release = [...pm.releases.values()][0]; release.fields.description = 'Human-curated release notes';
  const before = pm.requests.filter(request => request.method === 'POST' && request.resource !== 'project-sync').length;
  await syncProject({ root, fetch: pm.fetch });
  assert.equal(pm.requests.filter(request => request.method === 'POST' && request.resource !== 'project-sync').length, before);
  assert.equal(media.fields.alt, 'Human-curated artwork description'); assert.equal(release.fields.description, 'Human-curated release notes'); assert.equal(release.fields.listed, false);
  const queue = JSON.parse(await fs.readFile(path.join(root, '.parallax/asset-queue.json'), 'utf8'));
  assert(queue.assets.every(item => item.status === 'synced' && item.delivery.assetId && item.delivery.recordId));
  assert(!pm.requests.some(request => /publication|listing|messages/.test(request.resource)));
});

test('lost chunk/finish/metadata responses resume verified parts without duplicate files or records', async t => {
  for (const loss of ['loseChunk', 'loseFinish', 'loseMetadata']) {
    const root = await fixture(t, { images: false }); const pm = portal(); const { syncProject } = await runtime(); pm[loss] = true;
    await assert.rejects(syncProject({ root, fetch: pm.fetch, assetsOnly: true }), /Lost/);
    const result = await syncProject({ root, fetch: pm.fetch, assetsOnly: true });
    assert.equal(result.queuedAssets, 0); assert.equal(pm.uploads.size, 1); assert.equal(pm.assets.size, 1); assert.equal(pm.releases.size, 1);
    assert.equal(pm.chunks.length, 3); assert.equal(new Set(pm.chunks.map(part => part.index)).size, 3);
  }
});

test('dry runs send no binary or delivery mutation and assets-only retains an unrelated task conflict', async t => {
  const root = await fixture(t); const pm = portal(); const { syncProject } = await runtime();
  await fs.writeFile(path.join(root, '.parallax/pending.json'), JSON.stringify({ pending: true, tasksPending: true, error: 'Retained task conflict' }));
  await syncProject({ root, fetch: pm.fetch, assetsOnly: true, dryRun: true });
  assert(!pm.requests.some(request => request.method === 'POST'));
  await syncProject({ root, fetch: pm.fetch, assetsOnly: true });
  assert(!pm.requests.some(request => request.resource === 'project-sync'));
  const pending = JSON.parse(await fs.readFile(path.join(root, '.parallax/pending.json'), 'utf8'));
  assert.equal(pending.tasksPending, true); assert.equal(pending.error, 'Retained task conflict');
});

test('unsupported formats, size/scope limits and embedded credentials never send file bytes', async t => {
  const { syncProject } = await runtime();
  for (const mode of ['format', 'size', 'scope', 'secret']) {
    const root = await fixture(t, { release: false }); const pm = portal();
    if (mode === 'format') { await fs.rename(path.join(root, 'assets/brand/logo.png'), path.join(root, 'assets/brand/logo.svg')); }
    if (mode === 'size') pm.capabilities.limits.imageBytes = 1;
    if (mode === 'scope') pm.capabilities.scopes = ['projects.read'];
    if (mode === 'secret') await fs.appendFile(path.join(root, 'assets/brand/logo.png'), key);
    if (mode === 'format') assert.equal((await syncProject({ root, fetch: pm.fetch, assetsOnly: true })).queuedAssets, 1);
    else await assert.rejects(syncProject({ root, fetch: pm.fetch, assetsOnly: true }));
    assert.equal(pm.uploads.size, 0); assert.equal(pm.chunks.length, 0);
  }
});

test('changed artwork updates only managed changed fields and competing edits remain pending', async t => {
  const root = await fixture(t, { release: false }); const pm = portal(); const { syncProject } = await runtime();
  await syncProject({ root, fetch: pm.fetch, assetsOnly: true });
  const media = [...pm.media.values()][0]; media.fields.alt = 'Keep this manual caption'; media.fields.role = 'artwork';
  await fs.appendFile(path.join(root, 'assets/brand/logo.png'), 'first change');
  await syncProject({ root, fetch: pm.fetch, assetsOnly: true });
  assert.equal(pm.media.size, 1); assert.equal(pm.assets.size, 2); assert.equal(media.fields.alt, 'Keep this manual caption');
  assert.equal(media.fields.role, 'artwork');
  media.fields.assetId = 'manually-selected-asset';
  await fs.appendFile(path.join(root, 'assets/brand/logo.png'), 'second change');
  await assert.rejects(syncProject({ root, fetch: pm.fetch, assetsOnly: true }), /changed in the portal/);
  assert.equal(media.fields.assetId, 'manually-selected-asset');
});

test('credential namespace changes stop task writes while authorized delivery still proceeds', async t => {
  const root = await fixture(t, { release: false }); const pm = portal(); const { syncProject } = await runtime();
  await fs.writeFile(path.join(root, '.parallax/state.json'), JSON.stringify({ adopted: true, lastSuccess: '2026-12-14T00:00:00Z', credentialFingerprint: 'old-credential-namespace' }));
  await assert.rejects(syncProject({ root, fetch: pm.fetch }), /credentials changed/);
  assert(!pm.requests.some(request => request.resource === 'project-sync')); assert.equal(pm.media.size, 1);
});

test('changed files and symlinked asset paths are rejected before starting an upload', async t => {
  const { syncProject } = await runtime();
  for (const mode of ['changed', 'symlink']) {
    const root = await fixture(t, { release: false }); const pm = portal();
    if (mode === 'symlink') {
      await fs.rename(path.join(root, 'assets/brand'), path.join(root, 'assets/original'));
      await fs.symlink(path.join(root, 'assets/original'), path.join(root, 'assets/brand'), 'junction');
    } else {
      const original = pm.fetch;
      pm.fetch = async (url, options) => {
        if (new URL(url).searchParams.get('resource') === 'capabilities') await fs.appendFile(path.join(root, 'assets/brand/logo.png'), 'changed after collection');
        return original(url, options);
      };
    }
    await assert.rejects(syncProject({ root, fetch: pm.fetch, assetsOnly: true }), /changed|symbolic/);
    assert.equal(pm.uploads.size, 0); assert.equal(pm.chunks.length, 0);
  }
});

test('an upload authorization/rate failure stops the remaining binary attempts and retains pending items', async t => {
  const root = await fixture(t); const pm = portal(); const { syncProject } = await runtime();
  const original = pm.fetch; let starts = 0;
  pm.fetch = async (url, options) => {
    if (new URL(url).searchParams.get('resource') === 'uploads' && options.method === 'POST') {
      starts++; return new Response(JSON.stringify({ apiVersion: '1', error: { message: 'Rate limited' } }), { status: 429, headers: { 'Retry-After': '60' } });
    }
    return original(url, options);
  };
  await assert.rejects(syncProject({ root, fetch: pm.fetch, assetsOnly: true }), /429/);
  assert.equal(starts, 1); assert.equal(pm.chunks.length, 0);
  const queue = JSON.parse(await fs.readFile(path.join(root, '.parallax/asset-queue.json'), 'utf8'));
  assert(queue.assets.every(item => item.status === 'pending'));
  assert(Date.parse(queue.retryAfter) > Date.now());
  await assert.rejects(syncProject({ root, fetch: pm.fetch, assetsOnly: true }), /retry after/);
  assert.equal(starts, 1, 'No upload mutation during the Retry-After interval');
});
