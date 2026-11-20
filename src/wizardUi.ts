import * as vscode from 'vscode';

export class Cancelled extends Error {}

export async function requiredInput(prompt: string, value = '', validate?: (value: string) => string | undefined): Promise<string> {
  const result = await vscode.window.showInputBox({
    title: 'Datum: Create Project', prompt, value, ignoreFocusOut: true,
    validateInput: text => !text.trim() ? 'A value is required.' : validate?.(text.trim())
  });
  if (result === undefined) throw new Cancelled();
  return result.trim();
}

export async function select<T extends { id: string; label: string; description?: string; detail?: string }>(
  title: string, items: readonly T[], current?: string, back = false
): Promise<T | { id: '__back'; label: string }> {
  return new Promise((resolve, reject) => {
    const picker = vscode.window.createQuickPick<T>();
    let settled = false;
    picker.title = title;
    picker.ignoreFocusOut = true;
    picker.matchOnDescription = true;
    picker.items = items;
    const active = items.find(item => item.id === current);
    if (active) picker.activeItems = [active];
    if (back) picker.buttons = [vscode.QuickInputButtons.Back];
    const subscriptions = [
      picker.onDidAccept(() => {
        const selected = picker.selectedItems[0];
        if (selected) { settled = true; resolve(selected); picker.hide(); }
      }),
      picker.onDidTriggerButton(() => { settled = true; resolve({ id: '__back', label: 'Back' }); picker.hide(); }),
      picker.onDidHide(() => {
        if (!settled) reject(new Cancelled());
        subscriptions.forEach(subscription => subscription.dispose());
        picker.dispose();
      })
    ];
    picker.show();
  });
}
