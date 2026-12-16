import { Architecture, applicationTypes, backendChoices, connectionChoices, databaseChoices, frontendChoices, hostingChoices, rankedPresets, supportedBackends, supportedDatabases } from './architecture';
import { applyArchitecture, availableChoices, choices, Choice, defaultFoundation, FoundationKey, foundationConflicts, normalizeFoundation, ProjectFoundation } from './foundation';
import { validateProjectName } from './projectName';
import type { ProjectSpec } from './types';
import { noPM, parsePM, pmErrors, PMIntegration } from './pmIntegration';
import { resolveIntegrations, sqliteProviderChoices, sqliteProviders, IntegrationSettings } from './integrations';

export interface ServerConstraints {
  enabled: boolean;
  hosting: Architecture['hosting'];
  databases: Architecture['databaseAvailability'];
}
export interface BuilderState {
  schemaVersion: 1;
  parentPath: string;
  name: string;
  description: string;
  displayName: string;
  tagline: string;
  isPrivate: boolean;
  publishToGitHub: boolean;
  pmIntegration: PMIntegration;
  serverConstraints: ServerConstraints;
  foundation: ProjectFoundation & { architecture: Architecture };
}
export type Layer = 'frontend' | 'backend' | 'database' | 'connection';
export interface Advisory { id: string; title: string; message: string; searchUrl: string; sourceUrl: string; }
export const localModel = (type: Architecture['applicationType']): boolean => type === 'local' || type === 'plugin';

export function defaultBuilder(parentPath = ''): BuilderState {
  const architecture: Architecture = { applicationType: 'local', hosting: 'none', databaseAvailability: 'none', selection: 'preset', presetId: 'electron-local', frontend: 'electron', backend: 'none', database: 'sqlite', connection: 'local-ipc' };
  return {
    schemaVersion: 1, parentPath, name: '', description: '', displayName: '', tagline: '', isPrivate: true, publishToGitHub: false, pmIntegration: noPM(),
    serverConstraints: { enabled: false, hosting: 'flexible', databases: 'both' },
    foundation: applyArchitecture(defaultFoundation(), architecture, 'windows') as BuilderState['foundation']
  };
}

export function layerChoices(state: BuilderState, layer: Layer): readonly Choice[] {
  const a = state.foundation.architecture;
  if (layer === 'frontend') return frontendChoices.filter(c => a.applicationType === 'plugin' ? c.id === 'vscode' : a.applicationType === 'web' ? ['react', 'static'].includes(c.id) : ['electron', 'tauri', 'qt'].includes(c.id));
  if (layer === 'backend') return backendChoices.filter(c => localModel(a.applicationType) ? c.id === 'none' : c.id === 'none' ? a.applicationType === 'web' : supportedBackends(a.hosting).includes(c.id));
  if (layer === 'database') return choices.storage.filter(c => localModel(a.applicationType) ? ['sqlite', 'json', 'none'].includes(c.id) : a.backend === 'none' ? ['indexeddb', 'none'].includes(c.id) : supportedDatabases(a.databaseAvailability).includes(c.id as Architecture['database']));
  return connectionChoices.filter(c => a.applicationType === 'plugin' ? c.id === 'embedded' : a.applicationType === 'local' ? ['electron', 'tauri'].includes(a.frontend) && a.database !== 'none' ? c.id === 'local-ipc' : ['local-ipc', 'embedded'].includes(c.id) : a.applicationType === 'client-server' ? c.id === 'https-api' : a.backend === 'none' ? c.id === 'embedded' : ['same-origin', 'https-api'].includes(c.id));
}

