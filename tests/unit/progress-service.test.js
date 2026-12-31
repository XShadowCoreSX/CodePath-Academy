'use strict';

// Сервис прогресса: настройки, зачисления, уроки, общие темы, тесты,
// практика, маршруты, проекты, время, сброс.

const test = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, readJson } = require('./helpers');

const LESSONS = new Map(readJson('lessons.json').lessons.map((l) => [l.id, l]));
const correctAnswers = (lessonId) => LESSONS.get(lessonId).quiz.map((q) => q.correct);

function withEnv(fn) {
  const env = createEnv();
  try { return fn(env); } finally { env.cleanup(); }
}

test('настройки: значения по умолчанию и allowlist обновления', () => {
  withEnv(({ progress }) => {
    const s = progress.getSettings();
    assert.equal(s.locale, 'ru');
    assert.equal(s.theme, 'dark');
    assert.equal(s.onboardingComplete, false);
    assert.equal(s.dailyGoalMinutes, 20);
    assert.equal(s.editorRuntime, 'javascript');
    assert.equal(s.showHints, true);
    assert.deepEqual(s.toolPaths, {});

    const updated = progress.updateSettings({
      theme: 'light', locale: 'uk', dailyGoalMinutes: 45, editorRuntime: 'python',
      showHints: false, autosave: false, reduceMotion: true, editorFontSize: 18,
      toolPaths: { python: 'C:\\Python312\\python.exe', 'bad tool': 'x', node: '' },
      unknownKey: 'ignored', onboardingComplete: 'nope',
    });
    assert.equal(updated.theme, 'light');
    assert.equal(updated.locale, 'uk');
    assert.equal(updated.dailyGoalMinutes, 45);
    assert.equal(updated.editorRuntime, 'python');
    assert.equal(updated.showHints, false);
    assert.equal(updated.autosave, false);
    assert.equal(updated.reduceMotion, true);
    assert.equal(updated.editorFontSize, 18);
    assert.deepEqual(updated.toolPaths, { python: 'C:\\Python312\\python.exe' });
    assert.equal('unknownKey' in updated, false);
    assert.equal(updated.onboardingComplete, false, 'onboardingComplete нельзя изменить через updateSettings');

    // Недопустимые значения не применяются.
    progress.updateSettings({ dailyGoalMinutes: 1, theme: 'neon', editorRuntime: 'cobol', editorFontSize: 500 });
    const s2 = progress.getSettings();
    assert.equal(s2.dailyGoalMinutes, 45);
    assert.equal(s2.theme, 'light');
    assert.equal(s2.editorRuntime, 'python');
    assert.equal(s2.editorFontSize, 18);
    assert.equal(progress.updateSettings({ dailyGoalMinutes: 5 }).dailyGoalMinutes, 5);
    assert.equal(progress.updateSettings({ dailyGoalMinutes: 480 }).dailyGoalMinutes, 480);
  });
});

test('онбординг и зачисления: языки, специализации, движки; специализация подключает свои языки', () => {
  withEnv(({ progress }) => {
    const res = progress.setupEnrollments({
      languages: ['python', 'javascript', 'nonexistent'],
      specializations: ['ai-ml', 'game-development-2d', 'fake-spec'],
      engines: ['unity', 'godot', 'nope'],
    });
    assert.equal(res.settings.onboardingComplete, true);
    const enrolled = (kind) => res.enrollments.filter((e) => e.kind === kind).map((e) => e.id).sort();
    // ai-ml → python; game-development-2d → csharp, cpp, java, javascript, python.
    assert.deepEqual(enrolled('language'), ['cpp', 'csharp', 'java', 'javascript', 'python']);
    assert.deepEqual(enrolled('specialization'), ['ai-ml', 'game-development-2d']);
    assert.deepEqual(enrolled('engine'), ['godot', 'unity']);

    // Повторный онбординг заменяет набор.
    const res2 = progress.setupEnrollments({ languages: ['java'], specializations: [], engines: [] });
    assert.deepEqual(res2.enrollments.map((e) => e.id), ['java']);

    // Добавление специализации автоматически подключает её языки.
    progress.setEnrollment('specialization', 'ai-ml', true);
    let langs = progress.getEnrollments().filter((e) => e.kind === 'language').map((e) => e.id);
    assert.ok(langs.includes('python'));
    // Приостановка и удаление.
    progress.setEnrollment('language', 'java', true, 'paused');
    assert.equal(progress.getEnrollments().find((e) => e.kind === 'language' && e.id === 'java').status, 'paused');
    progress.setEnrollment('engine', 'unity', true);
    progress.setEnrollment('engine', 'unity', false);
    assert.equal(progress.getEnrollments().some((e) => e.kind === 'engine' && e.id === 'unity'), false);
    assert.throws(() => progress.setEnrollment('language', 'nope', true), /не найден/);
    assert.throws(() => progress.setEnrollment('planet', 'mars', true), /тип зачисления/);
  });
});

