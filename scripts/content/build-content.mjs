// Сборка учебного контента из JS-модулей в JSON, проверка целостности и SHA-256 манифест.
// Запуск: npm run content:build  (node scripts/content/build-content.mjs)

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { t } from './lib.mjs';
import { LANGUAGES, SPECIALIZATIONS, GAME_ENGINES } from './catalog.mjs';
import { SOURCES, SOURCE_MAP } from './sources.mjs';
import { PROJECTS, REFERENCE, GLOSSARY } from './extras.mjs';
import { CORE_01_05 } from './core-01-05.mjs';
import { CORE_06_10 } from './core-06-10.mjs';
import { CORE_11_15 } from './core-11-15.mjs';
import { CORE_16_20 } from './core-16-20.mjs';
import { CSHARP_LESSONS } from './lang-csharp.mjs';
import { CPP_LESSONS } from './lang-cpp.mjs';
import { JAVA_LESSONS } from './lang-java.mjs';
import { JAVASCRIPT_LESSONS } from './lang-javascript.mjs';
import { PYTHON_LESSONS } from './lang-python.mjs';
import { GAMEDEV_UNITY } from './gamedev-unity.mjs';
import { GAMEDEV_UNREAL } from './gamedev-unreal.mjs';
import { GAMEDEV_GODOT } from './gamedev-godot.mjs';
import { GAMEDEV_PHASER } from './gamedev-phaser.mjs';
import { GAMEDEV_PYGAME } from './gamedev-pygame.mjs';
import { loadTheoryUk } from './theory-uk.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const SCHEMA_VERSION = 1;
const CONTENT_VERSION = '1.0.1';
const EXPECTED_CORE = 20;
const EXPECTED_GAMEDEV = 10;

const errors = [];
const fail = (msg) => errors.push(msg);

// Литеральные последовательности \n и \t в тестовых данных превращаем в реальные символы.
const normalizeTestText = (value) => {
  if (typeof value !== 'string') return value ?? '';
  return value.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\r\n/g, '\n');
};

const sortById = (a, b) => String(a.id).localeCompare(String(b.id));

// ─────────────────────────── Курсы ───────────────────────────
const CORE_COURSE = {
  id: 'core', kind: 'core', icon: '🧭', color: '#7c5cff', order: 0,
  language: 'multi', runtime: null, level: 'beginner', sequential: true,
  title: t('Общие основы программирования', 'Загальні основи програмування'),
  description: t(
    '20 фундаментальных тем, общих для всех языков: алгоритмы, структуры данных, ООП, Git, тестирование и безопасность. Каждая тема один раз объясняется по-русски и по-украински и сразу показывается на всех пяти языках.',
    '20 фундаментальних тем, спільних для всіх мов: алгоритми, структури даних, ООП, Git, тестування й безпека. Кожна тема один раз пояснюється українською та російською й одразу показується всіма п’ятьма мовами.'
  ),
};

const languageCourses = LANGUAGES.map((lang) => ({
  id: lang.id, kind: 'language', icon: lang.icon, color: lang.color, accent: lang.accent, order: lang.id === 'csharp' ? 10 : lang.id === 'cpp' ? 11 : lang.id === 'java' ? 12 : lang.id === 'javascript' ? 13 : 14,
  language: lang.id, runtime: lang.runtime, level: 'beginner', extension: lang.extension,
  title: lang.title, tagline: lang.tagline, description: lang.description,
  specIds: lang.specializationIds, projectIds: lang.projectIds,
}));

const ENGINE_COURSE_TITLES = {
  unity: t('Unity: разработка игр на C#', 'Unity: розробка ігор на C#'),
  unreal: t('Unreal Engine: игры на C++', 'Unreal Engine: ігри на C++'),
  godot: t('Godot Engine: GDScript и C#', 'Godot Engine: GDScript і C#'),
  phaser: t('Phaser: 2D-игры на JavaScript', 'Phaser: 2D-ігри на JavaScript'),
  pygame: t('Pygame: 2D-игры на Python', 'Pygame: 2D-ігри на Python'),
};

const engineCourses = GAME_ENGINES.map((eng, index) => ({
  id: eng.courseId, kind: 'engine', icon: eng.icon, color: eng.color, order: 20 + index,
  language: eng.language, runtime: eng.language, engine: eng.id, level: 'specialization',
  modes: eng.modes, title: ENGINE_COURSE_TITLES[eng.id] || eng.title, tagline: eng.tagline, description: eng.description,
  docsUrl: eng.docsUrl, apiUrl: eng.apiUrl, learnUrl: eng.learnUrl, installNote: eng.installNote,
  specIds: SPECIALIZATIONS.filter((s) => (s.courses || []).includes(eng.courseId)).map((s) => s.id),
}));

