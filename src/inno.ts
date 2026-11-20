import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { ProjectSpec, ScaffoldFile } from './types';

export function innoFiles(spec: ProjectSpec): ScaffoldFile[] {
  const name = (spec.displayName || spec.name).replace(/["{}\r\n]/g, '').trim();
  const tagline = (spec.tagline || spec.description).replace(/[\r\n]/g, ' ').trim();
  const fileBaseName = name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[.-]+|[.-]+$/g, '') || spec.name;
  const hash = createHash('sha256').update(spec.name).digest('hex').slice(0, 32);
  const appId = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20)}`;
  const config = { appName: name, tagline, fileBaseName, appExecutable: `${fileBaseName}.exe`, logoPath: 'assets/brand/logo.png', payloadDir: 'dist/app' };
  return [
    { path: 'installer/installer.config.json', content: JSON.stringify(config, null, 2) + '\n' },
    { path: 'tools/packaging/prepare-inno-assets.cjs', content: readFileSync(join(__dirname, 'assets/inno/prepare-inno-assets.cjs'), 'utf8') },
    { path: 'tools/packaging/build-inno.cjs', content: readFileSync(join(__dirname, 'assets/inno/build-inno.cjs'), 'utf8') },
    { path: 'installer/setup.iss', content: `; Inno Setup 6.6+ for native dark wizard support.
#if VER < EncodeVer(6,6,0)
  #error Inno Setup 6.6 or newer is required for the modern dark wizard.
#endif
#ifndef MyAppName
  #define MyAppName "${name}"
#endif
#ifndef MyAppVersion
  #define MyAppVersion "0.1.0"
#endif
#ifndef MyAppExe
  #define MyAppExe "${config.appExecutable}"
#endif
#ifndef MyAppFilename
  #define MyAppFilename "${fileBaseName}"
#endif
#ifndef PayloadDir
  #define PayloadDir "dist\\app"
#endif

[Setup]
SourceDir=..
AppId={{${appId}}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
DefaultDirName={localappdata}\\Programs\\${fileBaseName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
WizardStyle=modern dark
DisableWelcomePage=no
SetupIconFile=assets\\installer\\app.ico
WizardSmallImageFile=${[58, 77, 97, 116, 124, 143, 159].map(size => `assets\\installer\\wizard-small-${size}.png`).join(',')}
WizardImageFile=${[[164,314],[202,386],[269,515],[336,643],[403,772],[430,824],[498,953],[534,1022]].map(([w,h]) => `assets\\installer\\wizard-large-${w}x${h}.png`).join(',')}
WizardImageStretch=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=dist\\installer
OutputBaseFilename={#MyAppFilename}-{#MyAppVersion}-x64
UninstallDisplayIcon={app}\\{#MyAppExe}
Compression=lzma2
SolidCompression=yes

[Files]
Source: "{#PayloadDir}\\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\\{#MyAppName}"; Filename: "{app}\\{#MyAppExe}"

[Run]
Filename: "{app}\\{#MyAppExe}"; Description: "Launch {#MyAppName}"; Flags: nowait postinstall skipifsilent
` },
    { path: 'docs/developer/installer.md', content: `# Windows Installer

The default is a per-user x64 installer: WizardStyle=modern dark and
PrivilegesRequired=lowest, installed below the user's local application data.
Require Inno Setup 6.6+; older compilers fail explicitly instead of losing dark styling.

Provide the approved logo at assets/brand/logo.png. Run npm run package:assets to
generate a multi-resolution app.ico (16, 24, 32, 48, 64, 128, 256), square
WizardSmallImage files at 58, 77, 97, 116, 124, 143 and 159 pixels, and large
wizard images from 164x314 through 534x1022. The large panel contains the logo,
application name and tagline. Sharp handles resizing and text layout. The actual
Inno directive for the large image is WizardImageFile, not WizardLargeImageFile.

Implement npm run build to produce the complete x64 runtime at dist/app (or adjust
payloadDir in installer/installer.config.json). Align appExecutable with the real
packaged binary. Keep server components separate in client/server applications;
this installer distributes the desktop client only. Set INNO_SETUP_COMPILER if
ISCC.exe is not installed at a standard location. npm run package builds the runtime,
regenerates the assets, synchronizes versions and compiles the installer into:

dist/installer/${fileBaseName}-major.minor.patch-x64.exe

Review display name/tagline and metadata in installer/installer.config.json when
branding changes. Use a stable AppId across upgrades. Signing and any privileged
service requirements must be documented explicitly if the application later needs them.

References: https://jrsoftware.org/ishelp/topic_setup_wizardstyle.htm,
https://jrsoftware.org/ishelp/topic_setup_wizardsmallimagefile.htm,
https://jrsoftware.org/ishelp/topic_setup_wizardimagefile.htm,
https://jrsoftware.org/ishelp/topic_setup_setupiconfile.htm.
` }
  ];
}