test('урок: теория → практика → тест; зачёт только при всех трёх шагах', () => {
  withEnv(({ progress }) => {
    const touched = progress.touchLesson('py-b1');
    assert.equal(touched.lessonId, 'py-b1');
    assert.equal(touched.scope, 'python');
    assert.equal(touched.progress.status, 'notStarted');
    assert.equal(touched.progress.theory_read, 0);

    let p = progress.markTheory('py-b1');
    assert.equal(p.theory_read, 1);
    assert.equal(p.status, 'inProgress');

    // Провальный тест не засчитывает урок.
    const wrong = correctAnswers('py-b1').map((c) => (c + 1) % 4);
    const failedQuiz = progress.submitQuiz('py-b1', wrong);
    assert.equal(failedQuiz.passed, false);
    assert.equal(failedQuiz.score, 0);
    assert.equal(failedQuiz.progress.quiz_passed, 0);
    assert.equal(failedQuiz.progress.status, 'inProgress');

    // Частичная практика (1 из 3) не засчитывается.
    const partial = progress.recordSubmission({ lessonId: 'py-b1', language: 'python', code: 'x', status: 'failed', passed: 1, total: 3, durationMs: 50 });
    assert.equal(partial.progress.practice_passed, 0);

    // Верный тест (3/3) засчитывается, но без практики урок ещё не завершён.
    const quiz = progress.submitQuiz('py-b1', correctAnswers('py-b1'));
    assert.equal(quiz.passed, true);
    assert.equal(quiz.percent, 100);
    assert.equal(quiz.passPercent, 60);
    assert.equal(quiz.progress.quiz_passed, 1);
    assert.equal(quiz.progress.status, 'inProgress');

    // Успешная практика (3 из 3) завершает урок.
    const done = progress.recordSubmission({ lessonId: 'py-b1', language: 'python', code: 'print(1)', status: 'passed', passed: 3, total: 3, durationMs: 120 });
    assert.equal(done.progress.practice_passed, 1);
    assert.equal(done.progress.status, 'completed');
    assert.ok(done.progress.completed_at);

    const ov = progress.getOverview();
    assert.equal(ov.lessonProgress['py-b1'].status, 'completed');
    assert.equal(ov.lessonProgress['py-b1'].percent, 100);
    assert.equal(ov.lessonProgress['py-b1'].theoryRead, true);
    assert.equal(ov.lessonProgress['py-b1'].practicePassed, true);
    assert.equal(ov.lessonProgress['py-b1'].quizPassed, true);
    assert.equal(ov.totals.completedLessons, 1);
    assert.equal(ov.totals.practicePassed, 1);
    assert.equal(ov.totals.quizPassed, 1);
    assert.equal(ov.continue.lessonId, 'py-b1');
    assert.equal(ov.continue.scope, 'python');

    // История попыток и отправок.
    const again = progress.touchLesson('py-b1');
    assert.equal(again.attempts.length, 2);
    assert.equal(again.submissions.length, 2);
  });
});

test('порог теста 60%: 2 из 3 ответов засчитываются, 1 из 3 — нет', () => {
  withEnv(({ progress }) => {
    const correct = correctAnswers('py-b1'); // [1, 1, 1]
    const twoOfThree = [correct[0], correct[1], (correct[2] + 1) % 4];
    const r2 = progress.submitQuiz('py-b1', twoOfThree);
    assert.equal(r2.score, 2);
    assert.equal(r2.percent, 67);
    assert.equal(r2.passed, true);
    assert.equal(r2.results.filter((x) => x.isCorrect).length, 2);

    const oneOfThree = [correct[0], (correct[1] + 1) % 4, (correct[2] + 1) % 4];
    const r1 = progress.submitQuiz('js-b1', oneOfThree.slice(0, LESSONS.get('js-b1').quiz.length));
    assert.equal(r1.passed, false);
    assert.equal(r1.progress.quiz_passed, 0);

    // Пустой или неполный массив ответов не ломает проверку.
    const emptyRes = progress.submitQuiz('js-b1', []);
    assert.equal(emptyRes.score, 0);
    assert.equal(emptyRes.passed, false);
    assert.throws(() => progress.submitQuiz('no-such-lesson', []), /не найден/);
  });
});

