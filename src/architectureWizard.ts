import { applicationTypes, Architecture, backendChoices, connectionChoices, databaseChoices, frontendChoices, hostingChoices, rankedPresets, supportedBackends, supportedDatabases } from './architecture';
import { applyArchitecture, availableChoices, choices, normalizeFoundation, ProjectFoundation } from './foundation';
import { select } from './wizardUi';

export async function configureArchitecture(original: ProjectFoundation): Promise<ProjectFoundation> {
  const type = await select('Application type', applicationTypes.filter(c => c.id !== 'plugin'), original.architecture?.applicationType);
  const previous = original.architecture;
  let platform: ProjectFoundation['platform'] = 'browser';
  if (type.id !== 'web') {
    const os = await select('Client operating system', choices.platform.filter(c => ['windows', 'macos', 'linux', 'desktop'].includes(c.id)), original.platform);
    platform = os.id as typeof platform;
  }
  let hosting: Architecture['hosting'] = 'none';
  let databaseAvailability: Architecture['databaseAvailability'] = 'none';
  let database: Architecture['database'] = 'sqlite';
  if (type.id === 'local') {
    const storage = await select('Local storage', choices.storage.filter(c => ['sqlite', 'json', 'none'].includes(c.id)), previous?.database || 'sqlite');
    database = storage.id as typeof database;
  } else {
    const host = await select('Hosting capabilities', hostingChoices.filter(c => type.id === 'web' || c.id !== 'static'), previous?.hosting);
    hosting = host.id as typeof hosting;
    const db = await select('Server database availability', databaseChoices.filter(c => hosting !== 'static' || c.id === 'none'), previous?.databaseAvailability);
    databaseAvailability = db.id as typeof databaseAvailability;
    database = databaseAvailability === 'none' ? 'none' : databaseAvailability === 'mysql' ? 'mysql' : 'postgres';
  }
  const environment: Architecture = {
    applicationType: type.id as Architecture['applicationType'], hosting, databaseAvailability,
    database, selection: 'custom', frontend: type.id === 'web' ? 'react' : 'electron', backend: type.id === 'local' ? 'none' : 'go',
    connection: type.id === 'local' ? 'local-ipc' : type.id === 'web' ? 'same-origin' : 'https-api'
  };
  const presets = rankedPresets(environment);
  const chosen = await select('Choose a stack', [
    ...presets.map((preset, i) => ({ ...preset, label: `${i + 1}. ${preset.label}`, detail: 'Fixed technologies, deployment and connection wiring' })),
    { id: 'custom', label: 'Custom stack', description: 'Choose each applicable layer and how it connects.', detail: 'Validate the combination before generating.' }
  ], previous?.presetId);
  let architecture = presets.find(preset => preset.id === chosen.id)?.architecture;
  if (!architecture) {
    architecture = { ...environment };
    const client = await select('Custom stack: client layer', frontendChoices.filter(c => type.id === 'web' ? ['react', 'static'].includes(c.id) : ['electron', 'tauri', 'qt'].includes(c.id)), previous?.frontend);
    architecture.frontend = client.id as Architecture['frontend'];
    if (type.id !== 'local') {
      const supported = supportedBackends(hosting);
      const apiChoices = backendChoices.filter(c => c.id === 'none' ? type.id === 'web' : supported.includes(c.id));
      const api = await select('Custom stack: back-end API', apiChoices, previous?.backend);
      architecture.backend = api.id as Architecture['backend'];
      const supportedStorage = architecture.backend === 'none' ? (type.id === 'web' ? ['indexeddb', 'none'] : ['none']) : supportedDatabases(databaseAvailability);
      const storage = await select('Custom stack: data storage', choices.storage.filter(c => supportedStorage.includes(c.id)), previous?.database);
      architecture.database = storage.id as Architecture['database'];
    }
    const wiring = await select('Custom stack: connection between layers', connectionChoices.filter(c => type.id === 'local' ? ['local-ipc', 'embedded'].includes(c.id) : type.id === 'client-server' ? c.id === 'https-api' : architecture!.backend === 'none' ? c.id === 'embedded' : ['same-origin', 'https-api'].includes(c.id)), previous?.connection);
    architecture.connection = wiring.id as Architecture['connection'];
  }
  let foundation = applyArchitecture(original, architecture, platform);
  for (const key of ['packaging', 'connectivity'] as const) {
    const selected = await select(`Application delivery: ${key}`, availableChoices(key, foundation), foundation[key]);
    Object.assign(foundation, { [key]: selected.id });
    foundation = normalizeFoundation(foundation);
  }
  return foundation;
}
