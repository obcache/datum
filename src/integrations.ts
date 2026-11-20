import type { ProjectFoundation } from './foundation';

export const sqliteProviders = [
  { id: 'auto', label: 'Automatic (node:sqlite)', description: 'Use the built-in provider in a compatible Node-owned SQLite runtime.' },
  { id: 'node:sqlite', label: 'node:sqlite (built-in)', description: 'No separately packaged native SQLite addon; requires a compatible target runtime.' },
  { id: 'native-addon', label: 'External native addon', description: 'Explicitly choose a third-party native Node SQLite driver.' }
] as const;
export interface IntegrationSettings { sqliteProvider: typeof sqliteProviders[number]['id']; }
export type SQLiteOwner = 'electron-main' | 'extension-host' | 'native-local' | 'node-server' | 'server-runtime';
export interface ResolvedSQLite {
  owner: SQLiteOwner;
  provider: 'node:sqlite' | 'native-addon' | 'runtime-driver';
  source: 'default' | 'explicit';
  requiresExternalNativeAddon: boolean;
  requirements: string[];
}
export interface ResolvedIntegrations {
  schemaVersion: 1;
  sqlite: ResolvedSQLite | null;
  decisions: { id: string; rationale: string }[];
}

function sqliteOwner(f: ProjectFoundation): SQLiteOwner | undefined {
  const a = f.architecture;
  if (!a || a.database !== 'sqlite') return undefined;
  if (a.applicationType === 'plugin') return 'extension-host';
  if (a.applicationType === 'local') return a.frontend === 'electron' ? 'electron-main' : 'native-local';
  if (a.backend !== 'none') return a.backend === 'node' ? 'node-server' : 'server-runtime';
  return undefined;
}

export function sqliteProviderChoices(f: ProjectFoundation): readonly typeof sqliteProviders[number][] {
  const owner = sqliteOwner(f);
  return owner && ['electron-main', 'extension-host', 'node-server'].includes(owner) ? sqliteProviders : sqliteProviders.slice(0, 1);
}

export function normalizeIntegrationSettings(f: ProjectFoundation): IntegrationSettings {
  const requested = f.integrations?.sqliteProvider ?? 'auto';
  return { sqliteProvider: sqliteProviderChoices(f).some(c => c.id === requested) ? requested : 'auto' };
}

// Resolve implementation defaults and ownership before any risk rule runs. This
// transforms facts, not warning output, so unrelated risks remain independently visible.
export function resolveIntegrations(f: ProjectFoundation): ResolvedIntegrations {
  const result: ResolvedIntegrations = { schemaVersion: 1, sqlite: null, decisions: [] };
  const owner = sqliteOwner(f);
  if (!owner) return result;
  const requested = f.integrations?.sqliteProvider ?? 'auto';
  const nodeOwned = ['electron-main', 'extension-host', 'node-server'].includes(owner);
  const provider = !nodeOwned ? 'runtime-driver' : requested === 'native-addon' ? 'native-addon' : 'node:sqlite';
  const requirements: string[] = [];
  if (provider === 'node:sqlite') {
    requirements.push('Use a currently supported target runtime that exposes node:sqlite; verify the import and a database round-trip in the packaged/runtime host, not just the system Node.js.');
    if (owner === 'electron-main') requirements.push('The node:sqlite loading fix shipped in Electron 37.2.3. Choose a currently supported compatible Electron release, keep SQLite in the trusted main process or its worker, and expose validated IPC to the renderer.');
    else if (owner === 'extension-host') requirements.push('Select a VS Code minimum engine whose desktop/remote extension host supports node:sqlite. Keep database access in that host, never the webview.');
    else requirements.push('node:sqlite is available without its feature flag from Node.js 22.13.0. Select a currently supported compatible Node runtime and test the deployed server.');
    requirements.push('Do not add better-sqlite3/sqlite3 or SQLite-specific Electron rebuild tooling by default. If the provider or runtime changes, re-resolve the foundation and reevaluate its risks.');
  }
  result.sqlite = { owner, provider, source: requested === 'auto' || !nodeOwned ? 'default' : 'explicit', requiresExternalNativeAddon: provider === 'native-addon', requirements };
  result.decisions.push({ id: 'sqlite-owner', rationale: `SQLite is owned by ${owner}; the client technology alone does not determine its driver.` });
  result.decisions.push({ id: provider === 'node:sqlite' ? 'sqlite-node-builtin' : provider === 'native-addon' ? 'sqlite-external-native' : 'sqlite-runtime-driver', rationale: provider === 'node:sqlite'
    ? `${requested === 'auto' ? 'Default' : 'Explicit'} provider: node:sqlite. SQLite is built into the target Node runtime, not a separately packaged native addon.`
    : provider === 'native-addon' ? 'An external native Node SQLite addon was explicitly selected; native packaging concerns apply to its actual owner.'
    : 'Use the database-owning runtime\'s SQLite integration; do not infer a Node native addon from a separate Electron client.' });
  return result;
}

export function integrationConflicts(f: ProjectFoundation): string[] {
  const provider = f.integrations?.sqliteProvider ?? 'auto';
  return sqliteProviderChoices(f).some(c => c.id === provider) ? [] : ['The SQLite provider does not apply to the database-owning runtime.'];
}

export function integrationSummary(f: ProjectFoundation): string {
  const resolved = resolveIntegrations(f);
  if (!resolved.sqlite) return '';
  const sqlite = resolved.sqlite;
  return `## Resolved Integrations\n\n- SQLite provider: ${sqlite.provider} (${sqlite.source}).\n- SQLite owner: ${sqlite.owner}.\n- External native SQLite addon: ${sqlite.requiresExternalNativeAddon ? 'yes' : 'no'}.\n\n${resolved.decisions.map(d => `- ${d.rationale}`).join('\n')}\n${sqlite.requirements.map(r => `- ${r}`).join('\n')}\n`;
}