test('общие темы: один прогресс для всех языков, засчитывается в каждом языковом маршруте', () => {
  withEnv(({ progress, content }) => {
    progress.setupEnrollments({ languages: ['python', 'javascript', 'csharp'], specializations: ['ai-ml'], engines: [] });
    const lesson = LESSONS.get('core-01');
    // Варианты решений для разных языков различаются, но тесты общие.
    assert.notEqual(lesson.variants.python.solution, lesson.variants.javascript.solution);

    progress.markTheory('core-01');
    progress.recordSubmission({ lessonId: 'core-01', language: 'python', code: lesson.variants.python.solution, status: 'passed', passed: lesson.practice.tests.length, total: lesson.practice.tests.length, durationMs: 10 });
    const quiz = progress.submitQuiz('core-01', correctAnswers('core-01'));
    assert.equal(quiz.passed, true);
    assert.equal(quiz.progress.status, 'completed');

    const ov = progress.getOverview();
    assert.equal(ov.core.total, 20);
    assert.equal(ov.core.completed, 1);
    assert.equal(ov.lessonProgress['core-01'].status, 'completed');
    const pythonRoute = content.getRoute('route-python');
    const jsRoute = content.getRoute('route-javascript');
    const csRoute = content.getRoute('route-csharp');
    assert.equal(ov.languages.python.total, pythonRoute.lessonIds.length);
    assert.equal(ov.languages.javascript.total, jsRoute.lessonIds.length);
    assert.ok(ov.languages.python.done >= 1 && ov.languages.javascript.done >= 1 && ov.languages.csharp.done >= 1, 'общая тема должна учитываться во всех языках');
    // В базе строка прогресса одна — в области видимости core.
    const rows = progress.db.all("SELECT scope FROM lesson_progress WHERE lesson_id = 'core-01'");
    assert.deepEqual(rows.map((r) => r.scope), ['core']);

    // Повторное открытие с другим языком не создаёт второй записи.
    progress.recordSubmission({ lessonId: 'core-01', language: 'javascript', code: lesson.variants.javascript.solution, status: 'passed', passed: lesson.practice.tests.length, total: lesson.practice.tests.length, durationMs: 10 });
    assert.equal(progress.db.all("SELECT scope FROM lesson_progress WHERE lesson_id = 'core-01'").length, 1);
  });
});

test('закладки, конспект, сложные темы, сохранённое решение, время', () => {
  withEnv(({ progress }) => {
    assert.deepEqual(progress.toggleBookmark('py-b1'), { bookmarked: true });
    let ov = progress.getOverview();
    assert.deepEqual(ov.bookmarkIds, ['py-b1']);
    assert.equal(ov.totals.bookmarks, 1);
    assert.deepEqual(progress.toggleBookmark('py-b1'), { bookmarked: false });
    assert.deepEqual(progress.getOverview().bookmarkIds, []);

    assert.deepEqual(progress.setNote('py-b1', '  мой конспект  '), { note: '  мой конспект  ' });
    ov = progress.getOverview();
    assert.equal(ov.totals.notes, 1);
    assert.equal(progress.touchLesson('py-b1').note, '  мой конспект  ');
    assert.deepEqual(progress.setNote('py-b1', '   '), { note: '' });
    assert.equal(progress.getOverview().totals.notes, 0);

    progress.setDifficult('py-b1', true);
    ov = progress.getOverview();
    assert.deepEqual(ov.difficultIds, ['py-b1']);
    assert.equal(ov.lessonProgress['py-b1'].difficult, true);
    assert.equal(ov.totals.difficult, 1);
    progress.setDifficult('py-b1', false);
    assert.deepEqual(progress.getOverview().difficultIds, []);

    progress.saveSolution('py-b1', 'print(42)');
    assert.equal(progress.touchLesson('py-b1').saved.code, 'print(42)');

    // Время: шаг ограничен 300 секундами, активность суммируется.
    assert.deepEqual(progress.addTime('py-b1', 90), { added: 90 });
    assert.deepEqual(progress.addTime('py-b1', 100000), { added: 300 });
    assert.deepEqual(progress.addTime(null, 0), { added: 0 });
    assert.deepEqual(progress.addTime(null, 45), { added: 45 });
    ov = progress.getOverview();
    assert.equal(ov.lessonProgress['py-b1'].seconds, 390);
    assert.equal(ov.totals.seconds, 435);
    assert.ok(ov.totals.seconds >= 435);
    assert.ok(ov.daily.length === 14);
    assert.ok(ov.daily[ov.daily.length - 1].seconds >= 390, 'сегодняшняя активность должна попасть в daily');
    assert.ok(ov.streak.current >= 1, 'серия должна быть минимум 1 день');
    assert.equal(ov.streak.todaySeconds, 435);
  });
});

