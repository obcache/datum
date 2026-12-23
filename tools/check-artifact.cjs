const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pkg = require('../package.json');
const required = [pkg.main, pkg.icon, 'dist/webview.js', 'dist/scaffold.js',
  'dist/assets/builder/builder.css', 'dist/assets/inno/build-inno.cjs',
  'dist/assets/inno/prepare-inno-assets.cjs', 'dist/assets/brand/idle.svg',
  'dist/assets/brand/active.svg', 'dist/assets/brand/warning.svg',
  'dist/assets/pm/pm-sync.mjs', 'dist/assets/pm/pm-collect.mjs',
  'dist/assets/pm/pm-connection.mjs',
  'dist/assets/pm/pm-deliver.mjs', 'dist/assets/pm/API.md',
  'dist/assets/pm/parallax-sync.mjs', 'dist/assets/pm/openapi.json',
  ...['PROJECT_GRAVITY_AND_AMBITION', 'DEVOPS_WORKFLOW', 'ENGINEERING_GEOMETRY', 'FOUNDATION_WIZARD_DESIGN'].map(name => `dist/assets/docs/${name}.md`)];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) throw new Error(`Missing artifact: ${file}. Run npm run build.`);
}
if (fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim() !== pkg.version || require('../package-lock.json').packages[''].version !== pkg.version) throw new Error('Versions differ. Run npm run version:sync.');
const { createScaffoldFiles } = require('../dist/scaffold');
const { defaultFoundation } = require('../dist/foundation');
for (const stack of ['vscode-extension', 'electron']) {
  const files = createScaffoldFiles({ name: 'artifact-probe', description: 'Artifact verification', isPrivate: true, foundation: defaultFoundation(stack), pmIntegration: { provider: 'parallax', apiUrl: 'https://pm.example.test' } });
  const manifest = JSON.parse(files.find(file => file.path.endsWith('/manifest.json')).content);
  if (manifest.generator !== 'datum' || manifest.generatorVersion !== pkg.version) throw new Error('Incorrect packaged generator identity.');
}
console.log(`Datum ${pkg.version}: runtime assets and generator templates verified.`);
