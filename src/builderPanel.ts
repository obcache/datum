import * as vscode from 'vscode';
import { randomBytes } from 'node:crypto';
import { resolve, basename } from 'node:path';
import { builderAdvisories, builderSpec, defaultBuilder, parseBuilder } from './builder';
import { builderHtml } from './builderHtml';
import { suggestedParentPath } from './pathPreferences';
import type { ProjectInput } from './input';
import { exportBuilder, importBuilder, maxDocumentBytes } from './interchange';
import { builderDraftKey, builderLayoutKey, parseDraft } from './builderPreferences';
import { validatePMCredentials } from './pmIntegration';

type CreateProject = (input: ProjectInput, report: (message: string) => void) => Promise<boolean>;
const suppressionKey = 'builder.suppressedAdvisories.v1';

export class BuilderPanel {
  private panel?: vscode.WebviewPanel;
  private creating = false;
  constructor(private readonly context: vscode.ExtensionContext, private readonly createProject: CreateProject) {}

  show(): void {
    if (this.panel) { this.panel.reveal(); return; }
    const dist = vscode.Uri.joinPath(this.context.extensionUri, 'dist');
    const resources = vscode.Uri.joinPath(dist, 'assets', 'builder');
    const panel = vscode.window.createWebviewPanel('datum.builder', 'Datum: Project Builder', vscode.ViewColumn.Active, {
      enableScripts: true, localResourceRoots: [resources, dist]
    });
    this.panel = panel;
    this.icon(this.creating ? 'active' : 'idle');
    const nonce = randomBytes(24).toString('base64');
    panel.webview.html = builderHtml(panel.webview.asWebviewUri(vscode.Uri.joinPath(dist, 'webview.js')).toString(), panel.webview.asWebviewUri(vscode.Uri.joinPath(resources, 'builder.css')).toString(), panel.webview.cspSource, nonce);
    const receive = panel.webview.onDidReceiveMessage((message: unknown) => { void this.handle(panel, message).catch(error => this.post(panel, { type: 'error', busy: this.creating, message: error instanceof Error ? error.message : 'Builder request failed.' })); });
    panel.onDidDispose(() => { receive.dispose(); if (this.panel === panel) this.panel = undefined; });
    this.context.subscriptions.push(panel);
  }

