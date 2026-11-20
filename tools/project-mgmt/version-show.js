#!/usr/bin/env node
const { versions } = require('./datum-version');
const rows = versions();
for (const [file, version] of Object.entries(rows)) console.log(file + ': ' + version);
if (new Set(Object.values(rows)).size !== 1) {
  console.error('Version mismatch. Run npm run version:sync.');
  process.exitCode = 1;
}
