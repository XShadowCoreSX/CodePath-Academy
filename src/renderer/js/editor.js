// Собственный редактор кода: textarea + подсвеченный слой, номера строк,
// автодополнение, автозакрытие скобок, проверка парности скобок, Tab/Shift+Tab,
// Ctrl+Enter (запуск) и Ctrl+S (сохранение).

import { esc, icon, bi } from './ui.js';
import { L } from './store.js';
import { highlight, normalizeLang } from './markdown.js';

const KEYWORDS_BY_LANG = {
  javascript: 'const let var function return if else for while do switch case break continue class extends new this super import export from default async await try catch finally throw typeof instanceof in of null undefined true false static get set yield delete void console Math JSON Array Object String Number Boolean Promise Map Set Date require module process',
  python: 'def class return if elif else for while in not and or is None True False import from as with try except finally raise lambda pass break continue global nonlocal yield assert del async await match case print input len range enumerate zip map filter sum min max sorted list dict set tuple str int float bool open abs round isinstance',
  csharp: 'using namespace class struct record interface enum public private protected internal static readonly const void int long double float decimal bool char string var new return if else for foreach while do switch case break continue default try catch finally throw async await override virtual abstract sealed partial event get set value this base null true false is as out ref params in nameof typeof lock yield Console Math Convert List Dictionary HashSet Queue Stack Task',
  cpp: 'int long double float bool char void auto const constexpr static struct class public private protected virtual override final return if else for while do switch case break continue default new delete this nullptr true false namespace using template typename vector string cout cin endl std include define ifdef endif sizeof unsigned signed enum union friend mutable explicit operator throw try catch map set unordered_map shared_ptr unique_ptr move swap sort',
  java: 'public private protected class interface enum extends implements static final abstract void int long double float boolean char var new return if else for while do switch case break continue default try catch finally throw throws import package this super null true false instanceof synchronized volatile transient native record sealed permits yield String System Math List ArrayList Map HashMap Set Scanner',
  gdscript: 'extends class_name func var const signal export onready if elif else for while match return pass break continue and or not in is null true false self preload load await yield static enum print Input OS Vector2 Vector3 Node SceneTree',
};

const CLOSERS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
const PAIRS = { ')': '(', ']': '[', '}': '{' };
const INDENT = { javascript: 2, python: 4, csharp: 4, cpp: 4, java: 4, gdscript: 4 };

/** Проверка парности скобок вне строк и комментариев. Возвращает {ok, code, ch, line, message}. */
export function checkBrackets(code, language) {
  const lang = normalizeLang(language);
  const stack = [];
  let line = 1;
  let inLineComment = false;
  let inBlockComment = false;
  let quote = null;
  let triple = false;
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const next = code[i + 1];
    if (ch === '\n') { line += 1; inLineComment = false; if (quote && !triple) quote = null; continue; }
    if (inLineComment) continue;
    if (inBlockComment) { if (ch === '*' && next === '/') { inBlockComment = false; i += 1; } continue; }
    if (quote) {
      if (ch === '\\') { i += 1; continue; }
      if (triple) { if (code.startsWith(quote.repeat(3), i)) { quote = null; triple = false; i += 2; } continue; }
      if (ch === quote) quote = null;
      continue;
    }
    const hashComments = lang === 'python' || lang === 'gdscript';
    if (hashComments && ch === '#') { inLineComment = true; continue; }
    if (!hashComments && ch === '/' && next === '/') { inLineComment = true; i += 1; continue; }
    if (!hashComments && ch === '/' && next === '*') { inBlockComment = true; i += 1; continue; }
    if (ch === '"' || ch === "'" || (ch === '`' && lang === 'javascript')) {
      if (lang === 'python' && code.startsWith(ch.repeat(3), i)) { quote = ch; triple = true; i += 2; continue; }
      quote = ch; continue;
    }
    if (lang === 'gdscript' && ch === '"' && code.startsWith('"""', i)) { quote = '"'; triple = true; i += 2; continue; }
    if (ch === '(' || ch === '[' || ch === '{') stack.push({ ch, line });
    else if (ch === ')' || ch === ']' || ch === '}') {
      const top = stack.pop();
      if (!top || top.ch !== PAIRS[ch]) return { ok: false, line, code: 'unexpected', ch, message: `лишняя «${ch}»` };
    }
  }
  if (stack.length) { const top = stack[stack.length - 1]; return { ok: false, line: top.line, code: 'unclosed', ch: top.ch, message: `не закрыта «${top.ch}»` }; }
  return { ok: true, line: 0, code: 'ok', ch: '', message: '' };
}

