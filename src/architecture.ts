export type ApplicationType = 'web' | 'client-server' | 'local' | 'plugin';
export type Hosting = 'go' | 'php' | 'flexible' | 'static' | 'unknown' | 'none';
export type Database = 'postgres' | 'mysql' | 'sqlite' | 'indexeddb' | 'json' | 'none';
export type DatabaseAvailability = 'postgres' | 'mysql' | 'both' | 'sqlite' | 'none' | 'unknown';
export type Frontend = 'react' | 'static' | 'electron' | 'tauri' | 'qt' | 'vscode';
export type Backend = 'go' | 'php' | 'node' | 'python' | 'none';
export type Connection = 'same-origin' | 'https-api' | 'local-ipc' | 'embedded';

export interface Architecture {
  applicationType: ApplicationType;
  hosting: Hosting;
  databaseAvailability: DatabaseAvailability;
  selection: 'preset' | 'custom';
  presetId?: string;
  frontend: Frontend;
  backend: Backend;
  database: Database;
  connection: Connection;
  capabilitiesAssumed?: boolean;
}

export const applicationTypes = [
  { id: 'web', label: 'Web application', description: 'Browser client with hosting and database constraints.' },
  { id: 'client-server', label: 'Local client plus back-end server', description: 'Installed desktop client connected to a hosted API.' },
  { id: 'local', label: 'Local client only', description: 'Installed application with device-local storage.' },
  { id: 'plugin', label: 'VS Code extension', description: 'Desktop extension host with optional local persistence.' }
] as const;

export const hostingChoices = [
  { id: 'go', label: 'Go-capable host', description: 'Runs a Go service or container with HTTPS routing.' },
  { id: 'php', label: 'PHP shared hosting', description: 'PHP with PDO; pdo_mysql required for MySQL. No persistent Go/Node service.' },
  { id: 'flexible', label: 'Flexible server / containers', description: 'Supports Go, PHP, Node or Python; select the actual API layer next.' },
  { id: 'static', label: 'Static hosting only', description: 'Static files only; no server API or direct server database access.' },
  { id: 'unknown', label: 'Hosting capabilities not confirmed', description: 'Record the decision; resolve runtime support before generating.' }
] as const;

export const databaseChoices = [
  { id: 'postgres', label: 'PostgreSQL available', description: 'The server can reach a PostgreSQL database.' },
  { id: 'mysql', label: 'MySQL / MariaDB available', description: 'The server can reach MySQL; PHP also needs pdo_mysql.' },
  { id: 'both', label: 'PostgreSQL and MySQL available', description: 'Either database is supported; presets prefer PostgreSQL with Go.' },
  { id: 'sqlite', label: 'Server-local SQLite only', description: 'Custom API owns the file; validate concurrency and backup limits.' },
  { id: 'none', label: 'No server database', description: 'Use ephemeral or browser-local state where appropriate.' },
  { id: 'unknown', label: 'Database access not confirmed', description: 'Resolve database support before choosing a database-backed stack.' }
] as const;

export const frontendChoices = [
  { id: 'react', label: 'React / Vite / TypeScript', description: 'Browser frontend.' },
  { id: 'static', label: 'HTML / CSS / TypeScript / Vite', description: 'Static browser frontend.' },
  { id: 'electron', label: 'Electron / React / Vite / TypeScript', description: 'Installed client with isolated renderer and typed IPC.' },
  { id: 'tauri', label: 'Tauri / React / TypeScript / Rust', description: 'Smaller native client; validate system webview prerequisites.' },
  { id: 'qt', label: 'C++ / CMake / Qt', description: 'Native desktop UI and toolchain.' },
  { id: 'vscode', label: 'VS Code / TypeScript extension', description: 'Desktop extension host, commands and optional webviews; delivered as a VSIX.' }
] as const;

export const backendChoices = [
  { id: 'go', label: 'Go API', description: 'Go service with server-owned data access.' },
  { id: 'php', label: 'PHP / PDO API', description: 'Request-driven PHP backend; explicit PDO database driver.' },
  { id: 'node', label: 'Node.js / TypeScript API', description: 'Long-running server process required.' },
  { id: 'python', label: 'Python / FastAPI', description: 'Python application server required.' },
  { id: 'none', label: 'No hosted API', description: 'Browser-local or desktop-local application.' }
] as const;

