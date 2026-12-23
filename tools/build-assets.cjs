const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
async function main() {
  const target = path.join(root, 'dist/assets');
  fs.mkdirSync(target, { recursive: true });
  for (const folder of ['builder', 'docs', 'inno', 'brand', 'pm']) {
    fs.cpSync(path.join(root, 'resources', folder), path.join(target, folder), { recursive: true });
  }
  fs.mkdirSync(path.join(root, 'tools/integrations'), { recursive: true });
  for (const name of ['openapi.json', 'API.md', 'CLIENT.md', 'parallax-sync.mjs']) fs.copyFileSync(path.join(root, 'resources/pm', name), path.join(root, 'tools/integrations', name));
  await sharp(path.join(target, 'brand/idle.svg')).resize(256, 256).png().toFile(path.join(target, 'brand/icon.png'));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