export class CodeEditor {
  constructor(host, options = {}) {
    this.host = host;
    this.language = normalizeLang(options.language || 'python');
    this.value = String(options.value ?? '');
    this.onChange = options.onChange || (() => {});
    this.onRun = options.onRun || null;
    this.onSave = options.onSave || null;
    this.readOnly = Boolean(options.readOnly);
    this.indent = options.indent ?? INDENT[this.language] ?? 4;
    this.fontSize = Number(options.fontSize) || 15;
    this.label = options.label || '';
    this.destroyed = false;
    this.acIndex = -1;
    this.acItems = [];
    this.build();
    this.bind();
    this.refresh();
  }

  setLabel(label) { this.label = label; this.syncStatus(); }

  build() {
    this.host.innerHTML = '';
    this.host.classList.add('code-editor');
    this.host.innerHTML = `
      <div class="ce-top">
        <div class="ce-dots"><span></span><span></span><span></span></div>
        <div class="ce-lang">${esc(this.label || this.language)}</div>
        <div class="ce-top-actions"></div>
      </div>
      <div class="ce-body" style="--ce-font:${this.fontSize}px">
        <div class="ce-gutter" aria-hidden="true"></div>
        <pre class="ce-highlight" aria-hidden="true"><code></code></pre>
        <textarea class="ce-input" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" wrap="off" aria-label="Code editor"></textarea>
        <div class="ce-autocomplete" hidden></div>
      </div>
      <div class="ce-status">
        <span class="ce-brackets"></span>
        <span class="ce-spacer"></span>
        <span class="ce-cursor"></span>
        <span class="ce-hint">Ctrl+Enter · Ctrl+S</span>
      </div>`;
    this.topActions = this.host.querySelector('.ce-top-actions');
    this.body = this.host.querySelector('.ce-body');
    this.gutter = this.host.querySelector('.ce-gutter');
    this.pre = this.host.querySelector('.ce-highlight');
    this.code = this.pre.querySelector('code');
    this.input = this.host.querySelector('.ce-input');
    this.auto = this.host.querySelector('.ce-autocomplete');
    this.statusBrackets = this.host.querySelector('.ce-brackets');
    this.statusCursor = this.host.querySelector('.ce-cursor');
    this.input.readOnly = this.readOnly;
    this.input.value = this.value;
    this.input.style.fontSize = `${this.fontSize}px`;
    this.pre.style.fontSize = `${this.fontSize}px`;
    this.body.style.setProperty('--ce-lh', `${Math.round(this.fontSize * 1.6)}px`);
    this.measure = document.createElement('canvas').getContext('2d');
  }

