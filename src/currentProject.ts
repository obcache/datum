import * as vscode from 'vscode';
import { readFile } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { defaultFoundation } from './foundation';
import { installProject, readCurrentProject } from './projectUpgrade';
import { noPM, parsePM, parallaxApiURL, pmErrors, PMProvider } from './pmIntegration';
import { execFile } from './process';

async function json(file: string): Promise<Record<string, any>> {
  try { return JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, '')); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}; throw new Error(`Invalid project JSON: ${basename(file)}`); }
}
function configFile(root: string, name: string): string {
  const file = resolve(root, name), within = relative(root, file);
  if (!within || within.startsWith('..') || isAbsolute(within)) throw new Error('PM configuration must remain inside the project.');
  return file;
}
function validKey(value: unknown): value is string { return typeof value === 'string' && value.length > 0 && value.length <= 4096 && !/[\x00-\x20\x7f]/.test(value); }
interface Connection {
  project?: { id: string; name: string };
  projects: { id: string; name: string }[];
  matches: { id: string; name: string }[];
  unavailableId: boolean;
  canCreate: boolean;
}
async function inspect(root: string, path: string): Promise<Connection> {
  const result = await execFile('node', [join(__dirname, 'assets/pm/pm-sync.mjs'), '--inspect', '--config', path], { cwd: root });
  try { return JSON.parse(result.stdout); } catch { throw new Error('Parallax connection inspection returned an invalid result.'); }
}
async function chooseProject(connection: Connection): Promise<string | undefined | null> {
  if (connection.project) return connection.project.id;
  if (!connection.projects.length) {
    if (connection.canCreate && !connection.unavailableId) return undefined;
    throw new Error('No existing Parallax project is accessible. Select this project in the integration access list. Registration permission alone does not grant access to pre-existing projects.');
  }
  const choices = connection.projects.map(project => ({ label: project.name, description: project.id, id: project.id }));
  if (connection.canCreate && !connection.unavailableId) choices.push({ label: 'Register a new project', description: 'Use only when this repository has no existing portal project', id: '' });
  const selected = await vscode.window.showQuickPick(choices, { title: 'Select the existing Parallax project', placeHolder: 'Choose its canonical project; ambiguous names are never selected automatically', ignoreFocusOut: true });
  return selected ? selected.id || undefined : null;
}