const COURSES = [CORE_COURSE, ...languageCourses, ...engineCourses];
const COURSE_MAP = Object.fromEntries(COURSES.map((c) => [c.id, c]));

// ─────────────────────────── Уроки ───────────────────────────
const rawLessons = [
  ...CORE_01_05, ...CORE_06_10, ...CORE_11_15, ...CORE_16_20,
  ...CSHARP_LESSONS, ...CPP_LESSONS, ...JAVA_LESSONS, ...JAVASCRIPT_LESSONS, ...PYTHON_LESSONS,
  ...GAMEDEV_UNITY, ...GAMEDEV_UNREAL, ...GAMEDEV_GODOT, ...GAMEDEV_PHASER, ...GAMEDEV_PYGAME,
];

const THEORY_UK = loadTheoryUk();

const seenIds = new Set();
const lessons = rawLessons.map((raw) => {
  const lesson = JSON.parse(JSON.stringify(raw));
  if (seenIds.has(lesson.id)) fail(`Дублирующийся id урока: ${lesson.id}`);
  seenIds.add(lesson.id);

  // Украинский перевод теории: для общих тем и уроков конкретных языков/движков.
  if (lesson.theory && !lesson.theory.uk) {
    if (THEORY_UK[lesson.id]) lesson.theory.uk = THEORY_UK[lesson.id];
    else fail(`${lesson.id}: нет украинского перевода теории`);
  }

  const course = COURSE_MAP[lesson.courseId];
  if (!course) {
    fail(`${lesson.id}: неизвестный курс ${lesson.courseId}`);
  } else {
    lesson.category = course.title;
    lesson.courseKind = course.kind;
  }
  if (!lesson.syntax) lesson.syntax = lesson.language;
  if (!lesson.runtime) lesson.runtime = lesson.language;
  if (lesson.courseId !== 'core' && (!Array.isArray(lesson.examples) || !lesson.examples.length)) {
    fail(`${lesson.id}: нет примеров кода`);
  }
  if (lesson.courseId === 'core') {
    for (const lang of LANGUAGES.map((l) => l.id)) {
      const v = lesson.variants?.[lang];
      if (!v) { fail(`${lesson.id}: нет варианта ${lang}`); continue; }
      if (!v.solution || !v.examples?.length) fail(`${lesson.id}/${lang}: неполный вариант`);
    }
  }
  // Решение урока конкретного языка/движка хранится в practice.solution.
  if (lesson.practice && !lesson.practice.solution && lesson.courseId !== 'core') fail(`${lesson.id}: нет решения`);
  if (lesson.courseId !== 'core' && Array.isArray(lesson.terminology)) {
    for (const term of lesson.terminology) {
      if (!term.term || !term.definition?.ru || !term.definition?.uk) fail(`${lesson.id}: термин без перевода`);
    }
  }
  if (!lesson.quiz || lesson.quiz.length < 3) fail(`${lesson.id}: меньше 3 вопросов теста`);
  for (const q of lesson.quiz || []) {
    if (!q.question?.ru || !q.question?.uk) fail(`${lesson.id}/${q.id}: вопрос без перевода`);
    if (!Array.isArray(q.options) || q.correct < 0 || q.correct >= q.options.length) fail(`${lesson.id}/${q.id}: некорректный correct`);
    (q.options || []).forEach((o, i) => { if (!o.ru || !o.uk) fail(`${lesson.id}/${q.id}: вариант ${i} без перевода`); });
    if (!q.explanation?.ru || !q.explanation?.uk) fail(`${lesson.id}/${q.id}: нет объяснения`);
  }
  for (const s of lesson.sources || []) if (!SOURCE_MAP[s]) fail(`${lesson.id}: неизвестный источник ${s}`);
  if (!lesson.practice?.prompt?.ru || !lesson.practice?.prompt?.uk) fail(`${lesson.id}: нет условия практики`);
  if (!lesson.practice?.tests?.length) fail(`${lesson.id}: нет тестов практики`);
  for (const test of lesson.practice?.tests || []) {
    test.input = normalizeTestText(test.input);
    test.expected = normalizeTestText(test.expected);
  }
  if (lesson.courseId === 'core') {
    if (!lesson.practice.explanation?.ru || !lesson.practice.explanation?.uk) fail(`${lesson.id}: нет объяснения решения`);
  }
  const checkExamples = (examples, where) => {
    for (const ex of examples || []) {
      if (!ex.code) fail(`${where}/${ex.id}: пустой пример`);
      const lineCount = String(ex.code).split('\n').length;
      for (const n of ex.lineNotes || []) {
        if (!n.text?.ru || !n.text?.uk) fail(`${where}/${ex.id}: заметка без перевода`);
        if (!Number.isInteger(n.line) || n.line < 1 || n.line > lineCount) {
          fail(`${where}/${ex.id}: пояснение ссылается на строку ${n.line}, а в коде ${lineCount} строк`);
        }
      }
    }
  };
  checkExamples(lesson.examples, lesson.id);
  for (const lang of Object.keys(lesson.variants || {})) checkExamples(lesson.variants[lang].examples, `${lesson.id}/${lang}`);
  for (const f of ['title', 'goal', 'theory', 'summary']) {
    if (!lesson[f]?.ru || !lesson[f]?.uk) fail(`${lesson.id}: поле ${f} не двуязычное`);
  }
  if (lesson.theory && lesson.theory.ru && lesson.theory.uk) {
    const ru = lesson.theory.ru; const uk = lesson.theory.uk;
    if (ru === uk) fail(`${lesson.id}: украинская теория совпадает с русской`);
    else if (uk.length < ru.length * 0.6) fail(`${lesson.id}: украинская теория подозрительно короче русской (${uk.length} vs ${ru.length})`);
    else if (lesson.courseId !== 'core') {
      // Для уроков конкретных языков/движков переводы сохраняют структуру оригинала.
      const sig = (s) => `${(s.match(/^##\s+/gm) || []).length}:${(s.match(/```/g) || []).length}:${(s.match(/`/g) || []).length}`;
      if (sig(ru) !== sig(uk)) fail(`${lesson.id}: структура украинской теории отличается от русской (${sig(ru)} vs ${sig(uk)})`);
    }
  }
  return lesson;
});

