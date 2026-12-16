import { createIcons, FolderOpen, Plus, X, ExternalLink, RotateCcw, CheckCircle2, AlertTriangle, LockKeyhole, Layers, Settings2, Server, Users, Package, FileCheck2, LayoutPanelLeft, Folder } from 'lucide';
import { applicationTypes, backendChoices, databaseChoices, frontendChoices, hostingChoices } from '../architecture';
import { availableChoices, FoundationKey, foundationSections } from '../foundation';
import { builderAdvisories, builderErrors, builderPresets, BuilderState, changeFoundation, changeLayer, changeModel, changeSQLiteProvider, defaultBuilder, layerChoices, localModel, parseBuilder, reconcileBuilder, selectBuilderPreset } from '../builder';
import { resolveIntegrations, sqliteProviderChoices } from '../integrations';
import { applyEasyPreset, BuilderMode, matchingEasyPreset, switchBuilderMode } from '../easyMode';
import { easyView } from './easyView';
import { parseDraft } from '../builderPreferences';
import { escape, options } from './html';

interface HostApi { postMessage(message: unknown): void; getState(): unknown; setState(state: unknown): void; }
declare function acquireVsCodeApi(): HostApi;
const host = acquireVsCodeApi();
let state = defaultBuilder();
let suppressed: string[] = [];
let busy = false;
let completed = false;
let status = 'Complete project details';
let failed = false;
let password = '';
let pmApiKey = '';
let activeSection = 'presets';
let mode: BuilderMode = 'easy';
let pendingPreset: string | undefined;
let reviewWidth = 292;
let reviewCollapsed = false;
let serverExpanded = false;
const app = document.getElementById('app')!;
const icon = (name: string): string => `<i data-lucide="${name}" aria-hidden="true"></i>`;
const icons = () => createIcons({ icons: { FolderOpen, Plus, X, ExternalLink, RotateCcw, CheckCircle2, AlertTriangle, LockKeyhole, Layers, Settings2, Server, Users, Package, FileCheck2, LayoutPanelLeft, Folder } });
const labels: Partial<Record<FoundationKey, string>> = { platform: 'Target OS', theme: 'Theme', density: 'Density', layout: 'Workspace layout', primarySurface: 'Primary surface', overlays: 'Detail presentation', chrome: 'Window chrome', scrollbars: 'Scrollbars', tray: 'Tray lifecycle', branding: 'Brand assets', iconStates: 'Icon states', visualStyle: 'Control style', settings: 'Settings persistence', interchange: 'Import / export', users: 'User model', authentication: 'Authentication', authorization: 'Permissions', adminSetup: 'Administrator setup', deployment: 'Deployment', packaging: 'Package format', connectivity: 'Connectivity', testing: 'Test coverage' };
const navigation = [ ['project', 'folder', 'Project'], ['application', 'layers', 'Application'], ['server', 'server', 'Server requirements'], ['components', 'settings-2', 'Components'], ['ux', 'layout-panel-left', 'UX & branding'], ['access', 'users', 'Users & access'], ['delivery', 'package', 'Delivery & testing'], ['pm', 'server', 'PM integration'], ['review', 'file-check-2', 'Review'] ];
const visibleNavigation = () => mode === 'custom' ? navigation : [['presets', 'layers', 'Stack presets'], ...navigation.filter(([id]) => !['application', 'components'].includes(id))];

function saveDraft(): void {
  if (busy || completed) return;
  // The whitelisted document contains no credentials or advisory suppression state.
  const details = document.getElementById('server');
  if (details instanceof HTMLDetailsElement) serverExpanded = details.open;
  const draft = parseDraft({ document: state, activeSection, mode, reviewWidth, reviewCollapsed, serverExpanded });
  host.setState(draft);
  host.postMessage({ type: 'saveDraft', draft });
}

