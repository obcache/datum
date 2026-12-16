import * as vscode from 'vscode';
import { readFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { defaultFoundation } from './foundation';
import { installProject } from './projectUpgrade';
import { noPM, parsePM, pmErrors, PMProvider } from './pmIntegration';
import { execFile } from './process';

async function json(file: string): Promise<Record<string, any>> { try { return JSON.parse(await readFile(file, 'utf8')); } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}; throw new Error(`Invalid project JSON: ${basename(file)}`); } }
export async function configureCurrentProject(output: vscode.OutputChannel, mode: 'add' | 'upgrade'): Promise<void> {
  if (!vscode.workspace.isTrusted) throw new Error('Trust this workspace before adding project tooling.');
  const folders = vscode.workspace.workspaceFolders?.filter(folder => folder.uri.scheme === 'file') || [];
  const folder = folders.length === 1 ? folders[0] : await vscode.window.showWorkspaceFolderPick({ placeHolder: 'Select the project Datum will update' });
  if (!folder) return;
  const root = folder.uri.fsPath;
  const [pkg, metadata, foundation] = await Promise.all([json(join(root, 'package.json')), json(join(root, '.datum/pm-integration.json')), json(join(root, 'tools/project-mgmt/foundation.json'))]);
  const providers = ['None', 'Parallax', 'Custom'];
  if (metadata.provider && metadata.provider !== 'none') providers.sort((a, b) => Number(b.toLowerCase() === metadata.provider) - Number(a.toLowerCase() === metadata.provider));
  const picked = await vscode.window.showQuickPick(providers.map(label => ({ label, provider: label.toLowerCase() as PMProvider, description: (metadata.provider || 'none') === label.toLowerCase() ? 'Current selection' : undefined })), { title: `Datum: ${mode === 'add' ? 'Add to' : 'Upgrade'} Current Project`, placeHolder: 'PM Integration', ignoreFocusOut: true });
  if (!picked) return;
  let pm = noPM(); let apiKey: string | undefined;
  if (picked.provider !== 'none') {
    const oldConfig = await json(join(root, picked.provider === 'parallax' ? '.parallax/config.json' : '.pm/config.json'));
    const apiUrl = await vscode.window.showInputBox({ title: 'PM API URL', value: oldConfig.apiUrl || '', ignoreFocusOut: true, validateInput: value => pmErrors({ provider: picked.provider, apiUrl: value }).filter(error => !error.includes('contract'))[0] });
    if (apiUrl === undefined) return;
    const entered = await vscode.window.showInputBox({ title: 'PM API Key / Access Token', password: true, ignoreFocusOut: true, prompt: oldConfig.apiKey ? 'Leave empty to retain this project’s existing key.' : 'Stored only in the project’s ignored local config.', validateInput: value => (!value && oldConfig.apiKey) || (value.length > 0 && value.length <= 4096 && !/[\x00-\x20\x7f]/.test(value)) ? undefined : 'Enter a key without whitespace.' });
    if (entered === undefined) return;
    apiKey = entered || oldConfig.apiKey;
    pm = { provider: picked.provider, apiUrl };
    if (picked.provider === 'custom') {
      const files = await vscode.window.showOpenDialog({ canSelectMany: false, canSelectFolders: false, filters: { 'PM contract': ['md', 'txt', 'json', 'yaml', 'yml'] }, openLabel: 'Select API contract' });
      if (!files?.[0]) return;
      if ((await vscode.workspace.fs.stat(files[0])).size > 200000) throw new Error('PM contract exceeds 200,000 bytes.');
      const name = basename(files[0].fsPath).replace(/[^A-Za-z0-9_. -]/g, '-');
      pm.contract = { name: extname(name) ? name : name + '.md', content: Buffer.from(await vscode.workspace.fs.readFile(files[0])).toString('utf8') };
    }
  }
  pm = parsePM(pm);
  const name = String(pkg.name || basename(root)).replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 100) || 'project';
  try {
    await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: `Datum: ${mode === 'add' ? 'Adding to' : 'Upgrading'} ${name}` }, async progress => {
      const result = await installProject(root, { name, parentPath: join(root, '..'), displayName: pkg.displayName || name, description: pkg.description || `${name} project`, isPrivate: pkg.private !== false, foundation: Object.keys(foundation).length ? foundation as any : defaultFoundation('generic'), pmIntegration: pm }, apiKey, mode);
      output.appendLine(`Datum ${mode}: ${result.changed.length} files updated in ${root}. Backups are in .datum-backups/.`);
      apiKey = undefined;
      if (result.configPath) {
        progress.report({ message: 'Resolving PM identity and reconciling project/task history' });
        try { const sync = await execFile('node', [join(root, 'tools/integrations/pm-sync.mjs'), '--adopt', '--after-build'], { cwd: root }); output.appendLine(sync.stdout.trim()); }
        catch { output.appendLine('PM sync warning: local setup completed. Run npm run pm:sync to retry with Node.js 24 and the configured API.'); }
      }
      output.show(true);
    });
  } finally { apiKey = undefined; }
}
