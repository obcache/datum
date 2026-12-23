import { canonicalJSON, normalizeConfig, redactSecrets } from './parallax-sync.mjs';
import { sha } from './pm-collect.mjs';

export function canonicalAPIURL(value) {
  const url = new URL(String(value).trim());
  let pathname = url.pathname.replace(/\/+$/, '');
  pathname = pathname.replace(/(?:\/api\/index\.php){2,}$/i, '/api/index.php');
  if (/\/api\/index\.php$/i.test(pathname)) pathname = pathname.replace(/\/api\/index\.php$/i, '/api/index.php');
  else if (/\/api$/i.test(pathname)) pathname = pathname.replace(/\/api$/i, '/api/index.php');
  else {
    if (/\.(?:php|html?|json|aspx?)$/i.test(pathname)) throw new Error('Use the portal base URL or its full /api/index.php API URL.');
    pathname += '/api/index.php';
  }
  url.pathname = pathname;
  return normalizeConfig({ schemaVersion: 1, apiUrl: url.toString(), externalProjectId: 'validate' }).apiUrl;
}

export function createAPI({ apiUrl, token, secrets = [token], request = globalThis.fetch, timeoutMs }) {
  if (secrets.some(secret => secret && String(apiUrl).includes(secret))) throw new Error('Keep credentials out of the API URL.');
  const endpoint = canonicalAPIURL(apiUrl);
  const redact = value => redactSecrets(value, secrets);
  return async function call(resource, method = 'GET', body, parameters = {}, extraHeaders = {}) {
    const url = new URL(endpoint); url.searchParams.set('resource', resource);
    for (const [key, value] of Object.entries(parameters)) if (value !== undefined) url.searchParams.set(key, String(value));
    const binary = Buffer.isBuffer(body);
    const serialized = body === undefined ? undefined : binary ? body : canonicalJSON(body);
    if (serialized && secrets.some(secret => secret && (binary ? serialized.includes(Buffer.from(secret)) : serialized.includes(secret)))) throw new Error('A credential appears in the PM payload; remove it from project content.');
    let response;
    try {
      response = await request(url, { method, redirect: 'error', signal: AbortSignal.timeout(timeoutMs ?? (resource === 'project-sync' && method === 'POST' ? 60000 : 15000)), headers: {
        Authorization: `Bearer ${token}`, ...(serialized ? { 'Content-Type': binary ? 'application/octet-stream' : 'application/json', 'Idempotency-Key': `datum-${sha(resource + canonicalJSON(parameters) + sha(serialized))}` } : {}), ...extraHeaders
      }, ...(serialized ? { body: serialized } : {}) });
    } catch (error) { throw new Error(redact(`Parallax ${method} ${resource}: ${error.message || error}`)); }
    let envelope;
    try { envelope = await response.json(); }
    catch { throw new Error(`Parallax ${method} ${resource} returned unreadable JSON (HTTP ${response.status}). Check the portal/API URL; no alternate endpoint was attempted.`); }
    if (!response.ok) {
      const advice = resource === 'capabilities' && response.status === 404 ? ' The API endpoint was not found; check the portal base path.' :
        resource === 'project' && response.status === 404 ? ' The canonical project or source mapping is unavailable to this integration.' :
        response.status === 401 ? ' The saved credential was rejected; check it and any token environment override.' :
        response.status === 403 ? ' Check the integration scopes and explicit project access.' : '';
      const error = new Error(redact(`Parallax HTTP ${response.status} at ${method} ${resource}: ${envelope.error?.message || envelope.error || 'Request failed.'}${advice}${envelope.error?.details ? ' ' + JSON.stringify(envelope.error.details).slice(0, 4000) : ''}`));
      error.status = response.status; error.resource = resource; error.code = envelope.error?.code; error.details = envelope.error?.details;
      if (response.status === 429) {
        const retry = response.headers.get('Retry-After');
        const milliseconds = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : retry ? Date.parse(retry) - Date.now() : 60000;
        error.retryAfterMs = Number.isFinite(milliseconds) && milliseconds > 0 ? milliseconds : 60000;
      }
      throw error;
    }
    if (envelope.apiVersion !== '1' || !envelope.data) throw new Error(`Parallax ${method} ${resource} does not match API v1.`);
    return envelope.data;
  };
}

export const normalizeName = value => String(value || '').normalize('NFKC').trim().toLowerCase();
export async function listRecords(call, resource, parameters, pageSize = 100) {
  const items = [], cursors = new Set();
  let cursor;
  do {
    const page = await call(resource, 'GET', undefined, { ...parameters, limit: Math.min(100, pageSize), cursor });
    if (!Array.isArray(page.items)) throw new Error(`Invalid ${resource} listing from Parallax.`);
    items.push(...page.items); cursor = page.nextCursor;
    if (cursor && cursors.has(cursor)) throw new Error('Parallax pagination repeated a cursor.');
    if (cursor) cursors.add(cursor);
    if (cursors.size > 1000) throw new Error('Parallax discovery exceeded 1,000 pages.');
  } while (cursor);
  return items;
}

export async function discoverProject({ config, names, call, pageSize = 100, recover = false, inspect = false, previouslyLinked = false }) {
  let unavailableId = previouslyLinked && !config.projectId;
  if (config.projectId) {
    try {
      const result = await call('project', 'GET', undefined, { id: config.projectId });
      return { project: result.project || result, matchedBy: 'id', projects: [], matches: [] };
    } catch (error) {
      if (error.status !== 404 || !recover) throw error;
      unavailableId = true;
    }
  }
  if (config.externalProjectId) {
    try {
      const result = await call('project', 'GET', undefined, { externalId: config.externalProjectId });
      return { project: result.project || result, matchedBy: 'externalId', unavailableId, projects: [], matches: [] };
    } catch (error) { if (error.status !== 404) throw error; }
  }
  const projects = await listRecords(call, 'projects', {}, pageSize);
  const aliases = new Set(names.map(normalizeName).filter(Boolean));
  const matches = projects.filter(project => aliases.has(normalizeName(project.name)));
  if (matches.length > 1 && !inspect) throw new Error('Multiple Parallax projects match this project. Run Datum: Update Current Project and choose its canonical project.');
  if (unavailableId && !matches.length && !inspect) throw new Error('The saved Parallax project is unavailable (HTTP 404), and no accessible project matches. Check explicit project access or choose the surviving project with Datum: Update Current Project. No replacement was created.');
  return { project: matches.length === 1 ? matches[0] : undefined, matchedBy: matches.length === 1 ? 'name' : undefined, unavailableId, projects, matches };
}
