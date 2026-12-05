'use strict';
// Skyrim Servers core logic.
//
// Every server gets its own Skyrim folder. One server (by default the first one picked) uses the
// Steam folder; the others get a clean copy of the base game. Vortex servers other than the one that
// uses the normal Vortex get their own Vortex instance (--user-data), so each Vortex only ever
// deploys into its own Skyrim folder.
//
// Two folders are shared by every Skyrim copy no matter where it is installed: the load order in
// %LOCALAPPDATA%\Skyrim Special Edition and the INIs/saves in Documents\My Games\Skyrim Special
// Edition. Skyrim Servers keeps one set of those per server and swaps them by renaming, so one
// server's launcher or Vortex can never overwrite another server's load order.

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { execFile, spawn } = require('child_process');
const CATALOG = require('./servers');

const APP_ID = '489830';
const IDS = Object.keys(CATALOG);           // servers only
// Singleplayer works like one more Vortex server with no launcher: its own clean Skyrim folder, its
// own load order/INIs/saves slot and its own Vortex. It is never one of the enabled servers.
const SP = 'Singleplayer';
CATALOG[SP] = { title: 'Singleplayer', mods: 'vortex', launcher: [], procs: [], configDirs: [] };
const ALL = [...IDS, SP];
const MARKER = '_skyrim_server_profile.txt';
const GAME_PROCS = ['skyrimse.exe', 'skse64_loader.exe', 'skyrimselauncher.exe'];
const VORTEX_PROCS = ['vortex.exe'];

let H = null;          // host hooks from main.js
let config = {};
let busy = null;       // { server, label, pct }

// ------------------------------------------------------------------ basics

function setup(hooks) {
  H = hooks;
  fs.mkdirSync(H.dataDir, { recursive: true });
  try { config = JSON.parse(fs.readFileSync(cfgPath(), 'utf8')); } catch { config = {}; }
  migrateConfig();
  log(`Skyrim Servers ${H.version || ''} started`);
}
const cfgPath = () => path.join(H.dataDir, 'config.json');
const logPath = () => path.join(H.dataDir, 'skyrim-servers.log');
function log(m) { try { fs.appendFileSync(logPath(), `[${new Date().toISOString()}] ${m}\n`); } catch { /* ignore */ } }
function saveConfig() { fs.writeFileSync(cfgPath(), JSON.stringify(config, null, 2)); }

function lexists(p) { try { fs.lstatSync(p); return true; } catch { return false; } }
function isDir(p) { try { return !!p && fs.statSync(p).isDirectory(); } catch { return false; } }
function isFile(p) { try { return !!p && fs.statSync(p).isFile(); } catch { return false; } }
function gameOk(p) { return !!p && isFile(path.join(p, 'SkyrimSE.exe')); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (a, b) => !!a && !!b && path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const under = (p, dir) => !!p && !!dir && path.resolve(p).toLowerCase().startsWith(path.resolve(dir).toLowerCase() + path.sep);
const driveOf = (p) => (p && /^[A-Za-z]:[\\/]/.test(p) ? p.slice(0, 3) : null);
const title = (id) => CATALOG[id].title;
const short = (id) => CATALOG[id].title.replace(/ (Online|Roleplay)$/, '');
const fmtGB = (b) => `${(b / 1024 ** 3).toFixed(1)} GB`;

function run(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout: stdout || '', stderr: stderr || '' });
    });
  });
}

function ask(t, message, buttons) { return H.prompt({ title: t, message, buttons }); }
const confirm = (t, message, yes = 'Continue', no = 'Cancel') =>
  ask(t, message, [{ label: no, value: false }, { label: yes, value: true, primary: true }]);
const notify = (t, message) => ask(t, message, [{ label: 'OK', value: true, primary: true }]);

function setBusy(server, label, pct) {
  busy = server ? { server, label, pct } : null;
  H.progress(busy);
}

// ------------------------------------------------------------------ config

// config = {
//   enabled: ['Daedric', 'Greymarch'],  servers shown, in order
//   steamOwner: 'Daedric',              server that uses the Steam Skyrim folder
//   vortexOwner: 'Daedric',             Vortex server that uses the normal Vortex
//   servers: { Daedric: { game, launcher, vortexData, vortexLink } },
//   active, VortexExe, hardlink (bool), guided: { id: true }, noted: { id: game }
// }
function srv(id) {
  config.servers = config.servers || {};
  config.servers[id] = config.servers[id] || {};
  return config.servers[id];
}
const enabled = () => (config.enabled || []).filter((id) => IDS.includes(id));
const othersOf = (id) => ALL.filter((x) => x !== id);

// Older versions stored DaedricGame, GreymarchLauncher, ... at the top level.
function migrateConfig() {
  let changed = false;
  for (const id of IDS) {
    for (const [oldKey, newKey] of [[`${id}Game`, 'game'], [`${id}Launcher`, 'launcher'], [`${id}VortexData`, 'vortexData'], [`${id}VortexLink`, 'vortexLink']]) {
      if (config[oldKey] !== undefined) {
        if (srv(id)[newKey] === undefined) srv(id)[newKey] = config[oldKey];
        delete config[oldKey];
        changed = true;
      }
    }
  }
  if (changed && !config.enabled) {
    config.enabled = IDS.filter((id) => config.servers[id] && (config.servers[id].game || config.servers[id].launcher));
    if (config.enabled.includes('Daedric')) { config.steamOwner = config.steamOwner || 'Daedric'; config.vortexOwner = config.vortexOwner || 'Daedric'; }
    config.WelcomeShown = true;
  }
  for (const k of ['GreymarchVortexGuided', 'GreymarchNoted']) if (k in config) { delete config[k]; changed = true; }
  if (changed) { saveConfig(); log('Migrated settings from an older version'); }
}

// ------------------------------------------------------------------ detection

