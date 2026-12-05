'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld('api', {
  init: call('init'),
  state: call('state'),
  play: call('play'),
  playSolo: call('play-solo'),
  setSolo: call('set-solo'),
  openVortex: call('open-vortex'),
  autoSetup: call('auto-setup'),
  setEnabled: call('set-enabled'),
  setSteamOwner: call('set-steam-owner'),
  setVortexOwner: call('set-vortex-owner'),
  setHardlink: call('set-hardlink'),
  changeLauncher: call('change-launcher'),
  changeGame: call('change-game'),
  openFolder: call('open-folder'),
  openLog: call('open-log'),
  openUrl: call('open-url'),
  resize: (n) => ipcRenderer.send('resize', n),
  win: (a) => ipcRenderer.send('win', a),
  answer: (id, value) => ipcRenderer.send('prompt-answer', { id, value }),
  onPrompt: (cb) => ipcRenderer.on('prompt', (e, p) => cb(p)),
  onProgress: (cb) => ipcRenderer.on('progress', (e, p) => cb(p)),
});
