// CodePath Academy — точка входа рендерера: оболочка, маршрутизация, поиск,
// таймер активности и глобальные обработчики.

import { esc, icon, bi, qs, toast, closeModal, isModalOpen, debounce, confirmDialog } from './ui.js';
import {
  api, store, initStore, subscribe, emit, L, t, saveSettings, refreshOverview, copyText,
} from './store.js';
import { bindShell, refreshShell } from './shell.js';

import HomePage from './pages/home.js';
import OnboardingPage from './pages/onboarding.js';
import RoutesPage from './pages/routes.js';
import LessonsPage from './pages/lessons.js';
import LessonPage from './pages/lesson.js';
import PracticePage from './pages/practice.js';
import EditorPage from './pages/editor-page.js';
import TestsPage from './pages/tests.js';
import ProjectsPage from './pages/projects.js';
import ReferencePage from './pages/reference.js';
import GlossaryPage from './pages/glossary.js';
import SourcesPage from './pages/sources.js';
import ProgressPage from './pages/progress.js';
import SettingsPage from './pages/settings.js';
import GamedevPage from './pages/gamedev.js';
import OfflinePage from './pages/offline.js';
import ToolsPage from './pages/tools.js';

const appEl = qs('#app');
const viewEl = qs('#view');
const sidebarEl = qs('#sidebar');
const topbarEl = qs('#topbar');

const PAGES = {
  home: HomePage, start: OnboardingPage, routes: RoutesPage, lessons: LessonsPage, lesson: LessonPage,
  practice: PracticePage, editor: EditorPage, tests: TestsPage, projects: ProjectsPage, reference: ReferencePage,
  glossary: GlossaryPage, sources: SourcesPage, progress: ProgressPage, settings: SettingsPage,
  gamedev: GamedevPage, offline: OfflinePage, tools: ToolsPage,
};

const NAV = [
  { group: 'nav.group.learn', items: [
    { id: 'home', icon: 'home' }, { id: 'start', icon: 'compass' }, { id: 'routes', icon: 'route' }, { id: 'lessons', icon: 'book' },
  ] },
  { group: 'nav.group.practice', items: [
    { id: 'practice', icon: 'target' }, { id: 'editor', icon: 'code' }, { id: 'tests', icon: 'quiz' }, { id: 'projects', icon: 'folder' }, { id: 'gamedev', icon: 'gamepad' },
  ] },
  { group: 'nav.group.library', items: [
    { id: 'reference', icon: 'layers' }, { id: 'glossary', icon: 'abc' }, { id: 'sources', icon: 'link' },
  ] },
  { group: 'nav.group.progress', items: [{ id: 'progress', icon: 'chart' }] },
  { group: 'nav.group.system', items: [{ id: 'offline', icon: 'cloud' }, { id: 'tools', icon: 'tools' }, { id: 'settings', icon: 'settings' }] },
];

let currentCleanup = null;
let currentPage = null;
let renderToken = 0;
let lastLocale = null;
let lastPathKey = '';

// ─────────────────────────── Оболочка ───────────────────────────
function renderSidebar() {
  const info = store.info || {};
  const ready = info.source === 'bundled' || info.source === 'update';
  const footText = info.overlayError
    ? L(bi('Обновление не применено — встроенный контент', 'Оновлення не застосовано — вбудований контент'))
    : L(bi(`Контент ${info.contentVersion || ''} · офлайн готов`, `Контент ${info.contentVersion || ''} · офлайн готовий`));
  sidebarEl.innerHTML = `
    <div class="sidebar-scroll">
      ${NAV.map((g) => `<div class="nav-group"><div class="nav-label">${esc(t(g.group))}</div>${g.items.map((it) => `<a class="nav-item" href="#/${it.id}" data-nav-id="${it.id}" title="${esc(t(`nav.${it.id}`))}"><span class="nav-ic">${icon(it.icon, 18)}</span><span class="nav-text">${esc(t(`nav.${it.id}`))}</span></a>`).join('')}</div>`).join('')}
    </div>
    <div class="sidebar-foot">
      <div class="sf-row"><span class="sf-dot ${ready && !info.overlayError ? '' : 'warn'}"></span><span>${esc(footText)}</span></div>
    </div>`;
}

