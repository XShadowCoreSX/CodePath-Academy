'use strict';

const { syncAchievements } = require('../shared/achievements');

const QUIZ_PASS_PERCENT = 60;
const MAX_TIME_STEP_SECONDS = 300;

const DEFAULT_SETTINGS = {
  locale: 'ru',
  theme: 'dark',
  onboardingComplete: false,
  editorFontSize: 15,
  autosave: true,
  dailyGoalMinutes: 20,
  reduceMotion: false,
  showHints: true,
  editorRuntime: 'javascript',
  contentUpdateUrl: '',
  toolPaths: {},
  lastLessonId: null,
};

const pad = (n) => String(n).padStart(2, '0');
const localDate = (value) => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const nowIso = () => new Date().toISOString();

const ENROLL_KINDS = ['language', 'specialization', 'engine'];

class ProgressService {
  constructor(db, content) {
    this.db = db;
    this.content = content;
  }

  // ─────────────────────────── Настройки ───────────────────────────
  getSettings() {
    return { ...DEFAULT_SETTINGS, ...this.db.getAllSettings() };
  }

  updateSettings(patch = {}) {
    // onboardingComplete сюда намеренно не входит: его выставляет только setupEnrollments().
    const allowed = new Set(['locale', 'theme', 'editorFontSize', 'autosave', 'dailyGoalMinutes', 'reduceMotion', 'showHints', 'editorRuntime', 'contentUpdateUrl', 'toolPaths']);
    const clean = {};
    for (const [key, value] of Object.entries(patch)) {
      if (!allowed.has(key)) continue;
      switch (key) {
        case 'locale': if (value === 'ru' || value === 'uk') clean[key] = value; break;
        case 'theme': if (value === 'dark' || value === 'light') clean[key] = value; break;
        case 'autosave': case 'reduceMotion': case 'showHints': clean[key] = Boolean(value); break;
        // Недопустимые значения (не число или вне диапазона) не применяются.
        case 'editorFontSize': {
          const n = Number(value);
          if (Number.isInteger(n) && n >= 11 && n <= 28) clean[key] = n;
          break;
        }
        case 'dailyGoalMinutes': {
          const n = Number(value);
          if (Number.isInteger(n) && n >= 5 && n <= 480) clean[key] = n;
          break;
        }
        case 'editorRuntime': if (['csharp', 'cpp', 'java', 'javascript', 'python', 'gdscript'].includes(value)) clean[key] = value; break;
        case 'contentUpdateUrl': clean[key] = String(value || '').trim().slice(0, 600); break;
        case 'toolPaths': {
          const out = {};
          if (value && typeof value === 'object') {
            for (const tool of ['dotnet', 'gpp', 'clangpp', 'cmake', 'java', 'javac', 'node', 'python', 'godot']) {
              if (typeof value[tool] === 'string' && value[tool].trim()) out[tool] = value[tool].trim().slice(0, 400);
            }
          }
          clean[key] = out;
          break;
        }
        default: break;
      }
    }
    for (const [key, value] of Object.entries(clean)) this.db.setSetting(key, value);
    return this.getSettings();
  }

  setInternalSetting(key, value) {
    return this.db.setSetting(key, value);
  }

  // ─────────────────────────── Прогресс уроков ───────────────────────────
  scopeForLesson(lessonId) {
    const meta = this.content.getLessonMeta(lessonId);
    if (!meta) throw new Error(`Урок не найден: ${lessonId}`);
    return meta.courseId;
  }

  ensureRow(scope, lessonId) {
    const existing = this.db.get('SELECT * FROM lesson_progress WHERE scope = ? AND lesson_id = ?', scope, lessonId);
    if (existing) return existing;
    const now = nowIso();
    this.db.run(
      `INSERT INTO lesson_progress (scope, lesson_id, status, theory_read, practice_passed, quiz_passed, best_quiz, quiz_total, seconds, difficult, last_viewed_at, completed_at, updated_at)
       VALUES (?, ?, 'notStarted', 0, 0, 0, 0, 0, 0, 0, ?, NULL, ?)`,
      scope, lessonId, now, now,
    );
    return this.db.get('SELECT * FROM lesson_progress WHERE scope = ? AND lesson_id = ?', scope, lessonId);
  }