test('маршруты: пауза встроенных, собственные маршруты (создание, изменение, пауза, удаление)', () => {
  withEnv(({ progress }) => {
    progress.setupEnrollments({ languages: ['python'], specializations: [], engines: [] });

    // Встроенный языковой маршрут: пауза меняет статус зачисления.
    let ov = progress.setRouteStatus('route-python', 'paused');
    assert.equal(ov.languages.python.status, 'paused');
    assert.equal(ov.routeStates['route-python'].status, 'paused');
    ov = progress.setRouteStatus('route-python', 'active');
    assert.equal(ov.languages.python.status, 'active');

    // Общий маршрут.
    ov = progress.setRouteStatus('route-core', 'paused');
    assert.equal(ov.routeStates['route-core'].status, 'paused');
    progress.setRouteStatus('route-core', 'active');
    assert.throws(() => progress.setRouteStatus('route-unknown', 'paused'), /не найден/);
    assert.throws(() => progress.setRouteStatus('route-core', 'sleeping'), /Недопустимый статус/);

    // Собственный маршрут.
    const created = progress.createCustomRoute({ title: '  Повторение Python  ', description: 'База', lessonIds: ['py-b1', 'py-b2', 'py-b1'] });
    const route = created.route;
    assert.ok(route.id.startsWith('custom-'));
    assert.equal(route.kind, 'custom');
    assert.equal(route.title, 'Повторение Python');
    assert.deepEqual(route.lessonIds, ['py-b1', 'py-b2']);
    assert.equal(route.status, 'active');
    assert.equal(route.total, 2);
    assert.equal(route.percent, 0);

    // Пауза и возобновление собственного маршрута.
    ov = progress.setRouteStatus(route.id, 'paused');
    assert.equal(ov.customRoutes.find((r) => r.id === route.id).status, 'paused');
    assert.equal(progress.listCustomRoutes()[0].status, 'paused');

    // Прогресс уроков отражается в собственном маршруте.
    progress.markTheory('py-b1');
    progress.submitQuiz('py-b1', correctAnswers('py-b1'));
    progress.recordSubmission({ lessonId: 'py-b1', language: 'python', code: 'x', status: 'passed', passed: 3, total: 3, durationMs: 1 });
    const after = progress.listCustomRoutes().find((r) => r.id === route.id);
    assert.equal(after.completed, 1);
    assert.equal(after.percent, 50);

    // Изменение.
    const updated = progress.updateCustomRoute(route.id, { title: 'Новое имя', lessonIds: ['js-b1'] }).route;
    assert.equal(updated.title, 'Новое имя');
    assert.deepEqual(updated.lessonIds, ['js-b1']);
    assert.throws(() => progress.updateCustomRoute(route.id, { title: '   ' }), /название/);
    assert.throws(() => progress.updateCustomRoute('custom-missing', { title: 'x' }), /не найден/);

    // Валидация.
    assert.throws(() => progress.createCustomRoute({ title: '', lessonIds: ['py-b1'] }), /название/);
    assert.throws(() => progress.createCustomRoute({ title: 'x', lessonIds: [] }), /хотя бы один урок/);
    assert.throws(() => progress.createCustomRoute({ title: 'x', lessonIds: ['no-such'] }), /несуществующий урок/);

    // Удаление.
    const removed = progress.deleteCustomRoute(route.id);
    assert.equal(removed.deleted, true);
    assert.equal(removed.routes.length, 0);
    assert.throws(() => progress.setRouteStatus(route.id, 'paused'), /не найден/);
  });
});

