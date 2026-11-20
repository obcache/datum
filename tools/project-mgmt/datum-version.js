const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
function versions() {
  const lock = read('package-lock.json');
  return {
    'package.json': read('package.json').version,
    'package-lock.json': lock.version,
    'package-lock.json packages[""]': lock.packages[''].version,
    VERSION: fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim()
  };
}
module.exports = { root, read, versions };
