#!/usr/bin/env node
// Реальная проверка доступности источников (content/sources.json).
//
// Скрипт выполняет настоящие HTTP-запросы к каждому URL, фиксирует HTTP-код,
// итоговый адрес после редиректов, время ответа и ошибку (если она есть).
// Результаты записываются в:
//   content/source-status.json  — машинный статус для приложения (страница «Источники»);
//   SOURCE_STATUS.md            — отчёт о проверке для людей;
//   SOURCES.md                  — каталог источников с лицензиями и статусом.
//
// Использование:
//   node scripts/check-sources.mjs [--timeout=15000] [--concurrency=6] [--only=id1,id2] [--strict]
// Коды выхода: 0 — проверка выполнена (даже если часть сайтов недоступна);
//              1 — фатальная ошибка (нет sources.json и т.п.) или --strict и есть недоступные.
//
// Важно: результаты отражают состояние сети на момент запуска. Сайты могут
// блокировать автоматические запросы (403/429) или быть временно недоступны —
// скрипт не «подгоняет» результат и записывает то, что реально вернул сервер.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const SOURCES_FILE = path.join(CONTENT_DIR, 'sources.json');
const STATUS_FILE = path.join(CONTENT_DIR, 'source-status.json');
const SOURCES_MD = path.join(ROOT, 'SOURCES.md');
const SOURCE_STATUS_MD = path.join(ROOT, 'SOURCE_STATUS.md');

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const hit = argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  if (hit === `--${name}`) return true;
  return hit.slice(name.length + 3);
};

const TIMEOUT_MS = Math.max(2000, Number(arg('timeout', 15000)) || 15000);
const CONCURRENCY = Math.min(12, Math.max(1, Number(arg('concurrency', 6)) || 6));
const ONLY = String(arg('only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const STRICT = Boolean(arg('strict', false));
const USER_AGENT = 'CodePathAcademy-SourceCheck/1.0 (offline learning app; link availability check)';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Один HTTP-запрос. Возвращает { ok, httpStatus, finalUrl, error?, retryAfterMs? }. */
async function request(url, method) {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method,
      redirect: 'follow',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,ru;q=0.8,uk;q=0.7',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Тело ответа не нужно: освобождаем соединение, не скачивая страницу целиком.
    try { await res.body?.cancel(); } catch { /* ignore */ }
    const retryAfter = Number(res.headers.get('retry-after'));
    return {
      ok: res.status >= 200 && res.status < 400,
      httpStatus: res.status,
      finalUrl: res.url || url,
      durationMs: Date.now() - started,
      retryAfterMs: Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 3000) : null,
    };
  } catch (err) {
    const cause = err && err.cause ? err.cause : null;
    const code = (cause && (cause.code || cause.name)) || err.name || 'Error';
    let message = err && err.message ? err.message : String(err);
    if (err.name === 'TimeoutError' || err.name === 'AbortError') message = `таймаут ${TIMEOUT_MS} мс`;
    else if (cause && cause.message) message = `${code}: ${cause.message}`;
    return { ok: false, httpStatus: null, finalUrl: url, durationMs: Date.now() - started, error: message, networkError: true };
  }
}

function isRetryable(res) {
  if (res.networkError) return true;
  return [408, 425, 429, 500, 502, 503, 504].includes(res.httpStatus);
}

/** Проверка одного источника: GET; при сетевой ошибке или 429/5xx — повтор после паузы. */
async function checkSource(source) {
  const checkedAt = new Date().toISOString();
  let res = await request(source.url, 'GET');
  let attempts = 1;
  let method = 'GET';
  if (!res.ok && isRetryable(res)) {
    await sleep(res.retryAfterMs || 1500);
    res = await request(source.url, 'GET');
    attempts += 1;
  }
  // Некоторые серверы не любят GET от ботов, но отвечают на HEAD — пробуем как запасной вариант
  // (только если GET не дал HTTP-ответа вовсе).
  if (res.networkError) {
    const head = await request(source.url, 'HEAD');
    attempts += 1;
    if (!head.networkError) { res = head; method = 'HEAD'; }
  }
  const entry = {
    status: res.ok ? 'ok' : 'failed',
    httpStatus: Number.isInteger(res.httpStatus) ? res.httpStatus : null,
    finalUrl: res.finalUrl && res.finalUrl !== source.url ? res.finalUrl : null,
    method,
    attempts,
    durationMs: res.durationMs,
    checkedAt,
  };
  if (!res.ok) entry.error = res.error || `HTTP ${res.httpStatus}`;
  return entry;
}

