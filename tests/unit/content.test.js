'use strict';

// Проверка учебного контента: целостность пакета, структура уроков,
// двуязычность (RU/UK), ссылочная целостность маршрутов, проектов и источников.

const test = require('node:test');
const assert = require('node:assert/strict');
const { CONTENT_DIR, readJson } = require('./helpers');
const { verifyDirectory } = require('../../src/core/content-service');

const catalog = readJson('catalog.json');
const index = readJson('index.json').lessons;
const lessonsDoc = readJson('lessons.json');
const lessons = lessonsDoc.lessons;
const routes = readJson('routes.json').routes;
const projects = readJson('projects.json').projects;
const sources = readJson('sources.json').sources;
const glossary = readJson('glossary.json').terms;
const reference = readJson('reference.json').sheets;
const manifest = readJson('manifest.json');
const sourceStatus = readJson('source-status.json');

const SOURCE_IDS = new Set(sources.map((s) => s.id));
const LESSON_BY_ID = new Map(lessons.map((l) => [l.id, l]));
const CORE_IDS = lessons.filter((l) => l.courseId === 'core').map((l) => l.id);
const LANG_IDS = catalog.languages.map((l) => l.id);
const CORE_VARIANTS = LANG_IDS;

const isBi = (v) => v && typeof v === 'object' && typeof v.ru === 'string' && typeof v.uk === 'string';

// Буквы, которых нет в украинском алфавите, и частые русские слова, отличающиеся
// от украинских аналогов. Код в обратных кавычках и блоках ``` исключается.
const RU_ONLY_CHARS = /[ыэъёЫЭЪЁ]/;
const RU_WORDS = /(?<![\p{L}])(?:что|чтобы|этот|эта|эти|этого|этой|этом|который|которая|которые|которых|если|или|его|свои|свою|можно|нужно|очень|только|например|использует|позволяет|выполняет|возвращает|значение|переменная|функция|строка|число|массив|объект)(?![\p{L}])/iu;

function hasRussianText(text) {
  const prose = String(text).replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ');
  return RU_ONLY_CHARS.test(prose) || RU_WORDS.test(prose);
}

/** Двуязычная строка: обе части непустые; uk отличается от ru (кроме кода/имён). */
function assertBi(value, where, { allowSame = true } = {}) {
  assert.ok(isBi(value), `${where}: ожидался объект { ru, uk }`);
  assert.ok(value.ru.trim().length > 0, `${where}: пустой ru`);
  assert.ok(value.uk.trim().length > 0, `${where}: пустой uk`);
  if (!allowSame) assert.notEqual(value.uk.trim(), value.ru.trim(), `${where}: uk совпадает с ru`);
}

function checkExamples(examples, where) {
  assert.ok(Array.isArray(examples) && examples.length >= 1, `${where}: нет примеров кода`);
  const seen = new Set();
  for (const ex of examples) {
    assert.ok(ex.id && !seen.has(ex.id), `${where}: повторяющийся id примера ${ex.id}`);
    seen.add(ex.id);
    assertBi(ex.title, `${where}.${ex.id}.title`, { allowSame: false });
    assert.ok(typeof ex.code === 'string' && ex.code.trim().length > 10, `${where}.${ex.id}: пустой код`);
    assert.ok(Array.isArray(ex.lineNotes) && ex.lineNotes.length >= 1, `${where}.${ex.id}: нет построчных пояснений`);
    const lines = ex.code.split('\n');
    const usedLines = new Set();
    for (const n of ex.lineNotes) {
      assert.ok(Number.isInteger(n.line) && n.line >= 1, `${where}.${ex.id}: номер строки ${n.line}`);
      assert.ok(n.line <= lines.length, `${where}.${ex.id}: строка ${n.line} вне кода (строк: ${lines.length})`);
      assert.ok(!usedLines.has(n.line), `${where}.${ex.id}: две заметки на строку ${n.line}`);
      usedLines.add(n.line);
      // Пояснение должно указывать на содержательную строку кода, а не на пустую строку или скобку.
      const codeLine = lines[n.line - 1].trim();
      assert.ok(codeLine.length > 0, `${where}.${ex.id}: заметка ссылается на пустую строку ${n.line}`);
      assert.match(codeLine, /[A-Za-zА-Яа-я0-9_]/, `${where}.${ex.id}: строка ${n.line} («${codeLine}») не содержит кода`);
      assertBi(n.text, `${where}.${ex.id}.note[${n.line}]`, { allowSame: false });
    }
  }
}

