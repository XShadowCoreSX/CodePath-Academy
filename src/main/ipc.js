'use strict';

const path = require('node:path');
const { ipcMain, dialog, shell } = require('electron');

// Регистрация всех IPC-обработчиков. Каждый обработчик возвращает конверт
// { ok: true, data } либо { ok: false, error: { message, code } }.

function registerIpc({ ctx }) {
  const { app, content, progress, backup, updater, tools, execution, db, userDataDir, getWindow } = ctx;

  const handle = (channel, fn) => {
    ipcMain.handle(channel, async (_event, ...args) => {
      try {
        return { ok: true, data: await fn(...args) };
      } catch (error) {
        return { ok: false, error: { message: error && error.message ? error.message : String(error), code: (error && error.code) || 'error' } };
      }
    });
  };

  // ── Приложение и настройки ──
  handle('app:info', () => ({
    name: 'CodePath Academy', version: app.getVersion(), platform: process.platform,
    isPackaged: app.isPackaged, locale: app.getLocale(), electron: process.versions.electron,
    node: process.versions.node, chrome: process.versions.chrome,
  }));
  handle('settings:get', () => progress.getSettings());
  handle('settings:update', (patch) => progress.updateSettings(patch || {}));

  // ── Контент ──
  handle('content:bootstrap', () => ({
    catalog: content.getCatalog(),
    index: { lessons: content.getIndex() },
    routes: { routes: content.getRoutes() },
    projects: { projects: content.getProjects() },
    reference: { sheets: content.getReference() },
    glossary: { terms: content.getGlossary() },
    sources: { sources: content.getSources() },
    sourceStatus: content.getSourceStatus(),
    info: content.info(),
  }));
  handle('content:lesson', (lessonId) => {
    const lesson = content.getLesson(String(lessonId));
    if (!lesson) throw new Error(`Урок не найден: ${lessonId}`);
    return lesson;
  });
  handle('content:verifyIntegrity', () => content.verifyIntegrity());

  // ── Прогресс ──
  handle('progress:overview', () => progress.getOverview());
  handle('lesson:touch', (lessonId) => progress.touchLesson(String(lessonId)));
  handle('lesson:theory', (lessonId) => progress.markTheory(String(lessonId)));
  handle('lesson:quiz', (lessonId, answers) => progress.submitQuiz(String(lessonId), answers));
  handle('lesson:bookmark', (lessonId) => progress.toggleBookmark(String(lessonId)));
  handle('lesson:note', (lessonId, text) => progress.setNote(String(lessonId), text));
  handle('lesson:difficult', (lessonId, difficult) => progress.setDifficult(String(lessonId), Boolean(difficult)));
  handle('lesson:time', (lessonId, seconds) => progress.addTime(lessonId ? String(lessonId) : null, seconds));
  handle('lesson:saveSolution', (lessonId, code) => progress.saveSolution(String(lessonId), String(code ?? '')));
  handle('progress:reset', () => progress.resetProgress());
  handle('activity:time', (seconds) => progress.addTime(null, seconds));

  // ── Зачисления, маршруты, проекты ──
  handle('enroll:setup', (payload) => progress.setupEnrollments(payload || {}));
  handle('enroll:set', (kind, id, included, status) => progress.setEnrollment(String(kind), String(id), Boolean(included), status === 'paused' ? 'paused' : 'active'));
  handle('route:setStatus', (routeId, status) => progress.setRouteStatus(String(routeId), status === 'paused' ? 'paused' : 'active'));
  handle('routes:create', (payload) => progress.createCustomRoute(payload || {}));
  handle('routes:update', (id, patch) => progress.updateCustomRoute(String(id), patch || {}));
  handle('routes:delete', (id) => progress.deleteCustomRoute(String(id)));
  handle('projects:setStep', (projectId, stepId, done) => progress.setProjectStep(String(projectId), String(stepId), Boolean(done)));
  handle('projects:setNotes', (projectId, notes) => progress.setProjectNotes(String(projectId), notes));

  // ── Запуск кода ──
  handle('editor:run', async (payload = {}) => {
    const result = await execution.runFree({
      runtime: payload.runtime, code: String(payload.code ?? ''), stdin: String(payload.stdin ?? ''),
      timeoutMs: payload.timeoutMs,
    });
    try {
      progress.recordSubmission({
        lessonId: null, language: result.runtime, code: String(payload.code ?? ''), status: result.status,
        passed: 0, total: 0, durationMs: result.durationMs || 0,
      });
    } catch { /* история запусков не должна ломать сам запуск */ }
    return result;
  });
  handle('practice:runTests', async (payload = {}) => execution.runPractice({
    lessonId: String(payload.lessonId), code: String(payload.code ?? ''), language: payload.language,
  }));

  // ── Инструменты ──
  handle('tools:detect', (force) => tools.detect({ force: Boolean(force) }));

  // ── Резервные копии ──
  handle('backup:list', () => ({ backups: backup.listBackups(), dir: backup.backupsDir }));
  handle('backup:create', (note) => backup.createBackup({ note: String(note || ''), kind: 'manual' }));
  handle('backup:restore', (fileName) => backup.restoreBackup(String(fileName)));
  handle('backup:delete', (fileName) => backup.deleteBackup(String(fileName)));
  handle('backup:export', async (note) => {
    const win = getWindow();
    const result = await dialog.showSaveDialog(win, {
      title: 'Экспорт резервной копии', defaultPath: `codepath-backup-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'Резервная копия CodePath Academy', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    return { canceled: false, ...backup.exportBackup(result.filePath, String(note || '')) };
  });
  handle('backup:import', async () => {
    const win = getWindow();
    const result = await dialog.showOpenDialog(win, {
      title: 'Импорт резервной копии', properties: ['openFile'],
      filters: [{ name: 'Резервная копия CodePath Academy', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePaths.length) return { canceled: true };
    return { canceled: false, ...backup.importBackup(result.filePaths[0]) };
  });

  // ── Обновление контента ──
  handle('updater:info', () => updater.getUpdateInfo());
  handle('updater:check', (source) => updater.check(source));
  handle('updater:rollback', () => updater.rollback());

  // ── Системные ──
  handle('system:openExternal', async (url) => {
    const raw = String(url || '');
    let parsed;
    try { parsed = new URL(raw); } catch { throw new Error('Некорректная ссылка'); }
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Разрешены только ссылки http и https');
    await shell.openExternal(parsed.toString());
    return { opened: true };
  });
  handle('system:setTheme', (theme) => {
    const win = getWindow();
    if (!win || win.isDestroyed() || typeof win.setTitleBarOverlay !== 'function') return { ok: false };
    try {
      win.setTitleBarOverlay(theme === 'light'
        ? { color: '#ffffff', symbolColor: '#1e2230', height: 44 }
        : { color: '#0f1117', symbolColor: '#e6e8f0', height: 44 });
      win.setBackgroundColor(theme === 'light' ? '#f5f6fa' : '#0f1117');
      return { ok: true };
    } catch { return { ok: false }; }
  });
  handle('system:showInFolder', (target) => {
    // Показывать в проводнике можно только элементы внутри папки данных приложения
    // (резервные копии, база, пакеты обновлений), но не произвольные пути системы.
    const raw = typeof target === 'string' ? target.trim() : '';
    if (!raw) return { ok: false };
    const root = path.resolve(userDataDir);
    const resolved = path.resolve(raw);
    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
      throw new Error('Показ в проводнике разрешён только для папки данных приложения');
    }
    shell.showItemInFolder(resolved);
    return { ok: true };
  });
}

module.exports = { registerIpc };
