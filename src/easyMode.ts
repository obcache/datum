import { Architecture, architectureConflicts } from './architecture';
import { BuilderState, builderErrors, localModel } from './builder';
import { applyArchitecture, availableChoices, defaultFoundation, foundationConflicts, foundationSections, normalizeFoundation } from './foundation';

// Keep the persisted mode identifier stable; the interface calls this Quick Start.
export type BuilderMode = 'easy' | 'custom';
export const easyCategories = [
  { id: 'web-only', label: 'Web-only' },
  { id: 'web-api', label: 'Web front-end + API' },
  { id: 'client-server', label: 'Client-server' },
  { id: 'local', label: 'Local client only' }
] as const;
export interface EasyPreset {
  id: string;
  category: typeof easyCategories[number]['id'];
  label: string;
  summary: string;
  architecture: Pick<Architecture, 'applicationType' | 'frontend' | 'backend' | 'database' | 'connection'>;
  architecturePreset?: string;
}

export const easyPresets: readonly EasyPreset[] = [
  { id: 'browser-react', category: 'web-only', label: 'React + IndexedDB', summary: 'React / Vite / TypeScript. Browser-local data; static delivery.', architecture: { applicationType: 'web', frontend: 'react', backend: 'none', database: 'indexeddb', connection: 'embedded' } },
  { id: 'browser-static', category: 'web-only', label: 'HTML + CSS + TypeScript', summary: 'Vite static build. No hosted API or persistent storage.', architecture: { applicationType: 'web', frontend: 'static', backend: 'none', database: 'none', connection: 'embedded' } },
  { id: 'web-go', category: 'web-api', label: 'React + Go + PostgreSQL', summary: 'Long-running Go API. PostgreSQL behind same-origin HTTPS.', architecture: { applicationType: 'web', frontend: 'react', backend: 'go', database: 'postgres', connection: 'same-origin' }, architecturePreset: 'react-go' },
  { id: 'web-php', category: 'web-api', label: 'React + PHP + MySQL', summary: 'Request-driven PHP / PDO API. MySQL; shared-host delivery.', architecture: { applicationType: 'web', frontend: 'react', backend: 'php', database: 'mysql', connection: 'same-origin' }, architecturePreset: 'php' },
  { id: 'client-go', category: 'client-server', label: 'Electron + Go + PostgreSQL', summary: 'Electron / React client. Long-running Go API over remote HTTPS.', architecture: { applicationType: 'client-server', frontend: 'electron', backend: 'go', database: 'postgres', connection: 'https-api' }, architecturePreset: 'electron-go' },
  { id: 'client-php', category: 'client-server', label: 'Electron + PHP + MySQL', summary: 'Electron / React client. Request-driven PHP / PDO API over HTTPS.', architecture: { applicationType: 'client-server', frontend: 'electron', backend: 'php', database: 'mysql', connection: 'https-api' }, architecturePreset: 'electron-php' },
  { id: 'local-electron', category: 'local', label: 'Electron + SQLite', summary: 'Electron / React / Vite. Built-in node:sqlite behind local IPC.', architecture: { applicationType: 'local', frontend: 'electron', backend: 'none', database: 'sqlite', connection: 'local-ipc' }, architecturePreset: 'electron-local' },
  { id: 'local-tauri', category: 'local', label: 'Tauri + SQLite', summary: 'React / TypeScript with Rust. Local SQLite through a native bridge.', architecture: { applicationType: 'local', frontend: 'tauri', backend: 'none', database: 'sqlite', connection: 'local-ipc' }, architecturePreset: 'tauri-local' }
];

export interface EasyPresetOption { preset: EasyPreset; conflicts: string[]; }

function architectureFor(state: BuilderState, preset: EasyPreset): Architecture {
  const local = localModel(preset.architecture.applicationType);
  return {
    ...preset.architecture,
    selection: preset.architecturePreset ? 'preset' : 'custom',
    ...(preset.architecturePreset ? { presetId: preset.architecturePreset } : {}),
    hosting: local ? 'none' : state.serverConstraints.enabled ? state.serverConstraints.hosting : 'flexible',
    databaseAvailability: local ? 'none' : state.serverConstraints.enabled ? state.serverConstraints.databases : 'unknown',
    capabilitiesAssumed: !local && !state.serverConstraints.enabled
  };
}

function presetFoundation(state: BuilderState, preset: EasyPreset): BuilderState['foundation'] {
  const a = architectureFor(state, preset);
  const desktop = a.applicationType !== 'web';
  const platform = desktop && !['browser', 'server'].includes(state.foundation.platform) ? state.foundation.platform : desktop ? 'windows' : 'browser';
  const f = applyArchitecture(defaultFoundation(), a, platform);
  f.connectivity = localModel(a.applicationType) || a.backend === 'none' ? 'offline' : 'online';
  // Presentation preferences belong to the project, not to a stack tile. Retain
  // only choices supported by the target; normalize the rest to its defaults.
  for (const key of foundationSections[1].keys) {
    if (availableChoices(key, f).some(c => c.id === state.foundation[key])) Object.assign(f, { [key]: state.foundation[key] });
  }
  f.notes = state.foundation.notes;
  return normalizeFoundation(f) as BuilderState['foundation'];
}

export function easyPresetOptions(state: BuilderState): EasyPresetOption[] {
  return easyPresets.map(preset => {
    const architecture = architectureFor(state, preset);
    const conflicts = architectureConflicts(architecture);
    if (!conflicts.length) {
      const candidate = { ...state, foundation: presetFoundation(state, preset) };
      conflicts.push(...builderErrors(candidate, false));
    }
    return { preset, conflicts: [...new Set(conflicts)] };
  });
}

export function applyEasyPreset(state: BuilderState, id: string): BuilderState {
  const option = easyPresetOptions(state).find(p => p.preset.id === id);
  if (!option) throw new Error('Unknown Quick Start stack preset.');
  if (option.conflicts.length) throw new Error(option.conflicts.join('\n'));
  const next = { ...state, serverConstraints: { ...state.serverConstraints }, foundation: presetFoundation(state, option.preset) };
  const conflicts = foundationConflicts(next.foundation);
  if (conflicts.length) throw new Error(conflicts.join('\n'));
  return next;
}

// Match the core build contract, not presentation/access preferences shared by
// both modes. UI mode and a historical preset ID are never compatibility proof.
export function matchingEasyPreset(state: BuilderState): EasyPreset | undefined {
  if (builderErrors(state, false).length) return undefined;
  return easyPresetOptions(state).find(({ preset, conflicts }) => {
    if (conflicts.length) return false;
    const expected = presetFoundation(state, preset), actual = state.foundation;
    const keys = ['applicationType', 'frontend', 'backend', 'database', 'connection', 'hosting', 'databaseAvailability'] as const;
    if (keys.some(key => actual.architecture[key] !== expected.architecture[key])) return false;
    for (const key of ['platform', 'deployment', 'packaging', 'connectivity', 'storage'] as const) if (actual[key] !== expected[key]) return false;
    return (actual.integrations?.sqliteProvider ?? 'auto') === (expected.integrations?.sqliteProvider ?? 'auto');
  })?.preset;
}

export function switchBuilderMode(state: BuilderState, mode: BuilderMode): { state: BuilderState; mode: BuilderMode } {
  // View changes must not reconcile or replace a build, even when no tile matches.
  return { state, mode };
}