  recompute(scope, lessonId) {
    const row = this.db.get('SELECT * FROM lesson_progress WHERE scope = ? AND lesson_id = ?', scope, lessonId);
    if (!row) return null;
    const completed = Boolean(row.theory_read && row.practice_passed && row.quiz_passed);
    const started = Boolean(row.theory_read || row.practice_passed || row.quiz_passed || row.best_quiz > 0 || row.seconds > 0 || row.difficult);
    const status = completed ? 'completed' : started ? 'inProgress' : 'notStarted';
    const completedAt = completed ? (row.completed_at || nowIso()) : null;
    this.db.run(
      'UPDATE lesson_progress SET status = ?, completed_at = ?, updated_at = ? WHERE scope = ? AND lesson_id = ?',
      status, completedAt, nowIso(), scope, lessonId,
    );
    return this.db.get('SELECT * FROM lesson_progress WHERE scope = ? AND lesson_id = ?', scope, lessonId);
  }

  getBestRow(lessonId) {
    return this.db.get(
      `SELECT * FROM lesson_progress WHERE lesson_id = ?
       ORDER BY (status = 'completed') DESC, (theory_read + practice_passed + quiz_passed) DESC, updated_at DESC LIMIT 1`,
      lessonId,
    ) || null;
  }

  getMergedProgressMap() {
    const map = {};
    const rows = this.db.all(
      `SELECT * FROM lesson_progress
       ORDER BY (status = 'completed') ASC, (theory_read + practice_passed + quiz_passed) ASC, updated_at ASC`,
    );
    for (const row of rows) map[row.lesson_id] = row;
    return map;
  }

  touchLesson(lessonId) {
    const meta = this.content.getLessonMeta(lessonId);
    if (!meta) throw new Error(`Урок не найден: ${lessonId}`);
    const scope = meta.courseId;
    const row = this.ensureRow(scope, lessonId);
    const now = nowIso();
    this.db.run('UPDATE lesson_progress SET last_viewed_at = ?, updated_at = ? WHERE scope = ? AND lesson_id = ?', now, now, scope, lessonId);
    this.db.setSetting('lastLessonId', lessonId);
    const bookmark = this.db.get('SELECT lesson_id FROM bookmarks WHERE lesson_id = ?', lessonId);
    const note = this.db.get('SELECT text, updated_at FROM notes WHERE lesson_id = ?', lessonId);
    const saved = this.db.get('SELECT code, updated_at FROM saved_solutions WHERE scope = ? AND lesson_id = ?', scope, lessonId);
    const attempts = this.db.all('SELECT id, score, total, answers, created_at FROM quiz_attempts WHERE lesson_id = ? ORDER BY id DESC LIMIT 5', lessonId);
    const submissions = this.db.all(
      'SELECT id, language, status, passed, total, passed_count, duration_ms, created_at FROM submissions WHERE lesson_id = ? ORDER BY id DESC LIMIT 8',
      lessonId,
    );
    return {
      lessonId, scope, progress: this.recompute(scope, lessonId) || row,
      bookmark: Boolean(bookmark), note: note ? note.text : '', noteUpdatedAt: note ? note.updated_at : null,
      saved: saved ? { code: saved.code, updatedAt: saved.updated_at } : null,
      attempts, submissions,
    };
  }

  markTheory(lessonId) {
    const scope = this.scopeForLesson(lessonId);
    const row = this.ensureRow(scope, lessonId);
    if (!row.last_viewed_at) this.db.run('UPDATE lesson_progress SET last_viewed_at = ? WHERE scope = ? AND lesson_id = ?', nowIso(), scope, lessonId);
    this.db.run('UPDATE lesson_progress SET theory_read = 1 WHERE scope = ? AND lesson_id = ?', scope, lessonId);
    const progress = this.recompute(scope, lessonId);
    this.syncAchievements();
    return progress;
  }

  submitQuiz(lessonId, answers) {
    const lesson = this.content.getLesson(lessonId);
    if (!lesson) throw new Error(`Урок не найден: ${lessonId}`);
    const scope = lesson.courseId;
    const quiz = lesson.quiz || [];
    const given = Array.isArray(answers) ? answers : [];
    const results = quiz.map((q, i) => ({ id: q.id, given: Number.isInteger(given[i]) ? given[i] : -1, correct: q.correct, isCorrect: given[i] === q.correct }));
    const score = results.filter((r) => r.isCorrect).length;
    const total = quiz.length;
    const percent = total ? Math.round((score / total) * 100) : 0;
    const passed = total > 0 && percent >= QUIZ_PASS_PERCENT;
    this.ensureRow(scope, lessonId);
    this.db.run('INSERT INTO quiz_attempts (scope, lesson_id, score, total, answers, created_at) VALUES (?, ?, ?, ?, ?, ?)', scope, lessonId, score, total, JSON.stringify(given), nowIso());
    const row = this.db.get('SELECT * FROM lesson_progress WHERE scope = ? AND lesson_id = ?', scope, lessonId);
    this.db.run(
      `UPDATE lesson_progress SET quiz_total = ?, best_quiz = MAX(best_quiz, ?), quiz_passed = CASE WHEN ? = 1 THEN 1 ELSE quiz_passed END,
       last_viewed_at = COALESCE(last_viewed_at, ?) WHERE scope = ? AND lesson_id = ?`,
      total, score, passed ? 1 : 0, nowIso(), scope, lessonId,
    );
    const progress = this.recompute(scope, lessonId) || row;
    const achievements = this.syncAchievements();
    return { score, total, percent, passed, passPercent: QUIZ_PASS_PERCENT, results, progress, newlyUnlocked: achievements.newly };
  }