  /** Добавить кнопки в правую часть верхней панели редактора. */
  addAction({ iconName, label, title, onClick, tone = '', id = '' }) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ce-action ${tone}`;
    if (id) btn.dataset.editorAction = id;
    btn.title = title || label || '';
    btn.innerHTML = `${iconName ? icon(iconName, 15) : ''}<span>${esc(label || '')}</span>`;
    btn.addEventListener('click', (e) => { e.preventDefault(); onClick(e, this); });
    this.topActions.appendChild(btn);
    return btn;
  }

  setActions(html) { this.topActions.innerHTML = html; }

  bind() {
    const input = this.input;
    input.addEventListener('input', () => {
      this.value = input.value;
      this.refresh();
      this.onChange(this.value);
      this.updateAutocomplete(true);
    });
    input.addEventListener('scroll', () => this.syncScroll());
    input.addEventListener('keydown', (e) => this.onKeyDown(e));
    input.addEventListener('click', () => { this.hideAutocomplete(); this.syncCursor(); });
    input.addEventListener('keyup', (e) => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) { this.syncCursor(); this.updateAutocomplete(false); } });
    input.addEventListener('blur', () => setTimeout(() => this.hideAutocomplete(), 120));
  }

  syncScroll() {
    this.pre.scrollTop = this.input.scrollTop;
    this.pre.scrollLeft = this.input.scrollLeft;
    this.gutter.scrollTop = this.input.scrollTop;
  }

  refresh() {
    if (this.destroyed) return;
    const src = this.input.value;
    // В <pre> добавляем перевод строки, чтобы последняя пустая строка не схлопывалась.
    this.code.innerHTML = `${highlight(src, this.language)}\n`;
    const lines = src.split('\n').length;
    this.gutter.innerHTML = Array.from({ length: Math.max(lines, 1) }, (_, i) => `<span>${i + 1}</span>`).join('');
    this.syncScroll();
    this.syncStatus();
  }

  syncStatus() {
    const check = checkBrackets(this.input.value, this.language);
    this.statusBrackets.className = `ce-brackets ${check.ok ? 'ok' : 'bad'}`;
    let bracketsText;
    if (check.ok) bracketsText = L(bi('скобки сбалансированы', 'дужки збалансовані'));
    else if (check.code === 'unclosed') bracketsText = L(bi(`строка ${check.line}: не закрыта «${check.ch}»`, `рядок ${check.line}: не закрита «${check.ch}»`));
    else bracketsText = L(bi(`строка ${check.line}: лишняя «${check.ch}»`, `рядок ${check.line}: зайва «${check.ch}»`));
    this.statusBrackets.innerHTML = check.ok
      ? `${icon('check', 13)}<span>${esc(bracketsText)}</span>`
      : `${icon('alert', 13)}<span>${esc(bracketsText)}</span>`;
    if (this.label || this.language) {
      const langEl = this.host.querySelector('.ce-lang');
      if (langEl) langEl.textContent = this.label || this.language;
    }
    this.syncCursor();
  }

  syncCursor() {
    const pos = this.input.selectionStart || 0;
    const before = this.input.value.slice(0, pos);
    const lines = before.split('\n');
    this.statusCursor.textContent = `Ln ${lines.length}, Col ${lines[lines.length - 1].length + 1}`;
  }

  // ─────────────────────────── Клавиши ───────────────────────────
  onKeyDown(e) {
    const input = this.input;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (this.onRun) this.onRun(this);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (this.onSave) this.onSave(this);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // Навигация по подсказкам автодополнения
    if (!this.auto.hidden) {
      if (e.key === 'ArrowDown') { e.preventDefault(); this.moveAutocomplete(1); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); this.moveAutocomplete(-1); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); this.acceptAutocomplete(); return; }
      if (e.key === 'Escape') { e.preventDefault(); this.hideAutocomplete(); return; }
    }
    if (this.readOnly && !['Tab'].includes(e.key)) return;

    if (e.key === 'Tab') {
      e.preventDefault();
      const start = input.selectionStart; const end = input.selectionEnd;
      const pad = ' '.repeat(this.indent);
      if (e.shiftKey) {
        // Убрать отступ у текущей строки
        const lineStart = input.value.lastIndexOf('\n', start - 1) + 1;
        const lineText = input.value.slice(lineStart, end);
        const removed = lineText.replace(new RegExp(`^ {1,${this.indent}}`), '');
        const delta = lineText.length - removed.length;
        if (delta > 0) {
          input.setRangeText(removed, lineStart, end, 'end');
          const newPos = Math.max(lineStart, start - delta);
          input.selectionStart = input.selectionEnd = newPos;
          this.afterManualEdit();
        }
      } else if (start === end) {
        input.setRangeText(pad, start, end, 'end');
        this.afterManualEdit();
      } else {
        const lineStart = input.value.lastIndexOf('\n', start - 1) + 1;
        const block = input.value.slice(lineStart, end);
        const shifted = block.replace(/^/gm, pad).replace(new RegExp(`^${pad}`), '');
        input.setRangeText(shifted, lineStart, end, 'end');
        input.selectionStart = lineStart + pad.length;
        input.selectionEnd = lineStart + shifted.length;
        this.afterManualEdit();
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const start = input.selectionStart; const end = input.selectionEnd;
      const value = input.value;
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const line = value.slice(lineStart, start);
      const leading = (line.match(/^[ \t]*/) || [''])[0];
      const prevChar = value[start - 1];
      const nextChar = value[end];
      const increase = lang => /[{\[(]$/.test(line.trimEnd()) || (lang === 'python' && /:\s*$/.test(line)) || (line.trimEnd().endsWith('=>'));
      const extra = increase(this.language) ? ' '.repeat(this.indent) : '';
      const closing = (prevChar === '{' && nextChar === '}') || (prevChar === '[' && nextChar === ']') || (prevChar === '(' && nextChar === ')');
      let insert = `\n${leading}${extra}`;
      if (closing) {
        insert += `\n${leading}`;
        input.setRangeText(insert, start, end, 'end');
        const pos = start + 1 + leading.length + extra.length;
        input.selectionStart = input.selectionEnd = pos;
      } else {
        input.setRangeText(insert, start, end, 'end');
      }
      this.afterManualEdit();
      this.hideAutocomplete();
      return;
    }

    // Автозакрытие парных символов
    if (CLOSERS[e.key]) {
      const start = input.selectionStart; const end = input.selectionEnd;
      const value = input.value;
      const nextChar = value[end];
      const prevChar = value[start - 1];
      const isQuote = e.key === '"' || e.key === "'" || e.key === '`';
      if (isQuote && e.key !== '`') {
        // Не дублируем кавычку, если следующая — она же, и не закрываем внутри слова
        if (nextChar === e.key) { e.preventDefault(); input.selectionStart = input.selectionEnd = start + 1; this.afterManualEdit(); return; }
        if (prevChar === '\\' || (prevChar && /[\w]/.test(prevChar))) return;
      }
      if (start !== end) {
        e.preventDefault();
        const selected = value.slice(start, end);
        input.setRangeText(`${e.key}${selected}${CLOSERS[e.key]}`, start, end, 'end');
        input.selectionStart = start + 1; input.selectionEnd = end + 1;
        this.afterManualEdit();
        return;
      }
      if (isQuote && nextChar && /[\w"']/.test(nextChar)) return;
      e.preventDefault();
      input.setRangeText(`${e.key}${CLOSERS[e.key]}`, start, end, 'end');
      input.selectionStart = input.selectionEnd = start + 1;
      this.afterManualEdit();
      return;
    }
    if (PAIRS[e.key]) {
      const start = input.selectionStart;
      if (input.selectionStart === input.selectionEnd && input.value[start] === e.key) {
        e.preventDefault();
        input.selectionStart = input.selectionEnd = start + 1;
        this.afterManualEdit();
      }
      return;
    }
    if (e.key === 'Backspace') {
      const start = input.selectionStart;
      if (start === input.selectionEnd && start > 0) {
        const prev = input.value[start - 1]; const next = input.value[start];
        if (CLOSERS[prev] && CLOSERS[prev] === next) {
          e.preventDefault();
          input.setRangeText('', start - 1, start + 1, 'end');
          this.afterManualEdit();
        }
      }
    }
  }

