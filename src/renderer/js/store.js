// Глобальное состояние рендерера и действия над ним.

import { t as translate, hasKey } from './i18n.js';
import { toast, bi } from './ui.js';

export const api = window.codepath;

export const store = {
  locale: 'ru',
  theme: 'dark',
  settings: {},
  catalog: null,
  index: [],
  indexById: new Map(),
  routes: [],
  projects: [],
  reference: [],
  glossary: [],
  sources: [],
  sourceStatus: null,
  info: null,
  overview: null,
  tools: null,
  toolsLoading: false,
  lessonCache: new Map(),
  listeners: new Set(),
  activeLessonId: null,
  route: { path: [], query: {}, name: 'home', params: {} },
};

export function subscribe(fn) {
  store.listeners.add(fn);
  return () => store.listeners.delete(fn);
}

export function emit(event) {
  for (const fn of [...store.listeners]) {
    try { fn(event); } catch (error) { console.error('[store] listener error', error); }
  }
}

// ─────────────────────────── Локализация ───────────────────────────
export function t(key, vars = null) { return translate(store.locale, key, vars); }

/** Выбор строки из двуязычного объекта { ru, uk }. */
export function L(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[store.locale] ?? value.ru ?? value.uk ?? '';
}

export function applyLocale(locale) {
  store.locale = locale === 'uk' ? 'uk' : 'ru';
  document.documentElement.lang = store.locale;
}

export function applyTheme(theme) {
  store.theme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = store.theme;
  document.documentElement.style.colorScheme = store.theme;
  if (api && api.system && api.system.setTheme) api.system.setTheme(store.theme).catch(() => {});
}

// ─────────────────────────── Форматирование ───────────────────────────
export function fmtDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s < 60) return `${s} ${store.locale === 'uk' ? 'с' : 'с'}`;
  const totalMin = Math.round(s / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `${h} ${t('common.hour')}${m ? ` ${m} ${t('common.min')}` : ''}`;
  return `${totalMin} ${t('common.min')}`;
}

export function fmtMinutes(min) { return `${Number(min) || 0} ${t('common.min')}`; }

export function fmtDate(iso, { dateOnly = false } = {}) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    const opts = dateOnly
      ? { day: 'numeric', month: 'short', year: 'numeric' }
      : { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Intl.DateTimeFormat(store.locale === 'uk' ? 'uk-UA' : 'ru-RU', opts).format(d);
  } catch { return d.toISOString().slice(0, 16).replace('T', ' '); }
}

export function fmtBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} Б`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} КБ`;
  return `${(n / (1024 * 1024)).toFixed(2)} МБ`;
}

