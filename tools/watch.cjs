const { spawn } = require('node:child_process');
const { watch } = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const root = path.resolve(__dirname, '..');
const children = new Set();
let context, watcher, timer, stopped = false;
function start(args) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit', windowsHide: true });
  children.add(child);
  child.on('error', error => { console.error(error); stop(1); });
  child.on('exit', code => { children.delete(child); if (code && !stopped) stop(code); });
  return child;
}
function stop(code) {
  stopped = true;
  clearTimeout(timer); watcher?.close();
  for (const child of children) child.kill();
  void context?.dispose();
  process.exitCode = code;
}
async function main() {
  start([path.join(__dirname, 'build-assets.cjs')]);
  start([require.resolve('typescript/bin/tsc'), '-watch', '-p', root]);
  context = await esbuild.context({ entryPoints: ['src/webview/main.ts'], bundle: true, format: 'iife', platform: 'browser', target: 'es2022', outfile: 'dist/webview.js', logLevel: 'info' });
  await context.watch();
  watcher = watch(path.join(root, 'resources'), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => start([path.join(__dirname, 'build-assets.cjs')]), 150);
  });
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(0));
main().catch(error => { console.error(error); stop(1); });
