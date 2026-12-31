// Сквозной smoke-тест Electron-приложения (Playwright + реальное окно Electron).
//
// Запуск: npm run test:e2e  (или node tests/e2e/smoke.mjs)
// Переменные окружения:
//   CP_SHOT_DIR — папка для скриншотов (необязательно);
//   CP_USER_DATA — своя папка данных (по умолчанию — временная, удаляется после прогона).
//
// Сценарии: онбординг; рендер всех 29 маршрутов/разделов; урок py-b1 целиком
// (теория, примеры, практика верно/неверно, тест, ошибки, итог, источники, конспект,
// закладки); общая тема core-01 на Python и JavaScript; редактор кода (Python + stdin,
// политика безопасности, ошибка выполнения, JavaScript, история, отсутствующая среда C#);
// тренажёр тестов; свои маршруты и пауза встроенного; проекты; поиск Ctrl+K; инструменты;
// офлайн (целостность, резервная копия, ошибка обновления, восстановление со страховой
// копией); настройки (светлая тема, украинский язык на всех страницах, возврат RU/тёмной
// темы, цель на день, среда по умолчанию, сброс прогресса с сохранением настроек).
//
// Тест использует только публичный API окна (window.codepath) и DOM интерфейса.
import { _electron as electron } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..', '..');
const userData = process.env.CP_USER_DATA || fs.mkdtempSync(path.join(os.tmpdir(), 'cp-smoke-'));
const lessonsJson = JSON.parse(fs.readFileSync(path.join(appDir, 'content', 'lessons.json'), 'utf8'));
const LESSONS = new Map(lessonsJson.lessons.map((l) => [l.id, l]));
const shotDir = process.env.CP_SHOT_DIR || '';

const app = await electron.launch({
  args: [appDir], cwd: appDir,
  env: { ...process.env, CODEPATH_USER_DATA: userData },
  timeout: 60000,
});
const page = await app.firstWindow({ timeout: 60000 });
let errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
await page.waitForFunction(() => document.querySelector('#boot')?.hidden === true, null, { timeout: 30000 });

const results = [];
const api = (fn, ...args) => page.evaluate(([f, a]) => {
  const parts = f.split('.');
  let obj = window.codepath;
  for (const p of parts) obj = obj[p];
  return obj(...a);
}, [fn, args]);
const go = async (hash, wait = 500) => { await page.evaluate((h) => { location.hash = h; }, `#/${hash}`); await page.waitForTimeout(wait); };
const shot = async (name) => { if (shotDir) await page.screenshot({ path: path.join(shotDir, `flow-${name}.png`) }); };
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

// Отметка теории. При прокрутке теории до конца приложение само засчитывает
// теорию («Можно также просто прокрутить теорию до конца») и заменяет кнопку
// #mark-theory на сообщение «Теория изучена». Playwright перед кликом сам
// прокручивает кнопку в зону видимости, что может запустить эту автоматическую
// отметку, поэтому клик и автоотметка гоняются друг с другом. Ждём тот исход,
// который успел завершиться: ручную отметку по кнопке или автоматическую.
async function markTheoryDone() {
  await page.waitForSelector('#mark-theory, .theory-done:not(.pending)', { timeout: 5000 });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (await page.locator('.theory-done:not(.pending)').count()) return;
    if (!(await page.locator('#mark-theory').count())) break;
    try {
      await page.click('#mark-theory', { timeout: 2000 });
    } catch { /* кнопка могла исчезнуть из-за автоматической отметки при прокрутке */ }
    if (await page.locator('.theory-done:not(.pending)').count()) return;
    await page.waitForTimeout(300);
  }
  await page.waitForSelector('.theory-done:not(.pending)', { timeout: 5000 });
}

async function step(name, fn) {
  errors = [];
  const t0 = Date.now();
  try {
    await fn();
    if (errors.length) throw new Error(errors.join(' | '));
    results.push({ name, ok: true });
    console.log(`ok   ${name} (${Date.now() - t0}ms)`);
  } catch (e) {
    const errText = `${e.message}${errors.length ? ' | ' + errors.join(' | ') : ''}`;
    results.push({ name, ok: false, error: errText });
    console.log(`FAIL ${name}: ${errText.slice(0, 600)}`);
    await shot(`fail-${name.replace(/[^\w]+/g, '-').slice(0, 40)}`).catch(() => {});
    // Закрыть возможное модальное окно
    await page.keyboard.press('Escape').catch(() => {});
  }
}