  private post(_panel: vscode.WebviewPanel, message: unknown): void { if (this.panel) void this.panel.webview.postMessage(message); }
  private icon(state: 'idle' | 'active' | 'warning'): void {
    if (this.panel) this.panel.iconPath = vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'assets', 'brand', `${state}.svg`);
  }
  private suppressions(): string[] {
    const stored = this.context.globalState.get<unknown>(suppressionKey, []);
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string' && id.length < 500).slice(-500) : [];
  }

  private async handle(panel: vscode.WebviewPanel, value: unknown): Promise<void> {
    if (!value || typeof value !== 'object') throw new Error('Invalid builder message.');
    const message = value as Record<string, unknown>;
    if (message.type === 'ready') {
      const state = defaultBuilder(suggestedParentPath());
      let draft;
      try {
        draft = parseDraft(this.context.globalState.get(builderDraftKey) || { mode: 'easy', ...this.context.globalState.get<object>(builderLayoutKey), document: state });
      } catch { /* Ignore obsolete or damaged drafts. */ }
      this.post(panel, { type: 'initialize', state, draft, suppressed: this.suppressions(), busy: this.creating });
      return;
    }
    if (this.creating) throw new Error('Project creation is already running.');
    if (message.type === 'browseContract') {
      const selected = await vscode.window.showOpenDialog({ canSelectMany: false, canSelectFolders: false, canSelectFiles: true, filters: { 'PM contract document': ['md', 'txt', 'json', 'yaml', 'yml'] }, openLabel: 'Select PM contract' });
      if (!selected?.[0]) return;
      if ((await vscode.workspace.fs.stat(selected[0])).size > 200000) throw new Error('PM contract document exceeds 200,000 bytes.');
      const content = Buffer.from(await vscode.workspace.fs.readFile(selected[0])).toString('utf8');
      this.post(panel, { type: 'contract', contract: { name: basename(selected[0].fsPath), content } });
      return;
    }
    if (message.type === 'saveDraft') {
      const draft = parseDraft(message.draft);
      const { document: _document, ...layout } = draft;
      await this.context.globalState.update(builderDraftKey, draft);
      await this.context.globalState.update(builderLayoutKey, layout);
      return;
    }
    if (message.type === 'import') {
      const selected = await vscode.window.showOpenDialog({ canSelectMany: false, canSelectFolders: false, canSelectFiles: true, filters: { 'Datum configuration': ['json'] }, openLabel: 'Import configuration' });
      if (!selected?.[0]) return;
      if ((await vscode.workspace.fs.stat(selected[0])).size > maxDocumentBytes) throw new Error('Datum configuration exceeds 1 MiB.');
      const state = importBuilder(Buffer.from(await vscode.workspace.fs.readFile(selected[0])).toString('utf8'));
      this.post(panel, { type: 'imported', state });
      return;
    }
    if (message.type === 'browse') {
      const result = await vscode.window.showOpenDialog({ canSelectFiles: false, canSelectFolders: true, canSelectMany: false, openLabel: 'Select project parent folder' });
      if (result?.[0]) this.post(panel, { type: 'folder', path: result[0].fsPath });
      return;
    }
    if (message.type === 'restoreAdvisories') {
      await this.context.globalState.update(suppressionKey, []);
      this.post(panel, { type: 'suppressions', suppressed: [] }); return;
    }
    const state = parseBuilder(message.state);
    if (message.type === 'export') {
      const content = exportBuilder(state);
      const target = await vscode.window.showSaveDialog({ filters: { 'Datum configuration': ['json'] }, defaultUri: vscode.Uri.file(resolve(state.parentPath || '.', `${state.name || 'project'}.datum.json`)), saveLabel: 'Export configuration' });
      if (target) {
        await vscode.workspace.fs.writeFile(target, Buffer.from(content, 'utf8'));
        this.post(panel, { type: 'notice', message: 'Configuration exported without passwords.' });
      }
      return;
    }
    if (message.type === 'research' || message.type === 'suppress') {
      const advisory = builderAdvisories(state).find(a => a.id === message.id);
      if (!advisory) throw new Error('Unknown advisory.');
      if (message.type === 'research') await vscode.env.openExternal(vscode.Uri.parse(advisory.searchUrl));
      else {
        const suppressed = [...new Set([...this.suppressions(), advisory.id])].slice(-500);
        await this.context.globalState.update(suppressionKey, suppressed);
        this.post(panel, { type: 'suppressions', suppressed });
      }
      return;
    }
    if (message.type !== 'create') throw new Error('Unknown builder action.');
    const spec = builderSpec(state, this.suppressions());
    const pmApiKey = typeof message.pmApiKey === 'string' ? message.pmApiKey : undefined;
    delete message.pmApiKey;
    validatePMCredentials(state.pmIntegration, pmApiKey);
    spec.parentPath = resolve(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || process.cwd(), spec.parentPath);
    let password: string | undefined;
    if (state.foundation.adminSetup === 'password') {
      if (typeof message.password !== 'string' || message.password.length < 15 || message.password.length > 1000 || /[\r\n\0]/.test(message.password)) throw new Error('Bootstrap password must be 15-1000 characters on one line.');
      password = message.password;
    } else if (state.foundation.adminSetup === 'generate') password = randomBytes(32).toString('base64url');
    // Never echo secrets or include them in a state/update/error message.
    delete message.password;
    this.creating = true;
    this.icon('active');
    this.post(panel, { type: 'busy', message: state.publishToGitHub ? 'Validating project and GitHub access...' : 'Validating local project...' });
    const input: ProjectInput = { spec, bootstrapPassword: password, pmApiKey };
    password = undefined;
    try {
      const success = await this.createProject(input, text => this.post(panel, { type: 'progress', message: text }));
      if (success) await this.context.globalState.update(builderDraftKey, undefined);
      this.icon(success ? 'idle' : 'warning');
      this.post(panel, { type: success ? 'complete' : 'error', message: success ? (state.publishToGitHub ? 'Project created and published.' : 'Local project created.') : 'Creation did not complete. See the Datum output for recovery details.' });
    } catch (error) {
      this.icon('warning');
      throw error;
    } finally { input.bootstrapPassword = undefined; input.pmApiKey = undefined; this.creating = false; }
  }
}
