const { app, BrowserWindow, globalShortcut, ipcMain, protocol, screen, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const DIST_DIR = path.join(__dirname, 'dist');
const DEV_DIST_DIR = path.join(__dirname, '../dist');

function resolveDistDir() {
  return fs.existsSync(DIST_DIR) ? DIST_DIR : DEV_DIST_DIR;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

let mainWin = null;
let isOverlay = false;
let savedNormalBounds = { width: 980, height: 760 };
let savedOverlayOpacity = 0.95;

function createWindow() {
  mainWin = new BrowserWindow({
    width: 980,
    height: 760,
    minWidth: 340,
    minHeight: 50,
    frame: false,
    backgroundColor: '#f6f7f9',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWin.once('ready-to-show', () => {
    mainWin?.show();
  });

  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  void mainWin.loadURL('app://s19/index.html');
}

app.whenReady().then(() => {
  const rootDist = resolveDistDir();

  protocol.handle('app', async (request) => {
    const reqUrl = new URL(request.url);
    let relPath = decodeURIComponent(reqUrl.pathname || '/');
    if (relPath === '/' || relPath === '') relPath = '/index.html';
    const target = path.normalize(path.join(rootDist, relPath));
    if (!target.startsWith(rootDist) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      const fallback = path.join(rootDist, 'index.html');
      return new Response(fs.readFileSync(fallback), {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }
    const ext = path.extname(target).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    return new Response(fs.readFileSync(target), {
      status: 200,
      headers: { 'content-type': contentType },
    });
  });

  createWindow();

  globalShortcut.register('Alt+Q', () => {
    if (!mainWin) return;
    if (mainWin.isVisible()) {
      mainWin.hide();
    } else {
      mainWin.show();
      if (isOverlay) {
        mainWin.setAlwaysOnTop(true, 'screen-saver');
      }
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('desktop:setOverlayMode', (_ev, enabled) => {
  if (!mainWin) return;
  const next = Boolean(enabled);
  if (next === isOverlay) return;

  if (next) {
    if (!mainWin.isMaximized()) {
      savedNormalBounds = mainWin.getBounds();
    } else {
      mainWin.unmaximize();
    }
    isOverlay = true;
    const workArea = screen.getPrimaryDisplay().workArea;
    const width = 372;
    const height = Math.min(580, workArea.height - 60);
    const x = Math.max(workArea.x, workArea.x + workArea.width - width - 20);
    const y = workArea.y + 36;
    mainWin.setAlwaysOnTop(true, 'screen-saver');
    mainWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    mainWin.setBounds({ x, y, width, height }, false);
    mainWin.setOpacity(savedOverlayOpacity);
  } else {
    isOverlay = false;
    mainWin.setAlwaysOnTop(false);
    mainWin.setVisibleOnAllWorkspaces(false);
    mainWin.setOpacity(1);
    mainWin.setBounds(savedNormalBounds, false);
  }
  mainWin.webContents.send('desktop:overlayChanged', isOverlay);
});

ipcMain.handle('desktop:setCollapsed', (_ev, collapsed) => {
  if (!mainWin || !isOverlay) return;
  const bounds = mainWin.getBounds();
  if (collapsed) {
    mainWin.setBounds({ x: bounds.x, y: bounds.y, width: 372, height: 52 }, false);
  } else {
    const workArea = screen.getPrimaryDisplay().workArea;
    mainWin.setBounds(
      { x: bounds.x, y: bounds.y, width: 372, height: Math.min(580, workArea.height - 60) },
      false
    );
  }
});

ipcMain.handle('desktop:setAlwaysOnTop', (_ev, enabled) => {
  if (!mainWin) return;
  mainWin.setAlwaysOnTop(Boolean(enabled), 'screen-saver');
});

ipcMain.handle('desktop:setOpacity', (_ev, val) => {
  if (!mainWin) return;
  const clamped = Math.max(0.55, Math.min(1, Number(val) || 1));
  savedOverlayOpacity = clamped;
  if (isOverlay) {
    mainWin.setOpacity(clamped);
  }
});

ipcMain.handle('desktop:minimize', () => {
  mainWin?.minimize();
});

ipcMain.handle('desktop:toggleMaximize', () => {
  if (!mainWin) return;
  if (mainWin.isMaximized()) mainWin.unmaximize();
  else mainWin.maximize();
});

ipcMain.handle('desktop:close', () => {
  mainWin?.close();
});

ipcMain.handle('desktop:openExternal', (_ev, url) => {
  if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
    return shell.openExternal(url);
  }
});
