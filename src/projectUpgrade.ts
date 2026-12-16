import { readFile, writeFile, mkdir, lstat, copyFile, rename } from 'node:fs/promises';
import { resolve, relative, isAbsolute, dirname, join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import type { ProjectSpec } from './types';
import { createScaffoldFiles } from './scaffold';
import { pmIgnore, pmAgentSection, pmScripts } from './pmScaffold';
import { parsePM, parallaxApiURL, validatePMCredentials } from './pmIntegration';
import { git } from './gitProcess';

const digest = (content: string) => createHash('sha256').update(content).digest('hex');
function parsed(content: string | undefined, fallback: object, name: string): any { try { return content === undefined ? fallback : JSON.parse(content); } catch { throw new Error(`Invalid JSON in ${name}.`); } }
async function read(file: string): Promise<string | undefined> { try { return await readFile(file, 'utf8'); } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error; } }
async function target(root: string, name: string): Promise<string> {
  const file = resolve(root, name), rel = relative(root, file);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error('Datum managed files must stay inside the project.');
  let current = root;
  for (const segment of rel.split(/[\\/]/)) {
    current = join(current, segment);
    try { if ((await lstat(current)).isSymbolicLink()) throw new Error(`Refusing a symbolic-link managed path: ${name}`); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  }
  return file;
}
function marked(text: string, block: string): string {
  const pattern = /\n?<!-- datum:pm:start -->[\s\S]*?<!-- datum:pm:end -->\n?/;
  return pattern.test(text) ? text.replace(pattern, block ? '\n' + block : '\n') : text.trimEnd() + (block ? '\n\n' + block : '\n');
}

export async function installProject(rootPath: string, spec: ProjectSpec, apiKey: string | undefined, mode: 'add' | 'upgrade'): Promise<{ changed: string[]; configPath?: string }> {
  const root = resolve(rootPath);
  const pm = parsePM(spec.pmIntegration);
  const configPath = pm.provider === 'parallax' ? '.parallax/config.json' : '.pm/config.json';
  const existingConfig = pm.provider !== 'none' ? parsed(await read(await target(root, configPath)), {}, 'private PM config') : {};
  if (pm.provider !== 'none') {
    let tracked = '';
    try { tracked = (await git(root, ['ls-files', '--', configPath])).stdout.trim(); } catch { /* A new project may not have Git yet. */ }
    if (tracked) throw new Error('The private PM config is tracked by Git. Untrack it before adding credentials.');
  }
  const credential = apiKey || existingConfig.apiKey;
  validatePMCredentials(pm, credential);
  const oldMetadata = parsed(await read(await target(root, '.datum/pm-integration.json')), {}, 'PM ownership manifest');
  const seed = parsed(await read(await target(root, 'tools/project-mgmt/manifest.json')), {}, 'scaffold manifest');
  const owned = { ...Object.fromEntries((seed.files || []).map((file: { path: string; sha256: string }) => [file.path, file.sha256])), ...oldMetadata.files };
  const packageFile = await target(root, 'package.json');
  const pkg = JSON.parse(await read(packageFile) || JSON.stringify({ name: spec.name, version: '0.1.0', private: true }));
  const files = createScaffoldFiles(spec);
  const generatedPackage = JSON.parse(files.find(file => file.path === 'package.json')!.content);
  pkg.scripts ||= {};
  for (const [key, value] of Object.entries(generatedPackage.scripts)) if (!(key in pkg.scripts) && !['postbuild', 'postpackage'].includes(key)) pkg.scripts[key] = value;
  const hooks = { ...oldMetadata.hooks };
  for (const hook of ['postbuild', 'postpackage']) {
    const command = pmScripts(spec)[hook];
    const current = pkg.scripts[hook] || '';
    if (command) {
      if (!current.includes('tools/integrations/pm-sync.mjs --after-build')) {
        hooks[hook] = current;
        pkg.scripts[hook] = current ? `${current} && ${command}` : command;
      }
    } else if (current.includes('tools/integrations/pm-sync.mjs --after-build')) {
      const suffix = 'node tools/integrations/pm-sync.mjs --after-build';
      if (current === suffix || current.endsWith(' && ' + suffix)) {
        const restored = current === suffix ? '' : current.slice(0, -(' && ' + suffix).length);
        if (restored) pkg.scripts[hook] = restored; else delete pkg.scripts[hook];
      } else throw new Error(`Review the edited ${hook} hook before disabling PM integration.`);
    }
  }
  const writes = new Map<string, string>();
  const installedHashes: Record<string, string> = { ...oldMetadata.files };
  for (const file of files) {
    if (file.path === '.env.example' && (!spec.foundation || spec.foundation.authentication === 'none')) continue;
    if (['package.json', '.gitignore', '.datum/pm-integration.json'].includes(file.path)) continue;
    const existing = await read(await target(root, file.path));
    if (file.path === 'AGENTS.md' || file.path === 'docs/developer/workflow.md') {
      const content = marked(existing || file.content, pm.provider === 'none' ? '' : pmAgentSection);
      if (content !== existing) writes.set(file.path, content);
      continue;
    }
    if (file.path.endsWith('/tasks.json')) { if (existing === undefined) writes.set(file.path, file.content); continue; }
    const integrationOwned = file.path.startsWith('tools/integrations/') || file.path === 'docs/developer/pm-integration.md' || file.path.includes('/config.example.json') || file.path.startsWith('docs/developer/pm-contract.');
    if (file.path.endsWith('pm-custom.mjs') && existing !== undefined) continue;
    if (existing === undefined) writes.set(file.path, file.content);
    else if (integrationOwned && existing !== file.content) {
      if (owned[file.path] !== digest(existing)) throw new Error(`Preserved a locally edited integration file: ${file.path}. Review/merge it before Upgrade.`);
      writes.set(file.path, file.content);
    }
    if (integrationOwned && !file.path.endsWith('pm-custom.mjs')) installedHashes[file.path] = digest(file.content);
  }
  if (pkg.type === 'module' && await read(await target(root, 'tools/project-mgmt/package.json')) === undefined) writes.set('tools/project-mgmt/package.json', '{"private":true,"type":"commonjs"}\n');
  const ignore = await read(await target(root, '.gitignore')) || '';
  const ignored = new Set(ignore.split(/\r?\n/).map(line => line.trim()));
  const missingIgnores = pmIgnore.split('\n').filter(line => line && !line.startsWith('#') && !ignored.has(line));
  if (missingIgnores.length) writes.set('.gitignore', ignore.trimEnd() + '\n\n# Private PM credentials and state\n' + missingIgnores.join('\n') + '\n');
  writes.set('package.json', JSON.stringify(pkg, null, 2) + '\n');
  writes.set('.datum/pm-integration.json', JSON.stringify({ schemaVersion: 1, provider: pm.provider, configPath: pm.provider === 'none' ? undefined : configPath, generatorVersion: JSON.parse(readFileSyncPackage()).version, files: installedHashes, hooks }, null, 2) + '\n');
  const changed: string[] = [];
  const backup = `.datum-backups/${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`;
  // All conflicts are checked before any public file is changed. Existing files
  // get ignored project-local backups; application sources/scripts are preserved.
  for (const [name, content] of writes) {
    const file = await target(root, name), existing = await read(file);
    if (existing === content) continue;
    if (existing !== undefined) {
      const copy = await target(root, `${backup}/${name}`); await mkdir(dirname(copy), { recursive: true }); await copyFile(file, copy);
    }
    await mkdir(dirname(file), { recursive: true }); await writeFile(file, content, 'utf8'); changed.push(name);
  }
  if (pm.provider !== 'none') {
    const config = { ...existingConfig, schemaVersion: 1, apiUrl: pm.provider === 'parallax' ? parallaxApiURL(pm.apiUrl) : pm.apiUrl, apiKey: credential, externalProjectId: existingConfig.externalProjectId || `datum:${randomUUID()}`, tokenEnv: existingConfig.tokenEnv || (pm.provider === 'parallax' ? 'PARALLAX_API_TOKEN' : 'PM_API_TOKEN') };
    const file = await target(root, configPath), temporary = `${file}.${randomUUID()}.tmp`;
    await mkdir(dirname(file), { recursive: true }); await writeFile(temporary, JSON.stringify(config, null, 2) + '\n', { flag: 'wx', mode: 0o600 }); await rename(temporary, file);
    changed.push(configPath);
  }
  return { changed, ...(pm.provider !== 'none' ? { configPath } : {}) };
}
import { readFileSync } from 'node:fs';
const readFileSyncPackage = () => readFileSync(join(__dirname, '../package.json'), 'utf8');