export const connectionChoices = [
  { id: 'same-origin', label: 'Same-origin HTTPS API', description: 'Browser calls relative API routes through the host/reverse proxy.' },
  { id: 'https-api', label: 'Remote HTTPS / JSON API', description: 'Client authenticates to the server; database access remains server-side.' },
  { id: 'local-ipc', label: 'Local IPC to the trusted process', description: 'Renderer uses a validated preload/native bridge; storage stays local.' },
  { id: 'embedded', label: 'Embedded / browser-local storage', description: 'No hosted API; persistence stays inside the local application boundary.' }
] as const;

export interface StackPreset { id: string; label: string; description: string; architecture: Architecture; }

export function supportedBackends(host: Hosting): Backend[] {
  if (host === 'go') return ['go'];
  if (host === 'php') return ['php'];
  if (host === 'flexible' || host === 'unknown') return ['go', 'php', 'node', 'python'];
  return ['none'];
}

export function supportedDatabases(availability: DatabaseAvailability): Database[] {
  if (availability === 'both') return ['postgres', 'mysql', 'none'];
  if (availability === 'unknown') return ['postgres', 'mysql', 'sqlite', 'none'];
  return availability === 'none' ? ['none'] : [availability, 'none'];
}

export function rankedPresets(environment: Architecture): StackPreset[] {
  const { applicationType: type, hosting, databaseAvailability: databases } = environment;
  const make = (id: string, label: string, description: string, layers: Partial<Architecture>): StackPreset => ({
    id, label, description, architecture: { ...environment, ...layers, selection: 'preset', presetId: id }
  });
  if (type === 'plugin') return [make('vscode-extension', 'VS Code + TypeScript + local JSON', 'Desktop extension host; no separate Electron application or installer.', { frontend: 'vscode', backend: 'none', database: 'json', connection: 'embedded' })];
  if (type === 'local') {
    const storage = environment.database;
    const result = [make('electron-local', storage === 'sqlite' ? 'Electron + SQLite' : `Electron + ${storage === 'json' ? 'local JSON files' : 'no persistent storage'}`,
      'Installable local application; typed IPC keeps renderer and storage separate.', { frontend: 'electron', backend: 'none', connection: 'local-ipc' })];
    if (storage === 'sqlite') result.push(make('tauri-local', 'Tauri + SQLite', 'Alternative for smaller native delivery using a system webview.', { frontend: 'tauri', backend: 'none', connection: 'local-ipc' }));
    return result;
  }
  const result: StackPreset[] = [];
  if (hosting !== 'unknown' && supportedBackends(hosting).includes('go') && ['postgres', 'both'].includes(databases)) {
    result.push(make(type === 'web' ? 'react-go' : 'electron-go', type === 'web' ? 'React + Go + PostgreSQL' : 'Electron + Go API + PostgreSQL',
      'Recommended for this host: Go API owns PostgreSQL access.', { frontend: type === 'web' ? 'react' : 'electron', backend: 'go', database: 'postgres', connection: type === 'web' ? 'same-origin' : 'https-api' }));
  }
  if (hosting !== 'unknown' && supportedBackends(hosting).includes('php') && ['mysql', 'both'].includes(databases)) {
    result.push(make(type === 'web' ? 'php' : 'electron-php', type === 'web' ? 'PHP + PDO + MySQL' : 'Electron + PHP API + MySQL',
      'Shared-hosting preset; PHP requires PDO and pdo_mysql.', { frontend: type === 'web' ? 'react' : 'electron', backend: 'php', database: 'mysql', connection: type === 'web' ? 'same-origin' : 'https-api' }));
  }
  if (type === 'web' && hosting === 'static' && databases === 'none') result.push(make('static', 'Static web app + IndexedDB', 'Browser-local persistence with no server runtime.', { frontend: 'static', backend: 'none', database: 'indexeddb', connection: 'embedded' }));
  return result;
}