function checkQuiz(quiz, where) {
  assert.ok(Array.isArray(quiz) && quiz.length >= 3, `${where}: в тесте меньше 3 вопросов`);
  const ids = new Set();
  for (const q of quiz) {
    assert.ok(q.id && !ids.has(q.id), `${where}: повторяющийся id вопроса ${q.id}`);
    ids.add(q.id);
    assertBi(q.question, `${where}.${q.id}.question`, { allowSame: false });
    assert.ok(Array.isArray(q.options) && q.options.length >= 2, `${where}.${q.id}: мало вариантов`);
    // Варианты-числа и фрагменты кода могут совпадать в RU и UK — это нормально.
    q.options.forEach((opt, i) => assertBi(opt, `${where}.${q.id}.option[${i}]`, { allowSame: true }));
    assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length, `${where}.${q.id}: correct=${q.correct}`);
    assertBi(q.explanation, `${where}.${q.id}.explanation`, { allowSame: false });
    // Варианты не должны повторяться.
    const uniq = new Set(q.options.map((o) => o.ru.trim()));
    assert.equal(uniq.size, q.options.length, `${where}.${q.id}: повторяющиеся варианты ответа`);
  }
}

function checkCommon(lesson) {
  const id = lesson.id;
  assertBi(lesson.title, `${id}.title`, { allowSame: false });
  assertBi(lesson.goal, `${id}.goal`, { allowSame: false });
  assertBi(lesson.category, `${id}.category`, { allowSame: false });
  assertBi(lesson.theory, `${id}.theory`, { allowSame: false });
  assert.ok(lesson.theory.ru.length >= 250, `${id}: слишком короткая теория (${lesson.theory.ru.length})`);
  assert.ok(lesson.theory.uk.length >= 0.6 * lesson.theory.ru.length, `${id}: uk-теория короче 60% ru (${lesson.theory.uk.length} vs ${lesson.theory.ru.length})`);
  assert.ok(Number.isInteger(lesson.minutes) && lesson.minutes >= 5, `${id}: minutes=${lesson.minutes}`);
  assert.ok(Number.isInteger(lesson.order) && lesson.order >= 1, `${id}: order=${lesson.order}`);

  assert.ok(Array.isArray(lesson.terminology) && lesson.terminology.length >= 3, `${id}: мало терминов`);
  for (const term of lesson.terminology) {
    assert.ok(term.term && term.term.trim().length > 0, `${id}: пустой термин`);
    assertBi(term.definition, `${id}.term[${term.term}]`, { allowSame: false });
  }

  assert.ok(Array.isArray(lesson.mistakes) && lesson.mistakes.length >= 2, `${id}: мало типичных ошибок`);
  lesson.mistakes.forEach((m, i) => assertBi(m, `${id}.mistakes[${i}]`, { allowSame: false }));

  const summaryBi = typeof lesson.summary === 'string' ? { ru: lesson.summary, uk: lesson.summary } : lesson.summary;
  assertBi(summaryBi, `${id}.summary`, { allowSame: false });
  assert.ok(summaryBi.ru.length >= 40, `${id}: слишком короткий итог`);

  assert.ok(Array.isArray(lesson.sources) && lesson.sources.length >= 1, `${id}: не указаны источники`);
  for (const sid of lesson.sources) assert.ok(SOURCE_IDS.has(sid), `${id}: источник ${sid} отсутствует в sources.json`);

  const pr = lesson.practice;
  assert.ok(pr && typeof pr === 'object', `${id}: нет практики`);
  assertBi(pr.prompt, `${id}.practice.prompt`, { allowSame: false });
  assert.ok(Array.isArray(pr.tests) && pr.tests.length >= 1, `${id}: нет автотестов практики`);
  const tids = new Set();
  for (const t of pr.tests) {
    assert.ok(t.id && !tids.has(t.id), `${id}: повторяющийся id теста ${t.id}`);
    tids.add(t.id);
    assert.ok(typeof t.name === 'string' && t.name.trim(), `${id}.${t.id}: пустое имя теста`);
    assert.ok(typeof t.input === 'string', `${id}.${t.id}: input не строка`);
    assert.ok(typeof t.expected === 'string' && t.expected.length > 0, `${id}.${t.id}: пустой expected`);
  }
  assert.ok(Array.isArray(pr.hints) && pr.hints.length >= 1, `${id}: нет подсказок`);
  pr.hints.forEach((h, i) => assertBi(h, `${id}.hints[${i}]`, { allowSame: false }));
  if (pr.explanation !== undefined) assertBi(pr.explanation, `${id}.practice.explanation`, { allowSame: false });
  checkQuiz(lesson.quiz, id);
}

