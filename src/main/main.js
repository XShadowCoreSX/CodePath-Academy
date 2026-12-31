'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, Menu, shell } = require('electron');

const { Database } = require('../database/database');
const { ContentService } = require('../core/content-service');
const { ProgressService } = require('../core/progress-service');
const { BackupService } = require('../core/backup-service');
const { ContentUpdater } = require('../core/content-updater');
const { ToolDetector } = require('../core/tool-detector');
const { ExecutionService } = require('../core/execution-service');
const { registerIpc } = require('./ipc');

// CodePath Academy — главный процесс.
// Безопасность: contextIsolation + sandbox + nodeIntegration:false, внешние ссылки
// открываются только через IPC и только для http/https.

if (process.env.CODEPATH_USER_DATA) {
  app.setPath('userData', path.resolve(process.env.CODEPATH_USER_DATA));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;
let services = null;

const THEME_COLORS = {
  dark: { bg: '#0f1117', overlay: '#0f1117', symbol: '#e6e8f0' },
  light: { bg: '#f5f6fa', overlay: '#ffffff', symbol: '#1e2230' },
};

function bundledContentDir() {
  return app.isPackaged ? path.join(process.resourcesPath, 'content') : path.join(app.getAppPath(), 'content');
}

function initServices() {
  const userDataDir = app.getPath('userData');
  const bundledDir = bundledContentDir();
  if (!fs.existsSync(path.join(bundledDir, 'manifest.json'))) {
    throw new Error(`Учебный контент не найден: ${bundledDir}. Выполните npm run content:build.`);
  }
  const db = new Database(path.join(userDataDir, 'data', 'codepath.sqlite'));
  const content = new ContentService({ bundledDir, userDataDir });
  const progress = new ProgressService(db, content);
  const backup = new BackupService({ db, userDataDir, content, appVersion: app.getVersion() });
  const updater = new ContentUpdater({
    content, db, userDataDir,
    onProgress: (payload) => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('updater:progress', payload); },
  });
  const tools = new ToolDetector({ progress });
  const execution = new ExecutionService({ progress, toolDetector: tools, content });
  return { userDataDir, db, content, progress, backup, updater, tools, execution };
}

function ensureDailyBackup() {
  try {
    const { db, backup } = services;
    const hasProgress = db.get('SELECT COUNT(*) AS c FROM lesson_progress').c > 0 || db.get('SELECT COUNT(*) AS c FROM custom_routes').c > 0 || db.get('SELECT COUNT(*) AS c FROM project_steps').c > 0;
    if (!hasProgress) return;
    const today = new Date().toISOString().slice(0, 10);
    const last = backup.listBackups().find((b) => b.kind === 'auto' || b.kind === 'manual');
    if (last && String(last.createdAt || last.modifiedAt).slice(0, 10) === today) return;
    backup.createBackup({ note: 'auto: ежедневная копия при запуске', kind: 'auto' });
  } catch (error) {
    console.error('[backup] Не удалось создать автоматическую копию:', error.message);
  }
}

function createWindow() {
  const theme = (services.progress.getSettings().theme === 'light') ? 'light' : 'dark';
  const colors = THEME_COLORS[theme];
  const iconPath = path.join(app.getAppPath(), 'build', 'icon.ico');

  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 1000,
    minHeight: 660,
    show: false,
    backgroundColor: colors.bg,
    title: 'CodePath Academy',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: colors.overlay, symbolColor: colors.symbol, height: 44 },
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      devTools: !app.isPackaged || process.env.CODEPATH_DEVTOOLS === '1',
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.show();
  });

  // Внешние ссылки — только http/https и только в системном браузере.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow.webContents.getURL();
    if (url !== current) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    }
  });
  mainWindow.webContents.on('will-attach-webview', (event) => event.preventDefault());

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });

  if (process.env.CODEPATH_DEVTOOLS === '1') mainWindow.webContents.openDevTools({ mode: 'detach' });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  try {
    services = initServices();
  } catch (error) {
    console.error('[startup]', error);
    const { dialog } = require('electron');
    dialog.showErrorBox('CodePath Academy — ошибка запуска', String(error && error.stack ? error.stack : error));
    app.quit();
    return;
  }
  Menu.setApplicationMenu(null);
  registerIpc({
    ctx: {
      app,
      ...services,
      getWindow: () => mainWindow,
    },
  });
  createWindow();
  ensureDailyBackup();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (services && services.db) {
    try { services.db.close(); } catch { /* ignore */ }
  }
});

process.on('uncaughtException', (error) => {
  console.error('[uncaughtException]', error);
});