function textField(key: 'parentPath' | 'name' | 'description' | 'displayName' | 'tagline', label: string, max: number, required = true): string {
  const input = key === 'description' ? `<textarea id="${key}" rows="2" maxlength="${max}" ${required ? 'required' : ''}>${escape(state[key])}</textarea>` : `<input id="${key}" type="text" value="${escape(state[key])}" maxlength="${max}" ${required ? 'required' : ''} autocomplete="off" spellcheck="false">`;
  return `<div class="field"><label for="${key}">${label}${required ? '<span aria-hidden="true"> *</span>' : ''}</label><div class="input-group">${input}${key === 'parentPath' ? `<button class="icon-button" id="browse" title="Browse parent folder" aria-label="Browse parent folder">${icon('folder-open')}</button>` : ''}</div></div>`;
}

function foundationFields(keys: FoundationKey[]): string {
  return keys.map(key => `<div class="field"><label for="foundation-${key}">${labels[key] || key}</label><select id="foundation-${key}" data-foundation="${key}" title="${escape(availableChoices(key, state.foundation).find(c => c.id === state.foundation[key])?.description || '')}">${options(availableChoices(key, state.foundation), state.foundation[key])}</select></div>`).join('');
}

function pmFields(): string {
  const pm = state.pmIntegration;
  return '<section id="pm"><h2>PM Integration</h2><div class="field"><label for="pm-provider">PM Integration</label><select id="pm-provider">' + ['none', 'parallax', 'custom'].map(value => '<option value="' + value + '" ' + (pm.provider === value ? 'selected' : '') + '>' + (value === 'none' ? 'None' : value === 'parallax' ? 'Parallax' : 'Custom') + '</option>').join('') + '</select></div>' + (pm.provider === 'none' ? '' : '<div class="field"><label for="pm-url">API URL</label><input id="pm-url" type="url" value="' + escape(pm.apiUrl) + '" maxlength="2000" placeholder="https://portal.example.com"></div><div class="field"><label for="pm-key">API Key</label><input id="pm-key" type="password" maxlength="4096" autocomplete="new-password" placeholder="API key or access token"></div>' + (pm.provider === 'custom' ? '<div class="field"><span>API contract</span><button id="pm-contract" type="button">Select contract document</button></div><p class="muted">' + escape(pm.contract?.name || 'No contract selected') + '</p>' : '') + '<p class="muted">Stored only in this project?s ignored local config. Initial sync runs at creation; later builds update project/tasks. Assets and releases remain queued.</p>') + '</section>';
}

function componentRows(): string {
  const a = state.foundation.architecture;
  const row = (layer: 'frontend' | 'backend' | 'database', label: string, required: boolean): string => `<tr><th scope="row">${label}</th><td><select id="layer-${layer}" data-layer="${layer}" aria-label="${label} technology">${options(layerChoices(state, layer), a[layer])}</select></td><td><button class="icon-button" ${required ? 'disabled' : ''} data-remove="${layer}" title="${required ? `${label} is required for this model` : `Remove ${label.toLowerCase()} component`}" aria-label="${required ? `${label} is required` : `Remove ${label.toLowerCase()} component`}">${icon(required ? 'lock-keyhole' : 'x')}</button></td></tr>`;
  return row('frontend', a.applicationType === 'plugin' ? 'Extension host' : 'Client', true) + (a.backend !== 'none' ? row('backend', 'API', a.applicationType === 'client-server') : '') + (a.database !== 'none' ? row('database', 'Storage', false) : '');
}