const coreLessons = lessons.filter((l) => l.courseId === 'core').sort((a, b) => a.order - b.order);
const lessonById = new Map(lessons.map((l) => [l.id, l]));

if (coreLessons.length !== EXPECTED_CORE) fail(`Ожидалось ${EXPECTED_CORE} общих уроков, получено ${coreLessons.length}`);
const gamedevLessons = lessons.filter((l) => l.courseKind === 'engine');
if (gamedevLessons.length !== EXPECTED_GAMEDEV) fail(`Ожидалось ${EXPECTED_GAMEDEV} уроков по движкам, получено ${gamedevLessons.length}`);

// Уроки курса
for (const course of COURSES) {
  course.lessonIds = lessons
    .filter((l) => l.courseId === course.id)
    .sort((a, b) => a.order - b.order)
    .map((l) => l.id);
  if (!course.lessonIds.length) fail(`Курс ${course.id} без уроков`);
}

// Уроки специализации: по тегам (кроме core-уроков) + все уроки движковых курсов специализации.
const specLessonIds = {};
for (const spec of SPECIALIZATIONS) {
  const ids = [];
  for (const l of lessons) {
    if (l.courseKind === 'core') continue;
    const tagged = (l.tags || []).includes(spec.id);
    const engineCourse = l.courseKind === 'engine' && (spec.courses || []).includes(l.courseId);
    if (tagged || engineCourse) ids.push(l.id);
  }
  specLessonIds[spec.id] = [...new Set(ids)];
  if (!specLessonIds[spec.id].length) fail(`Специализация ${spec.id} не имеет уроков`);
}

// Уроки специализаций для конкретного языка (движковые курсы + уроки других курсов, помеченные специализацией языка)
const engineSpecLessonsForLang = (langId) => {
  const lang = LANGUAGES.find((l) => l.id === langId);
  return lessons
    .filter((l) => l.courseKind === 'engine')
    .filter((l) => l.language === langId || l.runtime === langId)
    .filter((l) => (l.tags || []).some((tag) => lang.specializationIds.includes(tag)))
    .sort((a, b) => {
      const ca = COURSES.findIndex((c) => c.id === a.courseId);
      const cb = COURSES.findIndex((c) => c.id === b.courseId);
      return ca - cb || a.order - b.order;
    })
    .map((l) => l.id);
};