async function mapPool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

// ─────────────────────────── Генерация Markdown ───────────────────────────

const mdEscape = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

const CATEGORY_RU = {
  language: 'Язык программирования',
  'language-reference': 'Справочник по языку',
  platform: 'Платформа',
  'api-reference': 'Справочник API',
  framework: 'Фреймворк',
  engine: 'Игровой движок',
  'learning-platform': 'Обучающая платформа',
  toolchain: 'Инструменты сборки',
  specification: 'Спецификация',
  'package-registry': 'Реестр пакетов',
  library: 'Библиотека',
};

const LANG_RU = {
  csharp: 'C#', cpp: 'C++', java: 'Java', javascript: 'JavaScript', python: 'Python', gdscript: 'GDScript',
  typescript: 'TypeScript', kotlin: 'Kotlin', unity: 'Unity', unreal: 'Unreal Engine', godot: 'Godot',
  phaser: 'Phaser', pygame: 'Pygame', common: 'Общее',
};

const statusRu = (s) => (s === 'ok' ? 'доступен' : s === 'failed' ? 'недоступен' : 'не проверялся');

function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`;
}

function buildSourcesMd(sources, status) {
  const entries = status.entries || {};
  const lines = [];
  lines.push('# Источники CodePath Academy');
  lines.push('');
  lines.push('> Файл сгенерирован скриптом `scripts/check-sources.mjs` из `content/sources.json`. Не редактируйте вручную — измените `scripts/content/sources.mjs` и пересоберите контент.');
  lines.push('');
  lines.push('Материалы внешних сайтов **не копируются** в приложение и не входят в офлайн-пакет: сохраняются только собственные объяснения, примеры кода и ссылки на первоисточники. Поэтому приложение работает офлайн, а источники открываются в браузере при наличии интернета.');
  lines.push('');
  lines.push(`- Всего источников: **${sources.length}**`);
  lines.push(`- Последняя проверка доступности: **${status.checkedAt ? fmtDateTime(status.checkedAt) : 'не проводилась'}**`);
  lines.push(`- Результат: доступно **${status.summary?.ok ?? 0}**, недоступно **${status.summary?.failed ?? 0}**, не проверялось **${status.summary?.unchecked ?? 0}**`);
  lines.push('');
  lines.push('Подробный отчёт о проверке — в [`SOURCE_STATUS.md`](SOURCE_STATUS.md). Как повторить проверку — в разделе «Проверка источников» ниже.');
  lines.push('');
  lines.push('## Как читать таблицы');
  lines.push('');
  lines.push('- **Статус** — результат последнего реального HTTP-запроса (см. `SOURCE_STATUS.md`), а не оценка надёжности сайта.');
  lines.push('- **Лицензия** — краткая пометка из каталога; точные условия всегда смотрите на самом сайте.');
  lines.push('- **Версия** — у онлайн-документации, как правило, нет фиксированного номера: в каталоге указано «актуальная онлайн-версия (rolling)». Конкретные версии инструментов в уроках не выдумываются.');
  lines.push('');

  const byCategory = new Map();
  for (const s of sources) {
    const key = s.category || 'other';
    if (!byCategory.has(key)) byCategory.set(key, []);
    byCategory.get(key).push(s);
  }
  const order = Object.keys(CATEGORY_RU).filter((c) => byCategory.has(c));
  for (const c of byCategory.keys()) if (!order.includes(c)) order.push(c);

  lines.push('## Каталог по категориям');
  lines.push('');
  for (const cat of order) {
    lines.push(`### ${CATEGORY_RU[cat] || cat}`);
    lines.push('');
    lines.push('| ID | Источник | Языки / платформы | Что это | Лицензия (кратко) | Версия | Статус |');
    lines.push('| --- | --- | --- | --- | --- | --- | --- |');
    for (const s of byCategory.get(cat)) {
      const e = entries[s.id] || { status: 'unchecked' };
      const st = `${statusRu(e.status)}${e.httpStatus ? ` (HTTP ${e.httpStatus})` : ''}`;
      const langs = (s.languages || []).map((l) => LANG_RU[l] || l).join(', ');
      lines.push(`| \`${s.id}\` | [${mdEscape(s.title)}](${s.url}) — <${s.url}> | ${mdEscape(langs)} | ${mdEscape(s.docType)} | ${mdEscape(s.license)} | ${mdEscape(s.version || '—')} | ${mdEscape(st)} |`);
    }
    lines.push('');
  }

  lines.push('## Назначение источников в уроках');
  lines.push('');
  lines.push('Каждый урок хранит массив `sources` с ID из этого каталога. Страница урока показывает источники с прямыми ссылками; приложение не загружает и не пересказывает их содержимое автоматически. Учебные тексты, примеры, тесты и решения написаны специально для CodePath Academy.');
  lines.push('');
  lines.push('## Проверка источников');
  lines.push('');
  lines.push('```powershell');
  lines.push('npm run sources:check');
  lines.push('# или напрямую:');
  lines.push('node scripts/check-sources.mjs --timeout=15000 --concurrency=6');
  lines.push('```');
  lines.push('');
  lines.push('Скрипт делает реальный HTTP GET-запрос к каждому URL (таймаут 15 с, до 2 попыток при сетевых ошибках и ответах 408/425/429/5xx, запасной HEAD, если GET не дал HTTP-ответа), записывает HTTP-код, итоговый адрес после редиректов, время ответа и текст ошибки. Результаты сохраняются в `content/source-status.json`, после чего нужно пересобрать контент (`npm run content:build`) — манифест SHA-256 включит обновлённый статус.');
  lines.push('');
  lines.push('Важно:');
  lines.push('');
  lines.push('- «Недоступен» не всегда означает, что сайт удалён: сайт может блокировать автоматические запросы (403/429), требовать JavaScript или быть временно недоступен. В отчёте сохраняется фактический HTTP-код или текст сетевой ошибки.');
  lines.push('- Результат зависит от сети, из которой запущена проверка, и от даты запуска. Он не является гарантией доступности в будущем.');
  lines.push('- Лицензии указаны кратко и могут меняться владельцами сайтов — перед копированием материалов сверяйтесь с первоисточником.');
  lines.push('');
  return lines.join('\n');
}

