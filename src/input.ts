import * as vscode from 'vscode';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { ProjectSpec } from './types';
import { availableChoices, defaultFoundation, foundationConflicts, foundationLabel, foundationSections, normalizeFoundation, ProjectFoundation } from './foundation';
import { validateProjectName } from './validation';
import { configureArchitecture } from './architectureWizard';
import { Cancelled, requiredInput, select } from './wizardUi';
import { suggestedParentPath } from './pathPreferences';

export interface ProjectInput {
  spec: ProjectSpec;
  bootstrapPassword?: string;
  pmApiKey?: string;
}

export async function collectProjectSpec(): Promise<ProjectInput | undefined> {
  try {
    const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
    const enteredPath = await requiredInput('Project parent folder', suggestedParentPath());
    const parentPath = resolve(workspacePath || process.cwd(), enteredPath);
    const name = await requiredInput('Project / GitHub repository name', '', validateProjectName);
    const displayName = await requiredInput('Application display name', name);
    const description = await requiredInput('Project description', '', value => value.trim().length > 350 ? 'Use 350 characters or fewer.' : undefined);
    const tagline = await requiredInput('Application tagline', description.slice(0, 100), value => value.length > 100 ? 'Use 100 characters or fewer.' : undefined);
    const visibility = await select('Repository visibility', [
      { label: 'Private', id: 'private', description: 'Only selected GitHub users have access.' },
      { label: 'Public', id: 'public', description: 'Anyone can view the repository.' }
    ]);
    let foundation = await configureArchitecture(defaultFoundation());
    // Follow the application/stack branch with the existing UX subwizard.
    foundation = await editSection(1, foundation);

    // The review screen exposes every default; edits stay in memory until Create is chosen.
    while (true) {
      const items = foundationSections.map((section, index) => ({
        id: String(index), label: section.title,
        description: section.keys.slice(0, 3).map(key => foundationLabel(key, foundation)).join(' / '),
        detail: section.keys.map(key => `${key}: ${foundationLabel(key, foundation)}`).join('; ')
      }));
      const conflicts = foundationConflicts(foundation);
      const action = await select('Project foundation - review or edit, then create', [
        ...items,
        { id: 'notes', label: 'Additional foundation constraints', description: foundation.notes || 'Optional: accessibility, deployment or environment constraints.' },
        ...(conflicts.length ? [{ id: 'conflicts', label: `Resolve ${conflicts.length} configuration conflict(s)`, description: conflicts[0], detail: conflicts.join(' ') }] : []),
        { id: 'create', label: 'Create project with these choices', description: `${displayName} / ${visibility.id} / ${foundationLabel('stack', foundation)}` }
      ]);
      if (action.id === 'create' && !conflicts.length) break;
      if (action.id === 'conflicts' || action.id === 'create') {
        const conflict = await select('Resolve a configuration conflict', [
          ...conflicts.map((message, i) => ({ id: String(i), label: message, description: 'Open Application and delivery to adjust the environment or stack.' })),
          { id: 'users', label: 'Edit Users and access', description: 'Adjust single/multi-user or authentication choices.' },
          { id: 'review', label: 'Return to foundation review', description: '' }
        ]);
        if (conflict.id !== 'review') foundation = await editSection(conflict.id === 'users' ? 3 : 0, foundation);
        continue;
      }
      if (action.id === 'notes') {
        const notes = await vscode.window.showInputBox({ title: 'Additional foundation constraints', value: foundation.notes, ignoreFocusOut: true });
        if (notes === undefined) throw new Cancelled();
        foundation.notes = notes.trim();
        continue;
      }
      foundation = await editSection(Number(action.id), foundation);
    }

    let bootstrapPassword: string | undefined;
    if (foundation.authentication !== 'none') {
      foundation.adminUsername = await requiredInput(
        foundation.authentication === 'oidc' ? 'Initial admin identity / group (identity provider allowlist)' : 'Initial administrator username',
        foundation.adminUsername || 'admin',
        value => /^[A-Za-z0-9@._:/-]+$/.test(value) ? undefined : 'Use letters, numbers, @, dots, colons, slashes, underscores or hyphens.'
      );
      if (foundation.adminSetup === 'generate') bootstrapPassword = randomBytes(24).toString('base64url');
      if (foundation.adminSetup === 'password') {
        bootstrapPassword = await vscode.window.showInputBox({
          title: 'Local bootstrap admin password', password: true, ignoreFocusOut: true,
          prompt: 'Saved only in ignored .env.local; the application must rotate it at first sign-in.',
          validateInput: value => value.length >= 15 && !/[\r\n\0]/.test(value) ? undefined : 'Use at least 15 characters on one line.'
        });
        if (bootstrapPassword === undefined) throw new Cancelled();
      }
    }

    return {
      spec: { parentPath, name, displayName, tagline, description, isPrivate: visibility.id === 'private', foundation },
      bootstrapPassword
    };
  } catch (error) {
    if (error instanceof Cancelled) return undefined;
    throw error;
  }
}

async function editSection(index: number, original: ProjectFoundation): Promise<ProjectFoundation> {
  if (index === 0) return configureArchitecture(original);
  let foundation = { ...original };
  const section = foundationSections[index];
  for (let step = 0; step < section.keys.length; step++) {
    const key = section.keys[step];
    const items = availableChoices(key, foundation).map(choice => ({
      ...choice, detail: choice.id === foundation[key] ? 'Current selection' : undefined
    }));
    const selected = await select(`${section.title}: ${key} (${step + 1}/${section.keys.length})`, items, foundation[key], true);
    if (selected.id === '__back') { if (step === 0) return foundation; step -= 2; continue; }
    if (key === 'stack' && selected.id !== foundation.stack) {
      foundation = { ...defaultFoundation(selected.id as ProjectFoundation['stack']), notes: foundation.notes };
    } else {
      Object.assign(foundation, { [key]: selected.id });
    }
    foundation = normalizeFoundation(foundation);
  }
  return foundation;
}
