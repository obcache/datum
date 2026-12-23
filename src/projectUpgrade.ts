import { readFile, writeFile, mkdir, lstat, copyFile, rename, rm } from 'node:fs/promises';
import { resolve, relative, isAbsolute, dirname, join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import type { ProjectSpec } from './types';
import { createScaffoldFiles } from './scaffold';
import { pmIgnore, pmAgentSection, pmScripts } from './pmScaffold';
import { parsePM, parallaxApiURL, validatePMCredentials } from './pmIntegration';
import { git } from './gitProcess';

const digest = (content: string) => createHash('sha256').update(content).digest('hex');
const managedText = (content: string) => content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const owns = (hash: unknown, content: string) => hash === digest(content) || hash === digest(managedText(content));
function parsed(content: string | undefined, fallback: object, name: string): any { try { return content === undefined ? fallback : JSON.parse(content.replace(/^\uFEFF/, '')); } catch { throw new Error(`Invalid JSON in ${name}.`); } }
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

export async function readCurrentProject(rootPath: string): Promise<{ pkg: any; metadata: any; foundation: any; seed: any; configuredProviders: string[] }> {
  const root = resolve(rootPath);
  const [pkg, metadata, foundation, seed] = await Promise.all([
    ['package.json', 'package manifest'], ['.datum/pm-integration.json', 'PM ownership manifest'],
    ['tools/project-mgmt/foundation.json', 'project foundation'], ['tools/project-mgmt/manifest.json', 'scaffold manifest']
  ].map(async ([name, label]) => parsed(await read(await target(root, name)), {}, label)));
  const configuredProviders: string[] = [];
  for (const [provider, name] of [['parallax', '.parallax/config.json'], ['custom', '.pm/config.json']]) {
    if (await read(await target(root, name)) !== undefined) configuredProviders.push(provider);
  }
  return { pkg, metadata, foundation, seed, configuredProviders };
}

export async function installProject(rootPath: string, spec: ProjectSpec, apiKey?: string, _mode: 'add' | 'upgrade' | 'auto' = 'auto', options: { projectId?: string } = {}): Promise<{ changed: string[]; preserved: string[]; operation: 'added' | 'upgraded'; configPath?: string }> {
  const root = resolve(rootPath);
  const expected = new Map<string, string | undefined>();
  const pm = parsePM(spec.pmIntegration);
  if (options.projectId !== undefined && !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,35}$/.test(options.projectId)) throw new Error('Use a valid canonical Parallax project ID.');
  const metadataContent = await read(await target(root, '.datum/pm-integration.json'));
  expected.set('.datum/pm-integration.json', metadataContent);
  const oldMetadata = parsed(metadataContent, {}, 'PM ownership manifest');
  const configPath = oldMetadata.provider === pm.provider && typeof oldMetadata.configPath === 'string' ? oldMetadata.configPath : pm.provider === 'parallax' ? '.parallax/config.json' : '.pm/config.json';
  const configContent = pm.provider !== 'none' ? await read(await target(root, configPath)) : undefined;
  const existingConfig = parsed(configContent, {}, 'private PM config');
  if (pm.provider !== 'none') {
    let tracked = '';
    try { tracked = (await git(root, ['ls-files', '--', configPath])).stdout.trim(); } catch { /* A new project may not have Git yet. */ }
    if (tracked) throw new Error('The private PM config is tracked by Git. Untrack it before adding credentials.');
  }
  const credential = apiKey || existingConfig.apiKey;
  const effectiveCredential = process.env[existingConfig.tokenEnv || (pm.provider === 'parallax' ? 'PARALLAX_API_TOKEN' : 'PM_API_TOKEN')] || credential;
  validatePMCredentials(pm, effectiveCredential);
  const seed = parsed(await read(await target(root, 'tools/project-mgmt/manifest.json')), {}, 'scaffold manifest');
  const owned = { ...Object.fromEntries((seed.files || []).map((file: { path: string; sha256: string }) => [file.path, file.sha256])), ...oldMetadata.files };
  const packageFile = await target(root, 'package.json');
  const packageContent = await read(packageFile);
  expected.set('package.json', packageContent);
  const pkg = parsed(packageContent, { name: spec.name, version: '0.1.0', private: true }, 'package manifest');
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
  const preserved: string[] = [];
  const installedHashes: Record<string, string> = { ...oldMetadata.files };
  for (const file of files) {
    if (file.path === '.env.example' && (!spec.foundation || spec.foundation.authentication === 'none')) continue;
    if (['package.json', '.gitignore', '.datum/pm-integration.json'].includes(file.path)) continue;
    const existing = await read(await target(root, file.path));
    expected.set(file.path, existing);
    if (file.path === 'AGENTS.md' || file.path === 'docs/developer/workflow.md') {
      const content = marked(existing || file.content, pm.provider === 'none' ? '' : pmAgentSection);
      if (content !== existing) writes.set(file.path, content);
      continue;
    }
    if (file.path.endsWith('/tasks.json')) { if (existing === undefined) writes.set(file.path, file.content); continue; }
    const integrationExample = /^\.(parallax|pm)\/config\.example\.json$/.test(file.path);
    const integrationOwned = file.path.startsWith('tools/integrations/') || file.path === 'docs/developer/pm-integration.md' || integrationExample || file.path.startsWith('docs/developer/pm-contract.');
    const frameworkOwned = (file.path.startsWith('tools/project-mgmt/') && !['tools/project-mgmt/manifest.json', 'tools/project-mgmt/foundation.json'].includes(file.path)) || ['docs/developer/project-gravity.md', 'docs/developer/engineering-geometry.md'].includes(file.path);
    if (file.path.endsWith('pm-custom.mjs') && existing !== undefined) continue;
    if (existing === undefined) writes.set(file.path, file.content);
    else if (integrationOwned && managedText(existing) !== file.content) {
      if (!owns(owned[file.path], existing)) {
        // Reference examples are not runtime configuration. Keep local changes
        // without claiming their ownership or preventing the client from updating.
        if (integrationExample) { preserved.push(file.path); continue; }
        throw new Error(`Preserved a locally edited integration file: ${file.path}. Review/merge it before retrying Update.`);
      }
      writes.set(file.path, file.content);
    } else if (frameworkOwned && managedText(existing) !== file.content) {
      if (owns(owned[file.path], existing)) writes.set(file.path, file.content);
      else { preserved.push(file.path); continue; }
    }
    if ((integrationOwned || frameworkOwned) && !file.path.endsWith('pm-custom.mjs')) installedHashes[file.path] = digest(file.content);
  }
  if (pkg.type === 'module' && await read(await target(root, 'tools/project-mgmt/package.json')) === undefined) { writes.set('tools/project-mgmt/package.json', '{"private":true,"type":"commonjs"}\n'); expected.set('tools/project-mgmt/package.json', undefined); }
  const ignoreContent = await read(await target(root, '.gitignore'));
  expected.set('.gitignore', ignoreContent);
  const ignore = ignoreContent || '';
  const ignored = new Set(ignore.split(/\r?\n/).map(line => line.trim()));
  const missingIgnores = pmIgnore.split('\n').filter(line => line && !line.startsWith('#') && !ignored.has(line));
  if (missingIgnores.length) writes.set('.gitignore', ignore.trimEnd() + '\n\n# Private PM credentials and state\n' + missingIgnores.join('\n') + '\n');
  writes.set('package.json', JSON.stringify(pkg, null, 2) + '\n');
  writes.set('.datum/pm-integration.json', JSON.stringify({ schemaVersion: 1, provider: pm.provider, configPath: pm.provider === 'none' ? undefined : configPath, generatorVersion: JSON.parse(readFileSyncPackage()).version, files: installedHashes, hooks }, null, 2) + '\n');
  const changed: string[] = [];
  const backup = `.datum-backups/${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`;
  for (const name of writes.keys()) if (await read(await target(root, name)) !== expected.get(name)) throw new Error(`The project file ${name} changed during Update. Retry after the other edit completes; it was preserved.`);
  if (pm.provider !== 'none' && await read(await target(root, configPath)) !== configContent) throw new Error('PM configuration changed during Update. Retry after the other edit completes; it was preserved.');
  // All conflicts are checked before any public file is changed. Existing files
  // get ignored project-local backups; application sources/scripts are preserved.
  for (const [name, content] of writes) {
    const file = await target(root, name), existing = await read(file);
    if (existing !== expected.get(name)) throw new Error(`The project file ${name} changed during Update. Retry; the concurrent edit was preserved.`);
    if (existing === content) continue;
    if (existing !== undefined) {
      const copy = await target(root, `${backup}/${name}`); await mkdir(dirname(copy), { recursive: true }); await copyFile(file, copy);
    }
    await mkdir(dirname(file), { recursive: true }); await writeFile(file, content, 'utf8'); changed.push(name);
  }
  if (pm.provider !== 'none') {
    const config = { ...existingConfig, schemaVersion: 1, apiUrl: pm.provider === 'parallax' ? parallaxApiURL(pm.apiUrl) : pm.apiUrl, apiKey: credential, externalProjectId: existingConfig.externalProjectId || `datum:${randomUUID()}`, tokenEnv: existingConfig.tokenEnv || (pm.provider === 'parallax' ? 'PARALLAX_API_TOKEN' : 'PM_API_TOKEN') };
    if (options.projectId !== undefined) {
      config.projectId = options.projectId;
    }
    const file = await target(root, configPath), temporary = `${file}.${randomUUID()}.tmp`;
    if (await read(file) !== configContent) throw new Error('PM configuration changed during Update. Retry; the new credentials were preserved.');
    const content = JSON.stringify(config, null, 2) + '\n';
    if (await read(file) !== content) {
      await mkdir(dirname(file), { recursive: true });
      if (await read(file) !== undefined) {
        const copy = await target(root, `${backup}/${configPath}`); await mkdir(dirname(copy), { recursive: true }); await copyFile(file, copy);
      }
      try { await writeFile(temporary, content, { flag: 'wx', mode: 0o600 }); await rename(temporary, file); }
      finally { await rm(temporary, { force: true }); }
      changed.push(configPath);
    }
  }
  const operation = oldMetadata.schemaVersion || ['datum', 'reponator'].includes(seed.generator) ? 'upgraded' : 'added';
  return { changed, preserved, operation, ...(pm.provider !== 'none' ? { configPath } : {}) };
}
import { readFileSync } from 'node:fs';
const readFileSyncPackage = () => readFileSync(join(__dirname, '../package.json'), 'utf8');
