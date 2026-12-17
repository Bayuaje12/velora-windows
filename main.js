const { app, BrowserWindow, ipcMain, dialog, screen, nativeImage, Tray, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const mm = require('music-metadata');

let mainWindow = null;
let islandWindow = null;
let tray = null;

const AUDIO_EXT = new Set(['.mp3', '.m4a', '.wav', '.ogg', '.flac', '.aac', '.opus', '.wma']);

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: '#070a08',
    title: 'VELORA',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });
}

function createIslandWindow() {
  const display = screen.getPrimaryDisplay();
  const { width: sw } = display.workAreaSize;
  const w = 360;
  const h = 56;
  const x = Math.round((sw - w) / 2);
  const y = 10;

  islandWindow = new BrowserWindow({
    width: w,
    height: h,
    x,
    y,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    focusable: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    }
  });

  islandWindow.setAlwaysOnTop(true, 'screen-saver');
  islandWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  islandWindow.loadFile(path.join(__dirname, 'renderer', 'island.html'));
  islandWindow.on('closed', () => { islandWindow = null; });
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon-small.png'));
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  const menu = Menu.buildFromTemplate([
    { label: 'Buka VELORA', click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } else { createMainWindow(); } } },
    { label: 'Tampilkan/Sembunyikan Dynamic Island', click: () => toggleIsland() },
    { type: 'separator' },
    { label: 'Keluar', click: () => app.quit() }
  ]);
  tray.setToolTip('VELORA');
  tray.setContextMenu(menu);
  tray.on('double-click', () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } });
}

function toggleIsland() {
  if (!islandWindow) { createIslandWindow(); return; }
  if (islandWindow.isVisible()) islandWindow.hide(); else islandWindow.show();
}

async function scanFolder(folder) {
  const out = [];
  async function walk(dir) {
    let entries;
    try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) await walk(full);
      else if (AUDIO_EXT.has(path.extname(ent.name).toLowerCase())) out.push(full);
    }
  }
  await walk(folder);
  return out;
}

async function parseMeta(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  const meta = { path: filePath, title: base, artist: 'Tidak dikenal', album: 'Unknown Album', duration: 0, cover: null };
  try {
    const m = await mm.parseFile(filePath, { duration: true, skipCovers: false });
    meta.title = m.common.title || base;
    meta.artist = m.common.artist || m.common.albumartist || 'Tidak dikenal';
    meta.album = m.common.album || 'Unknown Album';
    meta.duration = m.format.duration || 0;
    if (m.common.picture && m.common.picture[0]) {
      const pic = m.common.picture[0];
      meta.cover = `data:${pic.format};base64,${pic.data.toString('base64')}`;
    }
  } catch {}
  return meta;
}

app.whenReady().then(() => {
  createMainWindow();
  createIslandWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('pick-files', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Pilih lagu',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Audio', extensions: ['mp3', 'm4a', 'wav', 'ogg', 'flac', 'aac', 'opus', 'wma'] }]
  });
  if (res.canceled) return [];
  return Promise.all(res.filePaths.map(parseMeta));
});

ipcMain.handle('pick-folder', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Pilih folder musik',
    properties: ['openDirectory']
  });
  if (res.canceled || !res.filePaths[0]) return [];
  const files = await scanFolder(res.filePaths[0]);
  // parse in chunks to avoid overload
  const out = [];
  for (let i = 0; i < files.length; i += 10) {
    const chunk = files.slice(i, i + 10);
    const metas = await Promise.all(chunk.map(parseMeta));
    out.push(...metas);
  }
  return out;
});

ipcMain.handle('get-cover', async (_e, filePath) => {
  try {
    const m = await mm.parseFile(filePath, { duration: false, skipCovers: false });
    if (m.common.picture && m.common.picture[0]) {
      const pic = m.common.picture[0];
      return `data:${pic.format};base64,${pic.data.toString('base64')}`;
    }
  } catch {}
  return null;
});

ipcMain.on('player-state', (_e, state) => {
  if (islandWindow && !islandWindow.isDestroyed()) {
    islandWindow.webContents.send('player-state', state);
  }
});

ipcMain.on('island-command', (_e, cmd) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('island-command', cmd);
  }
});

ipcMain.on('island-resize', (_e, size) => {
  if (!islandWindow || islandWindow.isDestroyed()) return;
  const display = screen.getPrimaryDisplay();
  const { width: sw } = display.workAreaSize;
  const w = size.expanded ? 420 : 360;
  const h = size.expanded ? 170 : 56;
  const x = Math.round((sw - w) / 2);
  islandWindow.setBounds({ x, y: 10, width: w, height: h }, true);
});

ipcMain.on('toggle-island', () => toggleIsland());
ipcMain.on('show-main', () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } });
