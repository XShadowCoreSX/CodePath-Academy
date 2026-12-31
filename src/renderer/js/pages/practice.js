// Практика: единый список практических заданий по всем урокам с фильтрами.
// Само решение выполняется на странице урока (вкладка «Практика») — там же
// редактор кода, автопроверка, подсказки и разбор.

import { esc, icon, bi, emptyState, progressBar } from '../ui.js';
import { store, L, t, langLabel, navigate } from '../store.js';

const RUNTIMES = ['csharp', 'cpp', 'java', 'javascript', 'python'];

export default {
  title() { return L(bi('Практика', 'Практика')); },
  subtitle() { return L(bi('Практические задания с автопроверкой', 'Практичні завдання з автоперевіркою')); },

  async render(root, ctx) {
    // Прямая ссылка на практику конкретного урока — открываем вкладку «Практика».
    if (ctx.params.lessonId) {
      const meta = store.indexById.get(ctx.params.lessonId);
      if (meta) {
        root.innerHTML = `<div class="page"><div class="card soft row gap-10"><span class="spinner"></span><span class="small muted">${esc(L(bi('Открываем практику урока…', 'Відкриваємо практику уроку…')))}</span></div></div>`;
        location.replace(`#/lessons/${encodeURIComponent(meta.id)}?tab=practice`);
        return undefined;
      }
      root.innerHTML = `<div class="page"><div class="card">${emptyState('target', L(bi('Урок не найден', 'Урок не знайдено')), L(bi('Возможно, ссылка устарела. Выберите задание из списка.', 'Можливо, посилання застаріло. Виберіть завдання зі списку.')))}<div class="center"><a class="btn primary" href="#/practice">${esc(L(bi('Все задания', 'Усі завдання')))}</a></div></div></div>`;
      return undefined;
    }

    const state = {
      course: 'all',
      runtime: 'all',
      status: 'all',
      q: '',
    };

    const tasks = () => store.index.filter((l) => l.hasPractice !== false).map((l) => ({ meta: l }));
    void tasks;

    root.innerHTML = `
      <div class="page practice-page">
        <div class="page-head">
          <div><h2>${esc(L(bi('Практика', 'Практика')))}</h2>
          <p>${esc(L(bi('Каждое задание проверяется автоматически: код компилируется и запускается в отдельном процессе, а вывод сравнивается с ожидаемым на наборе тестов. Задание засчитывается, когда пройдены все тесты. Для общих тем (core) практика доступна на всех пяти языках — выберите язык на вкладке «Практика» внутри урока.', 'Кожне завдання перевіряється автоматично: код компілюється й запускається в окремому процесі, а вивід порівнюється з очікуваним на наборі тестів. Завдання зараховується, коли пройдено всі тести. Для спільних тем (core) практика доступна всіма п’ятьма мовами — виберіть мову на вкладці «Практика» всередині уроку.')))}</p></div>
          <div class="row wrap gap-8"><a class="btn" href="#/editor">${icon('code', 15)}${esc(L(bi('Свободный редактор', 'Вільний редактор')))}</a><a class="btn" href="#/tools">${icon('tools', 15)}${esc(L(bi('Проверить инструменты', 'Перевірити інструменти')))}</a></div>
        </div>

        <div class="grid grid-4 mb-16" id="practice-stats"></div>

        <div class="card pad-sm filters mb-16">
          <div class="search-input grow" style="min-width:220px">${icon('search', 16)}<input class="input" id="pf-q" type="search" placeholder="${esc(L(bi('Поиск задания…', 'Пошук завдання…')))}"></div>
          <select class="select" id="pf-course" aria-label="Course">
            <option value="all">${esc(L(bi('Все курсы', 'Усі курси')))}</option>
            ${store.catalog.courses.slice().sort((a, b) => (a.order ?? 99) - (b.order ?? 99)).map((c) => `<option value="${esc(c.id)}">${esc(L(c.title))}</option>`).join('')}
          </select>
          <select class="select" id="pf-runtime" aria-label="Language">
            <option value="all">${esc(L(bi('Все языки', 'Усі мови')))}</option>
            ${RUNTIMES.map((r) => `<option value="${esc(r)}">${esc(langLabel(r))}</option>`).join('')}
          </select>
          <select class="select" id="pf-status" aria-label="Status">
            <option value="all">${esc(t('common.allStatuses'))}</option>
            <option value="todo">${esc(L(bi('Не сдано', 'Не складено')))}</option>
            <option value="passed">${esc(L(bi('Сдано', 'Складено')))}</option>
          </select>
        </div>

        <div class="muted small mb-12" id="pf-count"></div>
        <div class="col gap-10" id="pf-list"></div>
      </div>`;

    const q = (sel) => root.querySelector(sel);
    const listEl = q('#pf-list');

    function matches(l) {
      const ov = store.overview;
      if (state.course !== 'all' && l.courseId !== state.course) return false;
      if (state.runtime !== 'all') {
        if (l.courseKind === 'core') { if (!RUNTIMES.includes(state.runtime)) return false; }
        else if (l.runtime !== state.runtime) return false;
      }
      const passed = Boolean(ov.lessonProgress[l.id]?.practicePassed);
      if (state.status === 'passed' && !passed) return false;
      if (state.status === 'todo' && passed) return false;
      const text = state.q.trim().toLowerCase();
      if (text) {
        const hay = `${l.searchText} ${l.title.ru} ${l.title.uk} ${langLabel(l.language)}`.toLowerCase();
        if (!hay.includes(text)) return false;
      }
      return true;
    }

    function runtimeChips(l) {
      if (l.courseKind === 'core') return RUNTIMES.map((r) => `<span class="chip info">${esc(langLabel(r))}</span>`).join('');
      return `<span class="chip info">${esc(langLabel(l.runtime))}</span>`;
    }

    function draw() {
      if (!document.body.contains(listEl)) return;
      const ov = store.overview;
      const all = store.index;
      const passedCount = all.filter((l) => ov.lessonProgress[l.id]?.practicePassed).length;
      q('#practice-stats').innerHTML = `
        <div class="card stat-mini"><span class="stat-mini-ic accent">${icon('target', 20)}</span><div><div class="stat-mini-val">${all.length}</div><div class="stat-mini-label">${esc(L(bi('заданий всего', 'завдань усього')))}</div></div></div>
        <div class="card stat-mini"><span class="stat-mini-ic good">${icon('check', 20)}</span><div><div class="stat-mini-val">${passedCount}</div><div class="stat-mini-label">${esc(L(bi('сдано', 'складено')))}</div></div></div>
        <div class="card stat-mini"><span class="stat-mini-ic warn">${icon('terminal', 20)}</span><div><div class="stat-mini-val">${ov.totals.submissions}</div><div class="stat-mini-label">${esc(L(bi('запусков проверки', 'запусків перевірки')))}</div></div></div>
        <div class="card stat-mini"><span class="stat-mini-ic info">${icon('chart', 20)}</span><div><div class="stat-mini-val">${all.length ? Math.round(passedCount / all.length * 100) : 0}%</div><div class="stat-mini-label">${esc(L(bi('выполнено практик', 'виконано практик')))}</div></div></div>`;

      const list = all.filter(matches).sort((a, b) => {
        const ca = store.catalog.courses.find((c) => c.id === a.courseId)?.order ?? 99;
        const cb = store.catalog.courses.find((c) => c.id === b.courseId)?.order ?? 99;
        return ca - cb || a.order - b.order;
      });
      q('#pf-count').innerHTML = `${esc(L(bi('Заданий:', 'Завдань:')))} <b>${list.length}</b>`;

      if (!list.length) {
        listEl.innerHTML = `<div class="card">${emptyState('search', L(bi('Задания не найдены', 'Завдання не знайдено')), L(bi('Измените запрос или сбросьте фильтры.', 'Змініть запит або скиньте фільтри.')))}<div class="center"><button type="button" class="btn" id="pf-reset">${icon('reset', 14)}${esc(t('common.reset'))}</button></div></div>`;
        q('#pf-reset')?.addEventListener('click', () => {
          state.course = 'all'; state.runtime = 'all'; state.status = 'all'; state.q = '';
          q('#pf-q').value = ''; q('#pf-course').value = 'all'; q('#pf-runtime').value = 'all'; q('#pf-status').value = 'all';
          draw();
        });
        return;
      }

      listEl.innerHTML = list.map((l) => {
        const p = ov.lessonProgress[l.id];
        const passed = Boolean(p?.practicePassed);
        const runtime = l.courseKind === 'core' ? 'python' : l.runtime;
        const openHref = l.courseKind === 'core'
          ? `#/lessons/${encodeURIComponent(l.id)}?tab=practice&lang=${encodeURIComponent(store.settings.editorRuntime || 'python')}`
          : `#/lessons/${encodeURIComponent(l.id)}?tab=practice`;
        return `<div class="card task-card ${passed ? 'is-done' : ''}">
          <div class="row between top wrap gap-12">
            <div class="row top gap-12 grow" style="min-width:240px">
              <span class="task-ic ${passed ? 'good' : ''}">${icon(passed ? 'check' : 'terminal', 20)}</span>
              <div class="grow" style="min-width:0">
                <div class="row wrap gap-8 mb-6">
                  <span class="chip accent">${esc(l.courseKind === 'core' ? L(bi('общая тема', 'спільна тема')) : L(l.category))}</span>
                  ${runtimeChips(l)}
                  <span class="chip">${esc(t(`level.${l.level}`))}</span>
                  ${passed ? `<span class="chip good">${icon('check', 11)}${esc(L(bi('сдано', 'складено')))}</span>` : p?.practicePassed === false ? '' : ''}
                </div>
                <a class="task-title" href="${openHref}">${esc(L(l.title))}</a>
                <div class="small muted clamp-2 mt-4">${esc(L(l.goal))}</div>
              </div>
            </div>
            <div class="task-side">
              <a class="btn ${passed ? '' : 'primary'}" href="${openHref}">${icon('play', 14)}${esc(passed ? L(bi('Повторить', 'Повторити')) : L(bi('Выполнить', 'Виконати')))}</a>
              <div class="tiny faint text-center mt-4">${p?.practicePassed ? L(bi('проверка пройдена', 'перевірку пройдено')) : L(bi('автопроверка', 'автоперевірка'))}</div>
            </div>
          </div>
          <div class="mt-10">${progressBar((passed ? 1 : 0) * 100, { size: 'thin', color: passed ? 'var(--good)' : 'var(--warn)' })}</div>
        </div>`;
      }).join('');
    }

    q('#pf-q').addEventListener('input', (e) => { state.q = e.target.value; draw(); });
    q('#pf-course').addEventListener('change', (e) => { state.course = e.target.value; draw(); });
    q('#pf-runtime').addEventListener('change', (e) => { state.runtime = e.target.value; draw(); });
    q('#pf-status').addEventListener('change', (e) => { state.status = e.target.value; draw(); });

    draw();
    void navigate;
  },
};