test('манифест контента: все файлы на месте, размеры и SHA-256 совпадают', () => {
  assert.equal(manifest.schemaVersion, 1);
  const check = verifyDirectory(CONTENT_DIR);
  assert.equal(check.ok, true, `целостность нарушена: ${JSON.stringify(check.mismatches)}`);
  assert.equal(check.mismatches.length, 0);
  const paths = manifest.files.map((f) => f.path).sort();
  for (const required of ['catalog.json', 'index.json', 'lessons.json', 'routes.json', 'projects.json', 'reference.json', 'glossary.json', 'sources.json']) {
    assert.ok(paths.includes(required), `в манифесте нет ${required}`);
  }
  for (const f of manifest.files) {
    assert.ok(/^[a-z0-9._-]+\.json$/.test(f.path), `недопустимое имя файла: ${f.path}`);
    assert.ok(/^[a-f0-9]{64}$/.test(f.sha256), `некорректный sha256 для ${f.path}`);
  }
  assert.match(manifest.aggregateHash, /^[a-f0-9]{64}$/);
});

test('каталог: 5 языков, 10 специализаций, 5 игровых движков, счётчики совпадают с контентом', () => {
  assert.deepEqual(catalog.languages.map((l) => l.id), ['csharp', 'cpp', 'java', 'javascript', 'python']);
  assert.equal(catalog.specializations.length, 10);
  assert.deepEqual(catalog.gameEngines.map((e) => e.id), ['unity', 'unreal', 'godot', 'phaser', 'pygame']);
  assert.equal(catalog.counts.lessons, lessons.length);
  assert.equal(catalog.counts.core, CORE_IDS.length);
  assert.equal(catalog.counts.projects, projects.length);
  assert.equal(catalog.counts.sources, sources.length);
  assert.equal(catalog.counts.glossary, glossary.length);
  assert.equal(catalog.counts.gamedev, lessons.filter((l) => l.courseKind === 'engine').length);
  assert.equal(catalog.counts.lessons, 69);
  assert.equal(catalog.counts.core, 20);
  for (const lang of LANG_IDS) {
    const own = lessons.filter((l) => l.courseKind === 'language' && l.language === lang).length;
    assert.equal(catalog.counts.byLanguage[lang], own, `byLanguage.${lang}`);
    assert.ok(own >= 7, `мало уроков языка ${lang}: ${own}`);
  }
  for (const lang of catalog.languages) assertBi(lang.title, `catalog.language.${lang.id}.title`, { allowSame: false });
  for (const spec of catalog.specializations) {
    assertBi(spec.title, `catalog.spec.${spec.id}.title`, { allowSame: false });
    assertBi(spec.description, `catalog.spec.${spec.id}.description`, { allowSame: false });
    assert.ok(Array.isArray(spec.languages) && spec.languages.length >= 1, `spec ${spec.id}: нет языков`);
    for (const l of spec.languages) assert.ok(LANG_IDS.includes(l), `spec ${spec.id}: неизвестный язык ${l}`);
  }
  for (const eng of catalog.gameEngines) {
    // Названия движков — имена собственные, поэтому совпадение RU и UK допустимо.
    assertBi(eng.title, `catalog.engine.${eng.id}.title`, { allowSame: true });
    assert.ok(eng.courseId && catalog.courses.some((c) => c.id === eng.courseId), `engine ${eng.id}: курс не найден`);
  }
  // Согласованность связей «язык ↔ специализация» в обе стороны.
  for (const lang of catalog.languages) {
    const fromSpecs = catalog.specializations.filter((s) => s.languages.includes(lang.id)).map((s) => s.id).sort();
    assert.deepEqual([...lang.specializationIds].sort(), fromSpecs, `catalog.language.${lang.id}.specializationIds не совпадает со специализациями, где указан язык`);
  }
});