test('проекты: шаги, статусы, заметки, счётчики в обзоре', () => {
  withEnv(({ progress, content }) => {
    const project = content.getProject('proj-python-automation');
    assert.ok(project && project.steps.length >= 3);
    const stepIds = project.steps.map((s) => s.id);

    let state = progress.getProjectStates().find((p) => p.projectId === project.id);
    assert.equal(state.status, 'notStarted');
    assert.deepEqual(state.stepsDone, []);
    assert.equal(state.total, project.steps.length);

    // Первый шаг → inProgress.
    let res = progress.setProjectStep(project.id, stepIds[0], true);
    assert.equal(res.state.status, 'inProgress');
    assert.deepEqual(res.state.stepsDone, [stepIds[0]]);
    assert.equal(res.state.completedSteps, 1);
    let ov = progress.getOverview();
    assert.equal(ov.totals.projectsInProgress, 1);
    assert.equal(ov.totals.projectsCompleted, 0);

    // Заметки сохраняются.
    const withNotes = progress.setProjectNotes(project.id, 'Заметка по проекту');
    assert.equal(withNotes.notes, 'Заметка по проекту');

    // Все шаги → completed.
    for (const id of stepIds.slice(1)) progress.setProjectStep(project.id, id, true);
    state = progress.getProjectStates().find((p) => p.projectId === project.id);
    assert.equal(state.status, 'completed');
    assert.equal(state.percent, 100);
    assert.equal(state.completedSteps, stepIds.length);
    assert.equal(state.notes, 'Заметка по проекту');
    ov = progress.getOverview();
    assert.equal(ov.totals.projectsInProgress, 0);
    assert.equal(ov.totals.projectsCompleted, 1);

    // Снятие шага возвращает в работу.
    res = progress.setProjectStep(project.id, stepIds[0], false);
    assert.equal(res.state.status, 'inProgress');
    assert.equal(res.state.stepsDone.length, stepIds.length - 1);
    assert.throws(() => progress.setProjectStep('nope', 'step-1', true), /не найден/);
    assert.throws(() => progress.setProjectStep(project.id, 'step-404', true), /Шаг проекта не найден/);
    assert.throws(() => progress.setProjectNotes('nope', 'x'), /не найден/);
  });
});

test('сброс прогресса удаляет учебные данные, но сохраняет настройки и выбранные языки', () => {
  withEnv(({ progress }) => {
    progress.setupEnrollments({ languages: ['python'], specializations: ['ai-ml'], engines: ['pygame'] });
    progress.updateSettings({ theme: 'light', locale: 'uk', dailyGoalMinutes: 30 });
    progress.markTheory('py-b1');
    progress.toggleBookmark('py-b1');
    progress.setNote('py-b1', 'конспект');
    progress.setDifficult('py-b1', true);
    progress.addTime('py-b1', 60);
    progress.createCustomRoute({ title: 'Мой маршрут', lessonIds: ['py-b1'] });
    progress.setProjectStep('proj-python-automation', 'step-1', true);
    progress.recordSubmission({ lessonId: null, language: 'python', code: 'print(1)', status: 'passed', passed: 0, total: 0, durationMs: 5 });

    assert.deepEqual(progress.resetProgress(), { reset: true });
    const ov = progress.getOverview();
    assert.equal(ov.totals.completedLessons, 0);
    assert.equal(ov.totals.practicePassed, 0);
    assert.equal(ov.totals.quizPassed, 0);
    assert.equal(ov.totals.bookmarks, 0);
    assert.equal(ov.totals.notes, 0);
    assert.equal(ov.totals.difficult, 0);
    assert.equal(ov.totals.submissions, 0);
    assert.equal(ov.totals.customRoutes, 0);
    assert.equal(ov.totals.projectsInProgress, 0);
    assert.equal(ov.totals.seconds, 0);
    assert.equal(ov.continue, null);
    assert.equal(Object.keys(ov.lessonProgress).length, 0);
    assert.deepEqual(ov.customRoutes, []);
    assert.equal(ov.projects.find((p) => p.projectId === 'proj-python-automation').status, 'notStarted');

    // Выбранные языки, специализации, движки и настройки сохраняются.
    assert.equal(ov.languages.python.enrolled, true);
    assert.equal(ov.specializations['ai-ml'].enrolled, true);
    assert.equal(ov.engines.pygame.enrolled, true);
    const s = progress.getSettings();
    assert.equal(s.theme, 'light');
    assert.equal(s.locale, 'uk');
    assert.equal(s.dailyGoalMinutes, 30);
    assert.equal(s.onboardingComplete, true);
  });
});

test('достижения: первое завершённое занятие и серия открывают достижения', () => {
  withEnv(({ progress, content }) => {
    const initial = progress.getOverview().achievements;
    assert.ok(Array.isArray(initial) && initial.length >= 10, 'список достижений должен быть непустым');
    assert.ok(initial.every((a) => a.unlocked === false));
    const cat = content.getCatalog();
    assert.ok(initial.length >= 10 && cat.counts);

    progress.markTheory('py-b1');
    progress.recordSubmission({ lessonId: 'py-b1', language: 'python', code: 'x', status: 'passed', passed: 3, total: 3, durationMs: 1 });
    progress.submitQuiz('py-b1', correctAnswers('py-b1'));
    const list = progress.getOverview().achievements;
    const unlocked = list.filter((a) => a.unlocked);
    assert.ok(unlocked.length >= 1, 'после завершения урока должно открыться хотя бы одно достижение');
    assert.ok(list.every((a) => typeof a.id === 'string' && typeof a.title === 'object' && typeof a.unlocked === 'boolean'));
  });
});