function continueInfo() {
  const cont = store.overview?.continue;
  if (!cont) return null;
  const meta = store.indexById.get(cont.lessonId);
  if (!meta) return null;
  return { id: cont.lessonId, title: L(meta.title) };
}

function renderTopbar() {
  const cont = continueInfo();
  const streak = store.overview?.streak;
  const showStreak = streak && streak.current > 0;
  topbarEl.innerHTML = `
    <button class="icon-btn menu-toggle" id="menu-toggle" title="${esc(t('topbar.menu'))}">${icon('menu', 20)}</button>
    <div class="topbar-title-wrap"><div class="topbar-title" id="top-title">CodePath Academy</div><div class="topbar-sub" id="top-sub"></div></div>
    <div class="topbar-actions">
      ${showStreak ? `<span class="streak-pill" title="${esc(L(bi('Текущая серия занятий', 'Поточна серія занять')))}">${icon('flame', 15)}${streak.current}</span>` : ''}
      <button class="btn primary continue-btn" id="continue-btn" title="${esc(t('topbar.continue'))}">${icon('play', 14)}<span class="clamp-title">${esc(cont ? `${t('topbar.continue')}: ${cont.title}` : t('topbar.continueEmpty'))}</span></button>
      <button class="search-btn" id="search-btn" title="Ctrl+K">${icon('search', 16)}<span class="sb-text">${esc(t('topbar.search'))}</span><span class="kbd">Ctrl K</span></button>
      <div class="segmented lang-switch" role="group" aria-label="Language">
        <button type="button" data-locale="ru" class="${store.locale === 'ru' ? 'active' : ''}">RU</button>
        <button type="button" data-locale="uk" class="${store.locale === 'uk' ? 'active' : ''}">UK</button>
      </div>
      <button class="icon-btn" id="theme-btn" title="${esc(t('topbar.theme'))}">${icon(store.theme === 'dark' ? 'sun' : 'moon', 18)}</button>
    </div>`;

  qs('#menu-toggle', topbarEl)?.addEventListener('click', () => appEl.classList.toggle('nav-open'));
  qs('#search-btn', topbarEl).addEventListener('click', () => openSearch());
  qs('#theme-btn', topbarEl).addEventListener('click', () => toggleTheme());
  qs('#continue-btn', topbarEl).addEventListener('click', () => {
    const c = continueInfo();
    if (c) navigateTo(`lessons/${encodeURIComponent(c.id)}`);
    else navigateTo(store.settings.onboardingComplete ? 'lessons' : 'start');
  });
  topbarEl.querySelectorAll('[data-locale]').forEach((btn) => btn.addEventListener('click', () => switchLocale(btn.dataset.locale)));
}

function updateActiveNav(navId) {
  sidebarEl.querySelectorAll('.nav-item').forEach((a) => a.classList.toggle('active', a.dataset.navId === navId));
}

function setHeader(title, subtitle = '') {
  const tEl = qs('#top-title'); const sEl = qs('#top-sub');
  if (tEl) tEl.textContent = title || 'CodePath Academy';
  if (sEl) sEl.textContent = subtitle || '';
  document.title = title ? `${title} — CodePath Academy` : 'CodePath Academy';
}

function refreshShellUi() {
  renderSidebar();
  renderTopbar();
  updateActiveNav(currentNavId());
  if (currentPage && typeof currentPage.title === 'function') {
    try { setHeader(currentPage.title(store.route), typeof currentPage.subtitle === 'function' ? currentPage.subtitle(store.route) : ''); } catch { /* ignore */ }
  }
}

bindShell({ setHeader, refreshShell: refreshShellUi });

function currentNavId() {
  const name = store.route.name;
  if (name === 'lesson') return 'lessons';
  if (name === 'notfound') return '';
  return name;
}