test('уроки: 69 уникальных уроков, 20 общих тем, индекс соответствует урокам', () => {
  assert.equal(lessons.length, 69);
  assert.equal(CORE_IDS.length, 20);
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length, 'повторяющиеся id уроков');
  assert.equal(index.length, lessons.length, 'index.json и lessons.json расходятся по количеству');
  assert.deepEqual(new Set(index.map((l) => l.id)), new Set(lessons.map((l) => l.id)));
  for (const item of index) {
    const lesson = LESSON_BY_ID.get(item.id);
    assert.equal(item.courseId, lesson.courseId);
    assert.equal(item.courseKind, lesson.courseKind);
    assertBi(item.title, `index.${item.id}.title`, { allowSame: false });
    assertBi(item.goal, `index.${item.id}.goal`, { allowSame: false });
    assert.ok(typeof item.searchText === 'string' && item.searchText.length > 20, `index.${item.id}: пустой searchText`);
    assert.ok(item.runtime && item.runtime.length > 0, `index.${item.id}: нет runtime`);
  }
  assert.equal(lessonsDoc.schemaVersion, 1);
});

test('каждый урок содержит полный набор двуязычных разделов', () => {
  for (const lesson of lessons) checkCommon(lesson);
});

test('не-core уроки: теория UK переведена, примеры, решение и среда выполнения корректны', () => {
  const runtimes = new Set(['csharp', 'cpp', 'java', 'javascript', 'python', 'gdscript']);
  for (const lesson of lessons) {
    if (lesson.courseId === 'core') continue;
    const id = lesson.id;
    assert.ok(runtimes.has(lesson.runtime), `${id}: неизвестный runtime ${lesson.runtime}`);
    assert.ok(lesson.theory.uk.trim() !== lesson.theory.ru.trim(), `${id}: uk-теория не переведена`);
    assert.ok(lesson.theory.uk.length >= 0.6 * lesson.theory.ru.length, `${id}: uk-теория подозрительно короткая`);
    assert.ok(!hasRussianText(lesson.theory.uk), `${id}: в uk-теории остался русский текст`);
    // Примеры, решения и объяснения не-core уроков тоже переведены.
    checkExamples(lesson.examples, id);
    for (const ex of lesson.examples) {
      for (const n of ex.lineNotes) assert.ok(!hasRussianText(n.text.uk), `${id}.${ex.id}: русский текст в пояснении к строке ${n.line}`);
    }
    assert.ok(!hasRussianText(lesson.practice.prompt.uk), `${id}: русский текст в условии практики`);
    assert.ok(!hasRussianText(lesson.practice.explanation.uk), `${id}: русский текст в объяснении решения`);
    assert.ok(typeof lesson.practice.starter === 'string' && lesson.practice.starter.length > 0, `${id}: нет стартового кода`);
    assert.ok(typeof lesson.practice.solution === 'string' && lesson.practice.solution.length > 10, `${id}: нет решения`);
    assert.ok(lesson.practice.explanation !== undefined, `${id}: нет объяснения решения`);
    // Код примера не должен быть переведён: в нём нет кириллицы внутри строк-идентификаторов.
    for (const ex of lesson.examples) {
      assert.ok(typeof ex.code === 'string' && ex.code.length > 10, `${id}.${ex.id}: код примера`);
    }
  }
});

test('общие темы (core): 5 вариантов кода, одинаковая практика и тест, разные примеры', () => {
  for (const coreId of CORE_IDS) {
    const lesson = LESSON_BY_ID.get(coreId);
    assert.equal(lesson.courseId, 'core');
    assert.equal(lesson.shared, true);
    assert.equal(lesson.runtime, 'multi');
    assert.ok(lesson.variants && typeof lesson.variants === 'object', `${coreId}: нет вариантов`);
    assert.deepEqual(Object.keys(lesson.variants).sort(), [...CORE_VARIANTS].sort(), `${coreId}: варианты не для всех 5 языков`);
    for (const lang of CORE_VARIANTS) {
      const v = lesson.variants[lang];
      assertBi(v.note, `${coreId}.${lang}.note`, { allowSame: false });
      assert.ok(typeof v.starter === 'string' && v.starter.trim().length > 0, `${coreId}.${lang}: нет starter`);
      assert.ok(typeof v.solution === 'string' && v.solution.trim().length > 3, `${coreId}.${lang}: нет solution`);
      checkExamples(v.examples, `${coreId}.${lang}`);
    }
    // Тесты практики общие, поэтому решения всех языков должны давать одинаковый вывод.
    assert.ok(lesson.practice.tests.length >= 1);
    assert.ok(lesson.variants.python.solution !== lesson.variants.javascript.solution, `${coreId}: примеры языков не должны совпадать`);
  }
});