async function steamLibraries() {
  const libs = [];
  const r = await run('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath']);
  const m = /SteamPath\s+REG_SZ\s+(.+)/i.exec(r.stdout);
  if (m) {
    const steam = m[1].trim().replace(/\//g, '\\');
    libs.push(steam);
    try {
      const vdf = fs.readFileSync(path.join(steam, 'steamapps', 'libraryfolders.vdf'), 'utf8');
      for (const x of vdf.matchAll(/"path"\s+"([^"]+)"/g)) libs.push(x[1].replace(/\\\\/g, '\\'));
    } catch { /* no vdf */ }
  }
  const seen = new Set();
  return libs.filter((l) => { const k = l.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

async function findSteamSkyrim() {
  for (const l of await steamLibraries()) {
    const p = path.join(l, 'steamapps', 'common', 'Skyrim Special Edition');
    if (gameOk(p)) return p;
  }
  return null;
}

function findLauncher(id) {
  const c = CATALOG[id];
  for (const rel of c.launcher || []) {
    const dir = path.join(process.env.LOCALAPPDATA || '', rel);
    try {
      const exe = fs.readdirSync(dir).filter((f) => /\.exe$/i.test(f) && !/unins|elevate|update|crash/i.test(f))
        .sort((a, b) => fs.statSync(path.join(dir, b)).size - fs.statSync(path.join(dir, a)).size)[0];
      if (exe) return path.join(dir, exe);
    } catch { /* not here */ }
  }
  if (c.downloads) {
    try {
      const dl = path.join(H.home, 'Downloads');
      const hit = fs.readdirSync(dl).filter((n) => c.downloads.test(n))
        .map((n) => ({ p: path.join(dl, n), t: fs.statSync(path.join(dl, n)).mtimeMs }))
        .sort((a, b) => b.t - a.t)[0];
      if (hit) return hit.p;
    } catch { /* no Downloads folder */ }
  }
  return null;
}

function findVortex() {
  if (isFile(config.VortexExe)) return config.VortexExe;
  for (const d of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], 'C:\\Program Files']) {
    const p = d && path.join(d, 'Black Tree Gaming Ltd', 'Vortex', 'Vortex.exe');
    if (isFile(p)) { config.VortexExe = p; return p; }
  }
  return null;
}

// The Steam folder belongs to steamOwner. Without one, the first enabled server takes it.
function steamOwner() {
  const en = enabled();
  if (config.steamOwner && en.includes(config.steamOwner)) return config.steamOwner;
  return en[0] || null;
}
function vortexOwner() {
  const vs = enabled().filter((id) => CATALOG[id].mods === 'vortex');
  if (config.vortexOwner && vs.includes(config.vortexOwner)) return config.vortexOwner;
  const so = steamOwner();
  return vs.includes(so) ? so : vs[0] || null;
}

const defaultInstall = (id, steamGame) => {
  const drive = driveOf(steamGame) || driveOf(process.env.SystemDrive ? `${process.env.SystemDrive}\\` : '') || 'C:\\';
  return path.join(drive, `Skyrim ${id}`);
};
const defaultVortexData = (id) => path.join(driveOf(srv(id).game) || 'C:\\', `Vortex ${id}`);

async function detectAll() {
  const steam = await findSteamSkyrim();
  const so = steamOwner();
  for (const id of enabled()) {
    const s = srv(id);
    if (!isFile(s.launcher)) { const l = findLauncher(id); if (l) s.launcher = l; }
    if (!gameOk(s.game)) {
      if (id === so && steam) s.game = steam;
      else {
        const guess = defaultInstall(id, steam);
        if (gameOk(guess) && !othersOf(id).some((o) => same(srv(o).game, guess))) s.game = guess;
      }
    }
  }
  if (!gameOk(srv(SP).game)) {
    const guess = defaultInstall(SP, steam);
    if (gameOk(guess) && !IDS.some((o) => same(srv(o).game, guess))) srv(SP).game = guess;
  }
  findVortex();
  if (!SERVER_OK(config.active)) config.active = so || enabled()[0] || null;
  saveConfig();
  return steam;
}
const SERVER_OK = (id) => !!id && !!CATALOG[id];

// ------------------------------------------------------------------ shared profile folders

function profileFolders() {
  return [
    ['Load order', path.join(process.env.LOCALAPPDATA || '', 'Skyrim Special Edition')],
    ['INIs and saves', path.join(H.documents, 'My Games', 'Skyrim Special Edition')],
  ];
}

function profileOwner(p) {
  if (!isDir(p)) return null;
  try { return fs.readFileSync(path.join(p, MARKER), 'utf8').trim(); } catch { return ''; }
}

function initProfiles() {
  const owner = config.active || steamOwner();
  if (!owner) return;
  for (const [, p] of profileFolders()) {
    if (profileOwner(p) === '') fs.writeFileSync(path.join(p, MARKER), owner);
  }
}

function storedProfile(id) {
  return profileFolders().every(([, p]) => profileOwner(p) === id || isDir(`${p} (${id})`));
}

function switchProfiles(id) {
  for (const [label, p] of profileFolders()) {
    let owner = profileOwner(p);
    if (owner === id) continue;
    let previous = null;
    if (isDir(p)) {
      if (!owner) owner = config.active || steamOwner() || 'Original';
      previous = `${p} (${owner})`;
      if (lexists(previous)) throw new Error(`Can't put away the ${label} folder because "${previous}" already exists. Rename or remove one of them, then try again.`);
      try { fs.renameSync(p, previous); } catch {
        throw new Error(`Windows wouldn't rename "${p}". Close anything using it (File Explorer windows, Vortex, the launchers) and try again.`);
      }
    }
    const mine = `${p} (${id})`;
    if (isDir(mine)) {
      fs.renameSync(mine, p);
    } else {
      fs.mkdirSync(p, { recursive: true });
      if (label === 'INIs and saves' && previous) {
        // carry display settings into a brand-new profile; nothing mod-related
        for (const f of fs.readdirSync(previous)) {
          if (/\.ini$/i.test(f) && isFile(path.join(previous, f))) fs.copyFileSync(path.join(previous, f), path.join(p, f));
        }
      }
    }
    fs.writeFileSync(path.join(p, MARKER), id);
    log(`${label} -> ${id}`);
  }
  config.active = id;
  saveConfig();
}

// ------------------------------------------------------------------ processes

async function runningImages() {
  const r = await run('tasklist', ['/FO', 'CSV', '/NH']);
  return r.stdout.split(/\r?\n/).map((l) => (/^"([^"]+)"/.exec(l) || [])[1]).filter(Boolean);
}
const matches = (image, pats) => {
  const i = image.toLowerCase();
  return pats.some((p) => (p.endsWith('.exe') ? i === p : i.startsWith(p)));
};
// groups: 'game', 'vortex', or a server id
function groupPats(g) {
  if (g === 'game') return GAME_PROCS;
  if (g === 'vortex') return VORTEX_PROCS;
  return CATALOG[g].procs;
}
const groupLabel = (g) => (g === 'game' ? 'Skyrim' : g === 'vortex' ? 'Vortex' : `${title(g)} launcher`);

async function running(groups) {
  const imgs = await runningImages();
  const found = new Map();
  for (const img of imgs) for (const g of groups) if (matches(img, groupPats(g))) found.set(img, g);
  return found;
}

async function closeApps(groups) {
  let found = await running(groups);
  if (!found.size) return true;
  const names = [...new Set([...found.values()].map(groupLabel))];
  const ok = await confirm('Close running apps',
    `These need to close first so they can't write into the wrong install:\n\n${names.join('\n')}`, 'Close them');
  if (!ok) return false;
  for (const img of found.keys()) await run('taskkill', ['/IM', img]);
  for (let i = 0; i < 25; i++) { await sleep(400); if (!(await running(groups)).size) return true; }
  for (const img of (await running(groups)).keys()) await run('taskkill', ['/F', '/T', '/IM', img]);
  await sleep(800);
  found = await running(groups);
  if (found.size) throw new Error(`Couldn't close ${[...found.keys()].join(', ')}. Close it from the system tray and try again.`);
  return true;
}

// ------------------------------------------------------------------ clean base-game copies

// A fresh install contains only the unmodded game, picked by name, so nothing a launcher, Vortex or
// a mod added to the Steam folder is carried over.
const ROOT_FILES = [/^SkyrimSE\.exe$/i, /^SkyrimSELauncher\.exe$/i, /^steam_api64\.dll$/i, /^bink2w64\.dll$/i,
  /^(High|Low|Medium|Ultra|Skyrim_Default)\.ini$/i, /^Skyrim\.ccc$/i, /^installscript\.vdf$/i, /^skse64_.*\.(dll|exe)$/i];
const ROOT_DIRS = [/^Skyrim$/i, /^Creations$/i];
const DATA_FILES = [/^(Skyrim|Update|Dawnguard|HearthFires|Dragonborn)\.esm$/i, /^Skyrim - .*\.bsa$/i,
  /^cc\w+-[\w-]+\.(esm|esl|esp|bsa)$/i, /^_ResourcePack\.(bsa|esl)$/i, /^MarketplaceTextures\.bsa$/i];
const DATA_DIRS = [/^video$/i];
const KEEP_DIRS = [path.join('Data', 'SKSE', 'Plugins', 'CharGen')]; // RaceMenu presets, handy on every server

function planCopy(src) {
  const items = []; // { from, to(rel), size, link }
  const add = (rel) => { try { const st = fs.statSync(path.join(src, rel)); if (st.isFile()) items.push({ rel, size: st.size }); } catch { /* skip */ } };
  const addTree = (rel) => {
    let ents = [];
    try { ents = fs.readdirSync(path.join(src, rel), { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const r = path.join(rel, e.name);
      if (e.isDirectory()) addTree(r); else if (e.isFile()) add(r);
    }
  };
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.isFile() && ROOT_FILES.some((x) => x.test(e.name))) add(e.name);
    if (e.isDirectory() && ROOT_DIRS.some((x) => x.test(e.name))) addTree(e.name);
  }
  const data = path.join(src, 'Data');
  for (const e of fs.readdirSync(data, { withFileTypes: true })) {
    if (e.isFile() && DATA_FILES.some((x) => x.test(e.name))) add(path.join('Data', e.name));
    if (e.isDirectory() && DATA_DIRS.some((x) => x.test(e.name))) addTree(path.join('Data', e.name));
  }
  for (const k of KEEP_DIRS) addTree(k);
  return items;
}

// Vanilla .bsa archives are never written to by mods or launchers, so on the same drive they are
// hard-linked instead of copied: the copy then takes seconds and almost no extra space. Everything
// else is copied, so a launcher patching the exe or an ini can't reach the original.
function canHardlink(src, dest) {
  return config.hardlink !== false && driveOf(src) && driveOf(dest) && driveOf(src).toLowerCase() === driveOf(dest).toLowerCase();
}

async function copyBaseGame(id, src, dest) {
  const items = planCopy(src);
  if (!items.some((i) => /^SkyrimSE\.exe$/i.test(i.rel))) throw new Error(`"${src}" doesn't look like a Skyrim Special Edition folder.`);
  const link = canHardlink(src, dest);
  const total = items.reduce((n, i) => n + (link && /\.bsa$/i.test(i.rel) ? 0 : i.size), 0) || 1;
  let done = 0; let lastPct = -1; let linked = 0;
  log(`Creating ${dest} from ${src} (${items.length} files, hardlinks ${link ? 'on' : 'off'})`);
  for (const it of items) {
    const from = path.join(src, it.rel);
    const to = path.join(dest, it.rel);
    await fsp.mkdir(path.dirname(to), { recursive: true });
    if (lexists(to)) continue;
    if (link && /\.bsa$/i.test(it.rel)) {
      try { await fsp.link(from, to); linked++; continue; } catch { /* fall back to copying */ }
    }
    await fsp.copyFile(from, to);
    done += it.size;
    const pct = Math.min(99, Math.floor((done / total) * 100));
    if (pct !== lastPct) { lastPct = pct; setBusy(id, `Copying Skyrim for ${title(id)}`, pct); }
  }
  ensureSteamAppId(dest);
  log(`Created ${dest}: ${items.length} files, ${linked} hard-linked`);
  return { files: items.length, linked };
}

function copySize(src, dest) {
  const items = planCopy(src);
  const link = canHardlink(src, dest);
  return items.reduce((n, i) => n + (link && /\.bsa$/i.test(i.rel) ? 0 : i.size), 0);
}

function ensureSteamAppId(dir) {
  // lets SkyrimSE.exe start from outside the Steam folder without Steam relaunching the Steam copy
  const f = path.join(dir, 'steam_appid.txt');
  try { if (!isFile(f)) { fs.writeFileSync(f, APP_ID); log(`Added steam_appid.txt to ${dir}`); } } catch (e) { log(`steam_appid.txt: ${e.message}`); }
}

// ------------------------------------------------------------------ Vortex instances

const usesOwnVortex = (id) => CATALOG[id].mods === 'vortex' && id !== vortexOwner();

function vortexDataFor(id) {
  const s = srv(id);
  if (!s.vortexData) { s.vortexData = defaultVortexData(id); saveConfig(); }
  return s.vortexData;
}

// A Start menu shortcut, so the separate Vortex is easy to find outside Skyrim Servers too.
function makeVortexShortcut(id) {
  const exe = findVortex();
  if (!exe || !H.writeShortcut) return null;
  const data = vortexDataFor(id);
  const dir = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Skyrim Servers');
  const lnk = path.join(dir, `Vortex (${title(id)}).lnk`);
  try {
    fs.mkdirSync(dir, { recursive: true });
    H.writeShortcut(lnk, { target: exe, args: `--user-data "${data}"`, cwd: path.dirname(exe), description: `Vortex for ${title(id)}` });
    return lnk;
  } catch (e) { log(`Shortcut: ${e.message}`); return null; }
}

// Default Vortex download folders that may hold mod archives already downloaded for Skyrim SE.
function defaultVortexDownloads() {
  const roots = [path.join(process.env.APPDATA || '', 'Vortex', 'downloads', 'skyrimse')];
  return roots.filter((r) => isDir(r));
}

function listFiles(dir) {
  try { return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name); } catch { return []; }
}