async function toggleTheme() {
  const next = store.theme === 'dark' ? 'light' : 'dark';
  await saveSettings({ theme: next });
  refreshTopbarOnly();
}

async function switchLocale(locale) {
  if (locale === store.locale) return;
  await saveSettings({ locale });
}

function refreshTopbarOnly() {
  const title = qs('#top-title')?.textContent || '';
  const sub = qs('#top-sub')?.textContent || '';
  renderTopbar();
  updateActiveNav(currentNavId());
  setHeader(title, sub);
}

// ─────────────────────────── Маршрутизация ───────────────────────────
function navigateTo(path) {
  const target = `#/${String(path || '').replace(/^#?\/?/, '')}`;
  if (location.hash === target) handleRouteChange();
  else location.hash = target;
}

function resolveRoute() {
  const parsed = parseHashLocal(location.hash);
  const [p0, p1] = parsed.path;
  const query = parsed.query;
  let name = 'home'; const params = {};
  switch (p0) {
    case undefined: case '': case 'home': name = 'home'; break;
    case 'start': name = 'start'; break;
    case 'routes': name = 'routes'; params.routeId = p1 || null; break;
    case 'lessons': if (p1) { name = 'lesson'; params.lessonId = p1; } else name = 'lessons'; break;
    case 'practice': name = 'practice'; params.lessonId = p1 || null; break;
    case 'editor': name = 'editor'; break;
    case 'tests': name = 'tests'; params.lessonId = p1 || null; break;
    case 'projects': name = 'projects'; params.projectId = p1 || null; break;
    case 'reference': name = 'reference'; break;
    case 'glossary': name = 'glossary'; break;
    case 'sources': name = 'sources'; break;
    case 'progress': name = 'progress'; break;
    case 'settings': name = 'settings'; break;
    case 'gamedev': name = 'gamedev'; break;
    case 'offline': name = 'offline'; break;
    case 'tools': name = 'tools'; break;
    default: name = 'notfound';
  }
  return { name, params, query, path: parsed.path.length ? parsed.path : ['home'], rawPath: parsed.path };
}

function parseHashLocal(hash) {
  const raw = String(hash || '').replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  const path = pathPart.split('/').filter(Boolean).map(decode);
  const query = {};
  for (const pair of queryPart.split('&')) {
    if (!pair) continue;
    const idx = pair.indexOf('=');
    const key = decode(idx === -1 ? pair : pair.slice(0, idx));
    query[key] = idx === -1 ? '' : decode(pair.slice(idx + 1).replace(/\+/g, ' '));
  }
  return { path, query };
}

async function handleRouteChange() {
  const token = ++renderToken;
  const route = resolveRoute();
  const page = PAGES[route.name] || PAGES.home;
  store.route = route;
  store.activeLessonId = route.name === 'lesson' ? route.params.lessonId : null;
  appEl.classList.remove('nav-open');

  if (typeof currentCleanup === 'function') {
    try { currentCleanup(); } catch (error) { console.warn('[cleanup]', error); }
  }
  currentCleanup = null;
  closeModal();
  closeSearch();

  currentPage = page;
  lastLocale = store.locale;

  const navId = currentNavId();
  updateActiveNav(navId);
  let title = ''; let subtitle = '';
  try {
    title = typeof page.title === 'function' ? page.title(route) : '';
    subtitle = typeof page.subtitle === 'function' ? page.subtitle(route) : '';
  } catch { /* ignore */ }
  setHeader(title, subtitle);

  const pathKey = route.rawPath.join('/');
  const onlyQuery = pathKey === lastPathKey && route.name !== 'lesson';
  if (!onlyQuery) { viewEl.scrollTop = 0; }
  lastPathKey = pathKey;

  const ctx = { ...route, navigate: navigateTo, setHeader };
  viewEl.innerHTML = '';
  // У каждого перехода свой контейнер: «опоздавший» асинхронный рендер
  // предыдущей страницы пишет в отсоединённый узел и не портит текущую.
  const host = document.createElement('div');
  host.className = 'view-host';
  viewEl.appendChild(host);
  try {
    const cleanup = await page.render(host, ctx);
    if (token !== renderToken) { if (typeof cleanup === 'function') cleanup(); return; }
    if (typeof cleanup === 'function') currentCleanup = cleanup;
  } catch (error) {
    if (token !== renderToken) return;
    console.error('[route]', error);
    host.innerHTML = `<div class="page"><div class="card"><div class="empty"><div class="empty-icon">${icon('alert', 28)}</div><div class="empty-title">${esc(t('common.error'))}</div><div class="empty-text selectable">${esc(error && error.message ? error.message : String(error))}</div><button class="btn primary mt-12" id="page-retry">${esc(t('app.retry'))}</button></div></div></div>`;
    qs('#page-retry', host)?.addEventListener('click', () => handleRouteChange());
  }
}