// ─────────────────────────── Маршруты ───────────────────────────
const ROUTES = [];
ROUTES.push({
  id: 'route-core', kind: 'core', icon: CORE_COURSE.icon, color: CORE_COURSE.color, order: 0,
  title: CORE_COURSE.title, description: CORE_COURSE.description,
  courseIds: ['core'], lessonIds: [...CORE_COURSE.lessonIds],
});
for (const lang of LANGUAGES) {
  const specIds = engineSpecLessonsForLang(lang.id);
  ROUTES.push({
    id: `route-${lang.id}`, kind: 'language', languageId: lang.id, icon: lang.icon, color: lang.color, order: langCoursesOrder(lang.id),
    title: lang.title, description: lang.description, tagline: lang.tagline,
    courseIds: ['core', lang.id], specLessonIds: specIds,
    lessonIds: [...CORE_COURSE.lessonIds, ...COURSE_MAP[lang.id].lessonIds, ...specIds],
    baseCount: CORE_COURSE.lessonIds.length + COURSE_MAP[lang.id].lessonIds.length,
  });
}
for (const spec of SPECIALIZATIONS) {
  const ids = specLessonIds[spec.id];
  ROUTES.push({
    id: `route-${spec.id}`, kind: 'specialization', specializationId: spec.id, icon: spec.icon, color: spec.color, order: 100 + SPECIALIZATIONS.indexOf(spec),
    title: spec.title, description: spec.description, courseIds: spec.courses || [], lessonIds: ids,
  });
}
function langCoursesOrder(id) {
  return ['csharp', 'cpp', 'java', 'javascript', 'python'].indexOf(id) + 1;
}

// ─────────────────────────── Проверка проектов, справочника, глоссария ───────────────────────────
const projectIds = new Set(PROJECTS.map((p) => p.id));
for (const lang of LANGUAGES) {
  for (const pid of lang.projectIds) if (!projectIds.has(pid)) fail(`Язык ${lang.id}: проект ${pid} не найден`);
}
for (const p of PROJECTS) {
  if (!p.title?.ru || !p.title?.uk || !p.description?.ru || !p.description?.uk || !p.acceptance?.ru || !p.acceptance?.uk) fail(`Проект ${p.id}: неполные переводы`);
  if (!p.languageIds?.length) fail(`Проект ${p.id}: не указаны языки`);
  for (const lid of p.languageIds) if (!LANGUAGES.some((l) => l.id === lid)) fail(`Проект ${p.id}: неизвестный язык ${lid}`);
  for (const sid of p.specializationIds) if (!SPECIALIZATIONS.some((s) => s.id === sid)) fail(`Проект ${p.id}: неизвестная специализация ${sid}`);
  for (const st of p.steps) if (!st.title?.ru || !st.title?.uk) fail(`Проект ${p.id}/${st.id}: нет перевода шага`);
  if (p.engine && !GAME_ENGINES.some((e) => e.id === p.engine)) fail(`Проект ${p.id}: неизвестный движок ${p.engine}`);
}
for (const s of REFERENCE) {
  if (!s.title?.ru || !s.title?.uk) fail(`Справочник ${s.id}: нет заголовка`);
  for (const sec of s.sections) {
    if (!sec.title?.ru || !sec.title?.uk) fail(`Справочник ${s.id}: раздел без перевода`);
    for (const item of sec.items) if (!item.title || !item.text) fail(`Справочник ${s.id}/${sec.title.ru}: пустой пункт`);
  }
}
for (const g of GLOSSARY) {
  if (!g.term || !g.definition?.ru || !g.definition?.uk) fail(`Глоссарий: неполный термин ${g.term}`);
}

// ─────────────────────────── Индекс и поисковые тексты ───────────────────────────
const searchText = (lesson) => {
  const parts = [
    lesson.title.ru, lesson.title.uk, lesson.goal.ru, lesson.goal.uk,
    lesson.summary?.ru, lesson.summary?.uk, ...(lesson.tags || []),
    ...(lesson.terminology || []).map((x) => x.term),
    ...(lesson.practice?.prompt ? [lesson.practice.prompt.ru, lesson.practice.prompt.uk] : []),
  ];
  return parts.filter(Boolean).join(' ').toLowerCase();
};

