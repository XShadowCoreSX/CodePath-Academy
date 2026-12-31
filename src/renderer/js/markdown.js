// Безопасный рендер Markdown и подсветка синтаксиса для примеров кода.
// Весь пользовательский и учебный текст экранируется; HTML из контента не исполняется.

import { esc, icon } from './ui.js';

// ─────────────────────────── Подсветка синтаксиса ───────────────────────────

const KEYWORDS = {
  javascript: 'const let var function return if else for while do switch case break continue class extends new this super import export from default async await try catch finally throw typeof instanceof in of null undefined true false static get set yield delete void',
  python: 'def class return if elif else for while in not and or is None True False import from as with try except finally raise lambda pass break continue global nonlocal yield assert del async await match case',
  csharp: 'using namespace class struct record interface enum public private protected internal static readonly const void int long double float decimal bool char string var new return if else for foreach while do switch case break continue default try catch finally throw async await override virtual abstract sealed partial event get set value this base null true false is as out ref params in nameof typeof lock yield',
  cpp: 'int long double float bool char void auto const constexpr static struct class public private protected virtual override final return if else for while do switch case break continue default new delete this nullptr true false namespace using template typename vector string cout cin endl std include define ifdef endif ifndef sizeof unsigned signed enum union friend mutable explicit operator throw try catch',
  java: 'public private protected class interface enum extends implements static final abstract void int long double float boolean char var new return if else for while do switch case break continue default try catch finally throw throws import package this super null true false instanceof synchronized volatile transient native record sealed permits yield',
  gdscript: 'extends class_name func var const signal export onready if elif else for while match return pass break continue and or not in is null true false self preload load await yield static enum class',
};

const KEYWORD_SETS = Object.fromEntries(Object.entries(KEYWORDS).map(([k, v]) => [k, new Set(v.split(' '))]));

export function normalizeLang(lang) {
  const l = String(lang || '').toLowerCase();
  if (['cs', 'c#', 'csharp', 'dotnet'].includes(l)) return 'csharp';
  if (['c++', 'cpp', 'cxx'].includes(l)) return 'cpp';
  if (l === 'java') return 'java';
  if (['js', 'javascript', 'node', 'mjs'].includes(l)) return 'javascript';
  if (['py', 'python', 'python3'].includes(l)) return 'python';
  if (['gd', 'gdscript', 'godot'].includes(l)) return 'gdscript';
  return l;
}

function commentPattern(lang) {
  if (lang === 'python' || lang === 'gdscript') return '#[^\\n]*';
  if (lang === 'csharp' || lang === 'cpp' || lang === 'java' || lang === 'javascript') return '//[^\\n]*|/\\*[\\s\\S]*?\\*/';
  return null;
}

function stringPattern(lang) {
  if (lang === 'python') return '"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'';
  if (lang === 'javascript') return '`(?:\\\\.|[^`\\\\])*`|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'';
  if (lang === 'gdscript') return '"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'';
  return '"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|\'(?:\\\\.|[^\'\\\\])?\'';
}

export function highlight(code, lang) {
  const l = normalizeLang(lang);
  const text = String(code ?? '');
  const kw = KEYWORD_SETS[l];
  if (!kw) return esc(text);
  const parts = [];
  const com = commentPattern(l);
  if (com) parts.push(`(?<com>${com})`);
  parts.push(`(?<str>${stringPattern(l)})`);
  if (l === 'cpp') parts.push('(?<pre>^\\s*#[a-z]+[^\\n]*)');
  if (l === 'csharp' || l === 'java') parts.push('(?<ann>@[A-Za-z_]\\w*)');
  parts.push('(?<num>\\b(?:0[xX][0-9a-fA-F]+|0[bB][01]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?[fFlLdDmMuU]*?)\\b)');
  parts.push('(?<word>[A-Za-z_$][\\w$]*)');
  const re = new RegExp(parts.join('|'), 'gm');
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out += esc(text.slice(last, m.index));
    const g = m.groups || {};
    const token = m[0];
    if (g.com) out += `<span class="tok-com">${esc(token)}</span>`;
    else if (g.str) out += `<span class="tok-str">${esc(token)}</span>`;
    else if (g.pre) out += `<span class="tok-pre">${esc(token)}</span>`;
    else if (g.ann) out += `<span class="tok-ann">${esc(token)}</span>`;
    else if (g.num) out += `<span class="tok-num">${esc(token)}</span>`;
    else if (g.word) {
      const after = text.slice(re.lastIndex, re.lastIndex + 12);
      if (kw.has(token)) out += `<span class="tok-kw">${esc(token)}</span>`;
      else if (/^[A-Z][A-Za-z0-9_]*$/.test(token) && token.length > 1) out += `<span class="tok-type">${esc(token)}</span>`;
      else if (/^\s*\(/.test(after)) out += `<span class="tok-fn">${esc(token)}</span>`;
      else out += esc(token);
    }
    last = re.lastIndex;
    if (m[0].length === 0) re.lastIndex += 1;
  }
  if (last < text.length) out += esc(text.slice(last));
  return out;
}

