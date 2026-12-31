// Тесты: тренажёр по вопросам из уроков. Можно тренироваться по всем урокам,
// по выбранному курсу или только по урокам без сданного теста. Вопросы
// проверяются локально с пояснениями; результаты уроков фиксируются только
// при прохождении теста внутри урока.

import { esc, icon, bi, toast, progressBar, emptyState } from '../ui.js';
import { api, store, L, t, langLabel, refreshOverview, store as S } from '../store.js';
import { renderMarkdown } from '../markdown.js';

function inlineMd(text) {
  const html = renderMarkdown(String(text ?? ''));
  return html.replace(/^<p>/, '').replace(/<\/p>\s*$/, '');
}
function letter(i) { return ['А', 'Б', 'В', 'Г', 'Д', 'Е'][i] || String(i + 1); }
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default {
  title() { return L(bi('Тесты', 'Тести')); },
  subtitle() { return L(bi('Тренажёр проверочных вопросов', 'Тренажер перевірних питань')); },

  async render(root, ctx) {
    if (ctx.params.lessonId) {
      const meta = store.indexById.get(ctx.params.lessonId);
      if (meta) {
        root.innerHTML = `<div class="page"><div class="card soft row gap-10"><span class="spinner"></span><span class="small muted">${esc(L(bi('Открываем тест урока…', 'Відкриваємо тест уроку…')))}</span></div></div>`;
        location.replace(`#/lessons/${encodeURIComponent(meta.id)}?tab=quiz`);
        return undefined;
      }
      root.innerHTML = `<div class="page"><div class="card">${emptyState('quiz', L(bi('Урок не найден', 'Урок не знайдено')))}<div class="center"><a class="btn primary" href="#/tests">${esc(L(bi('К тренажёру тестов', 'До тренажера тестів')))}</a></div></div></div>`;
      return undefined;
    }

    const state = {
      phase: 'setup', // setup | loading | run | done
      course: 'all',
      count: 10,
      onlyUnpassed: false,
      onlyBookmarks: false,
      pool: [],
      index: 0,
      answers: [], // { given, isCorrect, question, lesson }
      given: null,
      answered: false,
      sessionSeed: 0,
      disposed: false,
    };

    root.innerHTML = `<div class="page tests-page" id="tests-root"></div>`;
    const host = root.querySelector('#tests-root');

    // ─────────────── Экран настройки ───────────────
    function drawSetup() {
      state.phase = 'setup';
      const ov = store.overview;
      const totalLessons = store.index.length;
      const passedLessons = store.index.filter((l) => ov.lessonProgress[l.id]?.quizPassed).length;
      const attempts = ov.totals.quizAttempts || 0;
      const avg = attempts && ov.totals.quizPassed ? Math.round(ov.totals.quizPassed / Math.max(attempts, 1) * 100) : 0;
      void avg;

      const rows = store.catalog.courses.slice().sort((a, b) => (a.order ?? 99) - (b.order ?? 99)).map((c) => {
        const lessons = store.index.filter((l) => l.courseId === c.id);
        const passed = lessons.filter((l) => ov.lessonProgress[l.id]?.quizPassed).length;
        return `<div class="quiz-course-row">
          <div class="row gap-10 grow" style="min-width:0">
            <span class="course-ic" style="background:${esc(c.color || '#7c5cff')}22;color:${esc(c.color || '#7c5cff')}">${esc(c.icon || '•')}</span>
            <div class="grow" style="min-width:0"><div class="semibold">${esc(L(c.title))}</div><div class="tiny muted">${esc(L(c.description || ''))}</div></div>
          </div>
          <div class="quiz-course-side">
            <span class="chip ${passed === lessons.length ? 'good' : ''}">${passed}/${lessons.length} ${esc(L(bi('тестов сдано', 'тестів складено')))}</span>
            <div class="quiz-course-bar">${progressBar(lessons.length ? Math.round(passed / lessons.length * 100) : 0, { size: 'thin', color: c.color })}</div>
          </div>
        </div>`;
      }).join('');

      host.innerHTML = `
        <div class="page-head">
          <div><h2>${esc(L(bi('Тесты и тренажёр', 'Тести й тренажер')))}</h2>
          <p>${esc(L(bi('Проверяйте знания по вопросам из уроков. В тренажёре можно собрать случайный набор вопросов из одного или нескольких курсов: после каждого ответа показывается объяснение. Чтобы результат засчитался уроку, проходите тест на вкладке «Тесты» внутри урока — там нужно набрать не менее 60% правильных ответов.', 'Перевіряйте знання за питаннями з уроків. У тренажері можна зібрати випадковий набір питань з одного або кількох курсів: після кожної відповіді показується пояснення. Щоб результат зарахувався уроку, проходьте тест на вкладці «Тести» всередині уроку — там потрібно набрати щонайменше 60% правильних відповідей.')))}</p></div>
        </div>

        <div class="grid grid-3 mb-16">
          <div class="card stat-mini"><span class="stat-mini-ic good">${icon('quiz', 20)}</span><div><div class="stat-mini-val">${passedLessons} / ${totalLessons}</div><div class="stat-mini-label">${esc(L(bi('уроков с пройденным тестом', 'уроків зі складеним тестом')))}</div></div></div>
          <div class="card stat-mini"><span class="stat-mini-ic accent">${icon('refresh', 20)}</span><div><div class="stat-mini-val">${attempts}</div><div class="stat-mini-label">${esc(L(bi('попыток тестов', 'спроб тестів')))}</div></div></div>
          <div class="card stat-mini"><span class="stat-mini-ic info">${icon('trophy', 20)}</span><div><div class="stat-mini-val">${attempts ? Math.round(passedLessons / totalLessons * 100) : 0}%</div><div class="stat-mini-label">${esc(L(bi('уроков завершено по тестам', 'уроків завершено за тестами')))}</div></div></div>
        </div>

        <div class="card mb-16">
          <div class="card-title">${icon('target', 18)}${esc(L(bi('Настроить тренировку', 'Налаштувати тренування')))}</div>
          <div class="trainer-config">
            <div class="field"><label for="tr-course">${esc(L(bi('Курс', 'Курс')))}</label>
              <select class="select" id="tr-course">
                <option value="all">${esc(L(bi('Все курсы', 'Усі курси')))}</option>
                ${store.catalog.courses.slice().sort((a, b) => (a.order ?? 99) - (b.order ?? 99)).map((c) => `<option value="${esc(c.id)}" ${state.course === c.id ? 'selected' : ''}>${esc(L(c.title))}</option>`).join('')}
              </select></div>
            <div class="field"><label for="tr-count">${esc(L(bi('Количество вопросов', 'Кількість питань')))}</label>
              <select class="select" id="tr-count">
                ${[[5, L(bi('5 вопросов — быстрая разминка', '5 питань — швидка розминка'))], [10, L(bi('10 вопросов', '10 питань'))], [20, L(bi('20 вопросов', '20 питань'))], [0, L(bi('Все вопросы курса', 'Усі питання курсу'))]].map(([v, label]) => `<option value="${v}" ${state.count === v ? 'selected' : ''}>${esc(label)}</option>`).join('')}
              </select></div>
          </div>
          <div class="row wrap gap-16 mt-12">
            <label class="check-row"><input type="checkbox" id="tr-unpassed" ${state.onlyUnpassed ? 'checked' : ''}><span>${esc(L(bi('Только уроки без сданного теста', 'Лише уроки без складеного тесту')))}</span></label>
            <label class="check-row"><input type="checkbox" id="tr-bookmarks" ${state.onlyBookmarks ? 'checked' : ''}><span>${esc(L(bi('Только уроки из закладок', 'Лише уроки із закладок')))}</span></label>
          </div>
          <div class="row between wrap gap-12 mt-16">
            <div class="small muted" id="tr-pool-info"></div>
            <button type="button" class="btn primary" id="tr-start">${icon('play', 15)}${esc(L(bi('Начать тренировку', 'Почати тренування')))}</button>
          </div>
        </div>

        <div class="section-title">${icon('book', 18)}${esc(L(bi('Тесты по курсам', 'Тести за курсами')))}</div>
        <div class="card flush mb-16">${rows}</div>

        <div class="alert info">${icon('info', 17)}<div class="small">${esc(L(bi('Вопросы тестов и объяснения доступны офлайн и не зависят от интернета. Правильный ответ перемешивается при каждой новой тренировке.', 'Питання тестів і пояснення доступні офлайн і не залежать від інтернету. Правильна відповідь перемішується під час кожного нового тренування.')))}</div></div>`;

      const q = (sel) => host.querySelector(sel);
      const selectedLessons = () => {
        const ov = store.overview;
        const marks = new Set(ov.bookmarkIds || []);
        return store.index.filter((l) => {
          if (state.course !== 'all' && l.courseId !== state.course) return false;
          if (state.onlyUnpassed && ov.lessonProgress[l.id]?.quizPassed) return false;
          if (state.onlyBookmarks && !marks.has(l.id)) return false;
          return true;
        });
      };
      const updatePoolInfo = () => {
        const lessons = selectedLessons();
        q('#tr-pool-info').textContent = L(bi(`Подходящих уроков: ${lessons.length}. Количество вопросов будет выбрано случайно из их тестов.`, `Відповідних уроків: ${lessons.length}. Кількість питань буде вибрано випадково з їхніх тестів.`));
      };
      q('#tr-course').addEventListener('change', (e) => { state.course = e.target.value; updatePoolInfo(); });
      q('#tr-count').addEventListener('change', (e) => { state.count = Number(e.target.value); });
      q('#tr-unpassed').addEventListener('change', (e) => { state.onlyUnpassed = e.target.checked; updatePoolInfo(); });
      q('#tr-bookmarks').addEventListener('change', (e) => { state.onlyBookmarks = e.target.checked; updatePoolInfo(); });
      q('#tr-start').addEventListener('click', () => startSession(selectedLessons()));
      updatePoolInfo();
    }

    // ─────────────── Сбор вопросов и старт ───────────────
    async function startSession(lessons) {
      if (!lessons.length) {
        toast({ title: L(bi('Нет подходящих уроков', 'Немає відповідних уроків')), message: L(bi('Измените фильтры тренировки или снимите ограничения.', 'Змініть фільтри тренування або зніміть обмеження.')), type: 'info' });
        return;
      }
      state.phase = 'loading';
      host.innerHTML = `<div class="card soft row gap-10"><span class="spinner"></span><span class="small muted">${esc(L(bi('Загружаем вопросы из уроков…', 'Завантажуємо питання з уроків…')))}</span></div>`;
      try {
        const pool = [];
        for (const meta of lessons) {
          if (state.disposed) return;
          const lesson = await S.lessonCache.get(meta.id) || await api.content.lesson(meta.id).then((l) => { S.lessonCache.set(meta.id, l); return l; });
          const quiz = lesson.quiz || [];
          if (!quiz.length) continue;
          const variantPool = [];
          for (const qItem of quiz) {
            // Перемешиваем варианты ответа, сохраняя правильный индекс.
            const order = shuffle(qItem.options.map((_opt, i) => i));
            variantPool.push({
              id: `${meta.id}:${qItem.id}`,
              lessonId: meta.id,
              lessonTitle: L(meta.title),
              courseTitle: L(meta.category),
              question: L(qItem.question),
              options: order.map((i) => L(qItem.options[i])),
              correct: order.indexOf(qItem.correct),
              explanation: L(qItem.explanation || ''),
            });
          }
          pool.push(...shuffle(variantPool));
        }
        if (state.disposed) return;
        if (!pool.length) {
          toast({ title: L(bi('В выбранных уроках нет вопросов', 'У вибраних уроках немає питань')), type: 'info' });
          drawSetup();
          return;
        }
        const limit = state.count === 0 ? pool.length : Math.min(state.count, pool.length);
        state.pool = pool.slice(0, limit);
        state.index = 0;
        state.answers = [];
        state.given = null;
        state.answered = false;
        state.sessionSeed += 1;
        state.phase = 'run';
        drawQuestion();
      } catch (error) {
        toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
        drawSetup();
      }
    }

    // ─────────────── Экран вопроса ───────────────
    function drawQuestion() {
      const item = state.pool[state.index];
      if (!item) { finishSession(); return; }
      const total = state.pool.length;
      const number = state.index + 1;
      const correctCount = state.answers.filter((a) => a.isCorrect).length;
      host.innerHTML = `
        <div class="trainer-top row between wrap gap-12 mb-12">
          <button type="button" class="btn ghost sm" id="tr-exit">${icon('arrowLeft', 14)}${esc(L(bi('Завершить тренировку', 'Завершити тренування')))}</button>
          <div class="row gap-8">
            <span class="chip good">${icon('check', 11)}${esc(L(bi('Верно:', 'Правильно:')))} ${correctCount}</span>
            <span class="chip">${esc(L(bi('Вопрос', 'Питання')))} ${number} / ${total}</span>
          </div>
        </div>
        <div class="mb-16">${progressBar(Math.round((number - 1) / total * 100), { color: 'var(--accent)' })}</div>
        <div class="card quiz-q trainer-q">
          <div class="row wrap gap-8 mb-12">
            <span class="chip accent">${esc(item.courseTitle)}</span>
            <a class="chip chip-btn info" href="#/lessons/${encodeURIComponent(item.lessonId)}?tab=quiz" title="${esc(L(bi('Открыть тест урока', 'Відкрити тест уроку')))}">${icon('book', 11)}${esc(item.lessonTitle)}</a>
          </div>
          <div class="row top gap-10 mb-16"><span class="quiz-num">${number}</span><div class="grow quiz-question trainer-question">${inlineMd(item.question)}</div></div>
          <div class="col gap-8" id="tr-options">
            ${item.options.map((opt, oi) => {
              let cls = '';
              if (state.answered) {
                if (oi === item.correct) cls = 'correct';
                else if (oi === state.given) cls = 'wrong';
                if (oi === state.given) cls += ' given';
              } else if (oi === state.given) cls = 'selected';
              return `<button type="button" class="quiz-opt ${cls}" data-opt="${oi}" ${state.answered ? 'disabled' : ''}><span class="quiz-letter">${letter(oi)}</span><span class="grow">${inlineMd(opt)}</span>${state.answered && oi === item.correct ? `<span class="chip good">${icon('check', 11)}${esc(L(bi('верно', 'правильно')))}</span>` : state.answered && oi === state.given ? `<span class="chip bad">${esc(L(bi('ваш ответ', 'ваша відповідь')))}</span>` : ''}</button>`;
            }).join('')}
          </div>
          <div id="tr-feedback" class="mt-16"></div>
          <div class="row between wrap gap-12 mt-16">
            <span class="small muted">${state.answered ? '' : esc(L(bi('Выберите один вариант ответа', 'Виберіть один варіант відповіді')))}</span>
            ${state.answered
    ? `<button type="button" class="btn primary" id="tr-next">${esc(number === total ? L(bi('Показать результат', 'Показати результат')) : L(bi('Следующий вопрос', 'Наступне питання')))}${icon('arrowRight', 15)}</button>`
    : `<button type="button" class="btn primary" id="tr-answer" disabled>${icon('check', 15)}${esc(L(bi('Ответить', 'Відповісти')))}</button>`}
          </div>
        </div>`;

      const q = (sel) => host.querySelector(sel);
      q('#tr-exit').addEventListener('click', async () => {
        if (state.answers.length && state.index < state.pool.length) {
          const { confirmDialog } = await import('../ui.js');
          const ok = await confirmDialog({ title: L(bi('Завершить тренировку?', 'Завершити тренування?')), message: L(bi('Текущая сессия не сохранится в статистике. Результаты уроков не изменятся.', 'Поточна сесія не збережеться в статистиці. Результати уроків не зміняться.')), confirmText: L(bi('Завершить', 'Завершити')), cancelText: L(bi('Продолжить тренировку', 'Продовжити тренування')) });
          if (!ok) return;
        }
        drawSetup();
      });

      const select = (oi) => {
        if (state.answered) return;
        state.given = oi;
        host.querySelectorAll('#tr-options .quiz-opt').forEach((b) => b.classList.toggle('selected', Number(b.dataset.opt) === oi));
        const answerBtn = q('#tr-answer');
        if (answerBtn) answerBtn.disabled = false;
      };
      host.querySelectorAll('#tr-options .quiz-opt').forEach((btn) => btn.addEventListener('click', () => select(Number(btn.dataset.opt))));

      q('#tr-answer')?.addEventListener('click', () => {
        if (state.given === null || state.answered) return;
        state.answered = true;
        const isCorrect = state.given === item.correct;
        state.answers.push({ given: state.given, isCorrect, item });
        drawQuestion();
      });
      q('#tr-next')?.addEventListener('click', () => {
        if (state.index >= state.pool.length - 1) { finishSession(); return; }
        state.index += 1;
        state.given = null;
        state.answered = false;
        drawQuestion();
      });
      if (state.answered) drawFeedback(item);
    }

    function drawFeedback(item) {
      const fb = host.querySelector('#tr-feedback');
      if (!fb) return;
      const last = state.answers[state.answers.length - 1];
      const ok = Boolean(last?.isCorrect);
      fb.innerHTML = `<div class="alert ${ok ? 'good' : 'bad'}">${icon(ok ? 'check' : 'x', 18)}<div class="grow">
        <div class="bold">${esc(ok ? L(bi('Верно!', 'Правильно!')) : L(bi('Неверно', 'Неправильно')))}</div>
        ${!ok && item.explanation ? `<div class="small mt-4 selectable">${inlineMd(item.explanation)}</div>` : ''}
        ${ok && item.explanation ? `<div class="small mt-4 selectable">${inlineMd(item.explanation)}</div>` : ''}
      </div></div>`;
    }

    // ─────────────── Результаты ───────────────
    function finishSession() {
      state.phase = 'done';
      const total = state.answers.length;
      const correct = state.answers.filter((a) => a.isCorrect).length;
      const percent = total ? Math.round(correct / total * 100) : 0;
      const wrong = state.answers.filter((a) => !a.isCorrect);
      host.innerHTML = `
        <div class="card result-box ${percent >= 60 ? 'good' : percent >= 40 ? 'warn' : 'bad'} mb-16">
          <div class="result-head">
            <span class="result-ic">${icon(percent >= 60 ? 'trophy' : 'target', 20)}</span>
            <div class="grow"><div class="bold">${esc(L(bi('Тренировка завершена', 'Тренування завершено')))}</div>
            <div class="small muted">${esc(L(bi(`Правильных ответов: ${correct} из ${total} (${percent}%).`, `Правильних відповідей: ${correct} з ${total} (${percent}%).`)))} ${esc(percent >= 60 ? L(bi('Отличный результат — порог 60% пройден.', 'Чудовий результат — поріг 60% пройдено.')) : L(bi('Порог 60% пока не достигнут — повторите теорию и попробуйте снова.', 'Поріг 60% поки не досягнуто — повторіть теорію й спробуйте знову.')))}</div></div>
            <div class="result-score">${percent}%</div>
          </div>
          <div class="mt-12">${progressBar(percent, { color: percent >= 60 ? 'var(--good)' : 'var(--warn)' })}</div>
        </div>
        <div class="row wrap gap-8 mb-16">
          <button type="button" class="btn primary" id="tr-again">${icon('refresh', 15)}${esc(L(bi('Ещё одна тренировка', 'Ще одне тренування')))}</button>
          <button type="button" class="btn" id="tr-new">${icon('settings', 15)}${esc(L(bi('Изменить настройки', 'Змінити налаштування')))}</button>
        </div>
        ${wrong.length ? `<div class="section-title">${icon('alert', 18)}${esc(L(bi('Вопросы, где были ошибки', 'Питання, де були помилки')))}<span class="chip">${wrong.length}</span></div>
          <div class="col gap-12">${wrong.map((a, i) => `<div class="card quiz-review bad">
            <div class="row top gap-8 mb-8"><span class="quiz-mark">${icon('x', 14)}</span><div class="grow"><div class="tiny muted bold mb-4">${esc(a.item.courseTitle)} · <a class="md-link" href="#/lessons/${encodeURIComponent(a.item.lessonId)}?tab=quiz">${esc(a.item.lessonTitle)}</a></div><div class="quiz-question">${inlineMd(a.item.question)}</div></div></div>
            <div class="small"><span class="bad-text">${esc(L(bi('Ваш ответ:', 'Ваша відповідь:')))}</span> ${inlineMd(a.item.options[a.given] ?? '—')}</div>
            <div class="small mt-4"><span class="good-text">${esc(L(bi('Правильный ответ:', 'Правильна відповідь:')))}</span> ${inlineMd(a.item.options[a.item.correct])}</div>
            ${a.item.explanation ? `<div class="quiz-explain"><b>${esc(L(bi('Объяснение:', 'Пояснення:')))}</b> ${inlineMd(a.item.explanation)}</div>` : ''}
            <div class="row gap-8 mt-10"><a class="btn sm" href="#/lessons/${encodeURIComponent(a.item.lessonId)}?tab=quiz">${icon('book', 14)}${esc(L(bi('Повторить тему урока', 'Повторити тему уроку')))}</a><a class="btn sm ghost" href="#/lessons/${encodeURIComponent(a.item.lessonId)}?tab=theory">${icon('eye', 14)}${esc(L(bi('Открыть теорию', 'Відкрити теорію')))}</a></div>
          </div>`).join('')}</div>` : `<div class="alert good">${icon('trophy', 18)}<div>${esc(L(bi('Ни одной ошибки — все ответы верные!', 'Жодної помилки — усі відповіді правильні!')))}</div></div>`}`;

      host.querySelector('#tr-again').addEventListener('click', () => startSession(
        store.index.filter((l) => {
          const ov = store.overview;
          if (state.course !== 'all' && l.courseId !== state.course) return false;
          if (state.onlyUnpassed && ov.lessonProgress[l.id]?.quizPassed) return false;
          if (state.onlyBookmarks && !(ov.bookmarkIds || []).includes(l.id)) return false;
          return true;
        }),
      ));
      host.querySelector('#tr-new').addEventListener('click', () => drawSetup());
    }

    drawSetup();
    void refreshOverview; void langLabel;

    return () => { state.disposed = true; };
  },
};
