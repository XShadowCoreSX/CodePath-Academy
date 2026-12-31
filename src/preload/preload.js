'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Единственный мост между renderer и main-процессом.
// Renderer не имеет доступа к Node.js, require и файловой системе напрямую.

async function invoke(channel, ...args) {
  const response = await ipcRenderer.invoke(channel, ...args);
  if (!response || response.ok !== true) {
    const info = (response && response.error) || {};
    const error = new Error(info.message || 'Неизвестная ошибка приложения');
    error.code = info.code || 'ipc_error';
    throw error;
  }
  return response.data;
}

contextBridge.exposeInMainWorld('codepath', {
  app: {
    info: () => invoke('app:info'),
  },
  settings: {
    get: () => invoke('settings:get'),
    update: (patch) => invoke('settings:update', patch),
  },
  content: {
    bootstrap: () => invoke('content:bootstrap'),
    lesson: (lessonId) => invoke('content:lesson', lessonId),
    verifyIntegrity: () => invoke('content:verifyIntegrity'),
  },
  progress: {
    overview: () => invoke('progress:overview'),
    touchLesson: (lessonId) => invoke('lesson:touch', lessonId),
    markTheory: (lessonId) => invoke('lesson:theory', lessonId),
    submitQuiz: (lessonId, answers) => invoke('lesson:quiz', lessonId, answers),
    toggleBookmark: (lessonId) => invoke('lesson:bookmark', lessonId),
    setNote: (lessonId, text) => invoke('lesson:note', lessonId, text),
    setDifficult: (lessonId, difficult) => invoke('lesson:difficult', lessonId, difficult),
    addTime: (lessonId, seconds) => invoke('lesson:time', lessonId, seconds),
    addIdleTime: (seconds) => invoke('activity:time', seconds),
    saveSolution: (lessonId, code) => invoke('lesson:saveSolution', lessonId, code),
    reset: () => invoke('progress:reset'),
  },
  enroll: {
    setup: (payload) => invoke('enroll:setup', payload),
    set: (kind, id, included, status) => invoke('enroll:set', kind, id, included, status),
  },
  routes: {
    setStatus: (routeId, status) => invoke('route:setStatus', routeId, status),
    create: (payload) => invoke('routes:create', payload),
    update: (id, patch) => invoke('routes:update', id, patch),
    remove: (id) => invoke('routes:delete', id),
  },
  projects: {
    setStep: (projectId, stepId, done) => invoke('projects:setStep', projectId, stepId, done),
    setNotes: (projectId, notes) => invoke('projects:setNotes', projectId, notes),
  },
  execution: {
    run: (payload) => invoke('editor:run', payload),
    runPractice: (payload) => invoke('practice:runTests', payload),
  },
  tools: {
    detect: (force) => invoke('tools:detect', Boolean(force)),
  },
  backup: {
    list: () => invoke('backup:list'),
    create: (note) => invoke('backup:create', note),
    restore: (fileName) => invoke('backup:restore', fileName),
    remove: (fileName) => invoke('backup:delete', fileName),
    exportDialog: (note) => invoke('backup:export', note),
    importDialog: () => invoke('backup:import'),
  },
  updater: {
    info: () => invoke('updater:info'),
    check: (source) => invoke('updater:check', source),
    rollback: () => invoke('updater:rollback'),
    onProgress: (callback) => {
      const listener = (_event, payload) => { try { callback(payload); } catch { /* ignore */ } };
      ipcRenderer.on('updater:progress', listener);
      return () => ipcRenderer.removeListener('updater:progress', listener);
    },
  },
  system: {
    openExternal: (url) => invoke('system:openExternal', url),
    setTheme: (theme) => invoke('system:setTheme', theme),
    showInFolder: (target) => invoke('system:showInFolder', target),
  },
});