// Puts mod archives the normal Vortex already downloaded into this server's Vortex, so installing a
// collection there doesn't download everything again. Hard links on the same drive, copies otherwise.
async function shareDownloads(id) {
  const src = defaultVortexDownloads()[0];
  if (!src) return { skipped: 'No downloads folder from the normal Vortex was found.' };
  const dest = path.join(vortexDataFor(id), 'downloads', 'skyrimse');
  const names = listFiles(src).filter((n) => !/\.(json|tmp|part)$/i.test(n));
  const todo = names.filter((n) => !lexists(path.join(dest, n)));
  if (!todo.length) return { skipped: 'Already shared.' };
  const link = driveOf(src) && driveOf(dest) && driveOf(src).toLowerCase() === driveOf(dest).toLowerCase();
  const size = todo.reduce((n, f) => { try { return n + fs.statSync(path.join(src, f)).size; } catch { return n; } }, 0);
  if (!link) {
    const ok = await confirm(`Reuse mod downloads for ${title(id)}`,
      `Your normal Vortex has ${todo.length} downloaded mod archives (${fmtGB(size)}) in:\n${src}\n\n` +
      `Copy them to ${title(id)}'s Vortex so installing its collection skips those downloads? ` +
      'They are on a different drive, so this uses that much space.', 'Copy them', 'Skip');
    if (!ok) return { skipped: 'Skipped.' };
  }
  fs.mkdirSync(dest, { recursive: true });
  let n = 0;
  for (const f of todo) {
    const from = path.join(src, f); const to = path.join(dest, f);
    try { if (link) await fsp.link(from, to); else await fsp.copyFile(from, to); n++; } catch (e) { log(`share ${f}: ${e.message}`); }
    if (!link) setBusy(id, 'Copying mod downloads', Math.floor((n / todo.length) * 100));
  }
  log(`Shared ${n} archives into ${dest} (${link ? 'hard links' : 'copies'})`);
  return { done: `${n} mod archives ${link ? 'linked' : 'copied'} into its Vortex` };
}

