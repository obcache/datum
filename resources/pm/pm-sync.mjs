import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { prepareSyncRequest, redactSecrets } from './parallax-sync.mjs';
import { collectProject, readJSON, writeJSON, sha } from './pm-collect.mjs';
import { deliverAssets } from './pm-deliver.mjs';
import { canonicalAPIURL, createAPI, discoverProject, listRecords, normalizeName } from './pm-connection.mjs';

export const apiURL = canonicalAPIURL;
function localPath(root, relative) {
  const result = path.resolve(root, relative);
  const rel = path.relative(root, result);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('PM files must remain inside the project root.');
  return result;
}
async function safeDirectory(root, directory, create = true) {
  const relative = path.relative(root, directory);
  let current = root;
  for (const part of relative.split(path.sep)) {
    current = path.join(current, part);
    try { if ((await fs.lstat(current)).isSymbolicLink()) throw new Error('PM configuration directories cannot be symbolic links.'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  if (create) await fs.mkdir(directory, { recursive: true });
}

async function projectNames(root) {
  const pkg = await readJSON(path.join(root, 'package.json'), {});
  const seed = await readJSON(path.join(root, 'tools/project-mgmt/manifest.json'), {});
  return [...new Set([pkg.displayName, pkg.name, seed.project?.displayName, seed.project?.name, path.basename(root)].filter(value => typeof value === 'string' && value.trim()))];
}
const contextStart = '<!-- datum-pm-context -->';
const contextEnd = '<!-- /datum-pm-context -->';
function contextBody(prefix, suffix, source) {
  const budget = 50000 - prefix.length - suffix.length - contextEnd.length - 2;
  if (budget < 1000) throw new Error('The manual portal description leaves too little room for managed context. Shorten it before updating; its text was preserved.');
  return prefix + source.slice(0, budget) + '\n' + contextEnd + suffix;
}
function projectContext(portal, source) {
  const start = portal.indexOf(contextStart), end = start < 0 ? -1 : portal.indexOf(contextEnd, start);
  const prefix = (start < 0 ? portal.trimEnd() + (portal ? '\n\n' : '') : portal.slice(0, start)) + contextStart + '\n';
  const suffix = end < 0 ? '' : portal.slice(end + contextEnd.length);
  return { prefix, suffix, body: contextBody(prefix, suffix, source) };
}

export async function inspectProject(options = {}) {
  const root = path.resolve(options.root || process.cwd());
  const metadata = await readJSON(path.join(root, '.datum/pm-integration.json'), {});
  if (metadata.provider === 'none' && !options.config) return { provider: 'none', skipped: true, reason: 'PM Integration is None.' };
  if (metadata.provider === 'custom' && !options.config) throw new Error('Custom connection inspection belongs to its adapter contract; no Parallax request was sent.');
  const relative = options.config || metadata.configPath || '.parallax/config.json';
  const file = localPath(root, relative);
  await safeDirectory(root, path.dirname(file), false);
  try { if ((await fs.lstat(file)).isSymbolicLink()) throw new Error('The private PM config cannot be a symbolic link.'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const config = await readJSON(file, {});
  const prior = await readJSON(path.join(path.dirname(file), 'state.json'), {});
  if (!config.projectId && typeof prior.projectId === 'string') config.projectId = prior.projectId;
  const token = (options.env || process.env)[config.tokenEnv || 'PARALLAX_API_TOKEN'] || config.apiKey;
  if (!config.apiUrl || !token) throw new Error('The saved Parallax URL or credential is missing.');
  const secrets = [token, config.apiKey].filter(Boolean);
  try {
    const apiUrl = canonicalAPIURL(config.apiUrl);
    const call = createAPI({ apiUrl, token, secrets, request: options.fetch || globalThis.fetch, timeoutMs: options.timeoutMs });
    const capabilities = await call('capabilities');
    const result = await discoverProject({ config, names: await projectNames(root), call, recover: true, inspect: true, previouslyLinked: !!prior.lastSuccess, pageSize: capabilities.limits?.pageSize || 100 });
    const summary = project => project ? { id: project.id, name: project.name, revision: project.revision } : undefined;
    const output = { apiUrl, configuredProjectId: config.projectId, project: summary(result.project), matchedBy: result.matchedBy,
      unavailableId: !!result.unavailableId, projects: result.projects.map(summary), matches: result.matches.map(summary), canCreate: !!capabilities.scopes?.includes('projects.create') };
    if (secrets.some(secret => JSON.stringify(output).includes(secret))) throw new Error('The API returned credential-bearing identity data.');
    return output;
  } catch (error) { throw new Error(redactSecrets(error.message || error, secrets)); }
}

export async function syncProject(options = {}) {
  const root = path.resolve(options.root || process.cwd());
  const installation = await readJSON(path.join(root, '.datum/pm-integration.json'), {});
  if (installation.provider === 'none') return { skipped: true, reason: 'PM Integration is None.' };
  let relative = options.config || installation.configPath;
  if (!relative) {
    relative = await fs.access(path.join(root, '.parallax/config.json')).then(() => '.parallax/config.json', () => '.pm/config.json');
  }
  const configFile = localPath(root, relative);
  const directory = path.dirname(configFile);
  await safeDirectory(root, directory);
  try { if ((await fs.lstat(configFile)).isSymbolicLink()) throw new Error('The private PM config cannot be a symbolic link.'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  let config = await readJSON(configFile, null);
  if (!config) return { skipped: true, reason: 'PM integration is not configured.' };
  const customProvider = installation.provider === 'custom' || relative.replaceAll('\\', '/').startsWith('.pm/');
  const token = (options.env || process.env)[config.tokenEnv || (customProvider ? 'PM_API_TOKEN' : 'PARALLAX_API_TOKEN')] || config.apiKey || '';
  const secrets = [token, config.apiKey].filter(value => typeof value === 'string' && value.length);
  const request = options.fetch || globalThis.fetch;
  let locked = false;
  const lock = path.join(directory, 'sync.lock');
  let collected;
  let deliveryContext, deliveryResult, deliveryAttempted = false;
  const redact = value => redactSecrets(value, secrets);
  async function pending(error) {
    const old = await readJSON(path.join(directory, 'pending.json'), {});
    await writeJSON(path.join(directory, 'pending.json'), { schemaVersion: 1, pending: true, tasksPending: options.assetsOnly ? !!(old.tasksPending ?? old.pending) : true,
      deliveryPending: !!deliveryResult?.queuedAssets, updatedAt: new Date().toISOString(), error: redact(error.message || error), taskCount: collected?.manifest.tasks.length || 0, assetCount: collected?.assets.assets.length || 0 }, true);
  }
  async function runDelivery() { deliveryAttempted = true; deliveryResult = await deliveryContext(); return deliveryResult; }
  try {
    try { await fs.writeFile(lock, JSON.stringify({ pid: process.pid, createdAt: new Date().toISOString() }), { flag: 'wx', mode: 0o600 }); locked = true; }
    catch (error) { if (error.code === 'EEXIST') throw new Error('Another PM sync is running. If a previous process crashed, review and remove the project-local sync.lock before retrying.'); throw error; }
    collected = await collectProject(root, directory);
    if (options.collectOnly) return { collected: true, tasks: collected.manifest.tasks.length, queuedAssets: collected.assets.assets.length };
    if (customProvider) {
      if (options.assetsOnly) throw new Error('Custom delivery belongs to the supplied adapter; use pm:sync.');
      if (!config.apiUrl || !token) throw new Error('Configure the Custom API URL and local API key before syncing.');
      const endpoint = new URL(config.apiUrl);
      if (endpoint.username || endpoint.password || endpoint.hash || [...endpoint.searchParams.keys()].some(key => /token|key|password|secret|authorization/i.test(key)) || (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)))) throw new Error('Custom PM integration requires a credential-free HTTPS URL (or loopback HTTP).');
      const adapterPath = path.join(root, 'tools/integrations/pm-custom.mjs');
      const adapter = await import(pathToFileURL(adapterPath).href);
      const result = await adapter.sync({ config: { ...config, apiKey: token }, manifest: collected.manifest, assets: collected.assets, dryRun: !!options.dryRun });
      if (!result?.projectId) throw new Error('The Custom adapter must return a canonical projectId after successful synchronization.');
      if (secrets.some(secret => String(result.projectId).includes(secret))) throw new Error('The Custom adapter returned a credential instead of a project ID.');
      if (!options.dryRun) { config.projectId = result.projectId; await writeJSON(configFile, config, true); await writeJSON(path.join(directory, 'pending.json'), { schemaVersion: 1, pending: false, projectId: config.projectId, queuedAssets: collected.assets.assets.length }, true); }
      return { ...result, queuedAssets: collected.assets.assets.length };
    }
    if (!config.apiUrl) throw new Error('Configure the Parallax API URL in the private project config.');
    config.apiUrl = apiURL(config.apiUrl);
    const priorState = await readJSON(path.join(directory, 'state.json'), {});
    if (!config.projectId && typeof priorState.projectId === 'string') config.projectId = priorState.projectId;
    config.externalProjectId ||= `datum:${randomUUID()}`;
    // Persist identity before any request so lost responses and retries use the
    // same external project ID, even on the very first registration.
    await writeJSON(configFile, config, true);
    if (!token || /[\r\n]/.test(token)) throw new Error('Configure the local apiKey or token environment variable before syncing.');
    const publicConfig = () => ({ schemaVersion: 1, apiUrl: config.apiUrl, ...(config.projectId ? { projectId: config.projectId } : { externalProjectId: config.externalProjectId }), tokenEnv: config.tokenEnv || 'PARALLAX_API_TOKEN' });
    const call = createAPI({ apiUrl: config.apiUrl, token, secrets, request, timeoutMs: options.timeoutMs });
    const capabilities = await call('capabilities');
    if (!options.assetsOnly && (!capabilities.resources?.includes('project-sync') || !capabilities.features?.atomicSync)) throw new Error('The server does not advertise atomic project/task sync.');
    if (options.assetsOnly && !config.projectId) throw new Error('Asset-only delivery requires a configured canonical projectId.');
    const pageSize = Math.min(100, capabilities.limits?.pageSize || 100);
    const list = (resource, params) => listRecords(call, resource, params, pageSize);
    const names = await projectNames(root);
    const discovery = await discoverProject({ config, names, call, pageSize, recover: !!options.adopt, previouslyLinked: !!priorState.lastSuccess });
    let project = discovery.project;
    const resolvedByExternal = discovery.matchedBy === 'externalId';
    if (!project && capabilities.scopes && !capabilities.scopes.includes('projects.create')) throw new Error('No accessible Parallax project matches this repository. Select its existing project in the integration access list; registration requires projects.create. No project was created.');
    if (project?.id && !options.dryRun) { config.projectId = project.id; await writeJSON(configFile, config, true); }
    const deliveryName = collected.manifest.project.fields.name;
    deliveryContext = () => deliverAssets({ root, directory, queue: collected.assets, projectId: config.projectId || project?.id,
      projectName: deliveryName, capabilities, call, commit: collected.commit, dryRun: !!options.dryRun, secrets, redact });
    if (options.assetsOnly) {
      const result = await runDelivery();
      if (result.warnings.length) throw new Error('Delivery pending: ' + result.warnings.join('; '));
      if (!options.dryRun) {
        const old = await readJSON(path.join(directory, 'pending.json'), {});
        const tasksPending = !!(old.tasksPending ?? old.pending);
        await writeJSON(path.join(directory, 'pending.json'), { ...old, schemaVersion: 1, pending: tasksPending, tasksPending, deliveryPending: result.queuedAssets > 0, projectId: config.projectId, queuedAssets: result.queuedAssets }, true);
      }
      return { projectId: config.projectId, tasks: 0, ...result, dryRun: !!options.dryRun };
    }
    const stateFile = path.join(directory, 'state.json');
    const state = await readJSON(stateFile, { schemaVersion: 1, adopted: false });
    const credentialFingerprint = sha('datum-credential-binding-v1:' + token);
    const credentialChanged = !!state.lastSuccess && state.credentialFingerprint !== credentialFingerprint;
    if (credentialChanged && !options.adopt) throw new Error('PM credentials changed or binding predates credential tracking. Review existing task bindings with Datum: Update Current Project or pm:sync --reconcile before task writes. Asset delivery remains independent.');
    if (resolvedByExternal || project?.externalId === config.externalProjectId) state.adopted = true;
    const manifest = collected.manifest;
    const sourceById = new Map(manifest.tasks.map(task => [task.externalId, task]));
    const ordered = [], visiting = new Set(), visited = new Set();
    function visit(task) {
      if (visited.has(task.externalId)) return;
      if (visiting.has(task.externalId)) throw new Error('Source task parent links contain a cycle.');
      visiting.add(task.externalId);
      for (const parent of task.parentExternalIds || []) if (sourceById.has(parent)) visit(sourceById.get(parent));
      visiting.delete(task.externalId); visited.add(task.externalId); ordered.push(task);
    }
    manifest.tasks.forEach(visit); manifest.tasks = ordered;
    if (project?.id && config.projectId !== project.id) config = { ...config, projectId: project.id };
    if (!project && manifest.project) { state.projectPrefix = contextStart + '\n'; state.projectSuffix = ''; }
    if (project?.id && (options.adopt || !state.adopted || credentialChanged)) {
      if (options.adopt) {
        // Initial Create/Add/Upgrade is explicit baseline adoption. Subsequent unattended
        // builds never refresh revisions to bypass a manual/source conflict.
        manifest.project.expectedRevision = project.revision;
        const context = projectContext(project.body || '', manifest.project.fields.body);
        state.projectPrefix = context.prefix; state.projectSuffix = context.suffix;
        state.projectName = project.name;
        manifest.project.fields.name = project.name;
        manifest.project.fields.body = context.body;
        if (!options.dryRun) await writeJSON(path.join(directory, 'reconciliation.json'), { schemaVersion: 1, capturedAt: new Date().toISOString(), projectId: project.id, projectBefore: project }, true);
        const existingTasks = await list('tasks', { projectId: project.id });
        for (const task of manifest.tasks) {
          const candidates = existingTasks.filter(other => other.externalId === task.externalId || (!other.externalId && normalizeName(other.fields?.title) === normalizeName(task.fields.title)));
          if (candidates.length > 1) throw new Error('Multiple existing tasks match a source task; bind its canonical id/expectedRevision in tasks.json explicitly.');
          if (candidates[0] && candidates[0].externalId !== task.externalId) { task.id = candidates[0].id; task.expectedRevision = candidates[0].revision; }
        }
      } else {
        // Bind safely but do not overwrite an existing project brief before an
        // explicit Add/Upgrade reconciliation establishes its baseline.
        delete manifest.project;
      }
    } else if (state.projectPrefix && manifest.project) manifest.project.fields.body = contextBody(state.projectPrefix, state.projectSuffix || '', manifest.project.fields.body);
    if (state.projectName && manifest.project) manifest.project.fields.name = state.projectName;
    const maximum = Math.max(1, Math.min(50, capabilities.limits?.syncTasks || 50));
    const requestBytes = Math.min(1024 * 1024, capabilities.limits?.requestBytes || 1024 * 1024);
    const batches = [];
    let batch = [];
    for (const task of manifest.tasks) {
      const trial = { schemaVersion: 1, ...(batches.length === 0 && manifest.project ? { project: manifest.project } : {}), tasks: [...batch, task] };
      let fits = batch.length < maximum;
      try { fits &&= Buffer.byteLength(prepareSyncRequest(publicConfig(), trial, { commit: collected.commit, dryRun: options.dryRun }).serialized) <= requestBytes; } catch { fits = false; }
      if (!fits && batch.length) { batches.push(batch); batch = []; }
      batch.push(task);
    }
    if (batch.length || batches.length === 0) batches.push(batch);
    // Validate all source batches before applying the first one. Remote atomicity
    // is per batch; successful earlier batches remain safe to retry after transport failure.
    batches.forEach((tasks, index) => prepareSyncRequest(publicConfig(), { schemaVersion: 1, ...(index === 0 && manifest.project ? { project: manifest.project } : {}), tasks }, { commit: collected.commit, dryRun: options.dryRun }));
    let count = 0;
    for (let index = 0; index < batches.length; index++) {
      const source = { schemaVersion: 1, ...(index === 0 && manifest.project ? { project: manifest.project } : {}), tasks: batches[index] };
      const prepared = prepareSyncRequest(publicConfig(), source, { commit: collected.commit, dryRun: options.dryRun });
      if (Buffer.byteLength(prepared.serialized) > requestBytes) throw new Error('A PM sync batch exceeds the server request-size limit.');
      const result = await call('project-sync', 'POST', prepared.body);
      if (!result.project?.id) throw new Error('Parallax sync did not return a canonical project ID.');
      if (secrets.some(secret => String(result.project.id).includes(secret))) throw new Error('Parallax returned a credential instead of a project ID.');
      if (!options.dryRun) {
        config.projectId = result.project.id;
        await writeJSON(configFile, config, true);
        if (!project) { state.adopted = true; state.projectId = config.projectId; await writeJSON(stateFile, state, true); }
      }
      count += batches[index].length;
    }
    if (!options.dryRun) {
      state.adopted = !project || state.adopted || !!options.adopt;
      state.projectId = config.projectId; state.lastSuccess = new Date().toISOString();
      await writeJSON(stateFile, state, true);
      const sourceTasks = await readJSON(path.join(directory, 'tasks.json'), { schemaVersion: 1, tasks: [] });
      for (const task of sourceTasks.tasks) { delete task.id; delete task.expectedRevision; }
      if (sourceTasks.project) delete sourceTasks.project.expectedRevision;
      await writeJSON(path.join(directory, 'tasks.json'), sourceTasks);
      state.credentialFingerprint = credentialFingerprint;
      await writeJSON(stateFile, state, true);
    }
    const delivery = options.skipAssets ? { deliveredAssets: 0, queuedAssets: collected.assets.assets.filter(item => item.status !== 'synced').length, warnings: [] } : await runDelivery();
    if (delivery.warnings.length) throw new Error('Project/tasks synchronized; delivery pending: ' + delivery.warnings.join('; '));
    if (!options.dryRun) await writeJSON(path.join(directory, 'pending.json'), { schemaVersion: 1, pending: false, tasksPending: false, deliveryPending: delivery.queuedAssets > 0, projectId: config.projectId, queuedAssets: delivery.queuedAssets }, true);
    return { projectId: config.projectId || project?.id, tasks: count, ...delivery, dryRun: !!options.dryRun };
  } catch (error) {
    if (locked && deliveryContext && !deliveryAttempted && config.projectId && !options.dryRun && !options.skipAssets) {
      try { const result = await runDelivery(); error.message += ` Delivery: ${result.deliveredAssets} synchronized; ${result.queuedAssets} queued.${result.warnings.length ? ' ' + result.warnings.join('; ') : ''}`; }
      catch (deliveryError) { error.message += ' Delivery also pending: ' + redact(deliveryError.message); }
    }
    if (locked) await pending(error);
    throw new Error(redact(error.message || error));
  } finally { if (locked) await fs.rm(lock, { force: true }); }
}

export async function runSyncCLI(args = process.argv.slice(2), options = {}) {
  const afterBuild = args.includes('--after-build');
  const log = options.log || (value => process.stdout.write(value + '\n'));
  try {
    const flags = new Set(['--after-build', '--dry-run', '--collect-only', '--assets-only', '--adopt', '--reconcile', '--inspect', '--skip-assets', '--help']);
    for (let index = 0; index < args.length; index++) {
      if (args[index] === '--config') { if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error('--config requires a project-local path.'); index++; }
      else if (!flags.has(args[index])) throw new Error('Unknown PM sync option. Use --help for supported options; no request was sent.');
    }
    if (args.includes('--help')) { log('PM sync: [--config PROJECT_PATH] [--dry-run] [--collect-only] [--assets-only] [--reconcile|--adopt] [--inspect] [--skip-assets] [--after-build]. Dry runs send no binary bytes and never change portal records; collect-only makes no requests.'); return 0; }
    const configIndex = args.indexOf('--config');
    if (args.includes('--inspect')) { log(JSON.stringify(await inspectProject({ ...options, ...(configIndex >= 0 ? { config: args[configIndex + 1] } : {}) }))); return 0; }
    const result = await syncProject({ ...options, ...(configIndex >= 0 ? { config: args[configIndex + 1] } : {}), dryRun: args.includes('--dry-run'), collectOnly: args.includes('--collect-only'), assetsOnly: args.includes('--assets-only'), adopt: args.includes('--adopt') || args.includes('--reconcile'), skipAssets: args.includes('--skip-assets') });
    log(result.skipped ? `PM sync skipped: ${result.reason}` : `PM sync ${result.dryRun ? 'dry run' : result.collected ? 'collected' : 'complete'}: ${result.tasks || 0} tasks; ${result.deliveredAssets || 0} assets/releases synchronized; ${result.queuedAssets || 0} queued${result.projectId ? '; project ' + result.projectId : ''}.`);
    return 0;
  } catch (error) {
    log(`${afterBuild ? 'PM sync warning (build succeeded; pending work retained)' : 'PM sync failed'}: ${error.message}`);
    return afterBuild ? 0 : 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = await runSyncCLI();