// ─────────────────────────── Глобальный поиск ───────────────────────────
let searchState = null;

function computeSearch(query) {
  const q = query.trim().toLowerCase();
  const groups = [];
  if (!q) return groups;
  const lessons = store.index.filter((l) => l.title.ru.toLowerCase().includes(q) || l.title.uk.toLowerCase().includes(q) || l.searchText.includes(q) || (l.tags || []).some((tag) => tag.includes(q))).slice(0, 12);
  if (lessons.length) groups.push({ key: 'lessons', label: t('search.lessons'), items: lessons.map((l) => ({
    title: L(l.title), sub: `${L(l.category)} · ${l.language === 'multi' ? L(bi('мультиязычный', 'багатомовний')) : l.language}`, side: t(`level.${l.level}`), iconText: l.language === 'multi' ? '{}' : l.language.slice(0, 2).toUpperCase(), badge: l.courseKind === 'core' ? 'Core' : l.courseKind === 'engine' ? 'Game' : (l.language || ''), nav: `lessons/${encodeURIComponent(l.id)}`,
  })) });
  const projects = store.projects.filter((p) => L(p.title).toLowerCase().includes(q) || L(p.description).toLowerCase().includes(q) || p.languageIds.some((l) => l.includes(q))).slice(0, 4);
  if (projects.length) groups.push({ key: 'projects', label: t('search.projects'), items: projects.map((p) => ({ title: L(p.title), sub: L(p.description), side: '', iconText: '📁', nav: `projects/${encodeURIComponent(p.id)}` })) });
  const glossary = store.glossary.filter((g) => g.term.toLowerCase().includes(q) || (g.definition.ru || '').toLowerCase().includes(q) || (g.definition.uk || '').toLowerCase().includes(q)).slice(0, 6);
  if (glossary.length) groups.push({ key: 'glossary', label: t('search.glossary'), items: glossary.map((g) => ({ title: g.term, sub: L(g.definition), side: '', iconText: 'Aa', nav: `glossary?q=${encodeURIComponent(g.term)}` })) });
  const refItems = [];
  for (const sheet of store.reference) {
    for (const sec of sheet.sections) {
      for (const it of sec.items) {
        const title = typeof it.title === 'string' ? it.title : L(it.title);
        const text = typeof it.text === 'string' ? it.text : L(it.text);
        if (title.toLowerCase().includes(q) || text.toLowerCase().includes(q)) refItems.push({ title, sub: `${text}`, side: L(sheet.title), iconText: (sheet.icon || 'R').slice(0, 2), nav: `reference?sheet=${encodeURIComponent(sheet.id)}&q=${encodeURIComponent(query.trim())}` });
        if (refItems.length >= 8) break;
      }
      if (refItems.length >= 8) break;
    }
    if (refItems.length >= 8) break;
  }
  if (refItems.length) groups.push({ key: 'reference', label: t('search.reference'), items: refItems });
  return groups;
}