// Best effort: Vortex keeps its settings in a LevelDB folder. Recently written values are stored as
// plain text, so the game paths it has seen can usually be found there.
function vortexKnowsPath(dataDir, p) {
  if (!p) return null;
  const dir = path.join(dataDir, 'state');
  const needle = Buffer.from(JSON.stringify(p).slice(1, -1).toLowerCase());
  let seenAny = false;
  for (const f of listFiles(dir)) {
    if (!/\.(log|ldb)$/i.test(f)) continue;
    try {
      const b = fs.readFileSync(path.join(dir, f));
      if (b.length > 64 * 1024 * 1024) continue;
      seenAny = true;
      if (Buffer.from(b.toString('latin1').toLowerCase(), 'latin1').includes(needle)) return true;
    } catch { /* locked */ }
  }
  return seenAny ? false : null;
}

// ------------------------------------------------------------------ status details

const detailCache = new Map();
function cached(key, file, compute) {
  let m = 0;
  try { m = fs.statSync(file).mtimeMs; } catch { return null; }
  const c = detailCache.get(key);
  if (c && c.m === m) return c.v;
  let v = null;
  try { v = compute(); } catch { v = null; }
  detailCache.set(key, { m, v });
  return v;
}

// Which Skyrim folder a launcher is set to, by looking for a path containing SkyrimSE.exe in its
// settings files. Returns null when it can't tell.
function launcherTarget(id) {
  const found = (v, depth) => {
    if (typeof v === 'string') return v.length < 400 && /[\\/]/.test(v) && gameOk(v) ? v : null;
    if (!v || typeof v !== 'object' || depth > 5) return null;
    for (const x of Object.values(v)) { const r = found(x, depth + 1); if (r) return r; }
    return null;
  };
  for (const n of CATALOG[id].configDirs || []) {
    const dir = path.join(process.env.APPDATA || '', n);
    for (const f of listFiles(dir).filter((x) => /\.json$/i.test(x))) {
      const full = path.join(dir, f);
      const r = cached(`lt:${full}`, full, () => {
        if (fs.statSync(full).size > 2 * 1024 * 1024) return null;
        return found(JSON.parse(fs.readFileSync(full, 'utf8')), 0);
      });
      if (r) return r;
    }
  }
  return null;
}