  /**
   * Сохранить результат запуска/проверки практики. Возвращает запись и обновлённый прогресс.
   */
  recordSubmission({ lessonId = null, language, code, status, passed = 0, total = 0, durationMs = 0 }) {
    const scope = lessonId ? this.scopeForLesson(lessonId) : 'editor';
    const result = this.db.run(
      `INSERT INTO submissions (scope, lesson_id, language, code, status, passed, total, passed_count, duration_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      scope, lessonId, language, String(code || ''), status, total, total, passed, Math.round(durationMs), nowIso(),
    );
    const id = Number(result.lastInsertRowid);
    let progress = null;
    if (lessonId) {
      const row = this.ensureRow(scope, lessonId);
      if (!row.last_viewed_at) this.db.run('UPDATE lesson_progress SET last_viewed_at = ? WHERE scope = ? AND lesson_id = ?', nowIso(), scope, lessonId);
      if (status === 'passed' && total > 0 && passed === total) {
        this.db.run('UPDATE lesson_progress SET practice_passed = 1 WHERE scope = ? AND lesson_id = ?', scope, lessonId);
      }
      progress = this.recompute(scope, lessonId);
    }
    const achievements = this.syncAchievements();
    return { submissionId: id, scope, progress, newlyUnlocked: achievements.newly };
  }

  saveSolution(lessonId, code) {
    const scope = this.scopeForLesson(lessonId);
    this.db.run(
      `INSERT INTO saved_solutions (scope, lesson_id, code, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(scope, lesson_id) DO UPDATE SET code = excluded.code, updated_at = excluded.updated_at`,
      scope, lessonId, String(code ?? ''), nowIso(),
    );
    return { saved: true, updatedAt: nowIso() };
  }

  toggleBookmark(lessonId) {
    if (!this.content.getLesson(lessonId)) throw new Error(`Урок не найден: ${lessonId}`);
    const exists = this.db.get('SELECT lesson_id FROM bookmarks WHERE lesson_id = ?', lessonId);
    if (exists) this.db.run('DELETE FROM bookmarks WHERE lesson_id = ?', lessonId);
    else this.db.run('INSERT INTO bookmarks (lesson_id, created_at) VALUES (?, ?)', lessonId, nowIso());
    this.syncAchievements();
    return { bookmarked: !exists };
  }

  setNote(lessonId, text) {
    if (!this.content.getLesson(lessonId)) throw new Error(`Урок не найден: ${lessonId}`);
    const value = String(text ?? '').slice(0, 20000);
    if (!value.trim()) {
      this.db.run('DELETE FROM notes WHERE lesson_id = ?', lessonId);
      return { note: '' };
    }
    this.db.run(
      `INSERT INTO notes (lesson_id, text, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(lesson_id) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at`,
      lessonId, value, nowIso(),
    );
    return { note: value };
  }

  setDifficult(lessonId, difficult) {
    const scope = this.scopeForLesson(lessonId);
    this.ensureRow(scope, lessonId);
    this.db.run('UPDATE lesson_progress SET difficult = ? WHERE scope = ? AND lesson_id = ?', difficult ? 1 : 0, scope, lessonId);
    this.syncAchievements();
    return { difficult: Boolean(difficult) };
  }

  addTime(lessonId, seconds) {
    const sec = Math.min(MAX_TIME_STEP_SECONDS, Math.max(0, Math.round(Number(seconds) || 0)));
    if (!sec) return { added: 0 };
    let scope = null;
    if (lessonId && this.content.getLessonMeta(lessonId)) {
      scope = this.scopeForLesson(lessonId);
      this.ensureRow(scope, lessonId);
      this.db.run('UPDATE lesson_progress SET seconds = seconds + ? WHERE scope = ? AND lesson_id = ?', sec, scope, lessonId);
    }
    const now = Date.now();
    this.db.run(
      'INSERT INTO activity_sessions (started_at, ended_at, seconds, kind, lesson_id) VALUES (?, ?, ?, ?, ?)',
      new Date(now - sec * 1000).toISOString(), new Date(now).toISOString(), sec, lessonId ? 'study' : 'app', lessonId || null,
    );
    this.syncAchievements();
    return { added: sec };
  }

  // ─────────────────────────── Зачисления и маршруты ───────────────────────────
  getEnrollments() {
    return this.db.all('SELECT kind, id, status, created_at, updated_at FROM enrollments ORDER BY created_at, id').map((r) => ({
      kind: r.kind, id: r.id, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
    }));
  }

  setupEnrollments({ languages = [], specializations = [], engines = [] } = {}) {
    const now = nowIso();
    const groups = { language: languages, specialization: specializations, engine: engines };
    this.db.transaction(() => {
      this.db.exec('DELETE FROM enrollments');
      for (const [kind, ids] of Object.entries(groups)) {
        for (const id of new Set(Array.isArray(ids) ? ids : [])) {
          if (!this.isValidEnrollment(kind, id)) continue;
          this.db.run('INSERT INTO enrollments (kind, id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', kind, id, 'active', now, now);
        }
      }
      // Выбранная специализация подключает и свои языки (как и setEnrollment).
      for (const id of new Set(Array.isArray(specializations) ? specializations : [])) {
        if (this.isValidEnrollment('specialization', id)) this.autoEnrollSpecLanguages(id);
      }
      this.db.setSetting('onboardingComplete', true);
    });
    this.syncAchievements();
    return { enrollments: this.getEnrollments(), settings: this.getSettings() };
  }

  isValidEnrollment(kind, id) {
    if (kind === 'language') return this.content.getCatalog().languages.some((l) => l.id === id);
    if (kind === 'specialization') return this.content.getCatalog().specializations.some((s) => s.id === id);
    if (kind === 'engine') return this.content.getCatalog().gameEngines.some((e) => e.id === id);
    return false;
  }

  setEnrollment(kind, id, included, status = 'active') {
    if (!ENROLL_KINDS.includes(kind)) throw new Error('Неизвестный тип зачисления');
    if (!this.isValidEnrollment(kind, id)) throw new Error('Элемент каталога не найден');
    const now = nowIso();
    if (included) {
      const st = status === 'paused' ? 'paused' : 'active';
      this.db.run(
        `INSERT INTO enrollments (kind, id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(kind, id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at`,
        kind, id, st, now, now,
      );
      if (kind === 'specialization' && included) this.autoEnrollSpecLanguages(id);
    } else {
      this.db.run('DELETE FROM enrollments WHERE kind = ? AND id = ?', kind, id);
    }
    this.syncAchievements();
    return { enrollments: this.getEnrollments() };
  }

  autoEnrollSpecLanguages(specId) {
    const spec = this.content.getCatalog().specializations.find((s) => s.id === specId);
    if (!spec) return;
    const now = nowIso();
    for (const langId of spec.languages || []) {
      const has = this.db.get("SELECT 1 AS x FROM enrollments WHERE kind = 'language' AND id = ?", langId);
      if (!has) this.db.run("INSERT INTO enrollments (kind, id, status, created_at, updated_at) VALUES ('language', ?, 'active', ?, ?)", langId, now, now);
    }
  }

  setRouteStatus(routeId, status) {
    if (!['active', 'paused'].includes(status)) throw new Error('Недопустимый статус маршрута');
    const route = this.content.getRoute(routeId);
    const now = nowIso();
    if (route && route.kind === 'language') {
      this.setEnrollment('language', route.languageId, true, status);
      return this.getOverview();
    }
    if (route && route.kind === 'specialization') {
      this.setEnrollment('specialization', route.specializationId, true, status);
      return this.getOverview();
    }
    const custom = this.content.getRoute(routeId) ? null : this.db.get('SELECT id FROM custom_routes WHERE id = ?', routeId);
    if (routeId !== 'route-core' && !custom) throw new Error('Маршрут не найден');
    this.db.run(
      `INSERT INTO route_state (route_id, status, created_at, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(route_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at`,
      routeId, status, now, now,
    );
    return this.getOverview();
  }

  // ─────────────────────────── Собственные маршруты ───────────────────────────
  listCustomRoutes() {
    const merged = this.getMergedProgressMap();
    return this.db.all('SELECT * FROM custom_routes ORDER BY created_at DESC').map((row) => {
      const lessonIds = JSON.parse(row.lesson_ids);
      const completed = lessonIds.filter((id) => merged[id]?.status === 'completed').length;
      const state = this.db.get('SELECT status FROM route_state WHERE route_id = ?', row.id);
      return {
        id: row.id, kind: 'custom', title: row.title, description: row.description, lessonIds,
        createdAt: row.created_at, updatedAt: row.updated_at,
        total: lessonIds.length, completed, percent: lessonIds.length ? Math.round((100 * completed) / lessonIds.length) : 0,
        status: state ? state.status : 'active',
      };
    });
  }

  validateCustomRoute({ title, lessonIds }) {
    const cleanTitle = String(title || '').trim().slice(0, 120);
    if (!cleanTitle) throw new Error('Укажите название маршрута');
    const ids = Array.isArray(lessonIds) ? [...new Set(lessonIds)] : [];
    if (!ids.length) throw new Error('Выберите хотя бы один урок');
    const valid = ids.filter((id) => this.content.getLessonMeta(id));
    if (valid.length !== ids.length) throw new Error('Маршрут содержит несуществующий урок');
    return { cleanTitle, ids: valid };
  }

  createCustomRoute({ title, description = '', lessonIds }) {
    const { cleanTitle, ids } = this.validateCustomRoute({ title, lessonIds });
    const now = nowIso();
    const id = `custom-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    this.db.run(
      'INSERT INTO custom_routes (id, title, description, lesson_ids, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      id, cleanTitle, String(description || '').trim().slice(0, 600), JSON.stringify(ids), now, now,
    );
    this.syncAchievements();
    return { route: this.listCustomRoutes().find((r) => r.id === id) };
  }

  updateCustomRoute(id, patch) {
    const row = this.db.get('SELECT * FROM custom_routes WHERE id = ?', id);
    if (!row) throw new Error('Маршрут не найден');
    const next = {
      title: patch.title !== undefined ? patch.title : row.title,
      description: patch.description !== undefined ? patch.description : row.description,
      lessonIds: patch.lessonIds !== undefined ? patch.lessonIds : JSON.parse(row.lesson_ids),
    };
    const { cleanTitle, ids } = this.validateCustomRoute(next);
    this.db.run(
      'UPDATE custom_routes SET title = ?, description = ?, lesson_ids = ?, updated_at = ? WHERE id = ?',
      cleanTitle, String(next.description || '').trim().slice(0, 600), JSON.stringify(ids), nowIso(), id,
    );
    return { route: this.listCustomRoutes().find((r) => r.id === id) };
  }

  deleteCustomRoute(id) {
    this.db.run('DELETE FROM custom_routes WHERE id = ?', id);
    this.db.run('DELETE FROM route_state WHERE route_id = ?', id);
    return { deleted: true, routes: this.listCustomRoutes() };
  }

  // ─────────────────────────── Проекты ───────────────────────────
  getProjectStates() {
    const progress = new Map(this.db.all('SELECT * FROM project_progress').map((r) => [r.project_id, r]));
    const steps = this.db.all('SELECT * FROM project_steps WHERE done = 1');
    const stepsByProject = {};
    for (const s of steps) (stepsByProject[s.project_id] ||= new Set()).add(s.step_id);
    return this.content.getProjects().map((p) => {
      const done = stepsByProject[p.id] || new Set();
      const completedSteps = p.steps.filter((s) => done.has(s.id)).length;
      const total = p.steps.length;
      const status = completedSteps === 0 ? 'notStarted' : completedSteps === total ? 'completed' : 'inProgress';
      const row = progress.get(p.id);
      return {
        projectId: p.id, status, notes: row ? row.notes : '', total, completedSteps,
        percent: total ? Math.round((100 * completedSteps) / total) : 0,
        stepsDone: p.steps.filter((s) => done.has(s.id)).map((s) => s.id),
        updatedAt: row ? row.updated_at : null,
      };
    });
  }

  saveProjectState(projectId) {
    const project = this.content.getProject(projectId);
    if (!project) throw new Error('Проект не найден');
    const states = this.getProjectStates();
    const state = states.find((s) => s.projectId === projectId);
    const existing = this.db.get('SELECT project_id FROM project_progress WHERE project_id = ?', projectId);
    if (existing) this.db.run('UPDATE project_progress SET status = ?, updated_at = ? WHERE project_id = ?', state.status, nowIso(), projectId);
    else this.db.run('INSERT INTO project_progress (project_id, status, notes, updated_at) VALUES (?, ?, ?, ?)', projectId, state.status, '', nowIso());
    return state;
  }

  setProjectStep(projectId, stepId, done) {
    const project = this.content.getProject(projectId);
    if (!project) throw new Error('Проект не найден');
    if (!project.steps.some((s) => s.id === stepId)) throw new Error('Шаг проекта не найден');
    this.saveProjectState(projectId);
    this.db.run(
      `INSERT INTO project_steps (project_id, step_id, done, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(project_id, step_id) DO UPDATE SET done = excluded.done, updated_at = excluded.updated_at`,
      projectId, stepId, done ? 1 : 0, nowIso(),
    );
    const state = this.saveProjectState(projectId);
    const achievements = this.syncAchievements();
    return { state, newlyUnlocked: achievements.newly };
  }

  setProjectNotes(projectId, notes) {
    if (!this.content.getProject(projectId)) throw new Error('Проект не найден');
    this.saveProjectState(projectId);
    this.db.run('UPDATE project_progress SET notes = ?, updated_at = ? WHERE project_id = ?', String(notes || '').slice(0, 10000), nowIso(), projectId);
    return this.getProjectStates().find((s) => s.projectId === projectId);
  }

  // ─────────────────────────── Статистика и достижения ───────────────────────────
  getStreak() {
    const dates = new Set();
    for (const row of this.db.all('SELECT started_at FROM activity_sessions WHERE seconds > 0')) {
      const d = localDate(row.started_at);
      if (d) dates.add(d);
    }
    for (const row of this.db.all('SELECT updated_at, completed_at, last_viewed_at FROM lesson_progress')) {
      for (const v of [row.updated_at, row.completed_at, row.last_viewed_at]) if (v) { const d = localDate(v); if (d) dates.add(d); }
    }
    const sorted = [...dates].sort();
    const today = localDate(new Date());
    const yesterday = localDate(new Date(Date.now() - 86400000));
    let current = 0;
    let cursor = dates.has(today) ? new Date() : dates.has(yesterday) ? new Date(Date.now() - 86400000) : null;
    if (cursor) {
      // Считаем назад по локальным датам
      let d = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      while (dates.has(localDate(d))) {
        current += 1;
        d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
      }
    }
    let longest = 0;
    let run = 0;
    let prev = null;
    for (const ds of sorted) {
      const [y, m, day] = ds.split('-').map(Number);
      const t = new Date(y, m - 1, day).getTime();
      run = prev !== null && t - prev === 86400000 ? run + 1 : 1;
      longest = Math.max(longest, run);
      prev = t;
    }
    return { current, longest, activeDays: sorted.length, todayActive: dates.has(today) };
  }

  buildStats() {
    const merged = this.getMergedProgressMap();
    const metaMap = this.content.indexById;
    let completedLessons = 0; let coreCompleted = 0; let practicePassed = 0; let quizPassed = 0; let gamedevCompleted = 0;
    const languageCompleted = {}; const languageStarted = {};
    for (const row of Object.values(merged)) {
      const meta = metaMap.get(row.lesson_id);
      if (!meta) continue;
      if (row.status === 'completed') {
        completedLessons += 1;
        if (meta.courseKind === 'core') coreCompleted += 1;
        if (meta.courseKind === 'language') languageCompleted[row.scope] = (languageCompleted[row.scope] || 0) + 1;
        if (meta.courseKind === 'engine') gamedevCompleted += 1;
      }
      if (meta.courseKind === 'language') languageStarted[row.scope] = true;
      if (row.practice_passed) practicePassed += 1;
      if (row.quiz_passed) quizPassed += 1;
    }
    const quizAttempts = this.db.get('SELECT COUNT(*) AS c FROM quiz_attempts').c;
    const perfectQuizAttempts = this.db.get("SELECT COUNT(*) AS c FROM quiz_attempts WHERE total > 0 AND score = total").c;
    const runtimesPassed = this.db.all("SELECT DISTINCT language FROM submissions WHERE status = 'passed' AND total > 0 AND passed = total").map((r) => r.language);
    const bookmarks = this.db.get('SELECT COUNT(*) AS c FROM bookmarks').c;
    const difficult = this.db.get('SELECT COUNT(*) AS c FROM lesson_progress WHERE difficult = 1').c;
    const projectStepsDone = this.db.get('SELECT COUNT(*) AS c FROM project_steps WHERE done = 1').c;
    const projectsCompleted = this.db.get("SELECT COUNT(*) AS c FROM project_progress WHERE status = 'completed'").c;
    const customRoutes = this.db.get('SELECT COUNT(*) AS c FROM custom_routes').c;
    const totalSeconds = this.db.get('SELECT COALESCE(SUM(seconds), 0) AS s FROM activity_sessions').s;
    const streak = this.getStreak();
    return {
      completedLessons, coreCompleted, practicePassed, quizPassed, gamedevCompleted, languageCompleted, languageStarted,
      quizAttempts, perfectQuizAttempts, runtimesPassed, bookmarks, difficult, projectStepsDone, projectsCompleted, customRoutes, totalSeconds, streak,
    };
  }

  syncAchievements() {
    return syncAchievements(this.db, this.buildStats());
  }

  getDaily(days = 14) {
    const rows = this.db.all("SELECT date(started_at, 'localtime') AS d, SUM(seconds) AS seconds FROM activity_sessions GROUP BY d");
    const map = new Map(rows.map((r) => [r.d, r.seconds]));
    const out = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const date = localDate(new Date(Date.now() - i * 86400000));
      out.push({ date, seconds: map.get(date) || 0 });
    }
    return out;
  }

  // ─────────────────────────── Сводка ───────────────────────────
  getOverview() {
    const catalog = this.content.getCatalog();
    const merged = this.getMergedProgressMap();
    const metaMap = this.content.indexById;
    const completed = new Set(Object.values(merged).filter((r) => r.status === 'completed').map((r) => r.lesson_id));
    const enrollments = this.getEnrollments();
    const enrollMap = Object.fromEntries(enrollments.map((e) => [`${e.kind}:${e.id}`, e]));
    const courseById = Object.fromEntries(catalog.courses.map((c) => [c.id, c]));

    const count = (ids, pred = (id) => completed.has(id)) => ids.filter(pred).length;
    const rowsFor = (ids) => ids.map((id) => merged[id]).filter(Boolean);
    const secondsFor = (ids) => rowsFor(ids).reduce((sum, r) => sum + (r.seconds || 0), 0);

    const coreIds = courseById.core.lessonIds;
    const coreCompleted = count(coreIds);
    const core = {
      total: coreIds.length, completed: coreCompleted, percent: coreIds.length ? Math.round((100 * coreCompleted) / coreIds.length) : 0,
      lessonIds: coreIds, seconds: secondsFor(coreIds),
    };

    const languages = {};
    for (const lang of catalog.languages) {
      const route = this.content.getRoute(`route-${lang.id}`);
      const ownIds = courseById[lang.id].lessonIds;
      const specIds = route ? route.specLessonIds : [];
      const allIds = [...coreIds, ...ownIds, ...specIds];
      const done = count(ids(allIds));
      const nextLessonId = allIds.find((id) => !completed.has(id)) || null;
      const enrollment = enrollMap[`language:${lang.id}`];
      languages[lang.id] = {
        total: allIds.length, done, percent: allIds.length ? Math.round((100 * done) / allIds.length) : 0,
        coreCompleted, ownTotal: ownIds.length, ownCompleted: count(ownIds), specTotal: specIds.length, specCompleted: count(specIds),
        enrolled: Boolean(enrollment), status: enrollment ? enrollment.status : 'available',
        nextLessonId, nextScope: nextLessonId ? metaMap.get(nextLessonId).courseId : null,
        seconds: secondsFor(allIds), lessonIds: allIds,
      };
    }
    function ids(list) { return list; }

    const specializations = {};
    for (const spec of catalog.specializations) {
      const specIds = this.content.getSpecLessonIds(spec.id);
      const done = count(specIds);
      const enrollment = enrollMap[`specialization:${spec.id}`];
      specializations[spec.id] = {
        total: specIds.length, done, percent: specIds.length ? Math.round((100 * done) / specIds.length) : 0,
        lessonIds: specIds, enrolled: Boolean(enrollment), status: enrollment ? enrollment.status : 'available',
        nextLessonId: specIds.find((id) => !completed.has(id)) || null,
        seconds: secondsFor(specIds),
      };
    }

    const engines = {};
    for (const eng of catalog.gameEngines) {
      const course = courseById[eng.courseId];
      const engineIds = course ? course.lessonIds : [];
      const done = count(engineIds);
      const enrollment = enrollMap[`engine:${eng.id}`];
      engines[eng.id] = {
        total: engineIds.length, done, percent: engineIds.length ? Math.round((100 * done) / engineIds.length) : 0,
        lessonIds: engineIds, enrolled: Boolean(enrollment), status: enrollment ? enrollment.status : 'available',
        courseId: eng.courseId, nextLessonId: engineIds.find((id) => !completed.has(id)) || null,
      };
    }

    const routeStates = {};
    for (const r of this.db.all('SELECT * FROM route_state')) routeStates[r.route_id] = { status: r.status, updatedAt: r.updated_at };
    for (const lang of catalog.languages) {
      const e = enrollMap[`language:${lang.id}`];
      routeStates[`route-${lang.id}`] = { status: e ? e.status : 'available', selected: Boolean(e) };
    }
    for (const spec of catalog.specializations) {
      const e = enrollMap[`specialization:${spec.id}`];
      routeStates[`route-${spec.id}`] = { status: e ? e.status : 'available', selected: Boolean(e) };
    }
    routeStates['route-core'] = routeStates['route-core'] || { status: 'active' };

    const stats = this.buildStats();
    const achievements = syncAchievements(this.db, stats).list;

    const recent = Object.values(merged)
      .sort((a, b) => String(b.last_viewed_at || b.updated_at).localeCompare(String(a.last_viewed_at || a.updated_at)))
      .slice(0, 8)
      .map((r) => {
        const meta = metaMap.get(r.lesson_id);
        return {
          lessonId: r.lesson_id, scope: r.scope, status: r.status, percent: rowPercent(r),
          lastViewedAt: r.last_viewed_at, updatedAt: r.updated_at, completedAt: r.completed_at, seconds: r.seconds,
          title: meta ? meta.title : { ru: r.lesson_id, uk: r.lesson_id }, category: meta ? meta.category : null,
          courseKind: meta ? meta.courseKind : null, language: meta ? meta.language : null, difficult: Boolean(r.difficult),
        };
      });

    const lastLessonId = this.db.getSetting('lastLessonId', null);
    let continueLesson = null;
    if (lastLessonId && metaMap.has(lastLessonId)) continueLesson = { lessonId: lastLessonId, scope: metaMap.get(lastLessonId).courseId };
    else if (recent.length) continueLesson = { lessonId: recent[0].lessonId, scope: recent[0].scope };

    const today = localDate(new Date());
    const dailySeconds = this.db.get("SELECT COALESCE(SUM(seconds), 0) AS s FROM activity_sessions WHERE date(started_at, 'localtime') = ?", today).s;
    const goalMinutes = this.getSettings().dailyGoalMinutes;
    const totals = {
      completedLessons: stats.completedLessons, practicePassed: stats.practicePassed, quizPassed: stats.quizPassed,
      seconds: stats.totalSeconds, quizAttempts: stats.quizAttempts, submissions: this.db.get('SELECT COUNT(*) AS c FROM submissions').c,
      bookmarks: stats.bookmarks, notes: this.db.get('SELECT COUNT(*) AS c FROM notes').c, difficult: stats.difficult,
      customRoutes: stats.customRoutes, projectsInProgress: Object.values(this.getProjectStates()).filter((p) => p.status === 'inProgress').length,
      projectsCompleted: stats.projectsCompleted, completedCore: coreCompleted,
    };
    const daily = this.getDaily(14);
    return {
      generatedAt: nowIso(),
      core,
      languages,
      specializations,
      engines,
      totals,
      streak: { ...stats.streak, todaySeconds: dailySeconds, dailyGoalMinutes: goalMinutes, goalMet: dailySeconds >= goalMinutes * 60 },
      daily,
      recent,
      continue: continueLesson,
      achievements,
      customRoutes: this.listCustomRoutes(),
      projects: this.getProjectStates(),
      routeStates,
      bookmarkIds: this.db.all('SELECT lesson_id FROM bookmarks ORDER BY created_at DESC').map((r) => r.lesson_id).filter((id) => metaMap.has(id)),
      difficultIds: this.db.all('SELECT lesson_id FROM lesson_progress WHERE difficult = 1 ORDER BY updated_at DESC').map((r) => r.lesson_id).filter((id) => metaMap.has(id)),
      lessonProgress: Object.fromEntries(Object.entries(merged).filter(([id]) => metaMap.has(id)).map(([id, row]) => [id, {
        status: row.status, percent: rowPercent(row), difficult: Boolean(row.difficult),
        theoryRead: Boolean(row.theory_read), practicePassed: Boolean(row.practice_passed), quizPassed: Boolean(row.quiz_passed),
        seconds: row.seconds,
      }])),
    };
  }

  resetProgress() {
    // Выбранные языки, специализации и движки (таблица enrollments) и настройки
    // при сбросе сохраняются — как и обещает интерфейс. Удаляется только
    // учебный прогресс, история, конспекты, проекты и собственные маршруты.
    this.db.transaction(() => {
      for (const table of ['route_state', 'lesson_progress', 'quiz_attempts', 'submissions', 'saved_solutions', 'bookmarks', 'notes', 'project_progress', 'project_steps', 'achievements', 'custom_routes', 'activity_sessions']) {
        this.db.exec(`DELETE FROM ${table}`);
      }
      this.db.setSetting('lastLessonId', null);
    });
    return { reset: true };
  }
}

function rowPercent(row) {
  if (!row) return 0;
  if (row.status === 'completed') return 100;
  return Math.round(((row.theory_read ? 1 : 0) + (row.practice_passed ? 1 : 0) + (row.quiz_passed ? 1 : 0)) / 3 * 100);
}

module.exports = { ProgressService, DEFAULT_SETTINGS, QUIZ_PASS_PERCENT };
