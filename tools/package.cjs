const path = require('node:path');
const { spawnSync } = require('node:child_process');
const pkg = require('../package.json');
const root = path.resolve(__dirname, '..');
const cli = require.resolve('@vscode/vsce/vsce');
const result = spawnSync(process.execPath, [cli, 'package', '--allow-missing-repository', '--skip-license', '--out', `dist/datum-${pkg.version}.vsix`], { cwd: root, stdio: 'inherit', windowsHide: true });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