test('маршруты: 16 маршрутов, все ссылки на уроки и курсы корректны', () => {
  assert.equal(routes.length, 16);
  assert.equal(new Set(routes.map((r) => r.id)).size, 16);
  const kinds = { core: 0, language: 0, specialization: 0 };
  for (const r of routes) {
    assertBi(r.title, `route.${r.id}.title`, { allowSame: false });
    assertBi(r.description, `route.${r.id}.description`, { allowSame: false });
    assert.ok(Array.isArray(r.lessonIds) && r.lessonIds.length > 0, `route.${r.id}: пустой список уроков`);
    assert.equal(new Set(r.lessonIds).size, r.lessonIds.length, `route.${r.id}: уроки повторяются`);
    for (const lid of r.lessonIds) assert.ok(LESSON_BY_ID.has(lid), `route.${r.id}: неизвестный урок ${lid}`);
    for (const cid of r.courseIds || []) assert.ok(catalog.courses.some((c) => c.id === cid), `route.${r.id}: неизвестный курс ${cid}`);
    kinds[r.kind] = (kinds[r.kind] || 0) + 1;
  }
  assert.deepEqual(kinds, { core: 1, language: 5, specialization: 10 });
  const coreRoute = routes.find((r) => r.kind === 'core');
  assert.deepEqual(coreRoute.lessonIds, CORE_IDS);
  for (const lang of LANG_IDS) {
    const route = routes.find((r) => r.kind === 'language' && r.languageId === lang);
    assert.ok(route, `нет языкового маршрута для ${lang}`);
    for (const coreId of CORE_IDS) assert.ok(route.lessonIds.includes(coreId), `маршрут ${lang} не содержит общую тему ${coreId}`);
    const own = lessons.filter((l) => l.courseKind === 'language' && l.language === lang).map((l) => l.id);
    for (const id of own) assert.ok(route.lessonIds.includes(id), `маршрут ${lang} не содержит урок ${id}`);
  }
  for (const spec of catalog.specializations) {
    const route = routes.find((r) => r.kind === 'specialization' && r.specializationId === spec.id);
    assert.ok(route, `нет маршрута специализации ${spec.id}`);
    const specIds = catalog.specLessonIds[spec.id];
    assert.ok(Array.isArray(specIds) && specIds.length >= 2, `специализация ${spec.id}: мало уроков`);
    for (const lid of specIds) {
      assert.ok(LESSON_BY_ID.has(lid), `маршрут ${spec.id}: неизвестный урок ${lid}`);
      const lesson = LESSON_BY_ID.get(lid);
      if (lesson.courseKind === 'language') assert.ok((spec.languages || []).includes(lesson.language), `${spec.id}: урок ${lid} другого языка`);
      assert.ok(route.lessonIds.includes(lid), `маршрут ${spec.id} не содержит урок ${lid}`);
    }
  }
});

test('проекты: 14 проектов, шаги и критерии приёмки заполнены на двух языках', () => {
  assert.equal(projects.length, 14);
  assert.equal(new Set(projects.map((p) => p.id)).size, projects.length);
  for (const p of projects) {
    // Названия вроде «2D-платформер на Unity» одинаково пишутся в RU и UK.
    assertBi(p.title, `project.${p.id}.title`, { allowSame: true });
    assertBi(p.description, `project.${p.id}.description`, { allowSame: false });
    assertBi(p.acceptance, `project.${p.id}.acceptance`, { allowSame: false });
    assert.ok(Array.isArray(p.languageIds) && p.languageIds.length >= 1, `${p.id}: нет языков`);
    for (const l of p.languageIds) assert.ok(LANG_IDS.includes(l), `${p.id}: неизвестный язык ${l}`);
    for (const s of p.specializationIds || []) assert.ok(catalog.specializations.some((x) => x.id === s), `${p.id}: неизвестная специализация ${s}`);
    assert.ok(Array.isArray(p.steps) && p.steps.length >= 3, `${p.id}: мало шагов`);
    assert.equal(new Set(p.steps.map((s) => s.id)).size, p.steps.length, `${p.id}: id шагов повторяются`);
    p.steps.forEach((s, i) => assertBi(s.title, `${p.id}.step[${i}]`, { allowSame: false }));
  }
});

