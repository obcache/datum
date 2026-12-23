import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { canonicalJSON } from './parallax-sync.mjs';
import { sha, writeJSON } from './pm-collect.mjs';

const equal = (left, right) => canonicalJSON(left ?? null) === canonicalJSON(right ?? null);
export const pendingAssets = queue => queue.assets.filter(item => item.status !== 'synced').length;

async function openAsset(root, item, secrets) {
  const relative = path.relative(root, path.resolve(root, item.path));
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Asset path escapes the project.');
  let current = root;
  for (const component of relative.split(path.sep)) {
    current = path.join(current, component);
    if ((await fs.lstat(current)).isSymbolicLink()) throw new Error('Asset upload paths cannot contain symbolic links.');
  }
  const handle = await fs.open(current, 'r');
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size !== item.bytes) throw new Error('Asset changed after collection; rebuild or collect again.');
    const digest = createHash('sha256');
    let tail = Buffer.alloc(0);
    const needles = secrets.filter(Boolean).map(secret => Buffer.from(secret));
    const tailLength = Math.max(0, ...needles.map(needle => needle.length - 1));
    for await (const chunk of handle.createReadStream({ autoClose: false, start: 0 })) {
      digest.update(chunk);
      const inspected = Buffer.concat([tail, chunk]);
      if (needles.some(needle => inspected.includes(needle))) throw new Error('A credential appears in an asset; remove it before uploading.');
      tail = tailLength ? inspected.subarray(-tailLength) : Buffer.alloc(0);
    }
    if (digest.digest('hex') !== item.sha256) throw new Error('Asset checksum changed after collection; collect again.');
    return { handle, stat };
  } catch (error) { await handle.close(); throw error; }
}

function validateUpload(upload, item, projectId, purpose, externalId, chunkLimit) {
  if (!upload?.id || upload.projectId !== projectId || upload.externalId !== externalId || upload.purpose !== purpose ||
      upload.fileName !== path.basename(item.path) || upload.fileSize !== item.bytes || upload.expectedSha256 !== item.sha256 ||
      !Number.isInteger(upload.chunkBytes) || upload.chunkBytes < 65536 || upload.chunkBytes > chunkLimit ||
      upload.totalChunks !== Math.ceil(item.bytes / upload.chunkBytes) || upload.totalChunks > 4096 ||
      !Array.isArray(upload.received) || !['active', 'complete'].includes(upload.state)) {
    throw new Error('Upload session does not match this project and exact file; review it before retrying.');
  }
}

function validateAsset(asset, item, projectId, purpose) {
  if (!asset?.id || asset.projectId !== projectId || asset.kind !== purpose || asset.sha256 !== item.sha256 ||
      asset.fileSize !== item.bytes || !asset.fileReady) throw new Error('Uploaded asset verification did not match the local file.');
}