export function pluralLessons(n) {
  const num = Math.abs(Number(n) || 0);
  const mod10 = num % 10; const mod100 = num % 100;
  if (store.locale === 'uk') {
    if (mod10 === 1 && mod100 !== 11) return `${num} ${t('common.lesson')}`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${num} ${t('common.lessonsFew')}`;
    return `${num} ${t('common.lessonsMany')}`;
  }
  if (mod10 === 1 && mod100 !== 11) return `${num} ${t('common.lesson')}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${num} ${t('common.lessonsFew')}`;
  return `${num} ${t('common.lessonsMany')}`;
}

export function levelLabel(level) { return t(`level.${level}`); }

export function progressPercent(row) {
  if (!row) return 0;
  if (row.status === 'completed') return 100;
  return Math.round(((row.theory_read ? 1 : 0) + (row.practice_passed ? 1 : 0) + (row.quiz_passed ? 1 : 0)) / 3 * 100);
}

export function lessonStatus(row, completionStatus = 'completed') {
  if (!row) return 'notStarted';
  return progressPercent(row) >= 100 ? completionStatus : 'inProgress';
}

export function courseMeta(courseId) {
  return (store.catalog?.courses || []).find((c) => c.id === courseId) || null;
}
export function langMeta(langId) {
  return (store.catalog?.languages || []).find((l) => l.id === langId) || null;
}
export function specMeta(specId) {
  return (store.catalog?.specializations || []).find((s) => s.id === specId) || null;
}
export function engineMeta(engineId) {
  return (store.catalog?.gameEngines || []).find((e) => e.id === engineId) || null;
}
export function routeMeta(routeId) {
  return store.routes.find((r) => r.id === routeId) || null;
}

const EXTRA_LANG_LABELS = {
  common: bi('Общие', 'Загальні'),
  kotlin: bi('Kotlin', 'Kotlin'),
  typescript: bi('TypeScript', 'TypeScript'),
  unity: bi('Unity', 'Unity'),
  unreal: bi('Unreal Engine', 'Unreal Engine'),
  godot: bi('Godot', 'Godot'),
  phaser: bi('Phaser', 'Phaser'),
  pygame: bi('Pygame', 'Pygame'),
  web: bi('Web', 'Web'),
};

export function runtimeLangName(runtime) {
  const key = `runtime.${runtime}`;
  return hasKey(key) ? t(key) : String(runtime || '').toUpperCase();
}

/** Человеческое название языка, движка или платформы по идентификатору. */
export function langLabel(id) {
  const key = String(id || '');
  const lang = (store.catalog?.languages || []).find((l) => l.id === key);
  if (lang) return lang.name;
  const engine = (store.catalog?.gameEngines || []).find((e) => e.id === key);
  if (engine) return engine.name;
  if (EXTRA_LANG_LABELS[key]) return L(EXTRA_LANG_LABELS[key]);
  return runtimeLangName(key);
}

/** Перечитать настройки из main-процесса (например, после enroll.setup). */
export async function syncSettings() {
  store.settings = await api.settings.get();
  emit('settings');
  return store.settings;
}

/** Перечитать контент после обновления/отката пакета материалов. */
export async function reloadContent() {
  const boot = await api.content.bootstrap();
  store.catalog = boot.catalog;
  store.index = boot.index.lessons || [];
  store.indexById = new Map(store.index.map((l) => [l.id, l]));
  store.routes = boot.routes.routes || [];
  store.projects = boot.projects.projects || [];
  store.reference = boot.reference.sheets || [];
  store.glossary = boot.glossary.terms || [];
  store.sources = boot.sources.sources || [];
  store.sourceStatus = boot.sourceStatus || null;
  store.info = boot.info;
  store.lessonCache.clear();
  emit('content');
  return boot;
}

/** Найти следующий/предыдущий урок в пределах его курса. */
export function adjacentLessons(lessonId) {
  const meta = store.indexById.get(lessonId);
  if (!meta) return { prev: null, next: null };
  const list = store.index.filter((l) => l.courseId === meta.courseId).sort((a, b) => a.order - b.order);
  const i = list.findIndex((l) => l.id === lessonId);
  return { prev: i > 0 ? list[i - 1] : null, next: i >= 0 && i < list.length - 1 ? list[i + 1] : null };
}

// ─────────────────────────── Загрузка и мутации ───────────────────────────
export async function initStore() {
  const [settings, boot, overview] = await Promise.all([
    api.settings.get(),
    api.content.bootstrap(),
    api.progress.overview(),
  ]);
  store.settings = settings;
  store.catalog = boot.catalog;
  store.index = boot.index.lessons || [];
  store.indexById = new Map(store.index.map((l) => [l.id, l]));
  store.routes = boot.routes.routes || [];
  store.projects = boot.projects.projects || [];
  store.reference = boot.reference.sheets || [];
  store.glossary = boot.glossary.terms || [];
  store.sources = boot.sources.sources || [];
  store.sourceStatus = boot.sourceStatus || null;
  store.info = boot.info;
  store.overview = overview;
  applyTheme(settings.theme || 'dark');
  applyLocale(settings.locale || 'ru');
  return store;
}

export async function saveSettings(patch, { silent = true } = {}) {
  const next = await api.settings.update(patch);
  store.settings = next;
  if (patch.theme !== undefined) applyTheme(next.theme);
  if (patch.locale !== undefined) applyLocale(next.locale);
  if (!silent) toast({ title: t('common.saved'), type: 'success', timeout: 1800 });
  emit('settings');
  return next;
}

export async function refreshOverview() {
  store.overview = await api.progress.overview();
  emit('overview');
  return store.overview;
}

export async function refreshTools(force = false) {
  store.toolsLoading = true;
  emit('tools');
  try {
    store.tools = await api.tools.detect(force);
    return store.tools;
  } finally {
    store.toolsLoading = false;
    emit('tools');
  }
}

/** Показать тосты о новых достижениях (после refreshOverview). */
export function notifyAchievements(newly) {
  if (!Array.isArray(newly) || !newly.length) return;
  const list = store.overview?.achievements || [];
  for (const id of newly) {
    const a = list.find((x) => x.id === id);
    if (!a) continue;
    toast({ title: t('toast.achievement'), message: `${a.icon} ${L(a.title)} — ${L(a.description)}`, type: 'award', iconName: 'trophy', timeout: 6500 });
  }
}

/** Обновить сводку прогресса и показать новые достижения. */
export async function afterMutation(newly = []) {
  await refreshOverview();
  notifyAchievements(newly);
  return store.overview;
}

export async function loadLesson(lessonId) {
  if (store.lessonCache.has(lessonId)) return store.lessonCache.get(lessonId);
  const promise = api.content.lesson(lessonId).catch((error) => { store.lessonCache.delete(lessonId); throw error; });
  store.lessonCache.set(lessonId, promise);
  return promise;
}

export function refreshIndex(keepLessonCache = false) {
  if (!keepLessonCache) store.lessonCache.clear();
  emit('content');
}

export function navigate(path) {
  const target = `#/${String(path || '').replace(/^#?\/?/, '')}`;
  if (location.hash === target) emit('route');
  else location.hash = target;
}

export function setQuery(path, query) {
  const parts = [];
  for (const [key, value] of Object.entries(query || {})) {
    if (value === '' || value === null || value === undefined || value === false) continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  navigate(parts.length ? `${path}?${parts.join('&')}` : path);
}

export function replaceQuery(query) {
  const { path } = store.route;
  setQuery(path.join('/'), query);
}

export function parseHash(hash = location.hash) {
  const raw = String(hash || '').replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = pathPart.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
  const query = {};
  for (const pair of queryPart.split('&')) {
    if (!pair) continue;
    const idx = pair.indexOf('=');
    const key = decodeURIComponent(idx === -1 ? pair : pair.slice(0, idx));
    const value = idx === -1 ? '' : decodeURIComponent(pair.slice(idx + 1).replace(/\+/g, ' '));
    query[key] = value;
  }
  return { path, query };
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(String(text ?? ''));
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = String(text ?? '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }
}
