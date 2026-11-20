#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { root, read } = require('./datum-version');
const args = process.argv.slice(2);
const version = (args[0] === '--set' ? args[1] : args[0]) || read('package.json').version;
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(version)) throw new Error('Invalid semver.');
for (const name of ['package.json', 'package-lock.json']) {
  const json = read(name);
  json.version = version;
  if (name === 'package-lock.json') json.packages[''].version = version;
  fs.writeFileSync(path.join(root, name), JSON.stringify(json, null, 2) + '\n');
}
fs.writeFileSync(path.join(root, 'VERSION'), version + '\n');
console.log('[version-sync] Datum ' + version + '; package.json, package-lock.json and VERSION synchronized. Rebuild dist/ before packaging.');