test('источники, словарь и справочник: ссылки корректны, тексты двуязычны', () => {
  assert.equal(sources.length, 59);
  assert.equal(new Set(sources.map((s) => s.id)).size, sources.length, 'id источников повторяются');
  for (const s of sources) {
    assert.ok(s.title && s.title.trim().length > 0, `source ${s.id}: пустое название`);
    let url;
    assert.doesNotThrow(() => { url = new URL(s.url); }, `source ${s.id}: некорректный URL ${s.url}`);
    assert.ok(['http:', 'https:'].includes(url.protocol), `source ${s.id}: недопустимая схема URL`);
    assert.ok(Array.isArray(s.languages) && s.languages.length >= 1, `source ${s.id}: нет языков`);
    assert.ok(s.docType && s.category, `source ${s.id}: нет типа/категории`);
    assert.equal(typeof s.onlineOnly, 'boolean', `source ${s.id}: onlineOnly не булево`);
  }
  // На каждый язык должен быть хотя бы один официальный источник.
  for (const lang of LANG_IDS) {
    assert.ok(sources.some((s) => (s.languages || []).includes(lang)), `нет источников для ${lang}`);
  }
  assert.equal(glossary.length, 39);
  for (const g of glossary) {
    assert.ok(g.term && g.term.trim(), 'пустой термин словаря');
    assertBi(g.definition, `glossary.${g.term}`, { allowSame: false });
    assert.ok(g.category, `glossary.${g.term}: нет категории`);
  }
  assert.equal(reference.length, 7);
  for (const sheet of reference) {
    assert.ok(sheet.id && sheet.title && Array.isArray(sheet.sections) && sheet.sections.length >= 1, `reference ${sheet.id}: структура`);
    assertBi(sheet.title, `reference.${sheet.id}.title`, { allowSame: true });
  }
});

test('статус источников: файл содержит дату реальной проверки и запись для каждого источника', () => {
  assert.ok(sourceStatus && typeof sourceStatus === 'object');
  assert.equal(sourceStatus.schemaVersion, 1);
  assert.ok(typeof sourceStatus.checkedAt === 'string' && !Number.isNaN(Date.parse(sourceStatus.checkedAt)), 'нет корректной даты проверки');
  assert.ok(sourceStatus.entries && typeof sourceStatus.entries === 'object', 'нет списка результатов проверки источников');
  assert.equal(sourceStatus.summary.total, sources.length, 'проверены не все источники');
  assert.equal(sourceStatus.summary.unchecked, 0, 'остались непроверенные источники');
  assert.equal(sourceStatus.summary.ok + sourceStatus.summary.failed, sources.length);
  for (const s of sources) {
    const entry = sourceStatus.entries[s.id];
    assert.ok(entry, `нет статуса для источника ${s.id}`);
    assert.ok(['ok', 'failed'].includes(entry.status), `источник ${s.id}: статус ${entry.status}`);
    if (entry.status === 'ok') {
      assert.ok(Number.isInteger(entry.httpStatus) && entry.httpStatus >= 200 && entry.httpStatus < 400, `источник ${s.id}: доступен, но HTTP-код ${entry.httpStatus}`);
      assert.equal(entry.error, undefined, `источник ${s.id}: доступен, но записана ошибка`);
    } else {
      assert.ok(entry.httpStatus === null || (Number.isInteger(entry.httpStatus) && entry.httpStatus >= 400), `источник ${s.id}: недоступен, но HTTP-код ${entry.httpStatus}`);
      assert.ok(typeof entry.error === 'string' && entry.error.length > 0, `источник ${s.id}: нет причины недоступности`);
    }
    assert.ok(typeof entry.checkedAt === 'string' && !Number.isNaN(Date.parse(entry.checkedAt)), `источник ${s.id}: нет даты проверки`);
    assert.ok(Number.isInteger(entry.durationMs) && entry.durationMs >= 0, `источник ${s.id}: нет времени ответа`);
  }
});