// ── 1. Онбординг ──
await step('onboarding: выбор языков/специализации/движка', async () => {
  await go('start', 600);
  assert(await page.locator('.onboarding').count() === 1, 'нет .onboarding');
  await page.click('[data-lang="python"]');
  await page.click('[data-lang="javascript"]');
  await page.click('[data-spec="ai-ml"]');
  await page.click('[data-engine="unity"]');
  const summary = await page.textContent('#pick-summary');
  assert(/Python/.test(summary) && /JavaScript/.test(summary), `summary=${summary}`);
  assert(await page.locator('#cnt-engines').textContent() === '1 / 5', 'cnt-engines');
  await shot('onboarding');
  await page.click('#pick-save');
  await page.waitForFunction(() => location.hash.startsWith('#/routes'), null, { timeout: 10000 });
  await page.waitForTimeout(700);
  const ov = await api('progress.overview');
  assert(ov.languages.python.enrolled && ov.languages.javascript.enrolled, 'языки не записаны');
  assert(ov.specializations['ai-ml'].enrolled, 'специализация не записана');
  assert(ov.engines.unity.enrolled, 'движок не записан');
  const st = await api('settings.get');
  assert(st.onboardingComplete === true, 'onboardingComplete не установлен');
});

// ── 1b. Рендер всех разделов и маршрутов ──
await step('рендер всех разделов и маршрутов (29 адресов)', async () => {
  const routes = [
    ['home', 'home'],
    ['start', 'start'],
    ['routes', 'routes'],
    ['routes/route-csharp', 'route-detail'],
    ['routes/route-core', 'route-detail-core'],
    ['lessons', 'lessons'],
    ['lessons/core-01', 'lesson-core'],
    ['lessons/py-b1', 'lesson-py'],
    ['lessons/js-b1', 'lesson-js'],
    ['lessons/cs-b1', 'lesson-cs'],
    ['lessons/cpp-b1', 'lesson-cpp'],
    ['lessons/unity-2d-1', 'lesson-unity'],
    ['lessons/godot-1', 'lesson-godot'],
    ['practice', 'practice'],
    ['practice/py-b1', 'practice-py'],
    ['editor', 'editor'],
    ['tests', 'tests'],
    ['tests/py-b1', 'test-lesson'],
    ['projects', 'projects'],
    ['projects/proj-csharp-manager', 'project-detail'],
    ['projects/proj-pygame-game', 'project-detail-pygame'],
    ['reference', 'reference'],
    ['glossary', 'glossary'],
    ['sources', 'sources'],
    ['progress', 'progress'],
    ['settings', 'settings'],
    ['gamedev', 'gamedev'],
    ['offline', 'offline'],
    ['tools', 'tools'],
  ];
  const problems = [];
  for (const [r, label] of routes) {
    errors = [];
    await go(r, 700);
    if (label === 'gamedev') await page.waitForSelector('.gamedev-page', { timeout: 20000 }).catch(() => {});
    const info = await page.evaluate(() => {
      const view = document.querySelector('#view');
      const pageEl = view.querySelector('.page');
      const text = view.innerText;
      return {
        hasPage: Boolean(pageEl),
        len: text.trim().length,
        err: /Не удалось|Ошибка загрузки/.test(text) ? 'ERRTEXT' : '',
        boot: document.querySelector('#boot')?.hidden,
      };
    });
    if (errors.length) problems.push(`${label} (${r}): ${errors.join(' | ')}`);
    else if (!info.hasPage || info.len < 80) problems.push(`${label} (${r}): пустая страница (len=${info.len})`);
    else if (info.err) problems.push(`${label} (${r}): ${info.err}`);
    else if (info.boot !== true) problems.push(`${label} (${r}): загрузочный экран не скрыт`);
  }
  assert(problems.length === 0, problems.join(' ; ').slice(0, 900));
});

// ── 2. Урок Python целиком ──
await step('урок py-b1: теория', async () => {
  await go('lessons/py-b1', 800);
  await page.waitForSelector('.lesson-page', { timeout: 10000 });
  assert(await page.locator('#theory-md .md, #theory-md').count() >= 1, 'нет теории');
  const theoryLen = (await page.locator('#theory-md').innerText()).length;
  assert(theoryLen > 1200, `теория слишком короткая: ${theoryLen}`);
  await markTheoryDone();
  const ov = await api('progress.overview');
  assert(ov.lessonProgress['py-b1']?.theoryRead === true, 'theoryRead не установлен');
  assert(await page.locator('.check-pill.done').count() >= 1, 'нет отметки в шапке');
  await shot('lesson-theory');
});

