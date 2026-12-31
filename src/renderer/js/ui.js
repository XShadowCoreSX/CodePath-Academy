// Общие UI-помощники рендерера: экранирование, иконки, форматирование,
// тосты и модальные окна. Не зависят от состояния приложения.

export const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V5.5"/><path d="M8 7.5h8M8 11h5"/>',
  terminal: '<path d="m5 7 5 5-5 5"/><path d="M12 17h7"/>',
  code: '<path d="m8 6-6 6 6 6"/><path d="m16 6 6 6-6 6"/><path d="m13.5 4-3 16"/>',
  quiz: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="m8 9 2 2 4-4"/><path d="M8 15h8M8 18h5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  bookmark: '<path d="M6.5 3h11a1 1 0 0 1 1 1v17l-6.5-4-6.5 4V4a1 1 0 0 1 1-1z"/>',
  abc: '<path d="M3 19 7.5 6 12 19"/><path d="M4.8 15h5.4"/><path d="M16 10.5c3-1.5 5 0 5 3.5s-2 5-5 3.5z"/><path d="M16 10.5V19"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  gamepad: '<path d="M6 12h4M8 10v4"/><circle cx="16" cy="11" r=".8"/><circle cx="18.5" cy="13.5" r=".8"/><path d="M7 7h10a5 5 0 0 1 4.8 6.3l-.8 3.3a2.6 2.6 0 0 1-4.5 1L15 16H9l-1.5 1.6a2.6 2.6 0 0 1-4.5-1l-.8-3.3A5 5 0 0 1 7 7z"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.4 1.5A4 4 0 0 1 17.5 18z"/><path d="M12 12v6M9.5 15.5 12 18l2.5-2.5"/>',
  tools: '<path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-3-3 8-8z" transform="translate(-1 -1) scale(.92)"/><path d="M14.5 6.5a4 4 0 0 0-5.2 5.2L3 18l3 3 6.3-6.3a4 4 0 0 0 5.2-5.2l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h7V3M8 21v-7h8v7"/>',
  reset: '<path d="M4 4v6h6"/><path d="M5 15a8 8 0 1 0 2-8.5L4 10"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4 20h16"/>',
  upload: '<path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M4 20h16"/>',
  flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 1.5.7 2.5 1.5 3C11 9 11 6 12 3z"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9.5 18h5v3h-5z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/><path d="m3 17 9 5 9-5" opacity=".5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  flag: '<path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5"/>',
  lightbulb: '<path d="M9 18h6M10 21h4"/><path d="M8.5 15a6 6 0 1 1 7 0c-.8.7-1 1.5-1 2h-5c0-.5-.2-1.3-1-2z"/>',
  alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 9v5M12 17h.01"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M7 14h10"/>',
  rocket: '<path d="M14 4c3.5-1 6-1 6-1s0 2.5-1 6l-6.5 6.5-4-4z"/><circle cx="15" cy="9" r="1.4"/><path d="M8.5 11.5 5 12l-1.5 4 4-1.5 1.5-3M12.5 15.5 12 19l-4 1.5 1.5-4 3-1.5"/><path d="M5.5 18.5 4 20"/>',
  file: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/><path d="M8.5 12.5h7M8.5 16.5h7"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5 7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.2"/>',
};