  afterManualEdit() {
    this.value = this.input.value;
    this.refresh();
    this.onChange(this.value);
  }

  // ─────────────────────────── Автодополнение ───────────────────────────
  updateAutocomplete(typed) {
    if (this.readOnly) return;
    const pos = this.input.selectionStart;
    if (pos !== this.input.selectionEnd) { this.hideAutocomplete(); return; }
    const before = this.input.value.slice(0, pos);
    const m = before.match(/[A-Za-z_$][\w$]*$/);
    if (!m) { this.hideAutocomplete(); return; }
    const prefix = m[0];
    const lower = prefix.toLowerCase();
    const words = (KEYWORDS_BY_LANG[this.language] || '').split(' ');
    const pool = new Set(words);
    const identRe = /[A-Za-z_$][\w$]{2,}/g;
    let im;
    while ((im = identRe.exec(this.input.value))) { if (im[0].length >= 3) pool.add(im[0]); }
    const items = [...pool]
      .filter((w) => w !== prefix && w.toLowerCase().startsWith(lower))
      .sort((a, b) => (a.toLowerCase().startsWith(lower) ? 0 : 1) - (b.toLowerCase().startsWith(lower) ? 0 : 1) || a.length - b.length || a.localeCompare(b))
      .slice(0, 8);
    if (!items.length) { this.hideAutocomplete(); return; }
    this.acItems = items;
    this.acIndex = 0;
    this.acPrefix = prefix;
    this.auto.hidden = false;
    this.auto.innerHTML = items.map((w, i) => `<div class="ce-ac-item ${i === 0 ? 'active' : ''}" data-ac="${i}"><span>${esc(w)}</span></div>`).join('');
    this.auto.querySelectorAll('[data-ac]').forEach((node) => {
      node.addEventListener('mousedown', (e) => { e.preventDefault(); this.acIndex = Number(node.dataset.ac); this.acceptAutocomplete(); });
    });
    // Позиция: строка и колонка курсора
    const lineIndex = before.split('\n').length - 1;
    const col = pos - (before.lastIndexOf('\n') + 1);
    const cs = getComputedStyle(this.input);
    this.measure.font = `${cs.fontSize} ${cs.fontFamily}`;
    const chW = this.measure.measureText('M').width || this.fontSize * 0.6;
    const lh = parseFloat(cs.lineHeight) || Math.round(this.fontSize * 1.6);
    const gutterW = 58;
    const top = (lineIndex + 1) * lh + 10 - this.input.scrollTop;
    const left = Math.min(Math.max(8, gutterW + col * chW + 14 - this.input.scrollLeft), this.body.clientWidth - 200);
    this.auto.style.top = `${Math.max(4, Math.min(top, this.body.clientHeight - 30))}px`;
    this.auto.style.left = `${Math.max(4, left)}px`;
  }

