const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('velora', {
  pickFiles: () => ipcRenderer.invoke('pick-files'),
  pickFolder: () => ipcRenderer.invoke('pick-folder'),
  getCover: (filePath) => ipcRenderer.invoke('get-cover', filePath),
  sendPlayerState: (state) => ipcRenderer.send('player-state', state),
  onPlayerState: (cb) => ipcRenderer.on('player-state', (_e, state) => cb(state)),
  sendIslandCommand: (cmd) => ipcRenderer.send('island-command', cmd),
  onIslandCommand: (cb) => ipcRenderer.on('island-command', (_e, cmd) => cb(cmd)),
  resizeIsland: (size) => ipcRenderer.send('island-resize', size),
  toggleIsland: () => ipcRenderer.send('toggle-island'),
  showMain: () => ipcRenderer.send('show-main'),
});
