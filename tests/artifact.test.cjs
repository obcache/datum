const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { listFiles, PackageManager } = require('@vscode/vsce');

test('actual VSCE file selection excludes nested VSIX archives, source maps, development files and secrets', async () => {
  const files = (await listFiles({ cwd: path.resolve(__dirname, '..'), packageManager: PackageManager.None })).map(file => file.replaceAll('\\', '/'));
  for (const required of ['package.json', 'README.md', 'THIRD_PARTY_NOTICES.md', 'dist/extension.js', 'dist/webview.js', 'dist/assets/docs/PROJECT_GRAVITY_AND_AMBITION.md', 'dist/assets/inno/build-inno.cjs', 'dist/assets/brand/icon.png']) assert(files.includes(required), required);
  for (const file of files) {
    assert.doesNotMatch(file, /\.vsix$|\.map$|(^|\/)(src|tests|node_modules|tools|\.git)\/|(^|\/)\.env/);
    assert(file.startsWith('dist/') || ['package.json', 'README.md', 'THIRD_PARTY_NOTICES.md'].includes(file), file);
  }
});