export function icon(name, size = 18, cls = '') {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const bi = (ru, uk) => ({ ru, uk });

// ─────────────────────────── Тосты ───────────────────────────
export function toast({ title = '', message = '', type = 'info', iconName = null, timeout = 4200 }) {
  const host = qs('#toasts');
  if (!host) return;
  const node = document.createElement('div');
  node.className = `toast toast-${type}`;
  const ic = iconName || (type === 'success' ? 'check' : type === 'error' ? 'alert' : type === 'award' ? 'trophy' : 'info');
  node.innerHTML = `<span class="toast-icon">${icon(ic, 18)}</span><div class="toast-body">${title ? `<div class="toast-title">${esc(title)}</div>` : ''}${message ? `<div class="toast-msg">${esc(message)}</div>` : ''}</div><button class="toast-close" aria-label="close">${icon('x', 14)}</button>`;
  const remove = () => { node.classList.add('toast-out'); setTimeout(() => node.remove(), 180); };
  node.querySelector('.toast-close').addEventListener('click', remove);
  host.appendChild(node);
  if (timeout > 0) setTimeout(remove, timeout);
}

// ─────────────────────────── Модальные окна ───────────────────────────
let modalCloser = null;

export function openModal(html, { onMount = null, className = '' } = {}) {
  closeModal();
  const host = document.createElement('div');
  host.className = 'modal-backdrop';
  host.innerHTML = `<div class="modal ${className}" role="dialog" aria-modal="true"><div class="modal-body">${html}</div></div>`;
  const onKey = (e) => { if (e.key === 'Escape') closeModal(); };
  const onDown = (e) => { if (e.target === host) closeModal(); };
  host.addEventListener('mousedown', onDown);
  document.addEventListener('keydown', onKey);
  document.body.appendChild(host);
  modalCloser = () => {
    document.removeEventListener('keydown', onKey);
    host.remove();
    modalCloser = null;
  };
  if (onMount) onMount(host, closeModal);
  const focusable = host.querySelector('input, textarea, select, button.primary, button');
  if (focusable) setTimeout(() => { try { focusable.focus(); } catch { /* ignore */ } }, 30);
  return { el: host, close: closeModal };
}

export function closeModal() {
  if (modalCloser) modalCloser();
}

export function isModalOpen() { return Boolean(modalCloser); }

const OK_CANCEL = {
  ok: bi('OK', 'OK'), cancel: bi('Отмена', 'Скасувати'),
};

/** Диалог подтверждения. Возвращает Promise<boolean>. */
export function confirmDialog({ title, message, confirmText, cancelText, danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => { if (done) return; done = true; closeModal(); resolve(value); };
    openModal(`
      <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-modal-close>${icon('x')}</button></div>
      <p class="modal-text">${esc(message || '')}</p>
      <div class="modal-actions">
        <button class="btn" data-cancel>${esc(cancelText || '')}</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(confirmText || OK_CANCEL.ok[document.documentElement.lang] || 'OK')}</button>
      </div>`, {
      className: 'modal-sm',
      onMount: (host) => {
        host.querySelector('[data-ok]').addEventListener('click', () => finish(true));
        host.querySelector('[data-cancel]').addEventListener('click', () => finish(false));
        host.querySelector('[data-modal-close]').addEventListener('click', () => finish(false));
        host.addEventListener('mousedown', (e) => { if (e.target === host) finish(false); });
      },
    });
    // Если окно закрыли клавишей Escape или кликом по фону — считаем, что отменено.
    const observer = new MutationObserver(() => {
      if (!document.body.contains(document.querySelector('.modal-backdrop')) && !done) { done = true; observer.disconnect(); resolve(false); }
    });
    observer.observe(document.body, { childList: true });
  });
}

export function emptyState(iconName, title, text = '') {
  return `<div class="empty"><div class="empty-icon">${icon(iconName, 28)}</div><div class="empty-title">${esc(title)}</div>${text ? `<div class="empty-text">${esc(text)}</div>` : ''}</div>`;
}

export function progressBar(percent, { color = '', size = '' } = {}) {
  const p = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
  return `<div class="bar ${size}" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><span style="width:${p}%${color ? `;background:${esc(color)}` : ''}"></span></div>`;
}

export function ring(percent, { size = 64, stroke = 6, color = 'var(--accent)', label = '' } = {}) {
  const p = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - p / 100);
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--border)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${esc(color)}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>
    <span class="ring-label">${label || `${p}%`}</span></div>`;
}

export function chip(text, cls = '') {
  return `<span class="chip ${cls}">${esc(text)}</span>`;
}

/** Простая подсветка совпадений поисковой строки в тексте. */
export function markMatch(text, query) {
  const source = String(text ?? '');
  const q = String(query || '').trim();
  if (!q) return esc(source);
  const lower = source.toLowerCase();
  const ql = q.toLowerCase();
  let out = '';
  let i = 0;
  while (i < source.length) {
    const idx = lower.indexOf(ql, i);
    if (idx === -1) { out += esc(source.slice(i)); break; }
    out += esc(source.slice(i, idx)) + `<mark>${esc(source.slice(idx, idx + q.length))}</mark>`;
    i = idx + q.length;
  }
  return out;
}

export function debounce(fn, ms = 200) {
  let timer = null;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
}

export function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}