// Reconcile dependencies on edits, not on submission: stale/forged submissions must fail.
export function reconcileBuilder(original: BuilderState): BuilderState {
  const state = { ...original, serverConstraints: { ...original.serverConstraints }, foundation: { ...original.foundation, architecture: { ...original.foundation.architecture } } };
  const a = state.foundation.architecture;
  a.capabilitiesAssumed = !state.serverConstraints.enabled && !localModel(a.applicationType);
  if (localModel(a.applicationType)) { a.hosting = 'none'; a.databaseAvailability = 'none'; }
  else {
    a.hosting = state.serverConstraints.enabled ? state.serverConstraints.hosting : 'flexible';
    a.databaseAvailability = state.serverConstraints.enabled ? state.serverConstraints.databases : 'unknown';
  }
  for (const layer of ['frontend', 'backend', 'database', 'connection'] as Layer[]) {
    const allowed = layerChoices(state, layer);
    if (allowed.length && !allowed.some(c => c.id === a[layer])) (a as unknown as Record<Layer, string>)[layer] = allowed[0].id;
  }
  const previous = original.foundation;
  const platform = a.applicationType === 'web' ? 'browser' : a.applicationType === 'plugin' ? 'desktop' : ['browser', 'server'].includes(previous.platform) ? 'windows' : previous.platform;
  const f = applyArchitecture(previous, a, platform);
  // Preserve explicit delivery choices if still applicable to the edited architecture.
  for (const key of ['packaging', 'connectivity', 'deployment'] as const) if (availableChoices(key, f).some(c => c.id === previous[key])) Object.assign(f, { [key]: previous[key] });
  state.foundation = normalizeFoundation(f) as BuilderState['foundation'];
  delete state.foundation.builder;
  return state;
}

export function changeModel(state: BuilderState, type: Architecture['applicationType']): BuilderState {
  const next = { ...state, foundation: { ...state.foundation, architecture: { ...state.foundation.architecture, applicationType: type, selection: 'custom' as const, presetId: undefined } } };
  if (type === 'plugin') { next.foundation.architecture.database = 'json'; next.foundation.architecture.connection = 'embedded'; }
  const reconciled = reconcileBuilder(next);
  const first = builderPresets(reconciled)[0];
  return first ? selectBuilderPreset(reconciled, first.id) : reconciled;
}

export function changeLayer(state: BuilderState, layer: Layer, value: string): BuilderState {
  if (!layerChoices(state, layer).some(c => c.id === value)) throw new Error('That component is incompatible with the current model or server constraints.');
  const architecture = { ...state.foundation.architecture, [layer]: value, selection: 'custom' as const, presetId: undefined };
  return reconcileBuilder({ ...state, foundation: { ...state.foundation, architecture } });
}

export function changeFoundation(state: BuilderState, key: FoundationKey, value: string): BuilderState {
  if (!availableChoices(key, state.foundation).some(c => c.id === value)) throw new Error('That foundation choice is incompatible.');
  return { ...state, foundation: normalizeFoundation({ ...state.foundation, [key]: value }) as BuilderState['foundation'] };
}

export function changeSQLiteProvider(state: BuilderState, value: string): BuilderState {
  if (!sqliteProviderChoices(state.foundation).some(c => c.id === value)) throw new Error('That SQLite provider is incompatible with the database-owning runtime.');
  const foundation = normalizeFoundation({ ...state.foundation, integrations: { sqliteProvider: value as IntegrationSettings['sqliteProvider'] } });
  return { ...state, foundation: foundation as BuilderState['foundation'] };
}

export function builderPresets(state: BuilderState) {
  const a = { ...state.foundation.architecture };
  if (!localModel(a.applicationType) && !state.serverConstraints.enabled) { a.hosting = 'flexible'; a.databaseAvailability = 'both'; }
  return rankedPresets(a);
}

export function selectBuilderPreset(state: BuilderState, id: string): BuilderState {
  const preset = builderPresets(state).find(c => c.id === id);
  if (!preset) throw new Error('This preset does not fit the current server constraints.');
  return reconcileBuilder({ ...state, foundation: { ...state.foundation, architecture: { ...preset.architecture } } });
}

