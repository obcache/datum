const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
async function main() {
  const target = path.join(root, 'dist/assets');
  fs.mkdirSync(target, { recursive: true });
  for (const folder of ['builder', 'docs', 'inno', 'brand']) {
    fs.cpSync(path.join(root, 'resources', folder), path.join(target, folder), { recursive: true });
  }
  await sharp(path.join(target, 'brand/idle.svg')).resize(256, 256).png().toFile(path.join(target, 'brand/icon.png'));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