  moveAutocomplete(delta) {
    if (!this.acItems.length) return;
    this.acIndex = (this.acIndex + delta + this.acItems.length) % this.acItems.length;
    this.auto.querySelectorAll('.ce-ac-item').forEach((n, i) => n.classList.toggle('active', i === this.acIndex));
  }

  acceptAutocomplete() {
    if (this.auto.hidden || this.acIndex < 0 || !this.acItems[this.acIndex]) return;
    const input = this.input;
    const word = this.acItems[this.acIndex];
    const start = input.selectionStart - this.acPrefix.length;
    input.setRangeText(word, start, input.selectionEnd, 'end');
    input.selectionStart = input.selectionEnd = start + word.length;
    this.hideAutocomplete();
    this.afterManualEdit();
  }

  hideAutocomplete() {
    this.auto.hidden = true;
    this.acItems = [];
    this.acIndex = -1;
  }

  // ─────────────────────────── Публичный API ───────────────────────────
  getValue() { return this.input.value; }

  setValue(value, { silent = true, keepCursor = false } = {}) {
    const pos = keepCursor ? this.input.selectionStart : null;
    this.input.value = String(value ?? '');
    this.value = this.input.value;
    if (pos !== null) this.input.selectionStart = this.input.selectionEnd = Math.min(pos, this.value.length);
    this.refresh();
    if (!silent) this.onChange(this.value);
  }

  setLanguage(language) {
    this.language = normalizeLang(language || 'python');
    this.indent = INDENT[this.language] ?? 4;
    this.refresh();
  }

  focus() { try { this.input.focus(); } catch { /* ignore */ } }

  destroy() { this.destroyed = true; }
}
