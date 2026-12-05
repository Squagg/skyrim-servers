'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, screen } = require('electron');
const path = require('path');
const core = require('./core');

let win = null;

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

const HEIGHT = 680;
const widthFor = (n) => (n >= 4 ? 1480 : n === 3 ? 1380 : 1100);

function createWindow() {
  win = new BrowserWindow({
    width: widthFor(2), height: HEIGHT, useContentSize: true,
    frame: false, resizable: false, maximizable: false, fullscreenable: false,
    backgroundColor: '#0b0a0f', show: false, title: 'Skyrim Servers',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  win.setMenu(null);
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('preload-error', (e, p, err) => core.log(`Preload error: ${err.message}`));
  win.webContents.on('console-message', (e, level, msg) => { if (level >= 3) core.log(`UI error: ${msg}`); });
}

let seq = 0;
const pending = new Map();
function askRenderer(opts) {
  return new Promise((resolve) => {
    if (!win || win.isDestroyed()) return resolve(false);
    if (win.isMinimized()) win.restore();
    win.focus();
    const id = ++seq;
    pending.set(id, resolve);
    win.webContents.send('prompt', { id, ...opts });
  });
}
ipcMain.on('prompt-answer', (e, a) => {
  const r = a && pending.get(a.id);
  if (r) { pending.delete(a.id); r(a.value); }
});

app.whenReady().then(() => {
  app.setAppUserModelId('SkyrimServers.Launcher');
  core.setup({
    dataDir: app.getPath('userData'),
    documents: app.getPath('documents'),
    home: app.getPath('home'),
    version: app.getVersion(),
    openPath: (p) => shell.openPath(p),
    writeShortcut: (lnk, o) => {
      if (process.platform !== 'win32') return false;
      return shell.writeShortcutLink(lnk, 'create', { target: o.target, args: o.args, cwd: o.cwd, description: o.description, icon: o.target, iconIndex: 0 });
    },
    prompt: askRenderer,
    progress: (p) => { if (win && !win.isDestroyed()) win.webContents.send('progress', p); },
    pickFolder: async (title, defaultPath) => {
      const r = await dialog.showOpenDialog(win, { title, defaultPath, properties: ['openDirectory', 'createDirectory'] });
      return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
    },
    pickFile: async (title, defaultPath) => {
      const r = await dialog.showOpenDialog(win, { title, defaultPath, properties: ['openFile'], filters: [{ name: 'Programs', extensions: ['exe'] }] });
      return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
    },
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());

const wrap = (fn) => async (e, ...args) => {
  try { return { ok: true, value: await fn(...args) }; }
  catch (err) { core.log('ERROR: ' + err.message); return { ok: false, error: err.message }; }
};
ipcMain.handle('init', wrap(() => core.init()));
ipcMain.handle('state', wrap(() => core.getState()));
ipcMain.handle('play', wrap(async (id) => {
  const launched = await core.play(id);
  if (launched && win) setTimeout(() => win.minimize(), 600);
  return launched;
}));
ipcMain.handle('play-solo', wrap(async () => {
  const launched = await core.playSingleplayer();
  if (launched && win) setTimeout(() => win.minimize(), 600);
  return launched;
}));
ipcMain.handle('set-solo', wrap((on) => core.setSingleplayer(on)));
ipcMain.handle('open-vortex', wrap((id) => core.openVortex(id)));
ipcMain.handle('auto-setup', wrap(() => core.autoSetup()));
ipcMain.handle('set-enabled', wrap((list) => core.setEnabled(list)));
ipcMain.handle('set-steam-owner', wrap((id) => core.setSteamOwner(id)));
ipcMain.handle('set-vortex-owner', wrap((id) => core.setVortexOwner(id)));
ipcMain.handle('set-hardlink', wrap((on) => core.setHardlink(on)));
ipcMain.handle('change-launcher', wrap((id) => core.changeLauncher(id)));
ipcMain.handle('change-game', wrap((id) => core.changeGame(id)));
ipcMain.handle('open-folder', wrap((id) => core.openGameFolder(id)));
ipcMain.handle('open-log', wrap(async () => { const err = await shell.openPath(core.logPath()); if (err) throw new Error(`Couldn't open the log: ${err}`); }));
ipcMain.handle('open-url', wrap(async (url) => { if (/^https:\/\/github\.com\/Squagg\/skyrim-servers/.test(url)) await shell.openExternal(url); }));
ipcMain.on('resize', (e, n) => {
  if (!win) return;
  const w = Math.min(widthFor(n), screen.getPrimaryDisplay().workAreaSize.width - 40);
  const [cw] = win.getContentSize();
  if (cw !== w) { win.setResizable(true); win.setContentSize(w, HEIGHT); win.setResizable(false); win.center(); }
});
ipcMain.on('win', (e, a) => { if (!win) return; if (a === 'min') win.minimize(); else if (a === 'close') win.close(); });