function render(): void {
  const focus = document.activeElement?.id;
  const scroll = document.querySelector('.content')?.scrollTop || 0;
  const workspaceScroll = document.querySelector('.workspace')?.scrollTop || 0;
  const a = state.foundation.architecture;
  const custom = mode === 'custom';
  const serverElement = document.getElementById('server');
  if (serverElement instanceof HTMLDetailsElement) serverExpanded = serverElement.open;
  app.className = `mode-${mode}`;
  const local = localModel(a.applicationType);
  const presets = builderPresets(state);
  const providers = sqliteProviderChoices(state.foundation);
  const providerField = providers.length > 1 ? `<div class="field"><label for="sqlite-provider">SQLite provider</label><select id="sqlite-provider">${options(providers, state.foundation.integrations?.sqliteProvider ?? 'auto')}</select></div>` : '';
  const additions = [ ...(a.backend === 'none' && layerChoices(state, 'backend').some(c => c.id !== 'none') ? [{ id: 'backend', label: 'API layer', description: '' }] : []), ...(a.database === 'none' && layerChoices(state, 'database').some(c => c.id !== 'none') ? [{ id: 'database', label: 'Storage layer', description: '' }] : []) ];
  app.innerHTML = `<header class="topbar"><strong>Datum</strong><span class="divider"></span><span>Project Builder</span><fieldset class="mode-control" ${busy || completed ? 'disabled' : ''}><legend class="sr-only">Builder mode</legend><div class="segments">${(['easy', 'custom'] as const).map(value => `<label><input type="radio" name="builder-mode" id="mode-${value}" value="${value}" ${mode === value ? 'checked' : ''}><span>${value === 'easy' ? 'Quick Start' : 'Custom'}</span></label>`).join('')}</div></fieldset><button class="primary create" type="button">Create Project</button></header>
  <div class="workspace ${reviewCollapsed ? 'review-collapsed' : ''}"><nav aria-label="Builder sections">${visibleNavigation().map(([id, glyph, label]) => `<a href="#${id}" data-section="${id}" ${id === activeSection ? 'aria-current="location"' : ''}>${icon(glyph)}<span>${label}</span></a>`).join('')}</nav>
  <main class="content" aria-label="Project definition"><div class="content-heading"><h1>Project Builder</h1><button id="toggle-review" aria-expanded="${!reviewCollapsed}" aria-controls="review">${reviewCollapsed ? 'Show' : 'Hide'} review</button></div><fieldset id="definition" ${busy || completed ? 'disabled' : ''}>
  ${custom ? '' : easyView(state)}
  <section id="project"><div class="section-heading"><h2>Project</h2><div class="config-actions"><button id="import-config" type="button">Import JSON</button><button id="export-config" type="button">Export JSON</button></div></div><div class="project-fields">${textField('parentPath', 'Parent folder', 2000)}${textField('name', 'Repository name', 100)}${textField('displayName', 'Display name', 100)}${textField('description', 'Description', 350)}${textField('tagline', 'Tagline', 100, false)}<div class="field"><span>Publishing</span><label class="check"><input type="checkbox" id="publish" ${state.publishToGitHub ? 'checked' : ''}>Publish to GitHub</label></div><div class="field"><span>Visibility</span><label class="check"><input type="checkbox" id="private" ${state.isPrivate ? 'checked' : ''} ${state.publishToGitHub ? '' : 'disabled'}>Private repository</label></div><p class="muted">${state.publishToGitHub ? 'VS Code will request GitHub access when you create the project.' : 'Creates a local Git repository. No sign-in or network connection required.'}</p></div></section>
  ${pmFields()}
  ${custom ? `<section id="application"><h2>Application</h2><div class="field"><span id="model-label">Model</span><div class="segments" role="group" aria-labelledby="model-label">${applicationTypes.map(c => `<label title="${escape(c.description)}"><input type="radio" name="model" value="${c.id}" ${a.applicationType === c.id ? 'checked' : ''}><span>${c.id === 'web' ? 'Web' : c.id === 'client-server' ? 'Client + server' : c.id === 'local' ? 'Local' : 'VS Code plug-in'}</span></label>`).join('')}</div></div>${foundationFields(['platform'])}</section>` : ''}
  ${custom ? '<section id="server"><h2>Server requirements <small>(optional)</small></h2>' : `<details id="server" ${serverExpanded ? 'open' : ''}><summary>Server requirements <small>(optional)</small></summary><div class="server-options">`}<label class="check"><input type="checkbox" id="constrain" ${state.serverConstraints.enabled ? 'checked' : ''} ${local && custom ? 'disabled' : ''}>Constrain to server capabilities</label>
  ${local && custom ? '<p class="muted">No hosted service in this application model.</p>' : `<div class="two-column server-fields"><div class="field"><label for="hosting">Host</label><select id="hosting" ${!state.serverConstraints.enabled ? 'disabled' : ''}>${options(hostingChoices, state.serverConstraints.hosting)}</select></div><div class="field"><label for="server-database">Database</label><select id="server-database" ${!state.serverConstraints.enabled ? 'disabled' : ''}>${options(databaseChoices, state.serverConstraints.databases)}</select></div></div>${!state.serverConstraints.enabled ? '<p class="muted">Server capabilities are unverified assumptions.</p>' : ''}`}${custom ? '</section>' : '</div></details>'}
  ${custom ? `<section id="components"><h2>Components</h2><div class="field"><label for="preset">Recommended stacks</label><select id="preset"><option value="custom" ${a.selection === 'custom' ? 'selected' : ''}>Custom components</option>${options(presets.map((p, i) => ({ ...p, label: `${i + 1}. ${p.label}` })), a.presetId || '')}</select></div>
  <table><thead><tr><th scope="col">Layer</th><th scope="col">Technology</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>${componentRows()}</tbody></table>
  <div class="component-footer"><select id="add-layer" aria-label="Component to add" ${!additions.length ? 'disabled' : ''}>${additions.length ? options(additions, additions[0].id) : '<option>All applicable layers added</option>'}</select><button id="add-component" title="Add selected component" ${!additions.length ? 'disabled' : ''}>${icon('plus')}Add component</button></div>
  <div class="field"><label for="layer-connection">Connection</label><select id="layer-connection" data-layer="connection">${options(layerChoices(state, 'connection'), a.connection)}</select></div>${providerField}</section>` : ''}
  <section id="ux"><h2>UX &amp; branding</h2><div class="two-column">${foundationFields(foundationSections[1].keys)}</div></section>
  <section id="access"><h2>Users &amp; access</h2><div class="two-column">${foundationFields(foundationSections[3].keys)}</div>${state.foundation.authentication !== 'none' ? `<div class="field"><label for="admin-identity">Admin identity</label><input id="admin-identity" value="${escape(state.foundation.adminUsername)}" maxlength="150" autocomplete="off"></div>` : ''}${state.foundation.adminSetup === 'password' ? '<div class="field"><label for="bootstrap-password">Bootstrap password</label><input id="bootstrap-password" type="password" minlength="15" maxlength="1000" autocomplete="new-password"></div>' : ''}</section>
  <section id="delivery"><h2>Delivery &amp; testing</h2><div class="two-column">${foundationFields([...(custom ? [] : ['platform'] as const), 'deployment', 'packaging', 'connectivity', 'interchange', 'testing'])}</div><div class="field"><label for="notes">Additional constraints</label><textarea id="notes" rows="4" maxlength="10000">${escape(state.foundation.notes)}</textarea></div></section>
  </fieldset></main><aside id="review" aria-label="Build review"></aside></div>
  <footer><span id="status" role="status" aria-live="polite"></span><button class="primary create" type="button">Create Project</button></footer>
  <dialog id="replace-preset" aria-labelledby="replace-title" aria-describedby="replace-description"><h2 id="replace-title">Replace custom stack?</h2><p id="replace-description">Existing stack-specific choices will be replaced. Project details and compatible UX preferences will be kept.</p><div class="dialog-actions"><button id="keep-custom">Keep current configuration</button><button id="confirm-preset" class="primary">Replace stack</button></div></dialog>`;
  const passwordInput = document.getElementById('bootstrap-password') as HTMLInputElement | null;
  if (passwordInput) passwordInput.value = password;
  const pmKeyInput = document.getElementById('pm-key') as HTMLInputElement | null;
  if (pmKeyInput) pmKeyInput.value = pmApiKey;
  (document.querySelector('.workspace') as HTMLElement).style.setProperty('--review-width', `${reviewWidth}px`);
  document.querySelector('.content')!.scrollTop = scroll;
  document.querySelector('.workspace')!.scrollTop = workspaceScroll;
  bindControls(); renderReview(); icons();
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  if (pendingPreset) { (document.getElementById('replace-preset') as HTMLDialogElement).showModal(); document.getElementById('keep-custom')!.focus(); }
}