export async function configureCurrentProject(output: vscode.OutputChannel): Promise<void> {
  if (!vscode.workspace.isTrusted) throw new Error('Trust this workspace before updating project tooling.');
  const folders = vscode.workspace.workspaceFolders?.filter(folder => folder.uri.scheme === 'file') || [];
  const folder = folders.length === 1 ? folders[0] : await vscode.window.showWorkspaceFolderPick({ placeHolder: 'Select the project Datum will update' });
  if (!folder) return;
  const root = folder.uri.fsPath;
  const { pkg, metadata, foundation, seed, configuredProviders } = await readCurrentProject(root);
  let provider: PMProvider | undefined = ['none', 'parallax', 'custom'].includes(metadata.provider) ? metadata.provider : configuredProviders.length === 1 ? configuredProviders[0] as PMProvider : undefined;
  if (!provider) {
    const selected = await vscode.window.showQuickPick(['None', 'Parallax', 'Custom'], { title: 'Datum: Update Current Project', placeHolder: 'PM Integration', ignoreFocusOut: true });
    if (!selected) return;
    provider = selected.toLowerCase() as PMProvider;
  }
  let pm = noPM(), apiKey: string | undefined, selectedProjectId: string | undefined, settingsChanged = false;
  let relativeConfig = provider === 'parallax' ? '.parallax/config.json' : '.pm/config.json';
  if (metadata.provider === provider && typeof metadata.configPath === 'string') relativeConfig = metadata.configPath;
  const oldConfig = provider === 'none' ? {} : await json(configFile(root, relativeConfig));
  if (provider !== 'none') {
    let apiUrl = oldConfig.apiUrl;
    try {
      if (provider === 'parallax') apiUrl = parallaxApiURL(apiUrl);
      else if (!apiUrl) throw new Error('Missing URL');
      else { const error = pmErrors({ provider, apiUrl }).find(error => !error.includes('contract')); if (error) throw new Error(error); }
    } catch {
      settingsChanged = true;
      apiUrl = await vscode.window.showInputBox({ title: provider === 'parallax' ? 'Parallax portal or API URL' : 'PM API URL', value: oldConfig.apiUrl || '',
        prompt: provider === 'parallax' ? 'Use https://host.domain or the full /api/index.php API URL. Both are supported.' : 'Enter the endpoint described by your contract.', ignoreFocusOut: true,
        validateInput: value => { try { if (provider === 'parallax') parallaxApiURL(value); else new URL(value); return undefined; } catch (error) { return (error as Error).message; } } });
      if (apiUrl === undefined) return;
    }
    const environmentKey = process.env[oldConfig.tokenEnv || (provider === 'parallax' ? 'PARALLAX_API_TOKEN' : 'PM_API_TOKEN')];
    if (environmentKey !== undefined && !validKey(environmentKey)) throw new Error('The PM token environment override is invalid. Correct it before updating; the saved key was preserved.');
    if (!validKey(environmentKey || oldConfig.apiKey)) {
      const entered = await vscode.window.showInputBox({ title: 'PM API Key / Access Token', password: true, ignoreFocusOut: true, prompt: 'Stored only in this project’s ignored local config.', validateInput: value => validKey(value) ? undefined : 'Enter a key without whitespace.' });
      if (entered === undefined) return;
      apiKey = entered;
    }
    pm = { provider, apiUrl };
    if (provider === 'custom') {
      const existing = Object.keys(metadata.files || {}).filter(name => /^docs\/developer\/pm-contract\.(md|txt|json|ya?ml)$/i.test(name));
      if (existing.length === 1) pm.contract = { name: basename(existing[0]), content: await readFile(configFile(root, existing[0]), 'utf8') };
      else {
        const files = await vscode.window.showOpenDialog({ canSelectMany: false, canSelectFolders: false, filters: { 'PM contract': ['md', 'txt', 'json', 'yaml', 'yml'] }, openLabel: 'Select API contract' });
        if (!files?.[0]) return;
        if ((await vscode.workspace.fs.stat(files[0])).size > 200000) throw new Error('PM contract exceeds 200,000 bytes.');
        const name = basename(files[0].fsPath);
        pm.contract = { name: extname(name) ? name : name + '.md', content: Buffer.from(await vscode.workspace.fs.readFile(files[0])).toString('utf8') };
      }
    }
    if (provider === 'parallax' && oldConfig.apiUrl && validKey(environmentKey || oldConfig.apiKey) && !apiKey && !settingsChanged) {
      const selected = await chooseProject(await inspect(root, relativeConfig));
      if (selected === null) return;
      selectedProjectId = selected;
    }
  }
  pm = parsePM(pm);
  const name = String(pkg.name || basename(root)).replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 100) || 'project';
  const spec = { name, parentPath: dirname(root), displayName: pkg.displayName || seed.project?.displayName || pkg.name || basename(root),
    description: pkg.description || `${name} project`, isPrivate: pkg.private !== false, foundation: Object.keys(foundation).length ? foundation : defaultFoundation('generic'), pmIntegration: pm };
  try {
    await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: `Datum: Updating ${name}` }, async progress => {
      let result = await installProject(root, spec, apiKey, 'auto', { projectId: selectedProjectId });
      apiKey = undefined;
      if (provider === 'parallax' && selectedProjectId === undefined) {
        const selected = await chooseProject(await inspect(root, result.configPath!));
        if (selected === null) return;
        if (selected) { selectedProjectId = selected; const bound = await installProject(root, spec, undefined, 'auto', { projectId: selected }); result = { ...result, changed: [...new Set([...result.changed, ...bound.changed])] }; }
      }
      output.appendLine(`Datum framework ${result.operation}: ${result.changed.length} files updated in ${root}. Backups are in .datum-backups/.`);
      if (result.preserved.length) output.appendLine(`Preserved customized project files: ${result.preserved.join(', ')}`);
      if (result.configPath) {
        progress.report({ message: 'Reconciling the existing PM project and task history' });
        try {
          const sync = await execFile('node', [join(root, 'tools/integrations/pm-sync.mjs'), '--reconcile', '--skip-assets'], { cwd: root, timeout: 300000 });
          output.appendLine(sync.stdout.trim());
          output.appendLine('Asset inventory retained. Successful builds/packages deliver binaries and images; pm:upload retries them separately.');
        } catch (error) {
          output.appendLine((error as Error).message);
          await vscode.window.showWarningMessage('Datum framework updated; PM synchronization needs attention. See the Datum Output channel for the failing resource and recovery details.');
        }
      }
      output.show(true);
    });
  } finally { apiKey = undefined; }
}
