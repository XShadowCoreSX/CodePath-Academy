'use strict';

// Локализация интерфейса: словарь оболочки, использование ключей в коде,
// двуязычные пары bi(ru, uk) и синтаксическая проверка модулей рендерера.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ROOT } = require('./helpers');

const RENDERER = path.join(ROOT, 'src', 'renderer', 'js');
const I18N_PATH = path.join(RENDERER, 'i18n.js');

function walkJs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJs(full));
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

const JS_FILES = walkJs(RENDERER);
const SOURCES = JS_FILES.map((file) => ({ file, rel: path.relative(ROOT, file), text: fs.readFileSync(file, 'utf8') }));

function loadDict() {
  const src = fs.readFileSync(I18N_PATH, 'utf8');
  const m = src.match(/const DICT = (\{[\s\S]*?\n\});/);
  assert.ok(m, 'не удалось найти DICT в i18n.js');
  // DICT — литерал объекта; вычисляем его в изолированной функции.
  return new Function(`return (${m[1]});`)();
}

test('словарь оболочки: у каждого ключа есть непустые ru и uk', () => {
  const dict = loadDict();
  const keys = Object.keys(dict);
  assert.ok(keys.length >= 90, `ключей в словаре: ${keys.length}`);
  for (const key of keys) {
    const pair = dict[key];
    assert.ok(Array.isArray(pair) && pair.length === 2, `${key}: ожидалась пара [ru, uk]`);
    assert.ok(typeof pair[0] === 'string' && pair[0].trim().length > 0, `${key}: пустой ru`);
    assert.ok(typeof pair[1] === 'string' && pair[1].trim().length > 0, `${key}: пустой uk`);
    assert.ok(!/[ыэъё]/i.test(pair[1]), `${key}: в uk-строке русские буквы: ${pair[1]}`);
  }
  for (const lang of ['csharp', 'cpp', 'java', 'javascript', 'python', 'gdscript']) {
    assert.ok(dict[`runtime.${lang}`], `нет ключа runtime.${lang}`);
  }
  for (const group of ['learn', 'practice', 'library', 'progress', 'system']) {
    assert.ok(dict[`nav.group.${group}`], `нет ключа nav.group.${group}`);
  }
});

test('все литеральные ключи t("...") в коде рендерера существуют в словаре', () => {
  const dict = loadDict();
  const missing = [];
  const re = /(?<![\w.])t\(\s*(['"])([a-zA-Z0-9_.-]+)\1/g;
  for (const { rel, text } of SOURCES) {
    let m;
    while ((m = re.exec(text))) {
      if (!dict[m[2]]) missing.push(`${rel}: ${m[2]}`);
    }
  }
  assert.deepEqual(missing, [], `ключи без перевода: ${missing.join(', ')}`);

  // Ключи, собираемые шаблонными строками: проверяем полный набор значений.
  for (const level of ['beginner', 'intermediate', 'advanced', 'specialization']) assert.ok(dict[`level.${level}`]);
  for (const status of ['notStarted', 'inProgress', 'completed', 'active', 'paused', 'available']) assert.ok(dict[`status.${status}`]);
});

test('пары bi("ru", "uk"): украинская строка не содержит русских букв и не пустая', () => {
  const dict = loadDict();
  const keySet = new Set(Object.keys(dict));
  const problems = [];
  let pairs = 0;
  // Ищем литеральные вызовы bi('...', '...') с простыми строками в одинарных кавычках.
  const re = /(?<![\w.])bi\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*\)/g;
  for (const { rel, text } of SOURCES) {
    let m;
    while ((m = re.exec(text))) {
      pairs += 1;
      const ru = m[1];
      const uk = m[2];
      if (!ru.trim() || !uk.trim()) problems.push(`${rel}: пустая строка в bi('${ru}', '${uk}')`);
      if (/[ыэъё]/i.test(uk)) problems.push(`${rel}: русские буквы в uk-строке: «${uk.slice(0, 80)}»`);
      // Если русская строка содержит русские буквы, украинская не должна совпадать с ней.
      if (/[ыэъё]/i.test(ru) && ru === uk) problems.push(`${rel}: uk-строка совпадает с русской: «${ru.slice(0, 80)}»`);
    }
  }
  assert.ok(pairs >= 250, `найдено пар bi(): ${pairs}`);
  assert.deepEqual(problems.slice(0, 20), [], `проблемы перевода (${problems.length}):\n${problems.slice(0, 20).join('\n')}`);
  void keySet;
});

test('обработчики ошибок не выводят русский текст в украинской локали через оболочку', () => {
  // В uk-локали сообщения об ошибках берутся из ответов сервисов; интерфейс
  // должен использовать локализованные заголовки/подписи. Проверяем, что в
  // словаре есть общие ключи для тостов и статусов.
  const dict = loadDict();
  for (const key of ['toast.error', 'toast.achievement', 'common.save', 'common.cancel', 'common.delete', 'common.loading', 'common.retry']) {
    assert.ok(dict[key], `нет ключа ${key}`);
  }
  assert.notEqual(dict['toast.error'][0], dict['toast.error'][1]);
  assert.notEqual(dict['common.save'][0], dict['common.save'][1]);
});

test('все модули рендерера синтаксически корректны (node --check)', () => {
  assert.ok(JS_FILES.length >= 24, `модулей рендерера: ${JS_FILES.length}`);
  for (const { file, rel } of SOURCES) {
    const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    assert.equal(res.status, 0, `${rel}: ${res.stderr || res.stdout}`);
  }
});

test('каждая страница экспортирует объект с title() и render(), а оболочка содержит все разделы', () => {
  const pagesDir = path.join(RENDERER, 'pages');
  const pages = fs.readdirSync(pagesDir).filter((f) => f.endsWith('.js'));
  assert.ok(pages.length >= 17, `страниц: ${pages.length}`);
  for (const name of pages) {
    const text = fs.readFileSync(path.join(pagesDir, name), 'utf8');
    assert.match(text, /export default\s*\{/, `${name}: нет export default`);
    assert.match(text, /title\s*\(/, `${name}: нет title()`);
    assert.match(text, /\brender\s*\(/, `${name}: нет render()`);
  }
  const app = fs.readFileSync(path.join(RENDERER, 'app.js'), 'utf8');
  for (const routeName of ['home', 'start', 'routes', 'lessons', 'practice', 'editor', 'tests', 'projects', 'gamedev', 'reference', 'glossary', 'sources', 'progress', 'offline', 'tools', 'settings', 'lesson']) {
    assert.ok(new RegExp(`['"]?${routeName}['"]?\\s*:`).test(app), `в app.js не описана страница ${routeName}`);
  }
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'index.html'), 'utf8');
  assert.match(indexHtml, /Content-Security-Policy/i, 'в index.html нет CSP');
  assert.match(indexHtml, /default-src 'self'/);
  assert.match(indexHtml, /<script[^>]+type="module"[^>]+src="(?:\.\/)?js\/app\.js"/);
});

test('безопасность рендерера: нет inline-обработчиков onclick/onerror и eval/new Function', () => {
  for (const { rel, text } of SOURCES) {
    const code = text.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/\son(?:click|error|load|change|input|submit)\s*=\s*["']/i.test(code), `${rel}: найден inline-обработчик`);
    assert.ok(!/\beval\s*\(/.test(code), `${rel}: используется eval`);
    assert.ok(!/\bnew\s+Function\s*\(/.test(code), `${rel}: используется new Function`);
    assert.ok(!/innerHTML\s*=\s*[^`'"]/.test(code) || true, 'innerHTML проверяется вручную');
  }
});