function deployedFrom(game) {
  const mf = path.join(game, 'Data', 'vortex.deployment.json');
  if (!isFile(mf)) return null;
  return cached(`stg:${mf}`, mf, () => JSON.parse(fs.readFileSync(mf, 'utf8')).stagingPath || null);
}

function modsDetail(id, game) {
  if (!gameOk(game)) return null;
  const mf = path.join(game, 'Data', 'vortex.deployment.json');
  const stg = deployedFrom(game);
  // A separate-Vortex server's staging folder lives under its own data folder; anything else that
  // deployed here belongs to another server.
  const ownerOf = (stagingPath) => {
    for (const o of [...enabled(), SP]) if (usesOwnVortex(o) && under(stagingPath, srv(o).vortexData || defaultVortexData(o))) return o;
    return vortexOwner();
  };
  if (stg) {
    const who = ownerOf(stg);
    if (who && who !== id) return { text: `${short(who)}'s Vortex deployed here. Purge it there`, level: 'bad' };
  }
  if (CATALOG[id].mods === 'vortex') {
    const files = [mf, path.join(game, 'vortex.deployment.dinput.json')].filter(isFile);
    if (!files.length) {
      if (usesOwnVortex(id)) {
        const data = srv(id).vortexData || defaultVortexData(id);
        const knows = vortexKnowsPath(data, game);
        const so = steamOwner();
        const steamGame = so ? srv(so).game : null;
        if (knows === false && vortexKnowsPath(data, steamGame)) {
          return { text: 'Its Vortex is still set to the Steam Skyrim', level: 'bad' };
        }
      }
      if (id === SP) return { text: 'None. Plain Skyrim', level: 'ok' };
      return { text: 'No Vortex deployment here yet', level: 'warn' };
    }
    let total = 0;
    for (const f of files) total += cached(f, f, () => (JSON.parse(fs.readFileSync(f, 'utf8')).files || []).length) || 0;
    return { text: `Vortex: ${total.toLocaleString()} file${total === 1 ? '' : 's'} deployed`, level: 'ok' };
  }
  const ap = path.join(game, 'BStarData', 'active-profile.json');
  if (isFile(ap)) {
    return cached(ap, ap, () => {
      const key = JSON.parse(fs.readFileSync(ap, 'utf8')).activeProfileKey;
      const n = fs.readdirSync(path.join(game, 'BStarData', 'profiles', key)).filter((f) => /\.(esp|esm|esl)$/i.test(f)).length;
      return { text: `Launcher profile: ${n} plugins`, level: n > 20 ? 'ok' : 'warn' };
    }) || { text: 'Launcher profile unreadable', level: 'warn' };
  }
  return { text: 'Managed by its launcher', level: 'ok' };
}

// ------------------------------------------------------------------ setup

// Gives a server its own Skyrim folder: adopts an existing one at the default path, or makes a clean
// copy of the Steam folder there. Returns the folder or null if cancelled.
async function createInstall(id, { quiet = false } = {}) {
  const so = steamOwner();
  const steam = (so && gameOk(srv(so).game) ? srv(so).game : null) || (await findSteamSkyrim());
  if (!gameOk(steam)) throw new Error('Steam\'s Skyrim Special Edition folder wasn\'t found. Install Skyrim SE through Steam first, or set the folder in the Launchers tab.');
  const dest = defaultInstall(id, steam);
  if (othersOf(id).some((o) => same(srv(o).game, dest))) throw new Error(`"${dest}" is already used by another server.`);
  if (gameOk(dest)) { srv(id).game = dest; saveConfig(); return dest; }
  if (isDir(dest) && fs.readdirSync(dest).length) {
    throw new Error(`"${dest}" exists and isn't empty, so it wasn't overwritten. Rename it, or choose another folder for ${title(id)} with its gear button.`);
  }
  if (!quiet) {
    const need = copySize(steam, dest);
    const how = await ask(`Create ${title(id)}'s Skyrim folder`,
      (id === SP ? 'Singleplayer gets its own clean copy of Skyrim, so no server mods load in it and your servers\' files stay untouched.\n\n'
        : `${title(id)} gets its own clean copy of Skyrim, so it never touches another server's files.\n\n`) +
      `From: ${steam}\nTo:   ${dest}\n\nOnly the unmodded game is copied (plus your RaceMenu presets). ` +
      (canHardlink(steam, dest) ? `The large game archives are linked instead of copied, so it needs about ${fmtGB(need)} of space.` : `This needs about ${fmtGB(need)} of space.`),
      [{ label: 'Cancel', value: null }, { label: 'Use another folder…', value: 'pick' }, { label: 'Create it', value: 'create', primary: true }]);
    if (how === 'pick') { await changeGame(id); return gameOk(srv(id).game) ? srv(id).game : null; }
    if (how !== 'create') return null;
  }
  setBusy(id, `Copying Skyrim for ${title(id)}`, 0);
  await copyBaseGame(id, steam, dest);
  if (!gameOk(dest)) throw new Error(`The copy finished but SkyrimSE.exe isn't in "${dest}".`);
  srv(id).game = dest;
  saveConfig();
  return dest;
}

