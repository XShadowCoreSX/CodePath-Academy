// Справочник: шпаргалки по языкам, Git и игровым движкам.

import { esc, icon, bi, markMatch } from '../ui.js';
import { store, L, navigate } from '../store.js';

function sheetTitle(sheet) { return L(sheet.title); }

function itemText(item) {
  if (item.text && typeof item.text === 'object') return L(item.text);
  return String(item.text || '');
}
function itemTitle(item) {
  if (item.title && typeof item.title === 'object') return L(item.title);
  return String(item.title || '');
}

export default {
  title() { return L(bi('Справочник', 'Довідник')); },
  render(root, ctx) {
    let activeId = ctx.query.sheet && store.reference.some((s) => s.id === ctx.query.sheet) ? ctx.query.sheet : store.reference[0]?.id;
    let query = String(ctx.query.q || '');
    root.innerHTML = `
      <div class="page">
        <div class="page-head">
          <div>
            <h2>${esc(L(bi('Справочник', 'Довідник')))}</h2>
            <p>${esc(L(bi('Краткие шпаргалки по синтаксису, стандартной библиотеке, Git и движкам. Используйте поиск, чтобы быстро найти команду или конструкцию.', 'Короткі шпаргалки з синтаксису, стандартної бібліотеки, Git і рушіїв. Використовуйте пошук, щоб швидко знайти команду чи конструкцію.')))}</p>
          </div>
          <div class="search-input ref-search">${icon('search', 16)}<input class="input" id="ref-q" type="search" placeholder="${esc(L(bi('Поиск по выбранному листу…', 'Пошук у вибраному аркуші…')))}" value="${esc(query)}"></div>
        </div>
        <div class="ref-layout">
          <div class="ref-sheets" id="ref-sheets"></div>
          <div class="ref-content" id="ref-content"></div>
        </div>
      </div>`;

    const sheetsEl = root.querySelector('#ref-sheets');
    const contentEl = root.querySelector('#ref-content');
    const input = root.querySelector('#ref-q');

    function renderSheets() {
      sheetsEl.innerHTML = store.reference.map((sheet) => `
        <button class="ref-sheet ${sheet.id === activeId ? 'active' : ''}" data-sheet="${esc(sheet.id)}">
          <span class="ref-sheet-ic">${esc(sheet.icon || '•')}</span>
          <span class="grow"><span class="ref-sheet-title">${esc(sheetTitle(sheet))}</span><span class="ref-sheet-sub">${sheet.sections.length} ${esc(L(bi('раздела', 'розділи')))}</span></span>
          ${icon('chevronDown', 15)}
        </button>`).join('');
      sheetsEl.querySelectorAll('[data-sheet]').forEach((btn) => btn.addEventListener('click', () => {
        activeId = btn.dataset.sheet;
        renderSheets();
        renderContent();
      }));
    }

    function renderContent() {
      const sheet = store.reference.find((s) => s.id === activeId);
      if (!sheet) { contentEl.innerHTML = ''; return; }
      const q = query.trim().toLowerCase();
      const sections = sheet.sections.map((sec) => {
        const items = sec.items.filter((it) => !q || itemTitle(it).toLowerCase().includes(q) || itemText(it).toLowerCase().includes(q));
        return { sec, items };
      }).filter((x) => x.items.length);
      const total = sections.reduce((n, x) => n + x.items.length, 0);
      contentEl.innerHTML = `
        <div class="ref-head">
          <div class="row gap-12">
            <span class="ref-big-ic">${esc(sheet.icon || '•')}</span>
            <div><div class="ref-title">${esc(sheetTitle(sheet))}</div><div class="muted small">${esc(L(bi(`Найдено пунктов: ${total}`, `Знайдено пунктів: ${total}`)))}</div></div>
          </div>
        </div>
        ${sections.length ? sections.map(({ sec, items }) => `
          <section class="ref-section">
            <h3 class="ref-section-title">${esc(L(sec.title))}</h3>
            <div class="ref-items">
              ${items.map((it) => `<div class="ref-item"><div class="ref-item-title">${markMatch(itemTitle(it), query)}</div><div class="ref-item-text selectable">${markMatch(itemText(it), query)}</div></div>`).join('')}
            </div>
          </section>`).join('') : `<div class="empty">${icon('search', 28)}<div class="empty-title">${esc(L(bi('Ничего не найдено', 'Нічого не знайдено')))}</div><div class="empty-text">${esc(L(bi('Попробуйте изменить запрос или выбрать другой лист справочника.', 'Спробуйте змінити запит або вибрати інший аркуш довідника.')))}</div></div>`}
        <div class="ref-foot muted small">${esc(L(bi('Справочник — краткое напоминание. Подробные объяснения ищите в уроках и официальных источниках на странице «Источники».', 'Довідник — коротке нагадування. Детальні пояснення шукайте в уроках і офіційних джерелах на сторінці «Джерела».')))}</div>`;
    }

    input.addEventListener('input', () => { query = input.value; renderContent(); });
    renderSheets();
    renderContent();
  },
};
