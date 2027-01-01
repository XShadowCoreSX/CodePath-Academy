// Источники: официальные документация, руководства и спецификации с реальной
// проверкой доступности (content/source-status.json, скрипт scripts/check-sources.mjs).

import { esc, icon, bi, chip } from '../ui.js';
import { api, store, L, fmtDate, langLabel } from '../store.js';

const CATEGORY_LABELS = {
  language: bi('Язык', 'Мова'),
  'language-reference': bi('Справочник по языку', 'Довідник з мови'),
  platform: bi('Платформа', 'Платформа'),
  'api-reference': bi('Справочник API', 'Довідник API'),
  framework: bi('Фреймворк', 'Фреймворк'),
  engine: bi('Игровой движок', 'Ігровий рушій'),
  'learning-platform': bi('Обучающая платформа', 'Навчальна платформа'),
  toolchain: bi('Инструменты сборки', 'Інструменти збирання'),
  specification: bi('Спецификация', 'Специфікація'),
  'package-registry': bi('Реестр пакетов', 'Реєстр пакетів'),
  library: bi('Библиотека', 'Бібліотека'),
};

const STATUS_LABEL = {
  ok: bi('Доступен', 'Доступний'),
  failed: bi('Недоступен', 'Недоступний'),
  unchecked: bi('Не проверялся', 'Не перевірявся'),
};

function statusBadge(status) {
  const s = STATUS_LABEL[status] ? status : 'unchecked';
  const cls = s === 'ok' ? 'good' : s === 'failed' ? 'bad' : '';
  const ic = s === 'ok' ? 'check' : s === 'failed' ? 'alert' : 'clock';
  return `<span class="chip ${cls}">${icon(ic, 12)}${esc(L(STATUS_LABEL[s]))}</span>`;
}

