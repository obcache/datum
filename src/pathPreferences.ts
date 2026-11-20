import * as vscode from 'vscode';
import { dirname } from 'node:path';
import { homedir } from 'node:os';

export function suggestedParentPath(): string {
  const config = vscode.workspace.getConfiguration('datum');
  const workspace = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  return config.get<string>('lastProjectPath') || config.get<string>('defaultProjectPath') || (workspace ? dirname(workspace) : homedir());
}

export async function rememberParentPath(validatedPath: string): Promise<void> {
  await vscode.workspace.getConfiguration('datum').update('lastProjectPath', validatedPath, vscode.ConfigurationTarget.Global);
}
