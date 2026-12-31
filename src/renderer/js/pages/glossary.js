// Словарь терминов: поиск, фильтр по категориям, русский и украинский переводы.

import { esc, icon, bi, markMatch } from '../ui.js';
import { store, L } from '../store.js';

const CATEGORY_LABELS = {
  basics: bi('Основы', 'Основи'),
  data: bi('Данные и коллекции', 'Дані та колекції'),
  algorithms: bi('Алгоритмы', 'Алгоритми'),
  oop: bi('ООП', 'ООП'),
  errors: bi('Ошибки и отладка', 'Помилки та налагодження'),
  tools: bi('Инструменты и Git', 'Інструменти та Git'),
  runtime: bi('Среда выполнения', 'Середовище виконання'),
  web: bi('Web и сети', 'Web і мережі'),
  gamedev: bi('Игровая разработка', 'Розробка ігор'),
};

export default {
  title() { return L(bi('Словарь терминов', 'Словник термінів')); },
  render(root, ctx) {
    let query = String(ctx.query.q || '');
    let category = 'all';
    const categories = [...new Set(store.glossary.map((g) => g.category))];

    root.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div>
            <h2>${esc(L(bi('Словарь терминов', 'Словник термінів')))}</h2>
            <p>${esc(L(bi('Единый глоссарий по программированию и разработке игр: термин, категория и объяснение на русском и украинском языках. Термины также встречаются в блоке «Терминология» каждого урока.', 'Єдиний глосарій із програмування та розробки ігор: термін, категорія й пояснення українською та російською мовами. Терміни також трапляються в блоці «Термінологія» кожного уроку.')))}</p>
          </div>
          <div class="search-input gloss-search">${icon('search', 16)}<input class="input" id="gl-q" type="search" placeholder="${esc(L(bi('Найти термин…', 'Знайти термін…')))}" value="${esc(query)}"></div>
        </div>
        <div class="gloss-cats" id="gl-cats"></div>
        <div class="gloss-list" id="gl-list"></div>
      </div>`;

    const catsEl = root.querySelector('#gl-cats');
    const listEl = root.querySelector('#gl-list');
    const input = root.querySelector('#gl-q');
    let expanded = new Set();

    function renderCats() {
      catsEl.innerHTML = [`<button class="chip chip-btn ${category === 'all' ? 'accent' : ''}" data-cat="all">${esc(L(bi('Все', 'Усі')))} · ${store.glossary.length}</button>`]
        .concat(categories.map((c) => `<button class="chip chip-btn ${category === c ? 'accent' : ''}" data-cat="${esc(c)}">${esc(L(CATEGORY_LABELS[c] || bi(c, c)))}</button>`)).join('');
      catsEl.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { category = b.dataset.cat; renderCats(); renderList(); }));
    }

    function renderList() {
      const q = query.trim().toLowerCase();
      const terms = store.glossary.filter((g) => {
        if (category !== 'all' && g.category !== category) return false;
        if (!q) return true;
        return g.term.toLowerCase().includes(q) || L(g.definition).toLowerCase().includes(q) || (g.definition.ru || '').toLowerCase().includes(q);
      });
      if (!terms.length) {
        listEl.innerHTML = `<div class="empty">${icon('search', 28)}<div class="empty-title">${esc(L(bi('Термины не найдены', 'Терміни не знайдено')))}</div><div class="empty-text">${esc(L(bi('Измените запрос или выберите другую категорию.', 'Змініть запит або виберіть іншу категорію.')))}</div></div>`;
        return;
      }
      const sorted = terms.slice().sort((a, b) => a.term.localeCompare(b.term, store.locale === 'uk' ? 'uk' : 'ru'));
      listEl.innerHTML = sorted.map((g, i) => {
        const key = `${g.term}|${g.category}`;
        const open = expanded.has(key) || Boolean(q);
        const other = store.locale === 'ru' ? g.definition.uk : g.definition.ru;
        return `<article class="gloss-card ${open ? 'open' : ''}" data-key="${esc(key)}">
          <div class="row between gap-12">
            <div class="row gap-8"><span class="gloss-term">${markMatch(g.term, query)}</span><span class="chip">${esc(L(CATEGORY_LABELS[g.category] || bi(g.category, g.category)))}</span></div>
            <button class="icon-btn sm" data-toggle title="${esc(L(bi('Показать перевод', 'Показати переклад')))}">${icon('chevronDown', 15)}</button>
          </div>
          <p class="gloss-def">${markMatch(L(g.definition), query)}</p>
          ${open ? `<p class="gloss-def gloss-other"><span class="tiny muted bold">${esc(store.locale === 'ru' ? 'UK' : 'RU')}</span> ${esc(other)}</p>` : ''}
        </article>`;
      }).join('');
      listEl.querySelectorAll('.gloss-card').forEach((card) => {
        card.querySelector('[data-toggle]').addEventListener('click', () => {
          const key = card.dataset.key;
          if (expanded.has(key)) expanded.delete(key); else expanded.add(key);
          renderList();
        });
      });
    }

    input.addEventListener('input', () => { query = input.value; renderList(); });
    renderCats();
    renderList();
  },
};