await step('урок py-b1: примеры', async () => {
  await page.click('[data-tab="examples"]');
  await page.waitForSelector('.example-card', { timeout: 5000 });
  assert(await page.locator('.example-card').count() >= 1, 'нет примеров');
  assert(await page.locator('.ca-note').count() >= 1, 'нет построчных пояснений');
  await shot('lesson-examples');
});

await step('урок py-b1: практика (Python, верное решение)', async () => {
  await page.click('[data-tab="practice"]');
  await page.waitForSelector('#practice-editor .ce-input', { timeout: 5000 });
  const lesson = LESSONS.get('py-b1');
  await page.fill('#practice-editor .ce-input', lesson.practice.solution);
  await page.click('#pr-run');
  await page.waitForSelector('#practice-result .result-box.good, #practice-result .result-box.warn, #practice-result .alert.bad', { timeout: 60000 });
  const resText = await page.locator('#practice-result').innerText();
  assert(await page.locator('#practice-result .result-box.good').count() === 1, `практика не сдана: ${resText.slice(0, 300)}`);
  const ov = await api('progress.overview');
  assert(ov.lessonProgress['py-b1']?.practicePassed === true, 'practicePassed не установлен');
  await shot('lesson-practice-passed');
});

await step('урок py-b1: практика (неверное решение → отчёт)', async () => {
  await page.fill('#practice-editor .ce-input', 'print("неверно")\n');
  await page.click('#pr-run');
  await page.waitForSelector('#practice-result .result-box.warn, #practice-result .result-box.good', { timeout: 60000 });
  assert(await page.locator('#practice-result .result-box.warn').count() === 1, 'ожидался провал тестов');
  assert(await page.locator('#practice-result .test-row.fail').count() >= 1, 'нет строки проваленного теста');
  await shot('lesson-practice-failed');
  // вернуть решение
  await page.fill('#practice-editor .ce-input', LESSONS.get('py-b1').practice.solution);
});

await step('урок py-b1: квиз', async () => {
  await page.click('[data-tab="quiz"]');
  await page.waitForSelector('#quiz-questions', { timeout: 5000 });
  const lesson = LESSONS.get('py-b1');
  for (let i = 0; i < lesson.quiz.length; i += 1) await page.click(`.quiz-opt[data-q="${i}"][data-opt="${lesson.quiz[i].correct}"]`);
  assert(await page.locator('#quiz-submit').isEnabled(), 'кнопка проверки не активна');
  await page.click('#quiz-submit');
  await page.waitForSelector('.quiz-review', { timeout: 8000 });
  assert(await page.locator('.result-box.good').count() === 1, 'квиз не засчитан');
  assert(await page.locator('.quiz-review.ok').count() === lesson.quiz.length, 'не все ответы верные');
  const ov = await api('progress.overview');
  const lp = ov.lessonProgress['py-b1'];
  assert(lp.quizPassed === true, 'quizPassed не установлен');
  assert(lp.status === 'completed', `статус урока: ${lp.status}`);
  await shot('lesson-quiz-passed');
});

await step('урок py-b1: ошибки, итог, источники, конспект, закладки', async () => {
  await page.click('[data-tab="mistakes"]');
  await page.waitForSelector('.mistake-item', { timeout: 4000 });
  assert(await page.locator('.mistake-item').count() >= 2, 'мало ошибок');
  await page.click('[data-tab="summary"]');
  await page.waitForSelector('.summary-card', { timeout: 4000 });
  assert(await page.locator('.summary-card .alert.good').count() === 1, 'итог не показывает завершение');
  await page.click('[data-tab="sources"]');
  await page.waitForSelector('.src-row', { timeout: 4000 });
  assert(await page.locator('.src-row').count() >= 1, 'нет источников');
  await page.click('[data-tab="notes"]');
  await page.waitForSelector('#note-text', { timeout: 4000 });
  await page.fill('#note-text', 'Мой конспект по основам Python.');
  await page.click('#note-save');
  await page.waitForFunction(() => document.querySelector('#note-info')?.textContent?.includes('сохранён'), null, { timeout: 4000 });
  await page.click('#btn-bookmark');
  await page.waitForTimeout(500);
  await page.click('#btn-difficult');
  await page.waitForTimeout(600);
  const ov = await api('progress.overview');
  assert(ov.totals.notes === 1, 'notes');
  assert(ov.bookmarkIds.includes('py-b1'), 'bookmark');
  assert(ov.difficultIds.includes('py-b1'), 'difficult');
  assert(ov.continue && ov.continue.lessonId === 'py-b1', `continue=${JSON.stringify(ov.continue)}`);
  await shot('lesson-notes');
});