export async function deliverAssets({ root, directory, queue, projectId, projectName, capabilities, call, commit, dryRun = false, secrets = [], redact = String }) {
  const warnings = new Set();
  let deliveredAssets = 0;
  const save = () => writeJSON(path.join(directory, 'asset-queue.json'), queue, true);
  if (Date.parse(queue.retryAfter) > Date.now()) return { deliveredAssets: 0, queuedAssets: pendingAssets(queue), warnings: [`Delivery rate limited; retry after ${queue.retryAfter}.`] };
  delete queue.retryAfter;
  const supported = ['uploads', 'upload-chunks', 'asset', 'project-media', 'releases', 'release'].every(name => capabilities.resources?.includes(name)) && capabilities.features?.projectUploads;
  const source = (identity, collectedCommit) => ({ runId: `delivery-${sha(identity).slice(0, 40)}`, ...(collectedCommit ? { commit: collectedCommit } : {}) });
  async function read(resource, parameters) {
    try { return await call(resource, 'GET', undefined, parameters); }
    catch (error) { if (error.status === 404) return undefined; throw error; }
  }
  for (const item of queue.assets) {
    const purpose = item.kind === 'release' ? 'installer' : 'image';
    const required = ['assets.read', 'assets.write', ...(purpose === 'installer' ? ['releases.read', 'releases.write'] : [])];
    const formats = capabilities.uploadFormats?.[purpose] || (purpose === 'image' ? ['png', 'jpg', 'jpeg', 'webp'] : ['exe', 'vsix', 'zip', '7z', 'rar', 'iso']);
    const extension = path.extname(item.path).slice(1).toLowerCase();
    const limit = purpose === 'image' ? Math.min(8388608, capabilities.limits?.imageBytes || 8388608) : Math.min(268435456, capabilities.limits?.installerBytes || 268435456);
    if (item.missing) { if (item.status !== 'synced') item.reason = 'Local file is missing; remote records are retained.'; continue; }
    if (item.status === 'synced' && item.delivery?.projectId === projectId && item.delivery.contentSha256 === item.sha256 && item.delivery.recordId && item.delivery.assetId) continue;
    if (!supported) { item.reason = 'The portal does not advertise the required upload/release contract.'; continue; }
    if (!required.every(scope => capabilities.scopes?.includes(scope))) { item.reason = `Missing upload permissions: ${required.filter(scope => !capabilities.scopes?.includes(scope)).join(', ')}.`; warnings.add(item.reason); continue; }
    if (!formats.includes(extension)) { item.reason = `Unsupported ${purpose} format .${extension}; original file retained without conversion.`; continue; }
    if (!Number.isSafeInteger(item.bytes) || item.bytes < 1 || item.bytes > limit) { item.reason = `File exceeds the advertised ${purpose} size limit, or is empty.`; warnings.add(item.reason); continue; }
    if (dryRun) { if (item.status !== 'synced') item.reason = 'Dry run: no binary upload or delivery mutation was sent.'; continue; }
    let opened;
    try {
      opened = await openAsset(root, item, secrets);
      const uploadExternalId = `file:${sha(canonicalJSON({ projectId, path: item.path, hash: item.sha256 }))}`;
      const metadataExternalId = `${purpose === 'image' ? 'reference' : 'release'}:${sha(canonicalJSON({ projectId, path: item.path, ...(purpose === 'installer' ? { version: item.version } : {}) }))}`;
      const chunkLimit = Math.min(4194304, capabilities.limits?.uploadChunkBytes || 1048576);
      if (!Number.isInteger(chunkLimit) || chunkLimit < 65536) throw new Error('Portal upload chunk limit is invalid.');
      if (item.delivery?.projectId && item.delivery.projectId !== projectId) throw new Error('Queued delivery belongs to a different project; review its canonical IDs.');
      const delivery = item.delivery ||= { projectId };
      const collectedCommit = item.sourceCommit || commit;
      let asset;
      if (delivery.uploadExternalId === uploadExternalId && delivery.assetId) {
        asset = await read('asset', { projectId, id: delivery.assetId });
        if (!asset) throw new Error('A previously uploaded asset is no longer available; review the portal record.');
        validateAsset(asset, item, projectId, purpose);
      } else {
        const existing = await read('uploads', { externalId: uploadExternalId });
        let upload = existing?.upload;
        if (!upload) upload = (await call('uploads', 'POST', { action: 'start', projectId, externalId: uploadExternalId, purpose,
          fileName: path.basename(item.path), fileSize: item.bytes, expectedSha256: item.sha256, chunkBytes: chunkLimit, source: source(uploadExternalId, collectedCommit) })).upload;
        validateUpload(upload, item, projectId, purpose, uploadExternalId, chunkLimit);
        delivery.uploadExternalId = uploadExternalId; delivery.uploadId = upload.id;
        delete delivery.assetId;
        await save();
        if (upload.state === 'active') {
          const received = new Map();
          for (const part of upload.received) {
            if (!Number.isInteger(part.index) || part.index < 0 || part.index >= upload.totalChunks || !/^[a-f0-9]{64}$/.test(part.sha256) || received.has(part.index)) throw new Error('Invalid received-chunk manifest from the portal.');
            received.set(part.index, part.sha256);
          }
          for (let index = 0; index < upload.totalChunks; index++) {
            const current = await opened.handle.stat();
            if (current.size !== opened.stat.size || current.mtimeMs !== opened.stat.mtimeMs) throw new Error('Asset changed during upload; unfinished bytes remain pending.');
            const length = Math.min(upload.chunkBytes, item.bytes - index * upload.chunkBytes);
            const bytes = Buffer.alloc(length);
            const part = await opened.handle.read(bytes, 0, length, index * upload.chunkBytes);
            if (part.bytesRead !== length) throw new Error('Asset became unreadable during upload.');
            const checksum = sha(bytes);
            if (received.has(index)) {
              if (received.get(index) !== checksum) throw new Error('A received upload chunk has a different checksum.');
              continue;
            }
            await call('upload-chunks', 'POST', bytes, { id: upload.id, index }, { 'X-Chunk-SHA256': checksum });
          }
          const result = await call('uploads', 'POST', { action: 'finish', id: upload.id, source: source(uploadExternalId, collectedCommit) });
          upload = result.upload;
          validateUpload(upload, item, projectId, purpose, uploadExternalId, chunkLimit);
          if (upload.state !== 'complete') throw new Error('Upload did not finish registration.');
          asset = result.asset;
        }
        asset ||= await read('asset', { projectId, id: upload.assetId });
        validateAsset(asset, item, projectId, purpose);
        delivery.assetId = asset.id;
        await save();
      }
      const resource = purpose === 'image' ? 'project-media' : 'releases';
      const single = purpose === 'image' ? 'project-media' : 'release';
      let record = await read(single, { projectId, ...(delivery.recordId ? { id: delivery.recordId } : { externalId: metadataExternalId }) });
      if (delivery.recordId && !record) throw new Error('A previously synchronized delivery record is missing; review it before recreating.');
      if (record && (record.projectId !== projectId || !record.id || !record.fields)) throw new Error('Delivery metadata does not match the configured project.');
      // Parallax's artwork role replaces its single primary cover. Automated
      // inventory is additive; only an explicit portal action chooses a cover.
      const fields = purpose === 'image' ? { assetId: asset.id, role: item.kind === 'screenshot' ? 'screenshot' : 'reference', alt: `${projectName}: ${path.basename(item.path)}`.slice(0, 200) } : {
        appName: projectName.slice(0, 150), version: item.version, fileName: path.basename(item.path), installerAssetId: asset.id,
        description: `Build artifact: ${item.path}\nSHA-256: ${item.sha256}${collectedCommit ? '\nRepository commit at collection: ' + collectedCommit : ''}`
      };
      const patch = {};
      if (record) {
        for (const [key, value] of Object.entries(fields)) {
          const baseline = delivery.recordFields;
          if (purpose === 'image' && key === 'role') continue; // Existing cover/gallery placement belongs to the portal.
          if (baseline && equal(value, baseline[key])) continue; // Preserve portal-only edits.
          if (equal(value, record.fields[key])) continue;
          if (!baseline || !equal(record.fields[key], baseline[key])) throw new Error(`Delivery field ${key} changed in the portal; review the conflict before updating it.`);
          patch[key] = value;
        }
      }
      if (!record || Object.keys(patch).length) {
        const project = await call('project', 'GET', undefined, { id: projectId });
        if (project.id !== projectId || !Number.isInteger(project.revision) || project.revision < 1) throw new Error('Invalid project revision for delivery.');
        const result = await call(resource, 'POST', { action: record ? 'update' : 'create', ...(record ? { id: record.id } : { projectId, externalId: metadataExternalId }),
          expectedProjectRevision: project.revision, ...(record && purpose === 'installer' ? { expectedRevision: record.revision } : {}), fields: record ? patch : fields, source: source(metadataExternalId, collectedCommit) });
        record = purpose === 'image' ? result.media : result.release;
        if (!record?.id || record.projectId !== projectId) throw new Error('Portal did not return a canonical delivery record.');
      }
      delivery.recordId = record.id; delivery.recordFields = fields; delivery.recordType = purpose === 'image' ? 'media' : 'release';
      delivery.recordRevision = record.revision; delivery.lastSuccess = new Date().toISOString();
      delivery.contentSha256 = item.sha256;
      item.status = 'synced'; delete item.reason; delete item.lastError;
      deliveredAssets++;
      await save();
    } catch (error) {
      item.status = 'pending'; item.reason = 'Upload/metadata synchronization failed; retained for retry.';
      item.lastError = redact(error.message || error); warnings.add(item.lastError);
      if (error.status === 429) queue.retryAfter = new Date(Date.now() + (error.retryAfterMs || 60000)).toISOString();
      await save();
      if ([401, 403, 429].includes(error.status)) break;
    } finally { if (opened) await opened.handle.close(); }
  }
  await save();
  return { deliveredAssets, queuedAssets: pendingAssets(queue), warnings: [...warnings] };
}