export function builderAdvisories(state: BuilderState): Advisory[] {
  const f = state.foundation, a = f.architecture;
  const { sqlite } = resolveIntegrations(f);
  const result: Advisory[] = [];
  const add = (code: string, title: string, message: string, query: string, sourceUrl: string, integrationKey = '') => result.push({
    id: `${code}:${a.applicationType}:${a.frontend}:${a.backend}:${a.database}:${a.connection}:${f.platform}:${f.users}:${f.connectivity}${integrationKey ? `:${integrationKey}` : ''}`,
    title, message, searchUrl: `https://www.google.com/search?q=${encodeURIComponent(query)}`, sourceUrl
  });
  if (sqlite?.owner === 'electron-main' && sqlite.requiresExternalNativeAddon) add('native-sqlite', 'Electron + SQLite packaging', 'The selected external native SQLite addon may need Electron ABI rebuilds and per-architecture packaging. Verify the driver in the installed app, not only in development.', 'Electron SQLite native module ABI rebuild packaging limitations', 'https://www.electronjs.org/docs/latest/tutorial/using-native-node-modules', `${sqlite.owner}:${sqlite.provider}`);
  if (sqlite && ['node-server', 'server-runtime'].includes(sqlite.owner)) add('sqlite-writes', 'Server SQLite concurrency', 'SQLite permits one writer at a time. Plan transactions, backups and write load before scaling to concurrent users or multiple server instances.', `${a.backend} API SQLite concurrent writers deployment limitations`, 'https://www.sqlite.org/whentouse.html');
  if (a.frontend === 'tauri') add('system-webview', 'Tauri system webviews', 'Rendering and native prerequisites differ across operating systems. Validate target webviews and bundle required prerequisites.', 'Tauri system webview Windows macOS Linux compatibility deployment', 'https://v2.tauri.app/reference/webview-versions/');
  if (sqlite?.owner === 'extension-host' && sqlite.requiresExternalNativeAddon) add('extension-native', 'VS Code + native SQLite', 'The selected external native SQLite addon can require extension-host ABI and OS-specific builds. Test desktop and remote hosts.', 'VS Code extension SQLite native modules ABI remote extension host packaging', 'https://code.visualstudio.com/api/advanced-topics/remote-extensions', `${sqlite.owner}:${sqlite.provider}`);
  if (a.applicationType === 'web' && a.connection === 'https-api') add('cross-origin', 'Cross-origin authentication', 'Separate origins require explicit CORS, cookie and CSRF decisions. Verify production origins and browser session behavior.', `${a.frontend} ${a.backend} cross origin API CORS cookies CSRF deployment`, 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS');
  if (f.connectivity === 'sync') add('sync', 'Offline synchronization', 'Define local data ownership, conflict resolution and retries before implementation; online API access alone does not provide offline sync.', `${a.frontend} ${a.backend} ${a.database} offline data synchronization conflict resolution`, 'https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API');
  return result;
}

export function builderErrors(state: BuilderState, includeProject = true): string[] {
  const errors = foundationConflicts(state.foundation);
  const a = state.foundation.architecture;
  for (const layer of ['frontend', 'backend', 'database', 'connection'] as Layer[]) if (!layerChoices(state, layer).some(c => c.id === a[layer])) errors.push(`The ${layer} component is incompatible with this build.`);
  if (state.serverConstraints.enabled && !localModel(a.applicationType) && (a.hosting !== state.serverConstraints.hosting || a.databaseAvailability !== state.serverConstraints.databases)) errors.push('Server constraints differ from the selected architecture.');
  if (!state.serverConstraints.enabled && !localModel(a.applicationType) && (a.hosting !== 'flexible' || a.databaseAvailability !== 'unknown')) errors.push('Unconstrained builds must record server capabilities as assumptions.');
  const filtered = errors;
  if (state.foundation.stack !== applyArchitecture(state.foundation, a, state.foundation.platform).stack) filtered.push('The foundation stack differs from its component definition.');
  if (a.selection === 'preset') {
    const preset = builderPresets(state).find(p => p.id === a.presetId);
    if (!preset || (['frontend', 'backend', 'database', 'connection'] as Layer[]).some(k => preset.architecture[k] !== a[k])) filtered.push('The chosen preset differs from its component definition; select Custom or reapply the preset.');
  }
  for (const key of Object.keys(choices) as FoundationKey[]) if (key !== 'stack' && !availableChoices(key, state.foundation).some(c => c.id === state.foundation[key])) filtered.push(`The ${key} choice is incompatible.`);
  if (includeProject) {
    filtered.push(...pmErrors(state.pmIntegration));
    if (!state.parentPath.trim() || /[\x00-\x1f]/.test(state.parentPath)) filtered.push('Enter a valid parent folder.');
    const nameError = validateProjectName(state.name); if (nameError) filtered.push(`Repository name: ${nameError}`);
    if (!state.description.trim() || state.description.length > 350) filtered.push('Description is required (maximum 350 characters).');
    if (state.publishToGitHub && /[\x00-\x1f\x7f-\x9f]/.test(state.description)) filtered.push('GitHub descriptions must be a single line without control characters. Use the single-line action or remove pasted line breaks.');
    if (!state.displayName.trim() || state.displayName.length > 100) filtered.push('Display name is required (maximum 100 characters).');
    if (state.tagline.length > 100) filtered.push('Tagline must not exceed 100 characters.');
    if (state.foundation.authentication !== 'none' && !/^[A-Za-z0-9@._:/-]{1,150}$/.test(state.foundation.adminUsername)) filtered.push('Enter a valid admin identity (letters, numbers, @ . _ : / -).');
  }
  return [...new Set(filtered)];
}

export function builderSpec(state: BuilderState, suppressed: readonly string[]): ProjectSpec {
  const errors = builderErrors(state);
  if (errors.length) throw new Error(errors.join('\n'));
  const foundation = { ...state.foundation, resolvedIntegrations: resolveIntegrations(state.foundation), builder: {
    serverConstraints: { ...state.serverConstraints, enabled: state.serverConstraints.enabled && !localModel(state.foundation.architecture.applicationType) },
    advisories: builderAdvisories(state).map(({ id, title, message, searchUrl }) => ({ id, title, message, searchUrl, suppressed: suppressed.includes(id) }))
  } };
  return { parentPath: state.parentPath.trim(), name: state.name, description: state.description.trim(), displayName: state.displayName.trim(), tagline: state.tagline.trim(), isPrivate: state.isPrivate, publishToGitHub: state.publishToGitHub, foundation, pmIntegration: state.pmIntegration };
}

// Whitelist every field crossing the webview boundary; never persist arbitrary payloads.
export function parseBuilder(value: unknown): BuilderState {
  const record = (v: unknown): Record<string, unknown> => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Invalid builder document.');
    return v as Record<string, unknown>;
  };
  const string = (v: unknown, max = 2000): string => {
    if (typeof v !== 'string' || v.length > max || v.includes('\0')) throw new Error('Invalid builder field.');
    return v;
  };
  const bool = (v: unknown): boolean => { if (typeof v !== 'boolean') throw new Error('Invalid builder flag.'); return v; };
  const option = <T extends string>(v: unknown, allowed: readonly { id: T }[]): T => {
    if (!allowed.some(c => c.id === v)) throw new Error('Unknown builder option.'); return v as T;
  };
  const raw = record(value), f = record(raw.foundation), a = record(f.architecture), server = record(raw.serverConstraints);
  if (raw.schemaVersion !== 1) throw new Error('Unsupported builder document version.');
  const foundation = defaultFoundation() as BuilderState['foundation'];
  for (const key of Object.keys(choices) as FoundationKey[]) Object.assign(foundation, { [key]: option(f[key], choices[key]) });
  foundation.integrations = { sqliteProvider: f.integrations === undefined ? 'auto' : option(record(f.integrations).sqliteProvider, sqliteProviders) };
  foundation.adminUsername = string(f.adminUsername, 150); foundation.notes = string(f.notes, 10000);
  foundation.architecture = {
    applicationType: option(a.applicationType, applicationTypes), hosting: option(a.hosting, [...hostingChoices, { id: 'none' }]),
    databaseAvailability: option(a.databaseAvailability, databaseChoices), selection: option(a.selection, [{ id: 'custom' }, { id: 'preset' }]),
    ...(a.presetId === undefined ? {} : { presetId: string(a.presetId, 100) }),
    frontend: option(a.frontend, frontendChoices), backend: option(a.backend, backendChoices), database: option(a.database, choices.storage), connection: option(a.connection, connectionChoices),
    capabilitiesAssumed: !bool(server.enabled) && !localModel(option(a.applicationType, applicationTypes))
  };
  return { schemaVersion: 1, parentPath: string(raw.parentPath), name: string(raw.name, 100), description: string(raw.description, 350), displayName: string(raw.displayName, 100), tagline: string(raw.tagline, 100), isPrivate: bool(raw.isPrivate), publishToGitHub: raw.publishToGitHub === undefined ? false : bool(raw.publishToGitHub),
    serverConstraints: { enabled: bool(server.enabled), hosting: option(server.hosting, hostingChoices), databases: option(server.databases, databaseChoices) }, foundation, pmIntegration: parsePM(raw.pmIntegration) };
}