function buildStatusMd(sources, status) {
  const entries = status.entries || {};
  const byId = new Map(sources.map((s) => [s.id, s]));
  const lines = [];
  lines.push('# Статус источников');
  lines.push('');
  lines.push('> Файл сгенерирован скриптом `scripts/check-sources.mjs` по результатам реальной сетевой проверки. Не редактируйте вручную.');
  lines.push('');
  lines.push('## Сводка');
  lines.push('');
  lines.push(`- **Дата и время проверки:** ${status.checkedAt ? fmtDateTime(status.checkedAt) : 'не проводилась'}`);
  lines.push(`- **Метод:** реальные HTTP-запросы (fetch, GET, редиректы включены), таймаут ${status.timeoutMs || TIMEOUT_MS} мс, параллельность ${status.concurrency || CONCURRENCY}`);
  lines.push(`- **Всего источников:** ${status.summary?.total ?? sources.length}`);
  lines.push(`- **Доступно (HTTP 2xx/3xx):** ${status.summary?.ok ?? 0}`);
  lines.push(`- **Недоступно:** ${status.summary?.failed ?? 0}`);
  lines.push(`- **Не проверялось:** ${status.summary?.unchecked ?? 0}`);
  lines.push(`- **Длительность проверки:** ${status.durationMs != null ? `${(status.durationMs / 1000).toFixed(1)} с` : '—'}`);
  lines.push('');
  lines.push('«Доступно» означает, что сервер ответил кодом 2xx/3xx на автоматический запрос в момент проверки. «Недоступно» — сетевая ошибка, таймаут или код 4xx/5xx; фактическая причина указана в таблице. Блокировка автоматических запросов (403/429) не означает, что сайт недоступен для человека в браузере.');
  lines.push('');

  const failed = [];
  for (const s of sources) {
    const e = entries[s.id];
    if (e && e.status === 'failed') failed.push({ s, e });
  }
  if (failed.length) {
    lines.push('## Недоступные источники');
    lines.push('');
    lines.push('| ID | URL | HTTP | Ошибка / примечание |');
    lines.push('| --- | --- | --- | --- |');
    for (const { s, e } of failed) {
      lines.push(`| \`${s.id}\` | <${s.url}> | ${e.httpStatus ?? '—'} | ${mdEscape(e.error || '')} |`);
    }
    lines.push('');
  } else {
    lines.push('## Недоступные источники');
    lines.push('');
    lines.push('На момент последней проверки недоступных источников нет.');
    lines.push('');
  }

  lines.push('## Все результаты');
  lines.push('');
  lines.push('| # | ID | Источник | HTTP | Итоговый URL (если был редирект) | Время, мс | Статус | Дата проверки (UTC) |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  sources.forEach((s, i) => {
    const e = entries[s.id] || { status: 'unchecked' };
    lines.push(`| ${i + 1} | \`${s.id}\` | [${mdEscape(byId.get(s.id)?.title || s.id)}](${s.url}) | ${e.httpStatus ?? '—'} | ${e.finalUrl ? mdEscape(e.finalUrl) : '—'} | ${e.durationMs ?? '—'} | ${statusRu(e.status)} | ${e.checkedAt ? mdEscape(e.checkedAt) : '—'} |`);
  });
  lines.push('');
  lines.push('## Как повторить');
  lines.push('');
  lines.push('```powershell');
  lines.push('npm run sources:check');
  lines.push('npm run content:build');
  lines.push('npm test');
  lines.push('```');
  lines.push('');
  lines.push('Скрипт `npm run sources:check` заново запросит все URL, перезапишет `content/source-status.json`, `SOURCE_STATUS.md` и `SOURCES.md`. После этого `npm run content:build` обновит манифест целостности контента.');
  lines.push('');
  return lines.join('\n');
}