function renderReview(): void {
  const a = state.foundation.architecture;
  const { sqlite } = resolveIntegrations(state.foundation);
  const errors = builderErrors(state);
  if (!busy && !completed && state.pmIntegration.provider !== 'none' && !pmApiKey) errors.push('Enter the PM API Key to create this project. The key is not saved in drafts.');
  else if (!busy && !completed && state.pmIntegration.provider !== 'none' && /[\x00-\x20\x7f]/.test(pmApiKey)) errors.push('The PM API Key must not contain whitespace or control characters.');
  const advisories = builderAdvisories(state);
  const visible = advisories.filter(w => !suppressed.includes(w.id));
  const hidden = advisories.length - visible.length;
  const term = (label: string, value: string) => `<dt>${label}</dt><dd>${escape(value)}</dd>`;
  document.getElementById('review')!.innerHTML = `<h2>Build review</h2><label class="review-size" for="review-width">Panel width<input id="review-width" type="range" min="240" max="480" value="${reviewWidth}"></label><h3>Selected configuration</h3><dl>${term('Model', applicationTypes.find(c => c.id === a.applicationType)!.label)}${term('Client', frontendChoices.find(c => c.id === a.frontend)!.label)}${term('API', backendChoices.find(c => c.id === a.backend)!.label)}${term('Storage', a.database)}${sqlite ? term('Provider', `${sqlite.provider} (${sqlite.source})`) : ''}${term('Repository', `${state.name || 'Not named'} (${state.publishToGitHub ? state.isPrivate ? 'private GitHub' : 'public GitHub' : 'local only'})`)}${term('Location', state.parentPath || 'Not selected')}${term('PM', state.pmIntegration.provider === 'none' ? 'None' : state.pmIntegration.provider === 'parallax' ? 'Parallax' : 'Custom')}</dl>
  <section class="validation ${errors.length ? 'invalid' : 'valid'}"><h3>${icon(errors.length ? 'alert-triangle' : 'check-circle-2')}${errors.length ? `${errors.length} blocking issue${errors.length === 1 ? '' : 's'}` : 'No blocking conflicts'}</h3>${errors.length ? `<ul>${errors.map(e => `<li>${escape(e)}</li>`).join('')}</ul>` : ''}${state.publishToGitHub && /[\x00-\x1f\x7f-\x9f]/.test(state.description) ? '<button id="single-line-description" type="button">Use single-line description</button>' : ''}</section>
  <section class="advisories ${visible.length ? '' : 'clear'}"><h3>${visible.length ? icon('alert-triangle') : ''}Maintenance advisories (${visible.length})</h3>${visible.map(w => `<article class="advisory"><h4>${escape(w.title)}</h4><p>${escape(w.message)}</p><div class="advisory-actions"><button data-research="${escape(w.id)}" class="link-button" title="Search Google for this technology combination">${icon('external-link')}Research</button><label class="check"><input type="checkbox" data-suppress="${escape(w.id)}">Suppress</label></div></article>`).join('')}${hidden ? `<p class="muted">${hidden} advisory acknowledgment${hidden === 1 ? '' : 's'} saved.</p>` : ''}<button id="restore-advisories" class="secondary">${icon('rotate-ccw')}Restore advisories</button></section>
  <section class="output"><h3>Output</h3><ul><li>AGENTS.md</li><li>PROJECT_FUNCTIONALITY.md</li><li>docs/PROJECT_FOUNDATION.md</li><li>manifest.json</li><li>Planning, ledger &amp; handoff tools</li></ul></section>`;
  document.querySelectorAll<HTMLButtonElement>('.create').forEach(button => { button.disabled = busy || completed || errors.length > 0 || (state.foundation.adminSetup === 'password' && password.length < 15) || (state.pmIntegration.provider !== 'none' && (!pmApiKey || /[\x00-\x20\x7f]/.test(pmApiKey))); button.textContent = busy ? 'Creating...' : completed ? 'Created' : state.publishToGitHub ? 'Create & Publish' : 'Create Project'; });
  document.getElementById('single-line-description')?.addEventListener('click', () => update({ ...state, description: state.description.replace(/[\s\x00-\x1f\x7f-\x9f]+/g, ' ').trim() }, 'GitHub description normalized'));
  const statusElement = document.getElementById('status')!;
  statusElement.textContent = status;
  statusElement.classList.toggle('error', failed);
  document.querySelectorAll<HTMLButtonElement>('[data-research]').forEach(button => { button.disabled = busy; button.addEventListener('click', () => host.postMessage({ type: 'research', id: button.dataset.research, state })); });
  document.querySelectorAll<HTMLInputElement>('[data-suppress]').forEach(input => { input.disabled = busy; input.addEventListener('change', () => host.postMessage({ type: 'suppress', id: input.dataset.suppress, state })); });
  document.getElementById('restore-advisories')!.addEventListener('click', () => host.postMessage({ type: 'restoreAdvisories' }));
  (document.getElementById('restore-advisories') as HTMLButtonElement).disabled = busy || !suppressed.length;
  document.getElementById('review-width')!.addEventListener('input', event => {
    reviewWidth = Number((event.target as HTMLInputElement).value);
    (document.querySelector('.workspace') as HTMLElement).style.setProperty('--review-width', `${reviewWidth}px`);
    saveDraft();
  });
  icons();
}