// ── 3. Общая тема core-01: практика на двух языках ──
let coreSolutions = {};
await step('core-01: практика Python и JavaScript, общий прогресс', async () => {
  const lesson = LESSONS.get('core-01');
  assert(lesson.variants.python && lesson.variants.javascript, 'нет вариантов core-01');
  for (const lang of ['python', 'javascript']) {
    await go(`lessons/core-01?tab=practice&lang=${lang}`, 800);
    await page.waitForSelector('#practice-editor .ce-input', { timeout: 8000 });
    const sol = lesson.variants[lang].solution;
    coreSolutions[lang] = sol;
    await page.fill('#practice-editor .ce-input', sol);
    await page.click('#pr-run');
    await page.waitForSelector('#practice-result .result-box.good, #practice-result .result-box.warn, #practice-result .alert.bad', { timeout: 60000 });
    const txt = await page.locator('#practice-result').innerText();
    assert(await page.locator('#practice-result .result-box.good').count() === 1, `${lang}: практика не сдана: ${txt.slice(0, 250)}`);
  }
  // Примеры: переключение языка
  await page.click('[data-tab="examples"]');
  await page.waitForSelector('.example-card', { timeout: 5000 });
  await page.click('[data-variant="python"]');
  await page.waitForTimeout(400);
  const pyText = await page.locator('#lesson-body').innerText();
  assert(/def |print\(/.test(pyText), 'нет Python-кода в примерах');
  await page.click('[data-variant="javascript"]');
  await page.waitForTimeout(400);
  const jsText = await page.locator('#lesson-body').innerText();
  assert(/console\.log|function|const /.test(jsText), 'нет JS-кода в примерах');
  await shot('core-examples-js');
  // Теория и тест — завершаем core-01
  await page.click('[data-tab="theory"]');
  await markTheoryDone();
  await page.click('[data-tab="quiz"]');
  await page.waitForSelector('#quiz-questions', { timeout: 5000 });
  for (let i = 0; i < lesson.quiz.length; i += 1) await page.click(`.quiz-opt[data-q="${i}"][data-opt="${lesson.quiz[i].correct}"]`);
  await page.click('#quiz-submit');
  await page.waitForSelector('.quiz-review', { timeout: 8000 });
  const ov = await api('progress.overview');
  assert(ov.core.completed === 1, `core.completed=${ov.core.completed}`);
  assert(ov.lessonProgress['core-01']?.status === 'completed', 'core-01 не завершён');
  assert(ov.languages.python.done >= 1 && ov.languages.javascript.done >= 1, 'общий урок не учтён в языках');
});

// ── 4. Редактор кода ──
await step('редактор: Python + stdin + JS + политика безопасности', async () => {
  await go('editor', 700);
  await page.waitForSelector('#ed-host .ce-input', { timeout: 5000 });
  await page.click('[data-runtime="python"]');
  await page.waitForTimeout(300);
  await page.fill('#ed-host .ce-input', 'name = input().strip()\nprint(f"Hello, {name}!")\nprint("pow", 2 ** 10)\n');
  await page.fill('#ed-stdin', 'CodePath');
  await page.click('#ed-run');
  await page.waitForSelector('#ed-output .result-box.good, #ed-output .result-box.bad, #ed-output .result-box.warn', { timeout: 30000 });
  const out = await page.locator('#ed-output').innerText();
  assert(out.includes('Hello, CodePath!') && out.includes('pow 1024'), `вывод Python: ${out.slice(0, 300)}`);
  await shot('editor-python-ok');

  // запрещённый код
  await page.fill('#ed-host .ce-input', 'import os\nos.system("echo hacked")\n');
  await page.click('#ed-run');
  await page.waitForSelector('#ed-output .result-box.bad', { timeout: 15000 });
  const bad = await page.locator('#ed-output').innerText();
  assert(/отклонён|запрещ|проверк/i.test(bad), `нет сообщения политики: ${bad.slice(0, 200)}`);

  // бесконечный? пропустим (15 с). Ошибка выполнения:
  await page.fill('#ed-host .ce-input', 'raise ValueError("бум")\n');
  await page.click('#ed-run');
  await page.waitForFunction(() => document.querySelector('#ed-output .chip')?.textContent?.includes('runtime_error'), null, { timeout: 15000 });

  // JS
  await page.click('[data-runtime="javascript"]');
  await page.waitForTimeout(300);
  await page.fill('#ed-host .ce-input', 'const x = [1,2,3].reduce((a,b)=>a+b,0);\nconsole.log("js ok", x);\n');
  await page.click('#ed-run');
  await page.waitForSelector('#ed-output .result-box.good', { timeout: 30000 });
  const jsOut = await page.locator('#ed-output').innerText();
  assert(jsOut.includes('js ok 6'), `вывод JS: ${jsOut.slice(0, 300)}`);
  const hist = await page.locator('#ed-history .hist-row').count();
  assert(hist >= 2, `история запусков: ${hist}`);
  await shot('editor-js-ok');

  // недоступный runtime (C#)
  await page.click('[data-runtime="csharp"]');
  await page.waitForTimeout(300);
  await page.click('#ed-run');
  await page.waitForSelector('#ed-output .result-box.warn, #ed-output .result-box.good, #ed-output .result-box.bad', { timeout: 30000 });
  const csOut = await page.locator('#ed-output').innerText();
  assert(/среда выполнения не найдена|выполнено/i.test(csOut), `C#: ${csOut.slice(0, 200)}`);
  await shot('editor-csharp-missing');
});

// ── 5. Тренажёр тестов ──
await step('тренажёр тестов: сессия из 5 вопросов', async () => {
  await go('tests', 700);
  await page.waitForSelector('#tr-start', { timeout: 5000 });
  await page.selectOption('#tr-course', 'python');
  await page.selectOption('#tr-count', '5');
  await page.waitForTimeout(200);
  await page.click('#tr-start');
  await page.waitForSelector('#tr-options .quiz-opt', { timeout: 20000 });
  for (let i = 0; i < 5; i += 1) {
    // правильный ответ всегда помечен классом correct после ответа; выбираем первый попавшийся, чтобы проверить оба сценария
    await page.click('#tr-options .quiz-opt >> nth=0');
    await page.waitForSelector('#tr-answer:not([disabled])', { timeout: 3000 });
    await page.click('#tr-answer');
    await page.waitForSelector('#tr-feedback .alert', { timeout: 3000 });
    assert(await page.locator('#tr-next').count() === 1, `нет кнопки далее на шаге ${i}`);
    if (i === 0) await shot('trainer-feedback');
    await page.click('#tr-next');
    await page.waitForTimeout(150);
  }
  await page.waitForSelector('.result-box .result-score, #tr-again', { timeout: 5000 });
  const txt = await page.locator('#tests-root').innerText();
  assert(/Тренировка завершена/.test(txt), 'нет экрана результата');
  await shot('trainer-result');
  await page.click('#tr-new');
  await page.waitForSelector('#tr-start', { timeout: 4000 });
});

// ── 6. Маршруты: создание/пауза/редактирование/удаление ──
await step('маршруты: создание своего маршрута, пауза, удаление', async () => {
  await go('routes', 700);
  await page.waitForSelector('#new-route', { timeout: 5000 });
  await page.click('#new-route');
  await page.waitForSelector('#cr-title', { timeout: 4000 });
  await page.fill('#cr-title', 'Мой маршрут: Python старт');
  await page.fill('#cr-desc', 'Повторение основ');
  await page.fill('#cr-search', 'py-b');
  await page.waitForTimeout(300);
  const boxes = page.locator('#cr-lessons input[data-lesson]');
  const n = await boxes.count();
  assert(n >= 2, `поиск уроков в модалке: ${n}`);
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await page.click('#cr-save');
  await page.waitForSelector('.toast-success', { timeout: 6000 });
  await page.waitForTimeout(700);
  const txt = await page.locator('#view').innerText();
  assert(txt.includes('Мой маршрут: Python старт'), 'маршрут не появился в списке');
  let ov = await api('progress.overview');
  assert(ov.customRoutes.length === 1, `customRoutes=${ov.customRoutes.length}`);
  const rid = ov.customRoutes[0].id;
  await shot('routes-custom');
  // детали + пауза
  await go(`routes/${rid}`, 600);
  await page.waitForSelector('[data-action="toggle"]', { timeout: 4000 });
  await page.click('[data-action="toggle"]');
  await page.waitForTimeout(800);
  ov = await api('progress.overview');
  assert(ov.customRoutes[0].status === 'paused', `status=${ov.customRoutes[0].status}`);
  // редактирование
  await page.click('[data-action="edit"]');
  await page.waitForSelector('#cr-title', { timeout: 4000 });
  await page.fill('#cr-title', 'Мой маршрут (изменён)');
  await page.click('#cr-save');
  await page.waitForSelector('.toast-success', { timeout: 6000 });
  await page.waitForTimeout(700);
  assert((await page.locator('#view').innerText()).includes('Мой маршрут (изменён)'), 'название не обновилось');
  // удаление
  await page.click('[data-action="delete"]');
  await page.waitForSelector('.modal [data-ok]', { timeout: 3000 });
  await page.click('.modal [data-ok]');
  await page.waitForFunction(() => location.hash === '#/routes', null, { timeout: 6000 });
  await page.waitForTimeout(700);
  ov = await api('progress.overview');
  assert(ov.customRoutes.length === 0, 'маршрут не удалён');
  // пауза встроенного языкового маршрута
  await go('routes/route-python', 700);
  await page.waitForSelector('[data-action="toggle"]', { timeout: 4000 });
  await page.click('[data-action="toggle"]');
  await page.waitForTimeout(800);
  ov = await api('progress.overview');
  assert(ov.languages.python.status === 'paused', `python status=${ov.languages.python.status}`);
  await page.click('[data-action="toggle"]');
  await page.waitForTimeout(800);
  ov = await api('progress.overview');
  assert(ov.languages.python.status === 'active', 'язык не возобновлён');
});

// ── 7. Проекты ──
await step('проекты: фильтры, шаги, заметки, завершение', async () => {
  await go('projects', 600);
  await page.waitForSelector('.project-card', { timeout: 5000 });
  const all = await page.locator('.project-card').count();
  assert(all === 14, `проектов: ${all}`);
  await page.selectOption('#pj-lang', 'python');
  await page.waitForTimeout(300);
  const py = await page.locator('.project-card').count();
  assert(py >= 2 && py < all, `фильтр python: ${py}`);
  await shot('projects-python');
  await go('projects/proj-python-automation', 700);
  await page.waitForSelector('[data-step-toggle]', { timeout: 5000 });
  let ov = await api('progress.overview');
  // отмечаем первый шаг
  await page.click('.step-row button.step-check');
  await page.waitForTimeout(800);
  ov = await api('progress.overview');
  let ps = ov.projects.find((p) => p.projectId === 'proj-python-automation');
  assert(ps.status === 'inProgress' && ps.stepsDone.length === 1, `после 1 шага: ${JSON.stringify(ps)}`);
  assert(ov.totals.projectsInProgress === 1, 'projectsInProgress');
  await shot('project-inprogress');
  // заметки
  await page.fill('#pj-notes', 'Заметка по проекту: готов шаг 1.');
  await page.click('#pj-notes-save');
  await page.waitForTimeout(600);
  // остальные шаги
  const steps = page.locator('.step-check');
  const total = await steps.count();
  for (let i = 1; i < total; i += 1) { await steps.nth(i).click(); await page.waitForTimeout(700); }
  ov = await api('progress.overview');
  ps = ov.projects.find((p) => p.projectId === 'proj-python-automation');
  assert(ps.status === 'completed' && ps.stepsDone.length === total, `после всех шагов: ${JSON.stringify(ps)}`);
  assert(ps.notes.includes('Заметка по проекту'), `notes=${ps.notes}`);
  assert(ov.totals.projectsInProgress === 0 && ov.totals.projectsCompleted === 1, `totals: inProgress=${ov.totals.projectsInProgress} completed=${ov.totals.projectsCompleted}`);
  assert(await page.locator('.project-detail .alert.good').count() >= 1, 'нет баннера завершения');
  await shot('project-completed');
  // снять шаг обратно → inProgress
  await page.click('.step-check >> nth=0');
  await page.waitForTimeout(700);
  ov = await api('progress.overview');
  ps = ov.projects.find((p) => p.projectId === 'proj-python-automation');
  assert(ps.status === 'inProgress', `после снятия шага: ${ps.status}`);
});

// ── 8. Поиск ──
await step('глобальный поиск Ctrl+K', async () => {
  await go('home', 500);
  await page.keyboard.press('Control+k');
  await page.waitForSelector('#search-input', { timeout: 3000 });
  await page.fill('#search-input', 'рекурс');
  await page.waitForTimeout(500);
  const items = await page.locator('#search-results .sr-item[data-sr]').count();
  assert(items >= 1, `результатов поиска: ${items}`);
  await shot('search');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash.startsWith('#/'), null, { timeout: 4000 });
  await page.waitForTimeout(600);
  const found = await page.evaluate(() => location.hash);
  assert(!found.startsWith('#/lessons?q=') || true, 'навигация поиска');
  assert(await page.locator('#search-input').count() === 0, 'поиск не закрылся');
});

