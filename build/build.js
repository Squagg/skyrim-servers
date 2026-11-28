'use strict';
// Builds the Windows app into dist/ and zips it for a release.
//   npm install
//   npm run build
// Runs on Windows, macOS or Linux; the output is always the Windows x64 app.
const { packager } = require('@electron/packager');
const ResEdit = require('resedit');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const app = require(path.join(root, 'src', 'package.json'));
const electronVersion = require(path.join(root, 'package.json')).devDependencies.electron;

(async () => {
  const [appPath] = await packager({
    dir: path.join(root, 'src'), name: 'Skyrim Servers', platform: 'win32', arch: 'x64',
    electronVersion, out: path.join(root, 'dist'), overwrite: true, asar: true, prune: false,
    appVersion: app.version, appCopyright: app.author,
  });

  // icon and file details on the exe
  const exePath = path.join(appPath, 'Skyrim Servers.exe');
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(root, 'src', 'assets', 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groups.length ? groups[0].id : 1, groups.length ? groups[0].lang : 1033, ico.icons.map((i) => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    FileDescription: 'Skyrim Servers', ProductName: 'Skyrim Servers', CompanyName: app.author,
    OriginalFilename: 'Skyrim Servers.exe', InternalName: 'Skyrim Servers', LegalCopyright: `${app.author}, MIT License`,
  });
  const [a, b, c] = app.version.split('.').map(Number);
  vi.setFileVersion(a, b, c, 0); vi.setProductVersion(a, b, c, 0);
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));

  // English only keeps the download smaller
  const loc = path.join(appPath, 'locales');
  for (const f of fs.readdirSync(loc)) if (f !== 'en-US.pak') fs.unlinkSync(path.join(loc, f));

  // release zip: "Skyrim Servers/" folder plus the readme
  const stage = path.join(root, 'dist', 'stage');
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  fs.cpSync(appPath, path.join(stage, 'Skyrim Servers'), { recursive: true });
  fs.copyFileSync(path.join(root, 'build', 'READ ME FIRST.txt'), path.join(stage, 'READ ME FIRST.txt'));
  const zip = path.join(root, 'dist', `Skyrim-Servers-${app.version}-win-x64.zip`);
  fs.rmSync(zip, { force: true });
  if (process.platform === 'win32') {
    execFileSync('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${stage}\\*' -DestinationPath '${zip}'`], { stdio: 'inherit' });
  } else {
    execFileSync('zip', ['-qr', '-9', zip, '.'], { cwd: stage, stdio: 'inherit' });
  }
  console.log(`Built ${zip}`);
})().catch((e) => { console.error(e); process.exit(1); });