function update(next: BuilderState, message = 'Configuration updated'): void {
  const before = state.foundation;
  const previousPM = state.pmIntegration.provider;
  state = next;
  if (state.pmIntegration.provider !== previousPM) pmApiKey = '';
  if (state.foundation.adminSetup !== 'password') password = '';
  const adjusted = Object.keys(labels).filter(key => key in before && before[key as FoundationKey] !== state.foundation[key as FoundationKey]);
  status = adjusted.length ? `${message}; adjusted ${adjusted.map(key => labels[key as FoundationKey]).join(', ')}` : message;
  failed = false; saveDraft(); render();
}

function navigateSection(id: string): void {
  if (id === 'review' && reviewCollapsed) { reviewCollapsed = false; render(); }
  activeSection = id;
  document.querySelectorAll<HTMLElement>('[data-section]').forEach(item => {
    if (item.dataset.section === id) item.setAttribute('aria-current', 'location'); else item.removeAttribute('aria-current');
  });
  const target = document.getElementById(activeSection);
  if (!target) return;
  if (target instanceof HTMLDetailsElement) target.open = true;
  const narrow = matchMedia('(max-width: 640px)').matches;
  const container = document.querySelector(narrow ? '.workspace' : activeSection === 'review' ? 'aside' : '.content')!;
  if (activeSection === 'presets' || (activeSection === 'review' && !narrow)) container.scrollTop = 0;
  else container.scrollTop += target.getBoundingClientRect().top - container.getBoundingClientRect().top - (narrow ? document.querySelector('nav')!.clientHeight + 12 : 14);
  saveDraft();
}