// Для общих уроков в индекс попадает текст всех вариантов (примеры кода не индексируются).
const index = lessons.map((l) => ({
  id: l.id, courseId: l.courseId, courseKind: l.courseKind, shared: Boolean(l.shared),
  language: l.language, syntax: l.syntax, runtime: l.runtime, engine: l.engine || null,
  level: l.level, order: l.order, minutes: l.minutes, tags: l.tags || [],
  title: l.title, goal: l.goal, category: l.category, sources: l.sources || [],
  searchText: searchText(l),
}));

// ─────────────────────────── Запись файлов ───────────────────────────
fs.mkdirSync(CONTENT_DIR, { recursive: true });
const writeJson = (name, data) => {
  const file = path.join(CONTENT_DIR, name);
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return file;
};

const builtAt = new Date().toISOString();

const catalog = {
  schemaVersion: SCHEMA_VERSION, contentVersion: CONTENT_VERSION, builtAt,
  languages: LANGUAGES, specializations: SPECIALIZATIONS, gameEngines: GAME_ENGINES,
  courses: COURSES, routes: ROUTES, specLessonIds,
  counts: {
    lessons: lessons.length, core: coreLessons.length,
    byLanguage: Object.fromEntries(LANGUAGES.map((l) => [l.id, COURSE_MAP[l.id].lessonIds.length])),
    gamedev: gamedevLessons.length, projects: PROJECTS.length, sources: SOURCES.length, glossary: GLOSSARY.length,
  },
};
writeJson('catalog.json', catalog);
writeJson('lessons.json', { schemaVersion: SCHEMA_VERSION, contentVersion: CONTENT_VERSION, builtAt, lessons });
writeJson('index.json', { schemaVersion: SCHEMA_VERSION, contentVersion: CONTENT_VERSION, builtAt, lessons: index });
writeJson('projects.json', { schemaVersion: SCHEMA_VERSION, projects: PROJECTS });
writeJson('reference.json', { schemaVersion: SCHEMA_VERSION, sheets: REFERENCE });
writeJson('glossary.json', { schemaVersion: SCHEMA_VERSION, terms: GLOSSARY });
writeJson('sources.json', { schemaVersion: SCHEMA_VERSION, sources: SOURCES });
writeJson('routes.json', { schemaVersion: SCHEMA_VERSION, routes: ROUTES });

// Статус источников: сохраняем результаты последней реальной проверки, если они есть.
const statusFile = path.join(CONTENT_DIR, 'source-status.json');
if (!fs.existsSync(statusFile)) {
  writeJson('source-status.json', {
    schemaVersion: 1, checkedAt: null, method: 'network-check',
    summary: { total: SOURCES.length, ok: 0, failed: 0, unchecked: SOURCES.length },
    entries: Object.fromEntries(SOURCES.map((s) => [s.id, { status: 'unchecked' }])),
  });
}

// ─────────────────────────── Манифест SHA-256 ───────────────────────────
const contentFiles = fs.readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.json') && f !== 'manifest.json').sort();
const manifestFiles = contentFiles.map((name) => {
  const data = fs.readFileSync(path.join(CONTENT_DIR, name));
  return { path: name, size: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') };
});
const aggregate = crypto.createHash('sha256').update(manifestFiles.map((f) => `${f.path}:${f.sha256}`).join('\n')).digest('hex');
writeJson('manifest.json', {
  schemaVersion: SCHEMA_VERSION, contentVersion: CONTENT_VERSION, builtAt, aggregateHash: aggregate, files: manifestFiles,
});

// ─────────────────────────── Отчёт ───────────────────────────
if (errors.length) {
  console.error(`\nСборка контента: ${errors.length} ошибок(и):`);
  for (const e of errors.slice(0, 60)) console.error('  - ' + e);
  process.exit(1);
}

const langCounts = LANGUAGES.map((l) => `${l.id}: ${COURSE_MAP[l.id].lessonIds.length} (+${engineSpecLessonsForLang(l.id).length} spec)`).join(', ');
console.log(`Контент собран: ${lessons.length} уроков (core ${coreLessons.length}; ${langCounts}; движки ${gamedevLessons.length}).`);
console.log(`Маршруты: ${ROUTES.length}. Проекты: ${PROJECTS.length}. Справочник: ${REFERENCE.length} листов. Глоссарий: ${GLOSSARY.length}. Источники: ${SOURCES.length}.`);
console.log(`Файлов в манифесте: ${manifestFiles.length}; aggregateHash=${aggregate.slice(0, 16)}…`);
// Небольшая сводка по тегам специализаций
console.log('Уроки специализаций: ' + SPECIALIZATIONS.map((s) => `${s.id}=${specLessonIds[s.id].length}`).join(', '));
