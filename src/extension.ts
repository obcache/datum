import * as vscode from 'vscode';
import { mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import type { ProjectInput } from './input';
import { BuilderPanel } from './builderPanel';
import { ensureLocalDestination, ensureRequiredGit } from './validation';
import { GitHubClient } from './github';
import { createScaffoldFiles, writeScaffoldFiles } from './scaffold';
import { assertRepositoryRoot, getGitAuthor, initializeLocalRepository, publishInitialCommit, publishCurrentBranch, validateGitHubRemote } from './git';
import { git } from './gitProcess';
import { writeLocalBootstrap } from './localSecrets';
import { completeProjectOpen, openProject } from './workspace';
import { rememberParentPath } from './pathPreferences';
import { builderDraftKey } from './builderPreferences';
import { noPM, validatePMCredentials } from './pmIntegration';
import { writePMConfig } from './pmScaffold';
import { execFile } from './process';
import { configureCurrentProject } from './currentProject';

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel('Datum');
  let busy = false;
  const builder = new BuilderPanel(context, async (input, report) => {
    if (busy) throw new Error('A Datum operation is already running.');
    busy = true;
    try { return await createProject(context, output, input, report); }
    finally { busy = false; }
  });
  const run = (operation: () => Promise<void>) => async () => {
    if (busy) { await vscode.window.showInformationMessage('A Datum operation is already running.'); return; }
    busy = true;
    try { await operation(); }
    catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      output.appendLine(message);
      output.show(true);
      await vscode.window.showErrorMessage(`Datum: ${message}`);
    } finally { busy = false; }
  };
  context.subscriptions.push(output,
    vscode.commands.registerCommand('datum.createProject', () => builder.show()),
    vscode.commands.registerCommand('datum.finishPublishing', run(() => finishPublishing(context, output))),
    vscode.commands.registerCommand('datum.updateCurrentProject', run(() => configureCurrentProject(output))),
    vscode.commands.registerCommand('datum.addToCurrentProject', run(() => configureCurrentProject(output))),
    vscode.commands.registerCommand('datum.upgradeCurrentProject', run(() => configureCurrentProject(output)))
  );
  void completeProjectOpen(context).catch(error => output.appendLine(`Project open: ${String(error)}`));
}

export function deactivate(): void {}

