export function validateProjectName(name: string): string | undefined {
  if (!name || !/^[A-Za-z0-9._-]+$/.test(name) || name.length > 100 || /^\.+$/.test(name) || name.endsWith('.')) {
    return 'Use 1-100 letters, numbers, dots, underscores or hyphens; no trailing dot.';
  }
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) || name.toLowerCase() === '.git') return 'This name is reserved by the filesystem or Git.';
  return undefined;
}