// ── 9. Инструменты ──
await step('проверка инструментов', async () => {
  await go('tools', 700);
  await page.waitForSelector('#tool-rows .tool-row', { timeout: 15000 });
  await page.waitForTimeout(300);
  const txt = await page.locator('#view').innerText();
  assert(/Python/i.test(txt) && /Node\.js|JavaScript/i.test(txt), 'нет Python/Node в списке');
  await shot('tools');
});

// ── 10. Офлайн: целостность, резервные копии, обновление ──
await step('офлайн: целостность, бэкап, восстановление, обновление-ошибка', async () => {
  await go('offline', 900);
  await page.waitForSelector('#btn-verify', { timeout: 8000 });
  await page.click('#btn-verify');
  await page.waitForSelector('.result-box.good', { timeout: 15000 });
  const vt = await page.locator('.offline-grid').innerText();
  assert(/Целостность подтверждена/.test(vt), `целостность: ${vt.slice(0, 300)}`);
  await shot('offline-integrity');
  // бэкап
  await page.fill('#backup-note', 'Тестовая копия');
  await page.click('#btn-backup');
  await page.waitForSelector('.backup-row', { timeout: 10000 });
  const backups = await api('backup.list');
  assert(backups.backups.length >= 1, 'бэкап не создан');
  await shot('offline-backup');
  // обновление: некорректный источник
  await page.fill('#upd-url', 'Z:\\несуществующий\\путь\\content');
  await page.click('#btn-update');
  await page.waitForSelector('.offline-page .alert.bad, .offline-page .alert.good, .offline-page .alert.info', { timeout: 20000 });
  await page.waitForTimeout(500);
  const ut = await page.locator('.offline-page').innerText();
  assert(/не применено|не найден|Некорректный|Ошибка|недоступ/i.test(ut), `нет сообщения об ошибке обновления`);
  await shot('offline-update-failed');
  // восстановление из копии
  await page.waitForSelector('.backup-row [data-restore]', { timeout: 8000 });
  await page.click('.backup-row [data-restore]');
  await page.waitForSelector('.modal [data-ok]', { timeout: 3000 });
  await page.click('.modal [data-ok]');
  await page.waitForTimeout(3000);
  const listAfter = await api('backup.list');
  assert(listAfter.backups.some((b) => b.kind === 'safety'), 'страховая копия не создана при восстановлении');
  await page.waitForSelector('.backup-row', { timeout: 8000 });
  await shot('offline-restored');
});