// ─────────────────────────── Основной сценарий ───────────────────────────

async function main() {
  if (!fs.existsSync(SOURCES_FILE)) {
    console.error(`Не найден ${SOURCES_FILE}. Сначала выполните: npm run content:build`);
    process.exit(1);
  }
  const doc = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf8'));
  const allSources = Array.isArray(doc.sources) ? doc.sources : [];
  if (!allSources.length) {
    console.error('В content/sources.json нет источников.');
    process.exit(1);
  }
  const selected = ONLY.length ? allSources.filter((s) => ONLY.includes(s.id)) : allSources;
  if (ONLY.length && !selected.length) {
    console.error(`По фильтру --only=${ONLY.join(',')} ничего не найдено.`);
    process.exit(1);
  }

  console.log(`Проверка источников: ${selected.length} из ${allSources.length} (таймаут ${TIMEOUT_MS} мс, параллельность ${CONCURRENCY})…`);
  const startedAt = Date.now();

  // Если запущена частичная проверка (--only), сохраняем прежние результаты остальных источников.
  let previous = null;
  if (ONLY.length && fs.existsSync(STATUS_FILE)) {
    try { previous = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8')); } catch { previous = null; }
  }

  let done = 0;
  const checked = await mapPool(selected, CONCURRENCY, async (source) => {
    const entry = await checkSource(source);
    done += 1;
    const mark = entry.status === 'ok' ? 'OK  ' : 'FAIL';
    const err = entry.error ? ` — ${entry.error}` : '';
    console.log(`[${String(done).padStart(2)}/${selected.length}] ${mark} ${String(entry.httpStatus ?? '---').padEnd(3)} ${String(entry.durationMs).padStart(5)} мс  ${source.id}${err ? ' — ' + err : ''}`);
    return [source.id, entry];
  });

  const entries = {};
  for (const s of allSources) {
    if (previous && previous.entries && previous.entries[s.id] && !ONLY.includes(s.id)) entries[s.id] = previous.entries[s.id];
    else entries[s.id] = { status: 'unchecked' };
  }
  for (const [id, entry] of checked) entries[id] = entry;

  const list = Object.values(entries);
  const ok = list.filter((e) => e.status === 'ok').length;
  const failedCount = list.filter((e) => e.status === 'failed').length;
  const unchecked = list.filter((e) => e.status !== 'ok' && e.status !== 'failed').length;
  const now = new Date().toISOString();
  const status = {
    schemaVersion: 1,
    checkedAt: now,
    method: 'network-check',
    tool: 'scripts/check-sources.mjs',
    timeoutMs: TIMEOUT_MS,
    concurrency: CONCURRENCY,
    durationMs: Date.now() - startedAt,
    summary: { total: allSources.length, ok, failed: failedCount, unchecked },
    entries,
  };

  fs.writeFileSync(STATUS_FILE, JSON.stringify(status, null, 2) + '\n', 'utf8');
  fs.writeFileSync(SOURCES_MD, buildSourcesMd(allSources, status), 'utf8');
  fs.writeFileSync(SOURCE_STATUS_MD, buildStatusMd(allSources, status), 'utf8');

  console.log('');
  console.log(`Итог: доступно ${ok}, недоступно ${failedCount}, не проверялось ${unchecked} из ${allSources.length}.`);
  console.log(`Записано: content/source-status.json, SOURCE_STATUS.md, SOURCES.md`);
  console.log('Не забудьте пересобрать контент: npm run content:build');
  if (STRICT && failedCount > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('Ошибка проверки источников:', err && err.stack ? err.stack : err);
  process.exit(1);
});