function bindControls(): void {
  document.getElementById('pm-provider')!.addEventListener('change', event => update({ ...state, pmIntegration: { provider: (event.target as HTMLSelectElement).value as 'none' | 'parallax' | 'custom', apiUrl: state.pmIntegration.apiUrl } }, 'PM integration updated'));
  document.getElementById('pm-url')?.addEventListener('input', event => { state.pmIntegration.apiUrl = (event.target as HTMLInputElement).value; saveDraft(); renderReview(); });
  document.getElementById('pm-key')?.addEventListener('input', event => { pmApiKey = (event.target as HTMLInputElement).value; renderReview(); });
  document.getElementById('pm-contract')?.addEventListener('click', () => host.postMessage({ type: 'browseContract' }));
  document.getElementById('toggle-review')!.addEventListener('click', () => { reviewCollapsed = !reviewCollapsed; saveDraft(); render(); });
  document.getElementById('import-config')!.addEventListener('click', () => host.postMessage({ type: 'import' }));
  document.getElementById('export-config')!.addEventListener('click', () => host.postMessage({ type: 'export', state }));
  document.getElementById('server')?.addEventListener('toggle', saveDraft);
  document.getElementById('publish')!.addEventListener('change', event => update({ ...state, publishToGitHub: (event.target as HTMLInputElement).checked }, 'Publishing preference updated'));
  document.querySelectorAll<HTMLInputElement>('input[name="builder-mode"]').forEach(input => input.addEventListener('change', () => {
    if (busy || completed) return;
    const next = switchBuilderMode(state, input.value as BuilderMode);
    state = next.state; mode = next.mode; pendingPreset = undefined;
    activeSection = mode === 'easy' ? 'presets' : 'components';
    status = `${mode === 'easy' ? 'Quick Start' : 'Custom'} mode; configuration preserved`;
    saveDraft(); render(); navigateSection(activeSection);
  }));
  document.querySelectorAll<HTMLInputElement>('input[name="easy-preset"]').forEach(input => input.addEventListener('change', () => {
    if (busy || completed) return;
    if (!matchingEasyPreset(state)) { pendingPreset = input.value; render(); return; }
    update(applyEasyPreset(state, input.value), 'Stack preset selected');
  }));
  const cancelReplacement = () => {
    const id = pendingPreset; pendingPreset = undefined;
    render(); if (id) document.getElementById(`easy-${id}`)?.focus({ preventScroll: true });
  };
  document.getElementById('keep-custom')!.addEventListener('click', cancelReplacement);
  document.getElementById('replace-preset')!.addEventListener('cancel', event => { event.preventDefault(); cancelReplacement(); });
  document.getElementById('confirm-preset')!.addEventListener('click', () => {
    const id = pendingPreset; pendingPreset = undefined;
    if (id) update(applyEasyPreset(state, id), 'Custom stack replaced with preset');
  });
  document.querySelectorAll<HTMLAnchorElement>('[data-section]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault(); navigateSection(link.dataset.section!);
  }));
  document.getElementById('browse')!.addEventListener('click', () => host.postMessage({ type: 'browse' }));
  for (const key of ['parentPath', 'name', 'description', 'displayName', 'tagline'] as const) document.getElementById(key)!.addEventListener('input', event => {
    state[key] = (event.target as HTMLInputElement).value;
    status = 'Project details updated'; failed = false; saveDraft(); renderReview();
  });
  document.getElementById('private')!.addEventListener('change', event => update({ ...state, isPrivate: (event.target as HTMLInputElement).checked }));
  document.querySelectorAll<HTMLInputElement>('input[name="model"]').forEach(input => input.addEventListener('change', () => update(changeModel(state, input.value as typeof state.foundation.architecture.applicationType), 'Application model updated')));
  document.getElementById('constrain')!.addEventListener('change', event => update(reconcileBuilder({ ...state, serverConstraints: { ...state.serverConstraints, enabled: (event.target as HTMLInputElement).checked }, foundation: { ...state.foundation, architecture: { ...state.foundation.architecture, selection: 'custom', presetId: undefined } } }), 'Server constraints updated'));
  for (const [id, key] of [['hosting', 'hosting'], ['server-database', 'databases']] as const) document.getElementById(id)?.addEventListener('change', event => {
    const next = reconcileBuilder({ ...state, serverConstraints: { ...state.serverConstraints, [key]: (event.target as HTMLSelectElement).value }, foundation: { ...state.foundation, architecture: { ...state.foundation.architecture, selection: 'custom', presetId: undefined } } });
    update(next, 'Server constraints updated');
  });
  document.getElementById('preset')?.addEventListener('change', event => {
    const id = (event.target as HTMLSelectElement).value;
    update(id === 'custom' ? { ...state, foundation: { ...state.foundation, stack: 'custom', architecture: { ...state.foundation.architecture, selection: 'custom', presetId: undefined } } } : selectBuilderPreset(state, id), 'Stack updated');
  });
  document.querySelectorAll<HTMLSelectElement>('[data-layer]').forEach(select => select.addEventListener('change', () => update(changeLayer(state, select.dataset.layer as 'frontend' | 'backend' | 'database' | 'connection', select.value), 'Components updated')));
  document.getElementById('sqlite-provider')?.addEventListener('change', event => update(changeSQLiteProvider(state, (event.target as HTMLSelectElement).value), 'SQLite integration updated'));
  document.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(button => button.addEventListener('click', () => update(changeLayer(state, button.dataset.remove as 'backend' | 'database', 'none'), 'Component removed')));
  document.getElementById('add-component')?.addEventListener('click', () => {
    const layer = (document.getElementById('add-layer') as HTMLSelectElement).value as 'backend' | 'database';
    const first = layerChoices(state, layer).find(c => c.id !== 'none');
    if (first) update(changeLayer(state, layer, first.id), 'Component added');
  });
  document.querySelectorAll<HTMLSelectElement>('[data-foundation]').forEach(select => select.addEventListener('change', () => update(changeFoundation(state, select.dataset.foundation as FoundationKey, select.value))));
  document.getElementById('admin-identity')?.addEventListener('input', event => { state.foundation.adminUsername = (event.target as HTMLInputElement).value; saveDraft(); renderReview(); });
  document.getElementById('notes')!.addEventListener('input', event => { state.foundation.notes = (event.target as HTMLTextAreaElement).value; saveDraft(); });
  document.getElementById('bootstrap-password')?.addEventListener('input', event => { password = (event.target as HTMLInputElement).value; renderReview(); });
  document.querySelectorAll('.create').forEach(button => button.addEventListener('click', () => {
    if (busy || completed || builderErrors(state).length) return;
    host.postMessage({ type: 'create', state, password, pmApiKey });
    password = ''; pmApiKey = ''; busy = true; status = 'Validating project...'; failed = false; render();
  }));
}