export function architectureConflicts(a: Architecture): string[] {
  const errors: string[] = [];
  const desktop = ['electron', 'tauri', 'qt'].includes(a.frontend);
  if (a.applicationType === 'plugin' ? a.frontend !== 'vscode' : a.applicationType === 'web' ? !['react', 'static'].includes(a.frontend) : !desktop) errors.push('The selected client layer does not match the application type.');
  if (a.applicationType === 'local' || a.applicationType === 'plugin') {
    if (a.backend !== 'none' || a.hosting !== 'none') errors.push('Local-only applications must not depend on a hosted API.');
    if (!['sqlite', 'json', 'none'].includes(a.database)) errors.push('Local-only applications require device-local storage.');
    if (!['local-ipc', 'embedded'].includes(a.connection)) errors.push('Local-only applications must use local IPC or embedded storage.');
    if (['electron', 'tauri'].includes(a.frontend) && ['sqlite', 'json'].includes(a.database) && a.connection !== 'local-ipc') errors.push('Desktop webview clients must access local SQLite/files through their trusted IPC bridge.');
    if (a.applicationType === 'plugin' && a.connection !== 'embedded') errors.push('Extension persistence belongs in the trusted extension host, not a separate desktop IPC runtime.');
  } else {
    if (a.hosting === 'unknown') errors.push('Confirm hosting/runtime capabilities in Application and delivery.');
    if (a.databaseAvailability === 'unknown' && !a.capabilitiesAssumed && ['postgres', 'mysql', 'sqlite'].includes(a.database)) errors.push('Confirm the selected server database is available.');
    if (a.backend !== 'none' && !supportedBackends(a.hosting).includes(a.backend)) errors.push(`The host does not support the selected ${backendChoices.find(c => c.id === a.backend)?.label}.`);
    if (['postgres', 'mysql', 'sqlite'].includes(a.database) && (!supportedDatabases(a.databaseAvailability).includes(a.database) || a.backend === 'none')) errors.push('Server database access requires a supported database and a trusted API.');
    if (a.applicationType === 'client-server' && (a.backend === 'none' || a.connection !== 'https-api')) errors.push('A local client plus server requires a hosted API connected over HTTPS.');
    if (a.applicationType === 'web' && a.backend !== 'none' && !['same-origin', 'https-api'].includes(a.connection)) errors.push('A web client must reach its API through same-origin or remote HTTPS.');
    if (a.applicationType === 'web' && a.backend === 'none' && a.connection !== 'embedded') errors.push('A browser app without an API must use embedded/browser-local state.');
    if (a.applicationType === 'web' && a.backend !== 'none' && ['json', 'indexeddb'].includes(a.database)) errors.push('Choose a server database (or none) for API-owned persistence; browser storage can be documented as a cache.');
  }
  return errors;
}

export function architectureSummary(a: Architecture): string {
  return `- Application type: ${applicationTypes.find(c => c.id === a.applicationType)?.label}\n- Stack selection: ${a.selection}${a.presetId ? ` (${a.presetId})` : ''}\n- Client: ${frontendChoices.find(c => c.id === a.frontend)?.label}\n- API: ${backendChoices.find(c => c.id === a.backend)?.label}\n- Data: ${a.database}\n- Hosting: ${a.hosting}\n- Server database availability (verify at deployment): ${a.databaseAvailability}\n- Connection: ${connectionChoices.find(c => c.id === a.connection)?.label}\n- Database owner: ${a.applicationType === 'plugin' ? 'trusted extension host; never the webview' : a.applicationType === 'local' ? 'local trusted main/native process' : a.backend === 'none' ? 'browser-local state' : 'back-end server only'}\n- Deployment wiring: ${a.applicationType === 'plugin' ? 'VSIX for the desktop extension host; no separate Electron runtime or Inno installer' : a.applicationType === 'client-server' ? 'package desktop client separately from server API; configure HTTPS API base URL at runtime' : a.applicationType === 'web' && a.backend !== 'none' ? 'browser assets plus server API; same-origin routing/reverse proxy when selected' : a.applicationType === 'local' ? 'desktop runtime and local storage; no hosted service' : 'static browser assets only'}`;
}