export async function createProject(context: vscode.ExtensionContext, output: vscode.OutputChannel, input: ProjectInput, reportStatus: (message: string) => void): Promise<boolean> {
  const { spec } = input;
  let projectPath = '';
  let stage = 'preflight';
  let reserved = false;
  try {
    validatePMCredentials(spec.pmIntegration || noPM(), input.pmApiKey);
    await ensureRequiredGit();
    projectPath = await ensureLocalDestination(spec);
    await rememberParentPath(spec.parentPath);
    await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: `Creating ${spec.name}`, cancellable: false }, async progress => {
      const report = (message: string) => { stage = message; progress.report({ message }); output.appendLine(message); reportStatus(message); };
      // Authentication and remote operations exist only in the explicitly selected path.
      let session: vscode.AuthenticationSession | undefined;
      let github: GitHubClient | undefined;
      let user: import('./types').GitHubUser | undefined;
      if (spec.publishToGitHub) {
        report('Requesting GitHub session');
        session = await vscode.authentication.getSession('github', ['repo'], { createIfNone: true });
        github = new GitHubClient(session.accessToken);
        user = await github.getCurrentUser();
        await github.assertRepositoryAvailable(user.login, spec.name);
      }

      report('Generating project foundation and workflow');
      const files = createScaffoldFiles(spec);
      // Exclusive reservation prevents writing into a folder created during the wizard.
      await mkdir(projectPath);
      reserved = true;
      await writeScaffoldFiles(projectPath, files);
      await writePMConfig(projectPath, spec, input.pmApiKey);
      input.pmApiKey = undefined;
      await writeLocalBootstrap(projectPath, spec, input.bootstrapPassword);
      input.bootstrapPassword = undefined;
      const author = user ? await getGitAuthor(projectPath, user) : undefined;
      await initializeLocalRepository(projectPath, author);
      if (spec.pmIntegration?.provider && spec.pmIntegration.provider !== 'none') {
        report('Synchronizing initial PM project and tasks');
        try {
          const result = await execFile('node', [join(projectPath, 'tools/integrations/pm-sync.mjs'), '--adopt', '--after-build'], { cwd: projectPath });
          output.appendLine(result.stdout.trim());
          if (result.stderr.trim()) output.appendLine(result.stderr.trim());
        } catch {
          output.appendLine('PM sync warning: local project is ready; run npm run pm:sync to retry with local Node.js 24 and the configured credentials.');
        }
      }

      if (github && session && author) {
        report('Creating GitHub repository');
        const repo = await github.createRepository(spec);
        if (!validateGitHubRemote(repo.cloneUrl)) throw new Error('GitHub returned an unexpected clone URL.');
        output.appendLine(`Project: ${projectPath}\nRemote: ${repo.cloneUrl}`);
        report('Assigning origin, committing and publishing main');
        await publishInitialCommit(projectPath, repo.cloneUrl, author, 'chore: bootstrap project foundation', session.accessToken);
        report('Verified project root, origin and published main');
      } else {
        await assertRepositoryRoot(projectPath);
        report('Created local project on main; ready for your first implementation commit');
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    output.appendLine(`Failed at ${stage}: ${message}`);
    output.show(true);
    // A notification can remain visible indefinitely. Release creation/busy state
    // now while keeping its explicit recovery action available to the user.
    void (async () => {
      const action = await vscode.window.showErrorMessage(
        `Datum failed at ${stage}: ${message}${reserved ? ' Local files are preserved. Review the output before retrying.' + (spec.publishToGitHub ? ' Use Datum: Finish Publishing Project if the remote was created.' : '') : ''}`,
        ...(reserved ? ['Open Project'] : [])
      );
      if (action === 'Open Project') await openProject(context, projectPath);
    })().catch(error => output.appendLine(`Recovery action failed: ${error instanceof Error ? error.message : String(error)}`));
    return false;
  }
  finally { input.bootstrapPassword = undefined; input.pmApiKey = undefined; }
  // Folder opening can end this host, so all work and progress disposal must finish first.
  await context.globalState.update(builderDraftKey, undefined);
  await openProject(context, projectPath);
  return true;
}

async function finishPublishing(context: vscode.ExtensionContext, output: vscode.OutputChannel): Promise<void> {
  const folders = await vscode.window.showOpenDialog({ canSelectFiles: false, canSelectFolders: true, canSelectMany: false, openLabel: 'Select project to finish publishing' });
  if (!folders?.length) return;
  const projectPath = folders[0].fsPath;
  await ensureRequiredGit();
  await access(join(projectPath, '.git'));
  await assertRepositoryRoot(projectPath);
  let origin = '';
  try { origin = (await git(projectPath, ['remote', 'get-url', 'origin'])).stdout.trim(); } catch {}
  const url = await vscode.window.showInputBox({
    title: 'Existing GitHub repository URL', value: origin, ignoreFocusOut: true,
    prompt: 'Finish publishing this local folder to an existing GitHub repository.',
    validateInput: value => validateGitHubRemote(value.trim()) ? undefined : 'Use https://github.com/OWNER/REPO.git'
  });
  if (url === undefined) return;
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'Finishing project publication' }, async () => {
    const session = await vscode.authentication.getSession('github', ['repo'], { createIfNone: true });
    let hasCommit = true;
    try { await git(projectPath, ['rev-parse', '--verify', 'HEAD']); } catch { hasCommit = false; }
    if (hasCommit) {
      if ((await git(projectPath, ['status', '--porcelain'])).stdout.trim()) throw new Error('Commit or stash current changes before finishing publication.');
      await publishCurrentBranch(projectPath, url.trim(), session.accessToken);
    } else {
      const user = await new GitHubClient(session.accessToken).getCurrentUser();
      await publishInitialCommit(projectPath, url.trim(), await getGitAuthor(projectPath, user), 'chore: finish project bootstrap', session.accessToken);
    }
    output.appendLine(`Verified and published: ${projectPath}\nRemote: ${url.trim()}`);
  });
  await openProject(context, projectPath);
}