function openSearch(initial = '') {
  closeSearch();
  const host = qs('#search-root');
  host.innerHTML = `<div class="search-backdrop" id="search-backdrop"><div class="search-panel" role="dialog" aria-modal="true">
    <div class="search-top">${icon('search', 19)}<input id="search-input" type="text" placeholder="${esc(t('search.placeholder'))}" value="${esc(initial)}" autocomplete="off" spellcheck="false"><span class="kbd">Esc</span></div>
    <div class="search-results" id="search-results"></div>
    <div class="search-foot"><span>${esc(t('search.hintNav'))}</span><span id="search-count"></span></div>
  </div></div>`;
  const input = qs('#search-input'); const resultsEl = qs('#search-results');
  searchState = { items: [], index: 0 };
  const renderResults = () => {
    const query = input.value;
    const groups = computeSearch(query);
    const flat = [];
    if (!query.trim()) {
      resultsEl.innerHTML = `<div class="empty"><div class="empty-icon">${icon('search', 26)}</div><div class="empty-title">${esc(t('search.empty'))}</div><div class="empty-text">${esc(t('search.emptyHint'))}</div></div>`;
      searchState = { items: [], index: 0 }; qs('#search-count').textContent = ''; return;
    }
    if (!groups.length) {
      resultsEl.innerHTML = `<div class="empty"><div class="empty-icon">${icon('search', 26)}</div><div class="empty-title">${esc(t('search.noResults'))}</div><div class="empty-text">${esc(t('search.noResultsHint'))}</div></div>`;
      searchState = { items: [], index: 0 }; qs('#search-count').textContent = '0'; return;
    }
    let html = '';
    for (const g of groups) {
      html += `<div class="sr-group">${esc(g.label)}</div>`;
      for (const it of g.items) {
        const idx = flat.length; flat.push(it);
        html += `<button type="button" class="sr-item ${idx === 0 ? 'selected' : ''}" data-sr="${idx}"><span class="sr-ic">${esc(it.iconText || '•')}</span><span class="sr-main"><span class="sr-title">${esc(it.title)}</span><span class="sr-sub">${esc(String(it.sub || '').slice(0, 120))}</span></span>${it.side ? `<span class="sr-side">${esc(it.side)}</span>` : ''}</button>`;
      }
    }
    html += `<button type="button" class="sr-item" data-sr-all><span class="sr-ic">${icon('arrowRight', 16)}</span><span class="sr-main"><span class="sr-title">${esc(t('search.allResults'))}</span><span class="sr-sub">${esc(L(bi(`Запрос: «${query.trim()}»`, `Запит: «${query.trim()}»`)))}</span></span></button>`;
    resultsEl.innerHTML = html;
    searchState = { items: flat, index: 0, query };
    qs('#search-count').textContent = `${flat.length}`;
    resultsEl.querySelectorAll('[data-sr]').forEach((btn) => {
      btn.addEventListener('mousemove', () => selectSearch(Number(btn.dataset.sr)));
      btn.addEventListener('click', () => activateSearch(Number(btn.dataset.sr)));
    });
    resultsEl.querySelector('[data-sr-all]').addEventListener('click', () => { closeSearch(); navigateTo(`lessons?q=${encodeURIComponent(query.trim())}`); });
  };
  const selectSearch = (idx) => {
    if (!searchState || !searchState.items.length) return;
    searchState.index = Math.max(0, Math.min(searchState.items.length - 1, idx));
    resultsEl.querySelectorAll('[data-sr]').forEach((b) => b.classList.toggle('selected', Number(b.dataset.sr) === searchState.index));
    const sel = resultsEl.querySelector('.sr-item.selected'); if (sel) sel.scrollIntoView({ block: 'nearest' });
  };
  const activateSearch = (idx) => {
    const item = searchState?.items[idx];
    if (!item) return;
    closeSearch();
    navigateTo(item.nav);
  };
  input.addEventListener('input', debounce(renderResults, 80));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeSearch(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); selectSearch((searchState?.index ?? 0) + 1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); selectSearch((searchState?.index ?? 0) - 1); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (searchState?.items.length) activateSearch(searchState.index);
      else if (input.value.trim()) { closeSearch(); navigateTo(`lessons?q=${encodeURIComponent(input.value.trim())}`); }
    }
  });
  qs('#search-backdrop').addEventListener('mousedown', (e) => { if (e.target.id === 'search-backdrop') closeSearch(); });
  renderResults();
  setTimeout(() => { input.focus(); input.select(); }, 20);
}