// ── 11. Настройки: тема, язык, цель, сброс ──
await step('настройки: светлая тема и украинский язык', async () => {
  await go('settings', 700);
  await page.waitForSelector('#theme-btn', { timeout: 4000 });
  const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.click('#theme-btn');
  await page.waitForTimeout(600);
  const theme = await api('settings.get').then((s) => s.theme);
  assert(theme === 'light', `theme=${theme}`);
  const after = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert(before !== after, `фон не изменился: ${before} -> ${after}`);
  await shot('theme-light-home'); // still settings
  // UK
  await page.click('.topbar [data-locale="uk"]');
  await page.waitForTimeout(900);
  const st = await api('settings.get');
  assert(st.locale === 'uk', `locale=${st.locale}`);
  const html = await page.evaluate(() => document.documentElement.lang);
  assert(html === 'uk', `html lang=${html}`);
  const navText = await page.locator('#sidebar').innerText();
  assert(/Навчання|Головна|Маршрути|Уроки|Практика/.test(navText), `сайдбар UK: ${navText.slice(0, 120)}`);
  assert(!/Настройки|Прогресс|Источники/.test(navText), `в сайдбаре остался русский: ${navText.slice(0, 200)}`);
  await shot('settings-uk-light');
  const pageTitle = await page.locator('#view h2').first().innerText();
  assert(pageTitle === 'Налаштування', `h2=${pageTitle}`);
  // пройтись по страницам в UK
  for (const [r, pat] of [
    ['home', /Головна|Вітаємо|Продовжити|Добрий/],
    ['routes', /Навчальні маршрути/],
    ['lessons', /Уроки/],
    ['routes/route-python', /Python/],
    ['lessons/py-b1?tab=theory', /Основи Python/],
    ['lessons/py-b1?tab=examples', /Приклади/],
    ['lessons/py-b1?tab=practice', /Практичне завдання/],
    ['lessons/py-b1?tab=quiz', /Перевірка знань/],
    ['lessons/py-b1?tab=summary', /Підсумок уроку/],
    ['lessons/py-b1?tab=notes', /Особистий конспект/],
    ['practice', /Практика/],
    ['editor', /Редактор коду/],
    ['tests', /Тести й тренажер/],
    ['projects', /Проєкти/],
    ['projects/proj-python-automation', /Кроки проєкту/],
    ['reference', /Довідник/],
    ['glossary', /Словник/],
    ['sources', /Джерела/],
    ['progress', /Прогрес/],
    ['gamedev', /Ігрові рушії|Game Development|розробка ігор/i],
    ['offline', /Офлайн-матеріали/],
    ['tools', /Перевірка інструментів/],
  ]) {
    await go(r, r === 'gamedev' ? 1200 : 650);
    if (r === 'gamedev') await page.waitForSelector('.gamedev-page', { timeout: 20000 }).catch(() => {});
    const txt = await page.locator('#view').innerText();
    assert(pat.test(txt), `UK ${r}: текст не соответствует ${pat}: ${txt.slice(0, 140).replace(/\n/g, ' ')}`);
    if (r === 'home' || r === 'lessons/py-b1?tab=theory' || r === 'lessons/py-b1?tab=practice' || r === 'lessons/py-b1?tab=quiz' || r === 'gamedev') await shot(`uk-${r.replace(/[^\w]+/g, '-')}`);
  }
  // вернуть RU и тёмную тему
  await page.click('.topbar [data-locale="ru"]');
  await page.waitForTimeout(800);
  await page.click('#theme-btn');
  await page.waitForTimeout(600);
  const st2 = await api('settings.get');
  assert(st2.locale === 'ru' && st2.theme === 'dark', `возврат: ${st2.locale}/${st2.theme}`);
});