window.addEventListener('message', event => {
  const message = event.data;
  if (message.type === 'initialize') {
    try {
      const stored = (host.getState() || message.draft) as { document?: unknown; activeSection?: string; mode?: unknown } | undefined;
      if (stored?.document) { const prefs = parseDraft(stored); reviewWidth = prefs.reviewWidth; reviewCollapsed = prefs.reviewCollapsed; serverExpanded = prefs.serverExpanded; }
      state = stored?.document ? parseBuilder(stored.document) : parseBuilder(message.state);
      mode = stored?.document ? stored.mode === 'easy' ? 'easy' : 'custom' : 'easy';
      activeSection = visibleNavigation().some(([id]) => id === stored?.activeSection) ? stored!.activeSection! : mode === 'easy' ? 'presets' : 'project';
    } catch { state = parseBuilder(message.state); mode = 'easy'; activeSection = 'presets'; }
    suppressed = message.suppressed; busy = message.busy; render();
  } else if (message.type === 'contract') {
    if (state.pmIntegration.provider === 'custom') update({ ...state, pmIntegration: { ...state.pmIntegration, contract: message.contract } }, 'PM contract selected');
  } else if (message.type === 'imported') {
    password = ''; pmApiKey = ''; completed = false;
    update(parseBuilder(message.state), 'Configuration imported; review the destination before creating');
  } else if (message.type === 'notice') { status = message.message; renderReview(); }
  else if (message.type === 'folder') update({ ...state, parentPath: message.path }, 'Parent folder selected');
  else if (message.type === 'suppressions') { suppressed = message.suppressed; renderReview(); }
  else if (message.type === 'busy' || message.type === 'progress') { busy = true; failed = false; status = message.message; render(); }
  else if (message.type === 'complete' || message.type === 'error') {
    busy = message.busy === true; password = ''; pmApiKey = ''; completed = message.type === 'complete'; failed = !completed; status = message.message;
    if (completed) host.setState(undefined);
    render();
  }
});
host.postMessage({ type: 'ready' });
