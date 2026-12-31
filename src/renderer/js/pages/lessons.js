// Каталог уроков: поиск, фильтры по курсу, языку, уровню, статусу, закладкам
// и сложным темам, сортировка. Состояние фильтров хранится в hash-запросе.

import { esc, icon, bi, debounce, emptyState, progressBar } from '../ui.js';
import { store, L, t, navigate, langLabel } from '../store.js';

const LEVELS = ['beginner', 'intermediate', 'advanced', 'specialization'];

function courseLabel(course) {
  if (course.id === 'core') return L(bi('Общие основы (20 тем)', 'Спільні основи (20 тем)'));
  if (course.kind === 'language') return `${L(bi('Язык', 'Мова'))}: ${L(course.title)}`;
  if (course.kind === 'engine') return `${L(bi('Движок', 'Рушій'))}: ${L(course.title)}`;
  return L(course.title);
}

export default {
  title() { return L(bi('Уроки', 'Уроки')); },
  subtitle() { return L(bi('Каталог всех учебных материалов', 'Каталог усіх навчальних матеріалів')); },

  render(root, ctx) {
    const q0 = ctx.query;
    const filters = {
      q: String(q0.q || ''),
      course: q0.course && store.catalog.courses.some((c) => c.id === q0.course) ? q0.course : 'all',
      lang: q0.lang || q0.language || 'all',
      level: LEVELS.includes(q0.level) ? q0.level : 'all',
      status: ['notStarted', 'inProgress', 'completed', 'bookmarked', 'difficult'].includes(q0.status) ? q0.status : 'all',
      sort: ['default', 'minutes', 'progress', 'title'].includes(q0.sort) ? q0.sort : 'default',
    };

    const apply = (patch = {}) => {
      Object.assign(filters, patch);
      const query = {};
      if (filters.q.trim()) query.q = filters.q.trim();
      if (filters.course !== 'all') query.course = filters.course;
      if (filters.lang !== 'all') query.lang = filters.lang;
      if (filters.level !== 'all') query.level = filters.level;
      if (filters.status !== 'all') query.status = filters.status;
      if (filters.sort !== 'default') query.sort = filters.sort;
      const qs = new URLSearchParams(query).toString();
      navigate(qs ? `lessons?${qs}` : 'lessons');
    };

    const filterOptions = () => {
      const courses = store.catalog.courses.slice().sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
      const langs = [...new Set(store.index.map((l) => l.language))];
      return {
        courses: [`<option value="all">${esc(t('common.allCategories'))}</option>`, ...courses.map((c) => `<option value="${esc(c.id)}" ${filters.course === c.id ? 'selected' : ''}>${esc(courseLabel(c))}</option>`)].join(''),
        langs: [`<option value="all">${esc(t('common.allLanguages'))}</option>`, `<option value="multi" ${filters.lang === 'multi' ? 'selected' : ''}>${esc(L(bi('Общие темы (мультиязычные)', 'Спільні теми (багатомовні)')))}</option>`, ...langs.filter((l) => l !== 'multi').map((l) => `<option value="${esc(l)}" ${filters.lang === l ? 'selected' : ''}>${esc(langLabel(l))}</option>`)].join(''),
        levels: [`<option value="all">${esc(t('common.allLevels'))}</option>`, ...LEVELS.map((l) => `<option value="${l}" ${filters.level === l ? 'selected' : ''}>${esc(t(`level.${l}`))}</option>`)].join(''),
        statuses: [['all', t('common.allStatuses')], ['notStarted', t('status.notStarted')], ['inProgress', t('status.inProgress')], ['completed', t('status.completed')], ['bookmarked', L(bi('Закладки', 'Закладки'))], ['difficult', L(bi('Сложные темы', 'Складні теми'))]]
          .map(([v, label]) => `<option value="${v}" ${filters.status === v ? 'selected' : ''}>${esc(label)}</option>`).join(''),
        sorts: [['default', L(bi('По порядку изучения', 'За порядком вивчення'))], ['minutes', L(bi('Сначала короткие', 'Спершу короткі'))], ['progress', L(bi('Сначала начатые', 'Спершу розпочаті'))], ['title', L(bi('По названию (А–Я)', 'За назвою (А–Я)'))]]
          .map(([v, label]) => `<option value="${v}" ${filters.sort === v ? 'selected' : ''}>${esc(label)}</option>`).join(''),
      };
    };

    const hasActive = () => filters.q || filters.course !== 'all' || filters.lang !== 'all' || filters.level !== 'all' || filters.status !== 'all';
    const opts = filterOptions();

    root.innerHTML = `
      <div class="page lessons-page">
        <div class="page-head">
          <div><h2>${esc(L(bi('Уроки', 'Уроки')))}</h2>
          <p>${esc(L(bi('69 уроков: 20 общих тем для всех языков, собственные курсы C#, C++, Java, JavaScript и Python, а также программы по пяти игровым движкам. Общие темы достаточно пройти один раз — примеры и практика доступны на каждом из пяти языков.', '69 уроків: 20 спільних тем для всіх мов, власні курси C#, C++, Java, JavaScript і Python, а також програми з п’яти ігрових рушіїв. Спільні теми достатньо пройти один раз — приклади й практика доступні кожній із п’яти мов.')))}</p></div>
          <div class="row wrap gap-8"><a class="btn" href="#/routes">${icon('route', 15)}${esc(L(bi('Маршруты', 'Маршрути')))}</a><a class="btn" href="#/tests">${icon('quiz', 15)}${esc(L(bi('Тренажёр тестов', 'Тренажер тестів')))}</a></div>
        </div>

        <div class="card pad-sm filters mb-16">
          <div class="search-input grow" style="min-width:220px">${icon('search', 16)}<input class="input" id="f-q" type="search" placeholder="${esc(L(bi('Поиск по названию, цели, теме, тегам…', 'Пошук за назвою, метою, темою, тегами…')))}" value="${esc(filters.q)}"></div>
          <select class="select" id="f-course" aria-label="Course">${opts.courses}</select>
          <select class="select" id="f-lang" aria-label="Language">${opts.langs}</select>
          <select class="select" id="f-level" aria-label="Level">${opts.levels}</select>
          <select class="select" id="f-status" aria-label="Status">${opts.statuses}</select>
          <select class="select" id="f-sort" aria-label="Sort">${opts.sorts}</select>
          ${hasActive() ? `<button type="button" class="btn sm ghost" id="f-reset">${icon('x', 14)}${esc(t('common.reset'))}</button>` : ''}
        </div>

        <div class="row between wrap gap-8 mb-12">
          <div class="muted small" id="lessons-count"></div>
          <div class="row wrap gap-6">
            <button type="button" class="chip chip-btn ${filters.status === 'all' ? 'accent' : ''}" data-quick="all">${esc(t('common.all'))}</button>
            <button type="button" class="chip chip-btn ${filters.status === 'notStarted' ? 'accent' : ''}" data-quick="notStarted">${esc(t('status.notStarted'))}</button>
            <button type="button" class="chip chip-btn ${filters.status === 'inProgress' ? 'accent' : ''}" data-quick="inProgress">${esc(t('status.inProgress'))}</button>
            <button type="button" class="chip chip-btn ${filters.status === 'completed' ? 'accent' : ''}" data-quick="completed">${esc(t('status.completed'))}</button>
            <button type="button" class="chip chip-btn ${filters.status === 'bookmarked' ? 'accent' : ''}" data-quick="bookmarked">${icon('bookmark', 12)}${esc(L(bi('Закладки', 'Закладки')))}</button>
            <button type="button" class="chip chip-btn ${filters.status === 'difficult' ? 'accent' : ''}" data-quick="difficult">${icon('flag', 12)}${esc(L(bi('Сложные', 'Складні')))}</button>
          </div>
        </div>

        <div class="col gap-8" id="lessons-list"></div>
      </div>`;

    const listEl = root.querySelector('#lessons-list');
    const countEl = root.querySelector('#lessons-count');

    function filtered() {
      const ov = store.overview;
      const bookmarks = new Set(ov.bookmarkIds || []);
      const difficult = new Set(ov.difficultIds || []);
      const q = filters.q.trim().toLowerCase();
      let list = store.index.filter((l) => {
        if (filters.course !== 'all' && l.courseId !== filters.course) return false;
        if (filters.lang !== 'all' && l.language !== filters.lang) return false;
        if (filters.level !== 'all' && l.level !== filters.level) return false;
        const p = ov.lessonProgress[l.id];
        if (filters.status === 'notStarted' && p) return false;
        if (filters.status === 'inProgress' && (!p || p.status === 'completed')) return false;
        if (filters.status === 'completed' && p?.status !== 'completed') return false;
        if (filters.status === 'bookmarked' && !bookmarks.has(l.id)) return false;
        if (filters.status === 'difficult' && !difficult.has(l.id)) return false;
        if (!q) return true;
        return l.searchText.includes(q) || (l.title.ru || '').toLowerCase().includes(q) || (l.title.uk || '').toLowerCase().includes(q) || l.id.includes(q) || langLabel(l.language).toLowerCase().includes(q) || (l.tags || []).some((tg) => tg.includes(q));
      });
      const courseOrder = Object.fromEntries(store.catalog.courses.map((c) => [c.id, c.order ?? 99]));
      if (filters.sort === 'default') list.sort((a, b) => (courseOrder[a.courseId] - courseOrder[b.courseId]) || (a.order - b.order));
      else if (filters.sort === 'minutes') list.sort((a, b) => a.minutes - b.minutes || a.order - b.order);
      else if (filters.sort === 'progress') list.sort((a, b) => (ov.lessonProgress[b.id]?.percent || 0) - (ov.lessonProgress[a.id]?.percent || 0) || a.order - b.order);
      else list.sort((a, b) => L(a.title).localeCompare(L(b.title), store.locale === 'uk' ? 'uk' : 'ru'));
      return { list, bookmarks, difficult };
    }

    function draw() {
      if (!document.body.contains(listEl)) return;
      const ov = store.overview;
      const { list, bookmarks, difficult } = filtered();
      countEl.innerHTML = `${esc(L(bi('Найдено:', 'Знайдено:')))} <b>${list.length}</b> ${esc(t('common.of'))} ${store.index.length} · ${esc(L(bi('завершено', 'завершено')))}: <b>${list.filter((l) => ov.lessonProgress[l.id]?.status === 'completed').length}</b>`;
      if (!list.length) {
        listEl.innerHTML = `<div class="card">${emptyState('search', L(bi('Уроки не найдены', 'Уроки не знайдено')), L(bi('Измените запрос или сбросьте фильтры. Например, снимите фильтр статуса или выберите другой курс.', 'Змініть запит або скиньте фільтри. Наприклад, зніміть фільтр статусу або виберіть інший курс.')))}<div class="center"><button type="button" class="btn" id="empty-reset">${icon('reset', 14)}${esc(t('common.reset'))}</button></div></div>`;
        listEl.querySelector('#empty-reset')?.addEventListener('click', () => apply({ q: '', course: 'all', lang: 'all', level: 'all', status: 'all', sort: 'default' }));
        return;
      }
      listEl.innerHTML = list.map((l) => {
        const p = ov.lessonProgress[l.id];
        const done = p?.status === 'completed';
        const percent = p?.percent || 0;
        const lang = store.catalog.languages.find((x) => x.id === l.language);
        const badgeColor = lang?.color || (l.courseKind === 'core' ? '#7c5cff' : '#64748b');
        const badgeText = l.courseKind === 'core' ? '{}' : (lang?.icon || l.language.slice(0, 2).toUpperCase());
        return `<a class="lesson-row card card-hover ${done ? 'is-done' : ''}" href="#/lessons/${encodeURIComponent(l.id)}">
          <span class="lesson-badge" style="background:${esc(badgeColor)}22;color:${esc(lang?.accent || badgeColor)};border-color:${esc(badgeColor)}44">${esc(badgeText)}</span>
          <span class="grow lesson-main">
            <span class="lesson-top">
              <span class="lesson-title">${esc(L(l.title))}</span>
              ${l.courseKind === 'core' ? `<span class="chip accent">${esc(L(bi('общая тема', 'спільна тема')))}</span>` : `<span class="chip info">${esc(langLabel(l.language))}</span>`}
              ${l.engine ? `<span class="chip warn">${esc(langLabel(l.engine))}</span>` : ''}
            </span>
            <span class="lesson-goal clamp-2">${esc(L(l.goal))}</span>
            <span class="lesson-meta">
              <span class="chip">${esc(L(l.category))}</span>
              <span class="chip">${esc(t(`level.${l.level}`))}</span>
              <span class="chip">${icon('clock', 11)}${l.minutes} ${esc(t('common.min'))}</span>
              ${bookmarks.has(l.id) ? `<span class="chip warn">${icon('bookmark', 11)}${esc(L(bi('закладка', 'закладка')))}</span>` : ''}
              ${difficult.has(l.id) ? `<span class="chip bad">${icon('flag', 11)}${esc(L(bi('сложная тема', 'складна тема')))}</span>` : ''}
            </span>
          </span>
          <span class="lesson-side">
            ${p ? `<span class="chip ${done ? 'good' : ''}">${done ? icon('check', 12) + esc(t('status.completed')) : `${percent}%`}</span>` : `<span class="chip outline">${esc(t('status.notStarted'))}</span>`}
            <span class="lesson-side-bar">${progressBar(percent, { size: 'thin', color: lang?.color || (l.courseKind === 'core' ? '#7c5cff' : '#64748b') })}</span>
            <span class="lesson-side-ic">${icon('arrowRight', 16)}</span>
          </span>
        </a>`;
      }).join('');
    }

    // Слушатели
    root.querySelector('#f-q')?.addEventListener('input', debounce((e) => apply({ q: e.target.value }), 350));
    root.querySelector('#f-course')?.addEventListener('change', (e) => apply({ course: e.target.value }));
    root.querySelector('#f-lang')?.addEventListener('change', (e) => apply({ lang: e.target.value }));
    root.querySelector('#f-level')?.addEventListener('change', (e) => apply({ level: e.target.value }));
    root.querySelector('#f-status')?.addEventListener('change', (e) => apply({ status: e.target.value }));
    root.querySelector('#f-sort')?.addEventListener('change', (e) => apply({ sort: e.target.value }));
    root.querySelector('#f-reset')?.addEventListener('click', () => apply({ q: '', course: 'all', lang: 'all', level: 'all', status: 'all', sort: 'default' }));
    root.querySelectorAll('[data-quick]').forEach((btn) => btn.addEventListener('click', () => {
      const v = btn.dataset.quick;
      // Повторный клик по активному фильтру сбрасывает его, клик по «Все» — сбрасывает статус.
      const nextFilters = { ...filters, status: v === 'all' ? 'all' : (filters.status === v ? 'all' : v) };
      const query = {};
      if (nextFilters.q.trim()) query.q = nextFilters.q.trim();
      if (nextFilters.course !== 'all') query.course = nextFilters.course;
      if (nextFilters.lang !== 'all') query.lang = nextFilters.lang;
      if (nextFilters.level !== 'all') query.level = nextFilters.level;
      if (nextFilters.status !== 'all') query.status = nextFilters.status;
      if (nextFilters.sort !== 'default') query.sort = nextFilters.sort;
      const qs = new URLSearchParams(query).toString();
      navigate(qs ? `lessons?${qs}` : 'lessons');
    }));

    // После смены локали страница перерисовывается роутером; повторная отрисовка списка — при обновлении прогресса.
    draw();
  },
};