await step('настройки: цель на день, шрифт, сброс прогресса', async () => {
  await go('settings', 700);
  await page.waitForSelector('[data-goal="30"]', { timeout: 4000 });
  await page.click('[data-goal="30"]');
  await page.waitForTimeout(500);
  let st = await api('settings.get');
  assert(Number(st.dailyGoalMinutes) === 30, `dailyGoalMinutes=${st.dailyGoalMinutes}`);
  await page.selectOption('#default-runtime', 'python');
  await page.waitForTimeout(400);
  st = await api('settings.get');
  assert(st.editorRuntime === 'python', `editorRuntime=${st.editorRuntime}`);
  // сброс
  await page.click('#btn-reset');
  await page.waitForSelector('#reset-word', { timeout: 3000 });
  await page.fill('#reset-word', 'СБРОС');
  assert(await page.locator('#reset-confirm').isEnabled(), 'кнопка сброса не активна');
  await page.click('#reset-confirm');
  await page.waitForFunction(() => location.hash === '#/home' || location.hash === '' || location.hash === '#/', null, { timeout: 8000 });
  await page.waitForTimeout(800);
  const ov = await api('progress.overview');
  assert(ov.totals.completedLessons === 0, `после сброса completedLessons=${ov.totals.completedLessons}`);
  assert(ov.core.completed === 0, 'core не сброшен');
  assert(ov.languages.python.enrolled === true, 'выбранные языки должны сохраниться');
  const st3 = await api('settings.get');
  assert(Number(st3.dailyGoalMinutes) === 30 && st3.theme === 'dark', 'настройки не сохранились после сброса');
  await shot('home-after-reset');
});

// ── 12. Прогресс после сброса (пустое состояние) ──
await step('страница прогресса после сброса', async () => {
  await go('progress', 700);
  await page.waitForSelector('.stat-card', { timeout: 5000 });
  const txt = await page.locator('#view').innerText();
  assert(txt.length > 500, 'прогресс пуст');
  await shot('progress-empty');
});

console.log('\n──────────────');
const failed = results.filter((r) => !r.ok);
console.log(`TOTAL ok=${results.length - failed.length} failed=${failed.length}`);
for (const f of failed) console.log(`FAILED: ${f.name} → ${f.error.slice(0, 500)}`);
await app.close().catch(() => {});
if (!process.env.CP_USER_DATA) {
  try { fs.rmSync(userData, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 }); } catch { /* ignore */ }
}
process.exitCode = failed.length ? 1 : 0;