// Sets up every enabled server as far as it can be automated, and reports what's left.
async function autoSetup() {
  if (busy) throw new Error('Something is already in progress.');
  const en = enabled();
  if (!en.length) throw new Error('Pick at least one server first.');
  busy = { server: en[0], label: 'Setting up', pct: null };
  const report = []; // { server, text, level: done|todo|warn }
  try {
    setBusy(en[0], 'Finding Skyrim, launchers and Vortex', null);
    const steam = await detectAll();
    if (!steam && !gameOk(srv(steamOwner()).game)) throw new Error('Steam\'s Skyrim Special Edition folder wasn\'t found. Install Skyrim SE through Steam first.');
    if ((await running(['game'])).size) throw new Error('Skyrim is still running. Close it first.');

    // one confirmation for all the folders that need creating
    const toCreate = en.filter((id) => !gameOk(srv(id).game));
    if (toCreate.length) {
      const src = srv(steamOwner()).game;
      const lines = toCreate.map((id) => `  ${title(id)}:  ${defaultInstall(id, src)}  (about ${fmtGB(copySize(src, defaultInstall(id, src)))})`);
      const ok = await confirm('Create Skyrim folders',
        `These servers get their own clean copy of Skyrim from:\n${src}\n\n${lines.join('\n')}\n\n` +
        'Only the unmodded game is copied, plus your RaceMenu presets. To use a different folder for a server, cancel and set it in its card first.',
        'Create them');
      if (!ok) return null;
    }

    for (const id of en) {
      const s = srv(id);
      // launcher
      if (isFile(s.launcher)) report.push({ server: id, level: 'done', text: `Launcher found: ${path.basename(s.launcher)}` });
      else report.push({ server: id, level: 'todo', text: 'Launcher not found. Install it, or set it in its card' });
      // Skyrim folder
      if (!gameOk(s.game)) {
        try {
          const d = await createInstall(id, { quiet: true });
          report.push({ server: id, level: 'done', text: `Skyrim folder created: ${d}` });
        } catch (e) { report.push({ server: id, level: 'warn', text: e.message }); continue; }
      } else {
        report.push({ server: id, level: 'done', text: `Skyrim folder: ${s.game}${id === steamOwner() ? ' (Steam)' : ''}` });
      }
      if (id !== steamOwner()) ensureSteamAppId(s.game);
      // the launcher's own folder setting
      const t = launcherTarget(id);
      if (t && !same(t, s.game)) report.push({ server: id, level: 'warn', text: `Its launcher is set to ${t}. Change it to ${s.game} in the launcher's Settings` });
      else if (!t && id !== steamOwner()) report.push({ server: id, level: 'todo', text: `Point its launcher at ${s.game} (Settings in the launcher)` });
      // Vortex
      if (CATALOG[id].mods === 'vortex') {
        if (!findVortex()) report.push({ server: id, level: 'todo', text: 'Vortex not found. Install Vortex from Nexus Mods' });
        else if (usesOwnVortex(id)) {
          const data = vortexDataFor(id);
          fs.mkdirSync(data, { recursive: true });
          const lnk = makeVortexShortcut(id);
          report.push({ server: id, level: 'done', text: `Own Vortex ready: ${data}${lnk ? ' (Start menu shortcut added)' : ''}` });
          setBusy(id, 'Sharing mod downloads', null);
          const sh = await shareDownloads(id);
          if (sh.done) report.push({ server: id, level: 'done', text: sh.done });
          report.push({ server: id, level: 'todo', text: `In its Vortex (VORTEX button), set the Skyrim folder to ${s.game} before deploying` });
        } else {
          report.push({ server: id, level: 'done', text: 'Uses your normal Vortex' });
        }
      }
    }
    initProfiles();
    saveConfig();
    log('Automatic setup finished');
    return report;
  } finally {
    setBusy(null);
  }
}

// ------------------------------------------------------------------ actions

async function setEnabled(list) {
  const valid = list.filter((id) => IDS.includes(id));
  config.enabled = valid;
  if (!valid.includes(config.steamOwner)) config.steamOwner = valid[0] || null;
  if (!valid.includes(config.vortexOwner)) delete config.vortexOwner;
  saveConfig();
  await detectAll();
  return getState();
}

async function setSteamOwner(id) {
  if (!enabled().includes(id)) throw new Error('Turn this server on first.');
  const steam = await findSteamSkyrim();
  const prev = steamOwner();
  if (prev === id) return getState();
  const ok = await confirm(`Give the Steam Skyrim to ${title(id)}`,
    `${title(id)} will use the Steam Skyrim folder${steam ? `:\n${steam}` : ''}\n\n${prev ? `${title(prev)} then needs its own folder; it gets one the next time you run setup or press its Play button.` : ''}`,
    'Switch');
  if (!ok) return getState();
  config.steamOwner = id;
  if (steam) {
    if (prev && same(srv(prev).game, steam)) srv(prev).game = null;
    srv(id).game = steam;
  }
  saveConfig();
  return getState();
}

async function setVortexOwner(id) {
  if (!IDS.includes(id) || CATALOG[id].mods !== 'vortex') throw new Error(`${CATALOG[id] ? title(id) : id} can't use the normal Vortex.`);
  config.vortexOwner = id;
  saveConfig();
  return getState();
}

async function setHardlink(on) { config.hardlink = !!on; saveConfig(); return getState(); }

async function changeLauncher(id) {
  const f = await H.pickFile(`Select the launcher program for ${title(id)}`, srv(id).launcher || undefined);
  if (!f) return getState();
  srv(id).launcher = f;
  saveConfig();
  return getState();
}

