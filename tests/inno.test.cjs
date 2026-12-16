const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const cp = require('node:child_process');
const sharp = require('sharp');
const { createScaffoldFiles, writeScaffoldFiles } = require('../dist/scaffold');
const { defaultFoundation } = require('../dist/foundation');

test('Inno seed produces real multi-resolution assets and compiles the expected per-user dark x64 installer', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'datum-inno-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const files = createScaffoldFiles({ name: 'dense-app', displayName: 'Dense App', tagline: 'Clear tools & useful workflows', description: 'Test app', parentPath: '.', isPrivate: true, foundation: defaultFoundation() });
  const get = name => files.find(file => file.path === name).content;
  const iss = get('installer/setup.iss');
  assert(iss.includes('WizardStyle=modern dark'));
  assert(iss.includes('PrivilegesRequired=lowest'));
  assert(iss.includes('DefaultDirName={localappdata}'));
  assert(iss.includes('OutputBaseFilename={#MyAppFilename}-{#MyAppVersion}-win64'));
  assert(iss.includes('#error Inno Setup 6.6'));
  await writeScaffoldFiles(root, files);
  await fs.mkdir(path.join(root, 'assets/brand'), { recursive: true });
  await sharp({ create: { width: 512, height: 512, channels: 4, background: '#26bba0' } }).png().toFile(path.join(root, 'assets/brand/logo.png'));
  const env = { ...process.env, NODE_PATH: path.resolve(__dirname, '../node_modules') };
  const run = args => cp.execFileSync(process.execPath, args, { cwd: root, env, encoding: 'utf8', windowsHide: true });
  run(['tools/packaging/prepare-inno-assets.cjs']);
  const ico = await fs.readFile(path.join(root, 'assets/installer/app.ico'));
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 7);
  for (const [i, size] of [16, 24, 32, 48, 64, 128, 256].entries()) {
    const entry = 6 + 16 * i;
    assert.equal(ico[entry] || 256, size);
    const length = ico.readUInt32LE(entry + 8), offset = ico.readUInt32LE(entry + 12);
    const metadata = await sharp(ico.subarray(offset, offset + length)).metadata();
    assert.equal(metadata.width, size); assert.equal(metadata.height, size);
  }
  for (const size of [58, 77, 97, 116, 124, 143, 159]) {
    const metadata = await sharp(path.join(root, `assets/installer/wizard-small-${size}.png`)).metadata();
    assert.equal(metadata.width, size); assert.equal(metadata.height, size);
  }
  const large = await sharp(path.join(root, 'assets/installer/wizard-large-534x1022.png')).raw().toBuffer({ resolveWithObject: true });
  assert.equal(large.info.width, 534); assert.equal(large.info.height, 1022);
  let textPixels = 0;
  for (let y = 520; y < 920; y++) for (let x = 40; x < 490; x++) if (large.data[(y * large.info.width + x) * large.info.channels] > 140) textPixels++;
  assert(textPixels > 200, 'Large panel should contain rendered title/tagline text below the logo.');
  const config = JSON.parse(get('installer/installer.config.json'));
  assert.equal(config.tagline, 'Clear tools & useful workflows');
  const candidates = [process.env.INNO_SETUP_COMPILER, 'C:/Program Files (x86)/Inno Setup 7/ISCC.exe', 'C:/Program Files (x86)/Inno Setup 6/ISCC.exe'];
  const compiler = candidates.find(value => value && fsSync.existsSync(value));
  if (!compiler) { t.diagnostic('Asset checks passed; compiler verification skipped because ISCC is unavailable.'); return; }
  await fs.mkdir(path.join(root, 'dist/app'), { recursive: true });
  await fs.writeFile(path.join(root, 'dist/app', config.appExecutable), 'Installer payload fixture; not executed.');
  env.INNO_SETUP_COMPILER = compiler;
  run(['tools/packaging/build-inno.cjs']);
  const artifact = path.join(root, 'dist/installer/dense-app-0.1.0-win64.exe');
  assert((await fs.stat(artifact)).size > 100_000);
  assert.equal((await fs.readFile(artifact)).subarray(0, 2).toString(), 'MZ');
});
