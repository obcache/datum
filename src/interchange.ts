import { builderErrors, BuilderState, parseBuilder } from './builder';

export const maxDocumentBytes = 256 * 1024;

export function exportBuilder(state: unknown): string {
  // Whitelisting deliberately excludes passwords, unknown fields and VS Code state.
  const document = parseBuilder(state);
  return JSON.stringify({ format: 'datum-project', schemaVersion: 1, document }, null, 2) + '\n';
}

export function importBuilder(text: string): BuilderState {
  if (Buffer.byteLength(text, 'utf8') > maxDocumentBytes) throw new Error('Datum configuration exceeds 256 KiB.');
  let value: Record<string, unknown>;
  try { value = JSON.parse(text); } catch { throw new Error('Invalid JSON configuration.'); }
  if (!value || value.format !== 'datum-project' || value.schemaVersion !== 1) throw new Error('Unsupported Datum configuration format or version.');
  const state = parseBuilder(value.document);
  const errors = builderErrors(state, false);
  if (errors.length) throw new Error(`Incompatible configuration: ${errors.join(' ')}`);
  // Import is never authorization to publish a repository.
  return { ...state, publishToGitHub: false };
}