function closeSearch() {
  const host = qs('#search-root');
  if (host) host.innerHTML = '';
  searchState = null;
}

// ─────────────────────────── Глобальные обработчики ───────────────────────────
function bindGlobalEvents() {
  document.addEventListener('click', async (event) => {
    const ext = event.target.closest('[data-external]');
    if (ext) {
      event.preventDefault();
      const url = ext.getAttribute('data-external');
      if (/^https?:\/\//i.test(url || '')) api.system.openExternal(url).catch(() => {});
      return;
    }
    const nav = event.target.closest('[data-nav]');
    if (nav) {
      event.preventDefault();
      navigateTo(nav.getAttribute('data-nav'));
      return;
    }
    const copyBtn = event.target.closest('[data-copy-code]');
    if (copyBtn) {
      event.preventDefault();
      const block = copyBtn.closest('.code-block');
      const codeEl = block?.querySelector('pre code');
      if (codeEl) {
        const ok = await copyText(codeEl.textContent || '');
        if (ok) {
          const label = copyBtn.querySelector('span');
          const old = label ? label.textContent : '';
          if (label) label.textContent = L(bi('Скопировано', 'Скопійовано'));
          copyBtn.classList.add('copied');
          setTimeout(() => { if (label) label.textContent = old; copyBtn.classList.remove('copied'); }, 1600);
        }
      }
    }
  });
  qs('#sidebar-backdrop')?.addEventListener('click', () => appEl.classList.remove('nav-open'));

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'f')) {
      if (isModalOpen()) return;
      e.preventDefault();
      if (searchState) closeSearch(); else openSearch();
    }
  });
  window.addEventListener('hashchange', () => handleRouteChange());

  // Таймер учебной активности
  let lastActivity = Date.now();
  const markActivity = () => { lastActivity = Date.now(); };
  for (const evt of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(evt, markActivity, { passive: true, capture: true });
  setInterval(async () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastActivity > 180000) return;
    if (isModalOpen() || searchState) return;
    try {
      if (store.route.name === 'lesson' && store.activeLessonId) await api.progress.addTime(store.activeLessonId, 30);
      else await api.progress.addIdleTime(30);
      await refreshOverview();
    } catch { /* таймер не должен мешать работе */ }
  }, 30000);
}

function applyReduceMotion() {
  document.documentElement.classList.toggle('reduce-motion', Boolean(store.settings.reduceMotion));
}

// ─────────────────────────── Запуск ───────────────────────────
async function boot() {
  const bootEl = qs('#boot');
  const bootText = qs('#boot-text');
  bootText.textContent = t('app.loading');
  try {
    await initStore();
    applyReduceMotion();
    renderSidebar();
    renderTopbar();
    bindGlobalEvents();
    subscribe((event) => {
      if (event === 'overview') { refreshTopbarOnly(); }
      else if (event === 'settings') {
        applyReduceMotion();
        const localeChanged = store.locale !== lastLocale;
        renderSidebar();
        updateActiveNav(currentNavId());
        if (localeChanged) handleRouteChange();
        else refreshTopbarOnly();
      }
    });
    await handleRouteChange();
    bootEl.hidden = true;
  } catch (error) {
    console.error('[boot]', error);
    bootText.textContent = '';
    const wrap = document.createElement('div');
    wrap.className = 'boot-error';
    wrap.innerHTML = `<div class="boot-title" style="color:var(--text)">${esc(t('app.loadError'))}</div><div class="mt-8 selectable">${esc(error && error.message ? error.message : String(error))}</div><button class="btn primary mt-16" id="boot-retry">${esc(t('app.retry'))}</button>`;
    bootEl.appendChild(wrap);
    qs('#boot-retry').addEventListener('click', () => location.reload());
  }
}

export { handleRouteChange, navigateTo, openSearch, refreshShell };
void emit; void confirmDialog; void toast;
boot();
