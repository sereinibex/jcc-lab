const { app, BrowserWindow, globalShortcut, ipcMain, net, protocol, screen, shell } = require('electron');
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

if (process.platform === 'win32') {
  app.setAppUserModelId('com.jcclab.desktop');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let mainWin = null;
let isOverlay = false;
let isCollapsed = false;
let savedNormalBounds = { width: 1180, height: 780 };
let savedOverlayBounds = null;
let savedOverlayOpacity = 0.95;
let saveBoundsTimer = null;

function overlayBoundsFile() {
  return path.join(app.getPath('userData'), 'overlay-bounds.json');
}

function loadOverlayBounds() {
  try {
    const raw = fs.readFileSync(overlayBoundsFile(), 'utf-8');
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.width === 'number' &&
      typeof parsed.height === 'number' &&
      typeof parsed.x === 'number' &&
      typeof parsed.y === 'number'
    ) {
      return parsed;
    }
  } catch {
    // ignore missing or corrupt file
  }
  const workArea = screen.getPrimaryDisplay().workArea;
  const width = Math.min(660, workArea.width - 40);
  const height = Math.min(680, workArea.height - 50);
  const x = Math.max(workArea.x, workArea.x + workArea.width - width - 20);
  const y = workArea.y + 36;
  return { x, y, width, height };
}

function clampBoundsToScreen(bounds) {
  const display = screen.getDisplayMatching(bounds);
  const wa = display.workArea;
  const width = Math.max(360, Math.min(bounds.width, wa.width));
  const height = Math.max(300, Math.min(bounds.height, wa.height));
  const x = Math.max(wa.x, Math.min(bounds.x, wa.x + wa.width - width));
  const y = Math.max(wa.y, Math.min(bounds.y, wa.y + wa.height - height));
  return { x, y, width, height };
}

function scheduleSaveOverlayBounds() {
  if (!mainWin || !isOverlay || isCollapsed) return;
  if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
  saveBoundsTimer = setTimeout(() => {
    if (!mainWin || !isOverlay || isCollapsed) return;
    const b = mainWin.getBounds();
    savedOverlayBounds = b;
    try {
      fs.writeFileSync(overlayBoundsFile(), JSON.stringify(b), 'utf-8');
    } catch {
      // ignore write failure
    }
  }, 250);
}

function resolveAppIcon() {
  const distIcon = path.join(resolveDistDir(), 'icons/app.ico');
  if (fs.existsSync(distIcon)) return distIcon;
  const devIcon = path.join(__dirname, '../public/icons/app.ico');
  return fs.existsSync(devIcon) ? devIcon : undefined;
}

function createWindow() {
  savedOverlayBounds = loadOverlayBounds();
  const appIcon = resolveAppIcon();

  mainWin = new BrowserWindow({
    title: '铲研所 · JCC Lab',
    ...(appIcon ? { icon: appIcon } : {}),
    width: savedNormalBounds.width,
    height: savedNormalBounds.height,
    minWidth: 760,
    minHeight: 540,
    frame: false,
    thickFrame: true,
    resizable: true,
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

  mainWin.on('resize', scheduleSaveOverlayBounds);
  mainWin.on('move', scheduleSaveOverlayBounds);
  mainWin.on('closed', () => {
    mainWin = null;
  });

  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  void mainWin.loadURL('app://s19/index.html');
}

if (gotSingleInstanceLock) {
  app.on('second-instance', () => {
    if (!mainWin) return;
    if (mainWin.isMinimized()) mainWin.restore();
    if (!mainWin.isVisible()) mainWin.show();
    mainWin.focus();
    if (isOverlay) {
      mainWin.setAlwaysOnTop(true, 'screen-saver');
    }
  });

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
}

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
    isCollapsed = false;
    const targetBounds = clampBoundsToScreen(savedOverlayBounds || loadOverlayBounds());
    mainWin.setMinimumSize(360, 300);
    mainWin.setResizable(true);
    mainWin.setAlwaysOnTop(true, 'screen-saver');
    mainWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    mainWin.setBounds(targetBounds, false);
    mainWin.setOpacity(savedOverlayOpacity);
  } else {
    isOverlay = false;
    isCollapsed = false;
    mainWin.setResizable(true);
    mainWin.setMinimumSize(760, 540);
    mainWin.setAlwaysOnTop(false);
    mainWin.setVisibleOnAllWorkspaces(false);
    mainWin.setOpacity(1);
    mainWin.setBounds(savedNormalBounds, false);
  }
  mainWin.webContents.send('desktop:overlayChanged', isOverlay);
});

ipcMain.handle('desktop:setCollapsed', (_ev, collapsed) => {
  if (!mainWin || !isOverlay) return;
  const next = Boolean(collapsed);
  if (next === isCollapsed) return;
  const cur = mainWin.getBounds();
  if (next) {
    savedOverlayBounds = cur;
    try {
      fs.writeFileSync(overlayBoundsFile(), JSON.stringify(cur), 'utf-8');
    } catch {
      // ignore
    }
    isCollapsed = true;
    mainWin.setMinimumSize(280, 48);
    mainWin.setResizable(false);
    mainWin.setBounds({ x: cur.x, y: cur.y, width: cur.width, height: 48 }, false);
  } else {
    isCollapsed = false;
    const target = clampBoundsToScreen({
      x: cur.x,
      y: cur.y,
      width: cur.width,
      height: savedOverlayBounds ? savedOverlayBounds.height : 600,
    });
    mainWin.setResizable(true);
    mainWin.setMinimumSize(360, 300);
    mainWin.setBounds(target, false);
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

ipcMain.handle('desktop:fetchJson', async (_ev, url) => {
  if (typeof url !== 'string' || !url.startsWith('https://')) {
    return { ok: false, status: 400, text: '' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await net.fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch {
    return { ok: false, status: 0, text: '' };
  } finally {
    clearTimeout(timer);
  }
});