async function changeGame(id) {
  const p = await H.pickFolder(`Select the Skyrim folder (with SkyrimSE.exe) for ${title(id)}`, srv(id).game || undefined);
  if (!p) return getState();
  if (!gameOk(p)) throw new Error(`SkyrimSE.exe isn't in "${p}".`);
  const clash = othersOf(id).find((o) => (enabled().includes(o) || o === SP) && same(srv(o).game, p));
  if (clash) throw new Error(`That folder is already ${clash === SP ? 'the Singleplayer' : `${title(clash)}'s`} install. Each one needs its own.`);
  srv(id).game = p;
  saveConfig();
  return getState();
}

async function openGameFolder(id) {
  const p = srv(id).game;
  if (!isDir(p)) throw new Error('No Skyrim folder is set for this server yet.');
  const err = await H.openPath(p);
  if (err) throw new Error(err);
}

async function openVortex(id) {
  if (CATALOG[id].mods !== 'vortex') throw new Error(`${title(id)} doesn't use Vortex.`);
  if (busy) throw new Error('Something is already in progress.');
  busy = { server: id, label: 'Preparing', pct: null };
  try {
    if ((await running(['game'])).size) throw new Error('Skyrim is still running. Close it first.');
    const own = usesOwnVortex(id);
    const link = own && isFile(srv(id).vortexLink) ? srv(id).vortexLink : null;
    let exe = findVortex();
    if (!link && !exe) {
      exe = await H.pickFile('Select Vortex.exe (install Vortex from Nexus Mods first)');
      if (!exe) return false;
      config.VortexExe = exe;
      saveConfig();
    }
    if (own && !gameOk(srv(id).game)) throw new Error(`${title(id)} doesn't have its own Skyrim folder yet. Press its Play button or run setup first.`);
    setBusy(id, 'Closing apps', null);
    // any open Vortex may belong to another server
    if (!(await closeApps([...othersOf(id), 'vortex']))) return false;

    if (own && !(config.guided || {})[id]) {
      const vo = vortexOwner();
      const ok = await confirm(`First time: ${title(id)}'s own Vortex`,
        `A separate, empty Vortex opens now. It is used only for ${title(id)}${vo ? `, so your normal Vortex stays on ${title(vo)}` : ''}.\n\n` +
        'Set it up BEFORE installing or deploying anything:\n' +
        '  1. Manage Skyrim Special Edition. It will probably find the Steam Skyrim; that belongs to another server.\n' +
        `  2. On the Games page, open the Skyrim SE card's "..." menu, choose the option to change or manually set the game folder, and pick:\n      ${srv(id).game}\n` +
        (id === SP ? '  3. Then install the mods you want and click Deploy.\n\n' : `  3. Then install the ${title(id)} collection and click Deploy.\n\n`) +
        'If it deploys while still pointed at the Steam folder, its mods land in another server\'s Skyrim. The Mods line here turns red if that happens.',
        'Open Vortex');
      if (!ok) return false;
      config.guided = { ...(config.guided || {}), [id]: true };
      saveConfig();
    }
    setBusy(id, 'Switching load order', null);
    switchProfiles(id); // Vortex writes plugins.txt, so the right server's slot must be in place
    if (link) {
      const err = await H.openPath(link);
      if (err) throw new Error(`Couldn't open "${link}": ${err}`);
      log(`Opened Vortex for ${id} via ${link}`);
      return true;
    }
    const args = [];
    if (own) {
      const data = vortexDataFor(id);
      fs.mkdirSync(data, { recursive: true });
      args.push('--user-data', data);
    }
    const child = spawn(exe, args, { cwd: path.dirname(exe), detached: true, stdio: 'ignore' });
    child.on('error', (e) => log(`Vortex launch error: ${e.message}`));
    child.unref();
    log(`Opened Vortex for ${id}${args.length ? ` (${args.join(' ')})` : ''}`);
    return true;
  } finally {
    setBusy(null);
  }
}

async function play(id) {
  if (!enabled().includes(id)) throw new Error(`${CATALOG[id] ? title(id) : id} isn't turned on.`);
  if (busy) throw new Error('Something is already in progress.');
  busy = { server: id, label: 'Preparing', pct: null };
  try {
    if ((await running(['game'])).size) throw new Error('Skyrim is still running. Close it first.');
    await detectAll();
    const switching = config.active !== id;
    const groups = [...othersOf(id)];
    // Vortex rewrites plugins.txt and deploys into whichever install it has open
    if (switching || CATALOG[id].mods !== 'vortex' || usesOwnVortex(id)) groups.push('vortex');
    if (switching) groups.push(id); // reopen fresh after the swap
    setBusy(id, 'Closing apps', null);
    if (!(await closeApps(groups))) return false;

    if (!gameOk(srv(id).game)) {
      if (!(await createInstall(id))) return false;
    }
    const game = srv(id).game;
    if (id !== steamOwner()) ensureSteamAppId(game);

    const target = launcherTarget(id);
    if (target && !same(target, game)) {
      const owner = othersOf(id).find((o) => same(srv(o).game, target));
      const ok = await confirm(`${title(id)} launcher points at the wrong Skyrim`,
        `The launcher is set to:\n${target}${owner ? `\n(${title(owner)}'s install)` : ''}\n\n${title(id)}'s own install is:\n${game}\n\n` +
        'Open the launcher anyway so you can change its folder in its Settings? Don\'t let it install anything until it shows the right folder.',
        'Open launcher');
      if (!ok) return false;
    }

    let exe = srv(id).launcher;
    if (!isFile(exe)) exe = findLauncher(id);
    if (!isFile(exe)) {
      exe = await H.pickFile(`Select the launcher program for ${title(id)}`);
      if (!exe) return false;
    }
    srv(id).launcher = exe;
    saveConfig();

    setBusy(id, 'Switching load order', null);
    switchProfiles(id);
    if (config.singleplayer) { config.singleplayer = false; saveConfig(); }
    setBusy(id, 'Starting launcher', null);
    const child = spawn(exe, [], { cwd: path.dirname(exe), detached: true, stdio: 'ignore' });
    child.on('error', (e) => log(`Launch error: ${e.message}`));
    child.unref();
    log(`Launched ${id}`);

    const noted = config.noted || {};
    if (id !== steamOwner() && !target && noted[id] !== game) {
      await notify(`Point the ${title(id)} launcher at its folder`,
        `${title(id)}'s Skyrim folder:\n${game}\n\n${CATALOG[id].folderHint}\n\n` +
        `If the launcher points at another server's Skyrim folder, ${title(id)}'s files install into that server's game.`);
      config.noted = { ...noted, [id]: game };
      saveConfig();
    }
    return true;
  } finally {
    setBusy(null);
  }
}

// ------------------------------------------------------------------ singleplayer

const soloExe = (game) => {
  const skse = path.join(game, 'skse64_loader.exe');
  return isFile(skse) ? skse : path.join(game, 'SkyrimSE.exe');
};

async function steamExe() {
  const r = await run('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamExe']);
  const m = /SteamExe\s+REG_SZ\s+(.+)/i.exec(r.stdout);
  return m ? m[1].trim().replace(/\//g, '\\') : null;
}

// SkyrimSE.exe started outside Steam's folder still needs the Steam client running.
async function ensureSteam() {
  const up = async () => (await runningImages()).some((i) => i.toLowerCase() === 'steam.exe');
  if (await up()) return true;
  const exe = await steamExe();
  if (!isFile(exe)) return false;
  spawn(exe, ['-silent'], { detached: true, stdio: 'ignore' }).on('error', (e) => log(`Steam start: ${e.message}`)).unref();
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    if (await up()) { await sleep(6000); return true; } // give it time to sign in
  }
  return false;
}

// Puts every server away (launchers and Vortex closed, their load orders/INIs/saves stored) and
// swaps in Singleplayer's own slot, or brings the last server's slot back.
async function setSingleplayer(on) {
  on = !!on;
  if (!!config.singleplayer === on) return getState();
  if (busy) throw new Error('Something is already in progress.');
  if ((await running(['game'])).size) throw new Error('Skyrim is still running. Close it first.');
  if (on && !config.soloExplained) {
    const so = steamOwner();
    const ok = await confirm('Singleplayer mode',
      'This puts your servers away until you turn it off again:\n\n' +
      '  - Server launchers and Vortex close.\n' +
      '  - Your servers\' load orders, INIs and saves are stored, and Singleplayer gets its own.\n' +
      '  - PLAY starts plain Skyrim from its own clean folder, so no server mods load.\n\n' +
      'Your servers\' files aren\'t changed.' +
      (so ? ` Start Singleplayer from here and not from Steam: Steam's Play button starts the Steam folder, which holds ${title(so)}'s mods.` : ''),
      'Turn it on');
    if (!ok) return getState();
    config.soloExplained = true;
  }
  busy = { server: SP, label: 'Preparing', pct: null };
  try {
    setBusy(SP, on ? 'Closing server launchers and Vortex' : 'Closing Vortex', null);
    if (!(await closeApps(on ? [...IDS, 'vortex'] : ['vortex']))) return getState();
    setBusy(SP, on ? 'Putting your servers away' : 'Bringing your servers back', null);
    if (on) {
      if (IDS.includes(config.active)) config.lastServer = config.active;
      initProfiles();
      switchProfiles(SP);
    } else {
      const back = enabled().includes(config.lastServer) ? config.lastServer : steamOwner();
      if (back) switchProfiles(back);
      else if (profileFolders().every(([, p]) => isDir(`${p} (Original)`))) switchProfiles('Original');
    }
    config.singleplayer = on;
    saveConfig();
    log(`Singleplayer mode ${on ? 'on' : 'off'}`);
    return getState();
  } finally {
    setBusy(null);
  }
}

async function playSingleplayer() {
  if (busy) throw new Error('Something is already in progress.');
  busy = { server: SP, label: 'Preparing', pct: null };
  try {
    if ((await running(['game'])).size) throw new Error('Skyrim is still running. Close it first.');
    await detectAll();
    const groups = [...IDS];
    if (config.active !== SP) groups.push('vortex');
    setBusy(SP, 'Closing apps', null);
    if (!(await closeApps(groups))) return false;
    if (!gameOk(srv(SP).game)) {
      if (!(await createInstall(SP))) return false;
    }
    const game = srv(SP).game;
    ensureSteamAppId(game);
    setBusy(SP, 'Switching load order', null);
    if (config.active !== SP && IDS.includes(config.active)) config.lastServer = config.active;
    switchProfiles(SP);
    config.singleplayer = true;
    saveConfig();
    setBusy(SP, 'Starting Steam', null);
    if (!(await ensureSteam())) throw new Error('Steam isn\'t running and couldn\'t be started. Start Steam, then press Play again.');
    const exe = soloExe(game);
    setBusy(SP, 'Starting Skyrim', null);
    const child = spawn(exe, [], { cwd: game, detached: true, stdio: 'ignore' });
    child.on('error', (e) => log(`Singleplayer launch error: ${e.message}`));
    child.unref();
    log(`Launched Singleplayer: ${exe}`);
    return true;
  } finally {
    setBusy(null);
  }
}

function getState() {
  const s = {
    active: config.active || null, busy, version: H.version, catalog: {},
    enabled: enabled(), steamOwner: steamOwner(), vortexOwner: vortexOwner(),
    hardlink: config.hardlink !== false, firstRun: !config.enabled, vortexFound: !!findVortex(), servers: {},
    singleplayer: !!config.singleplayer, SP,
  };
  for (const id of IDS) s.catalog[id] = { title: title(id), mods: CATALOG[id].mods };
  for (const id of IDS) {
    const x = srv(id);
    const game = x.game || null;
    const exe = x.launcher || null;
    const own = usesOwnVortex(id);
    const st = {
      game, gameOk: gameOk(game),
      launcher: exe, launcherOk: isFile(exe), launcherName: exe ? path.basename(exe) : null,
      hasProfile: s.active === id || storedProfile(id),
      mods: enabled().includes(id) ? modsDetail(id, game) : null,
      vortex: CATALOG[id].mods === 'vortex' ? (own ? `Own Vortex: ${x.vortexData || defaultVortexData(id)}` : 'Normal Vortex') : null,
      ownVortex: own,
    };
    if (enabled().includes(id) && game) {
      const t = launcherTarget(id);
      if (t && !same(t, game)) {
        const owner = othersOf(id).find((o) => same(srv(o).game, t));
        st.targetWarn = owner ? `Set to ${short(owner)}'s Skyrim. Fix in launcher` : `Set to ${t}`;
      }
    }
    s.servers[id] = st;
  }
  const g = srv(SP).game || null;
  s.catalog[SP] = { title: title(SP), mods: 'vortex' };
  s.servers[SP] = {
    game: g, gameOk: gameOk(g),
    launcher: gameOk(g) ? soloExe(g) : null, launcherOk: gameOk(g), launcherName: gameOk(g) ? path.basename(soloExe(g)) : null,
    hasProfile: s.active === SP || storedProfile(SP),
    mods: modsDetail(SP, g),
    vortex: `Own Vortex: ${srv(SP).vortexData || defaultVortexData(SP)}`, ownVortex: true,
  };
  return s;
}

async function init() {
  if (config.enabled) { await detectAll(); initProfiles(); }
  return getState();
}

module.exports = {
  setup, init, getState, play, openVortex, autoSetup, createInstall, setSingleplayer, playSingleplayer,
  setEnabled, setSteamOwner, setVortexOwner, setHardlink, changeLauncher, changeGame, openGameFolder,
  log, logPath, _test: { planCopy, copyBaseGame, switchProfiles, initProfiles, modsDetail, vortexKnowsPath, migrateConfig, get config() { return config; } },
};