// ─────────────────────────── Markdown ───────────────────────────

function inline(raw) {
  const codes = [];
  let s = String(raw ?? '');
  // Инлайн-код прячем в плейсхолдеры, чтобы не форматировать его содержимое.
  s = s.replace(/`([^`\n]+)`/g, (_m, code) => {
    codes.push(`<code class="md-code">${esc(code)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = esc(s);
  // Ссылки: [текст](https://…)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => `<a href="#" class="md-link" data-external="${esc(url)}">${label}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_m, i) => codes[Number(i)] || '');
  return s;
}

let copyLabel = 'Копировать';

/** Локализованная подпись кнопки копирования для блоков кода. */
export function setCopyLabel(label) {
  if (typeof label === 'string' && label.trim()) copyLabel = label;
}

export function codeBlock(code, lang = 'text', label = null) {
  const clean = String(code ?? '').replace(/\n$/, '');
  const text = label || copyLabel;
  return `<div class="code-block"><div class="code-head"><span class="code-lang">${esc(lang || 'code')}</span><button class="code-copy" type="button" data-copy-code title="${esc(text)}">${icon('copy', 14)}<span>${esc(text)}</span></button></div><pre class="code-pre"><code>${highlight(clean, lang)}</code></pre></div>`;
}

/**
 * Рендер Markdown в HTML. Поддерживает: заголовки ##/###, абзацы, списки,
 * цитаты, горизонтальные линии, блоки кода ```lang, инлайн-код, **жирный**, *курсив*, ссылки.
 */
export function renderMarkdown(md) {
  const lines = String(md ?? '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let para = [];
  const flushPara = () => {
    if (!para.length) return;
    out.push(`<p>${inline(para.join(' '))}</p>`);
    para = [];
  };
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^\s*```\s*([\w+#.-]*)\s*$/);
    if (fence) {
      flushPara();
      const lang = fence[1] || 'text';
      const buf = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) { buf.push(lines[i]); i += 1; }
      i += 1;
      out.push(codeBlock(buf.join('\n'), lang));
      continue;
    }
    const heading = line.match(/^(#{2,4})\s+(.*)$/);
    if (heading) {
      flushPara();
      const level = Math.min(4, heading[1].length);
      out.push(`<h${level} class="md-h md-h${level}">${inline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^\s*---+\s*$/.test(line)) { flushPara(); out.push('<hr class="md-hr">'); i += 1; continue; }
    const quote = line.match(/^\s*>\s?(.*)$/);
    if (quote) {
      flushPara();
      const buf = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^\s*>\s?/, '')); i += 1; }
      out.push(`<blockquote class="md-quote">${inline(buf.join(' '))}</blockquote>`);
      continue;
    }
    const listItem = line.match(/^\s*(?:[-*+]|\d+[.)])\s+(.*)$/);
    if (listItem) {
      flushPara();
      const ordered = /^\s*\d+[.)]/.test(line);
      const items = [];
      while (i < lines.length && /^\s*(?:[-*+]|\d+[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*(?:[-*+]|\d+[.)])\s+/, ''));
        i += 1;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag} class="md-list">${items.map((it) => `<li>${inline(it)}</li>`).join('')}</${tag}>`);
      continue;
    }
    if (!line.trim()) { flushPara(); i += 1; continue; }
    para.push(line.trim());
    i += 1;
  }
  flushPara();
  return out.join('\n');
}

/** Короткий текст без Markdown-разметки (для карточек и подсказок). */
export function stripMarkdown(md) {
  return String(md ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[`*_>#]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