export default {
  title() { return L(bi('Источники', 'Джерела')); },
  render(root, ctx) {
    const status = store.sourceStatus || { entries: {}, summary: {}, checkedAt: null };
    const entries = status.entries || {};
    let query = String(ctx.query.q || '');
    let language = 'all';
    let category = 'all';
    let stateFilter = 'all';

    const languages = [...new Set(store.sources.flatMap((s) => s.languages || []))].sort();
    const categories = [...new Set(store.sources.map((s) => s.category))].sort();
    const summary = status.summary || {};
    const checkedDate = status.checkedAt ? fmtDate(status.checkedAt) : null;

    root.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div>
            <h2>${esc(L(bi('Источники и доступность', 'Джерела та доступність')))}</h2>
            <p>${esc(L(bi('Официальные руководства, справочники, спецификации и обучающие платформы, на которые опираются уроки. Каждый урок содержит ссылки на свои источники. Сами источники — внешние онлайн-материалы и не входят в офлайн-пакет.', 'Офіційні посібники, довідники, специфікації та навчальні платформи, на які спираються уроки. Кожен урок містить посилання на свої джерела. Самі джерела — зовнішні онлайн-матеріали й не входять до офлайн-пакета.')))}</p>
          </div>
          <button class="btn" data-nav="offline">${icon('cloud', 16)}${esc(L(bi('Офлайн-материалы', 'Офлайн-матеріали')))}</button>
        </div>

        <div class="grid grid-4 mb-16">
          <div class="card pad-sm stat-mini"><div class="stat-mini-ic accent">${icon('link', 18)}</div><div><div class="stat-mini-val">${store.sources.length}</div><div class="stat-mini-label">${esc(L(bi('всего источников', 'усього джерел')))}</div></div></div>
          <div class="card pad-sm stat-mini"><div class="stat-mini-ic good">${icon('check', 18)}</div><div><div class="stat-mini-val">${summary.ok ?? 0}</div><div class="stat-mini-label">${esc(L(bi('доступно при проверке', 'доступно під час перевірки')))}</div></div></div>
          <div class="card pad-sm stat-mini"><div class="stat-mini-ic bad">${icon('alert', 18)}</div><div><div class="stat-mini-val">${summary.failed ?? 0}</div><div class="stat-mini-label">${esc(L(bi('недоступно', 'недоступно')))}</div></div></div>
          <div class="card pad-sm stat-mini"><div class="stat-mini-ic muted">${icon('clock', 18)}</div><div><div class="stat-mini-val stat-mini-date">${checkedDate ? esc(checkedDate) : esc(L(bi('нет данных', 'немає даних')))}</div><div class="stat-mini-label">${esc(L(bi('дата последней проверки', 'дата останньої перевірки')))}</div></div></div>
        </div>

        <div class="alert info mb-16">${icon('info', 17)}<div>${status.checkedAt
          ? esc(L(bi(`Доступность проверена ${checkedDate} реальными HTTP-запросами (скрипт scripts/check-sources.mjs). Результат зависит от сети и может измениться: сайты способны блокировать автоматические запросы или быть временно недоступны. Повторить проверку: npm run sources:check.`, `Доступність перевірено ${checkedDate} реальними HTTP-запитами (скрипт scripts/check-sources.mjs). Результат залежить від мережі й може змінитися: сайти здатні блокувати автоматичні запити або бути тимчасово недоступними. Повторити перевірку: npm run sources:check.`)))
          : esc(L(bi('Доступность ещё не проверялась. Запустите npm run sources:check при наличии интернета — скрипт реально запросит каждый URL, запишет статус, дату и итог в content/source-status.json, SOURCE_STATUS.md и SOURCES.md.', 'Доступність ще не перевірялася. Запустіть npm run sources:check за наявності інтернету — скрипт реально запитає кожен URL і запише статус, дату й підсумок у content/source-status.json, SOURCE_STATUS.md і SOURCES.md.')))}</div></div>

        <div class="filters card pad-sm mb-16">
          <div class="search-input grow">${icon('search', 16)}<input class="input" id="src-q" type="search" placeholder="${esc(L(bi('Поиск по названию, описанию, лицензии…', 'Пошук за назвою, описом, ліцензією…')))}" value="${esc(query)}"></div>
          <select class="select" id="src-lang" aria-label="Language">
            <option value="all">${esc(L(bi('Все языки и платформы', 'Усі мови та платформи')))}</option>
            ${languages.map((l) => `<option value="${esc(l)}" ${language === l ? 'selected' : ''}>${esc(langLabel(l))}</option>`).join('')}
          </select>
          <select class="select" id="src-cat" aria-label="Category">
            <option value="all">${esc(L(bi('Все категории', 'Усі категорії')))}</option>
            ${categories.map((c) => `<option value="${esc(c)}" ${category === c ? 'selected' : ''}>${esc(L(CATEGORY_LABELS[c] || bi(c, c)))}</option>`).join('')}
          </select>
          <select class="select" id="src-status" aria-label="Status">
            <option value="all">${esc(L(bi('Любой статус', 'Будь-який статус')))}</option>
            <option value="ok" ${stateFilter === 'ok' ? 'selected' : ''}>${esc(L(STATUS_LABEL.ok))}</option>
            <option value="failed" ${stateFilter === 'failed' ? 'selected' : ''}>${esc(L(STATUS_LABEL.failed))}</option>
            <option value="unchecked" ${stateFilter === 'unchecked' ? 'selected' : ''}>${esc(L(STATUS_LABEL.unchecked))}</option>
          </select>
        </div>

        <div id="src-list" class="col gap-12"></div>
      </div>`;

    const listEl = root.querySelector('#src-list');
    const qInput = root.querySelector('#src-q');

    function renderList() {
      const q = query.trim().toLowerCase();
      const items = store.sources.filter((s) => {
        if (language !== 'all' && !(s.languages || []).includes(language)) return false;
        if (category !== 'all' && s.category !== category) return false;
        const st = entries[s.id]?.status || 'unchecked';
        if (stateFilter !== 'all' && st !== stateFilter) return false;
        if (!q) return true;
        return [s.title, s.docType, s.url, s.license, s.version, s.id].some((v) => String(v || '').toLowerCase().includes(q));
      });
      if (!items.length) {
        listEl.innerHTML = `<div class="empty">${icon('search', 28)}<div class="empty-title">${esc(L(bi('Источники не найдены', 'Джерела не знайдено')))}</div><div class="empty-text">${esc(L(bi('Измените фильтры или поисковый запрос.', 'Змініть фільтри або пошуковий запит.')))}</div></div>`;
        return;
      }
      listEl.innerHTML = items.map((s) => {
        const e = entries[s.id] || { status: 'unchecked' };
        const st = e.status || 'unchecked';
        return `<article class="source-card card pad-sm">
          <div class="row between top gap-12">
            <div class="grow">
              <div class="row wrap gap-8 mb-8">
                ${statusBadge(st)}
                ${(s.languages || []).map((l) => chip(langLabel(l), 'outline')).join('')}
                ${chip(L(CATEGORY_LABELS[s.category] || bi(s.category, s.category)), 'accent')}
                ${s.onlineOnly ? chip(L(bi('только онлайн', 'лише онлайн')), 'warn') : ''}
                ${s.priority === 1 ? chip(L(bi('приоритетный', 'пріоритетне')), 'info') : ''}
              </div>
              <div class="source-title selectable">${esc(s.title)}</div>
              <div class="muted small mb-8 selectable">${esc(s.docType || '')}</div>
              <div class="source-url mono small selectable">${esc(s.url)}</div>
              <div class="source-meta small muted">
                ${s.version ? `<span><b>${esc(L(bi('Версия:', 'Версія:')))}</b> ${esc(s.version)}</span>` : ''}
                ${s.license ? `<span><b>${esc(L(bi('Лицензия:', 'Ліцензія:')))}</b> ${esc(s.license)}</span>` : ''}
                ${e.httpStatus ? `<span><b>HTTP:</b> ${esc(String(e.httpStatus))}</span>` : ''}
                ${e.checkedAt ? `<span><b>${esc(L(bi('проверено:', 'перевірено:')))}</b> ${esc(fmtDate(e.checkedAt))}</span>` : ''}
                ${e.error ? `<span class="bad-text"><b>${esc(L(bi('ошибка:', 'помилка:')))}</b> ${esc(e.error)}</span>` : ''}
                <span><b>ID:</b> ${esc(s.id)}</span>
              </div>
            </div>
            <button class="btn sm" data-open-url="${esc(s.url)}">${icon('external', 14)}${esc(L(bi('Открыть', 'Відкрити')))}</button>
          </div>
        </article>`;
      }).join('');
      listEl.querySelectorAll('[data-open-url]').forEach((btn) => btn.addEventListener('click', () => {
        api.system.openExternal(btn.dataset.openUrl).catch(() => {});
      }));
    }

    qInput.addEventListener('input', () => { query = qInput.value; renderList(); });
    root.querySelector('#src-lang').addEventListener('change', (e) => { language = e.target.value; renderList(); });
    root.querySelector('#src-cat').addEventListener('change', (e) => { category = e.target.value; renderList(); });
    root.querySelector('#src-status').addEventListener('change', (e) => { stateFilter = e.target.value; renderList(); });
    renderList();
  },
};
