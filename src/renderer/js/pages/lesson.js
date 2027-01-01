// Страница урока: теория, примеры с построчными пояснениями, практика с
// автопроверкой, тесты, типичные ошибки, итог, источники и конспект.
// Для общих тем (core) примеры и практика доступны на всех пяти языках.

import { esc, icon, bi, toast, ring, openModal, confirmDialog, emptyState, debounce } from '../ui.js';
import {
  api, store, L, t, loadLesson, afterMutation, refreshOverview, notifyAchievements,
  adjacentLessons, langLabel, fmtDate,
} from '../store.js';
import { renderMarkdown, highlight, normalizeLang, stripMarkdown, setCopyLabel } from '../markdown.js';
import { CodeEditor } from '../editor.js';
import { refreshShell } from '../shell.js';

const EXT = { csharp: '.cs', cpp: '.cpp', java: '.java', javascript: '.js', python: '.py', gdscript: '.gd' };
const FILE = { csharp: 'Program.cs', cpp: 'main.cpp', java: 'Main.java', javascript: 'solution.js', python: 'solution.py', gdscript: 'solution.gd' };
const TABS = ['theory', 'examples', 'practice', 'quiz', 'mistakes', 'summary', 'sources', 'notes'];

function inlineMd(text) {
  const html = renderMarkdown(String(text ?? ''));
  return html.replace(/^<p>/, '').replace(/<\/p>\s*$/, '');
}

function pct(p) {
  if (!p) return 0;
  if (p.status === 'completed') return 100;
  return Math.round(((p.theory_read ? 1 : 0) + (p.practice_passed ? 1 : 0) + (p.quiz_passed ? 1 : 0)) / 3 * 100);
}

/** Код с номерами строк и пояснениями под указанными строками. */
function annotatedCode(code, language, lineNotes = []) {
  const lines = String(code ?? '').replace(/\r\n/g, '\n').split('\n');
  const notesByLine = new Map();
  for (const note of lineNotes || []) {
    const ln = Number(note.line);
    if (!notesByLine.has(ln)) notesByLine.set(ln, []);
    notesByLine.get(ln).push(note.text);
  }
  const rows = [];
  for (let i = 1; i <= lines.length; i += 1) {
    const line = lines[i - 1];
    const hasNote = notesByLine.has(i);
    rows.push(`<div class="ca-line ${hasNote ? 'has-note' : ''}"><span class="ca-num">${i}</span><code class="ca-code">${highlight(line, language) || ' '}</code></div>`);
    if (hasNote) {
      for (const text of notesByLine.get(i)) {
        rows.push(`<div class="ca-note"><span class="ca-note-ic">${icon('lightbulb', 14)}</span><div class="ca-note-text">${inlineMd(L(text))}</div></div>`);
      }
    }
  }
  return `<div class="code-annot">${rows.join('')}</div>`;
}

const STATUS_TEXT = {
  ok: bi('выполнено', 'виконано'),
  failed: bi('не пройдено', 'не пройдено'),
  passed: bi('все тесты пройдены', 'усі тести пройдено'),
  compile_error: bi('ошибка компиляции', 'помилка компіляції'),
  policy_violation: bi('нарушение политики безопасности', 'порушення політики безпеки'),
  runtime_missing: bi('инструмент не установлен', 'інструмент не встановлено'),
  timeout: bi('превышен лимит времени', 'перевищено ліміт часу'),
  output_limit: bi('превышен лимит вывода', 'перевищено ліміт виводу'),
  runtime_error: bi('ошибка выполнения', 'помилка виконання'),
  spawn_error: bi('не удалось запустить процесс', 'не вдалося запустити процес'),
  error: bi('ошибка', 'помилка'),
};

function statusLabel(status) {
  return L(STATUS_TEXT[status] || bi(status || '', status || ''));
}

function missingToolsHtml(res) {
  const missing = res.missingTools && res.missingTools.length ? res.missingTools.join(', ') : L(bi('неизвестно', 'невідомо'));
  return `<div class="alert warn mt-12">${icon('tools', 18)}<div class="grow">
    <div class="bold">${esc(L(bi('Среда выполнения не найдена', 'Середовище виконання не знайдено')))}: ${esc(langLabel(res.runtime))}</div>
    <div class="small mt-4">${esc(L(bi(`Не найдены инструменты: ${missing}. Приложение не устанавливает их автоматически — установите вручную (или укажите путь к уже установленной программе) на странице «Инструменты» и повторите проверку.`, `Не знайдено інструментів: ${missing}. Застосунок не встановлює їх автоматично — встановіть вручну (або вкажіть шлях до вже встановленої програми) на сторінці «Інструменти» й повторіть перевірку.`)))}</div>
    <a class="btn sm primary mt-8" href="#/tools">${icon('tools', 14)}${esc(L(bi('Открыть проверку инструментов', 'Відкрити перевірку інструментів')))}</a>
  </div></div>`;
}

function policyHtml(policy) {
  const list = (policy?.violations || []).map((v) => `<li><code>${esc(v.rule)}</code>${v.line ? ` (${esc(L(bi('строка', 'рядок')))} ${esc(String(v.line))})` : ''}: <code>${esc(v.snippet || '')}</code></li>`).join('');
  return `<div class="alert bad mt-12">${icon('alert', 18)}<div class="grow"><div class="bold">${esc(L(bi('Код отклонён статической проверкой безопасности', 'Код відхилено статичною перевіркою безпеки')))}</div>
    <div class="small mt-4">${esc(L(bi('Учебный запуск запрещает потенциально опасные операции: работу с сетью, запуск других процессов, доступ к файлам за пределами временной папки, динамическое исполнение кода и т. п. Подробности — в docs/SECURITY.md.', 'Навчальний запуск забороняє потенційно небезпечні операції: роботу з мережею, запуск інших процесів, доступ до файлів поза тимчасовою текою, динамічне виконання коду тощо. Подробиці — у docs/SECURITY.md.')))}</div>
    ${list ? `<ul class="mt-8 small selectable">${list}</ul>` : ''}</div></div>`;
}

export default {
  title(ctx) {
    const meta = store.indexById.get(ctx?.params?.lessonId);
    return meta ? L(meta.title) : L(bi('Урок', 'Урок'));
  },
  subtitle(ctx) {
    const meta = store.indexById.get(ctx?.params?.lessonId);
    return meta ? `${L(meta.category)} · ${t(`level.${meta.level}`)}` : '';
  },

  async render(root, ctx) {
    const lessonId = ctx.params.lessonId;
    const meta = store.indexById.get(lessonId);
    if (!meta) {
      root.innerHTML = `<div class="page"><div class="card">${emptyState('book', t('common.lessonNotFound'), L(bi('Возможно, урок был переименован или ссылка устарела. Откройте каталог уроков и выберите тему.', 'Можливо, урок було перейменовано або посилання застаріло. Відкрийте каталог уроків і виберіть тему.')))}<div class="center"><a class="btn primary" href="#/lessons">${icon('book', 15)}${esc(L(bi('К списку уроков', 'До списку уроків')))}</a></div></div></div>`;
      return undefined;
    }

    let lesson;
    try {
      lesson = await loadLesson(lessonId);
    } catch (error) {
      root.innerHTML = `<div class="page"><div class="card">${emptyState('alert', t('common.error'), error.message || String(error))}<div class="center"><a class="btn primary" href="#/lessons">${esc(L(bi('К списку уроков', 'До списку уроків')))}</a></div></div></div>`;
      return undefined;
    }

    const isCore = lesson.courseId === 'core';
    const variantLangs = isCore ? Object.keys(lesson.variants || {}) : [];
    const pickVariant = (requested) => {
      if (!isCore) return null;
      if (requested && variantLangs.includes(requested)) return requested;
      let saved = null;
      try { saved = localStorage.getItem('cp.variant'); } catch { /* ignore */ }
      if (saved && variantLangs.includes(saved)) return saved;
      const pref = normalizeLang(store.settings.editorRuntime || 'python');
      return variantLangs.includes(pref) ? pref : (variantLangs[0] || 'python');
    };

    const state = {
      tab: TABS.includes(ctx.query.tab) ? ctx.query.tab : 'theory',
      variantLang: pickVariant(ctx.query.lang),
      progress: null,
      bookmark: false,
      difficult: false,
      note: '',
      noteUpdatedAt: null,
      saved: null,
      attempts: [],
      submissions: [],
      code: '',
      running: false,
      quizAnswers: {},
      quizResult: null,
      lastResult: null,
      unlocked: new Set((store.overview?.achievements || []).filter((a) => a.unlocked).map((a) => a.id)),
      disposed: false,
      variant: null,
      practiceEditor: null,
      dirty: false,
    };

    const helpers = {
      get variantData() { return isCore ? lesson.variants[state.variantLang] : null; },
      get runtime() { return isCore ? normalizeLang(state.variantLang) : normalizeLang(lesson.runtime); },
      get examples() { return isCore ? (helpers.variantData?.examples || []) : (lesson.examples || []); },
      get starter() { return isCore ? (helpers.variantData?.starter || '') : (lesson.practice?.starter || ''); },
      get solution() { return isCore ? (helpers.variantData?.solution || '') : (lesson.practice?.solution || ''); },
    };

    const draftKey = (lang) => `cp.draft.${lessonId}.${lang}`;
    const readDraft = (lang) => { try { return localStorage.getItem(draftKey(lang)); } catch { return null; } };
    const writeDraft = (lang, code) => { try { localStorage.setItem(draftKey(lang), code); } catch { /* ignore */ } };

    function initialCode() {
      if (isCore) {
        const draft = readDraft(state.variantLang);
        if (draft !== null) return draft;
        if (state.variantLang === 'python' && state.saved?.code) return state.saved.code;
        return helpers.starter;
      }
      return state.saved?.code ?? helpers.starter;
    }

    async function syncOverview() {
      const ov = await refreshOverview();
      if (state.disposed) return;
      const now = new Set((ov.achievements || []).filter((a) => a.unlocked).map((a) => a.id));
      const newly = [...now].filter((id) => !state.unlocked.has(id));
      state.unlocked = now;
      if (newly.length) notifyAchievements(newly);
    }

    // ─────────────── Загрузка состояния урока ───────────────
    let touched;
    try {
      touched = await api.progress.touchLesson(lessonId);
    } catch (error) {
      toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
      touched = null;
    }
    if (touched) {
      state.progress = touched.progress;
      state.bookmark = touched.bookmark;
      state.difficult = Boolean(touched.progress?.difficult);
      state.note = touched.note || '';
      state.noteUpdatedAt = touched.noteUpdatedAt;
      state.saved = touched.saved;
      state.attempts = touched.attempts || [];
      state.submissions = touched.submissions || [];
    }
    state.code = initialCode();
    await refreshOverview().catch(() => {});

    const { prev, next } = adjacentLessons(lessonId);
    const course = store.catalog.courses.find((c) => c.id === lesson.courseId);
    const lessonSources = (lesson.sources || []).map((id) => store.sources.find((s) => s.id === id)).filter(Boolean);

    // ─────────────── Каркас страницы ───────────────
    root.innerHTML = `
      <div class="page lesson-page">
        <div class="row between wrap gap-8 mb-8">
          <a class="back-link" href="#/lessons?course=${esc(lesson.courseId)}" style="margin-bottom:0">${icon('arrowLeft', 15)}${esc(course ? L(course.title) : L(bi('Все уроки', 'Усі уроки')))}</a>
          <div class="row gap-6">
            ${prev ? `<a class="btn sm ghost" href="#/lessons/${encodeURIComponent(prev.id)}" title="${esc(L(prev.title))}">${icon('arrowLeft', 14)}<span class="hide-sm">${esc(L(bi('Предыдущий', 'Попередній')))}</span></a>` : ''}
            ${next ? `<a class="btn sm ghost" href="#/lessons/${encodeURIComponent(next.id)}" title="${esc(L(next.title))}"><span class="hide-sm">${esc(L(bi('Следующий', 'Наступний')))}</span>${icon('arrowRight', 14)}</a>` : ''}
          </div>
        </div>
        <div class="card lesson-head mb-12" id="lesson-head"></div>
        <div class="tabs lesson-tabs" id="lesson-tabs" role="tablist"></div>
        <div id="lesson-body" class="mt-16"></div>
        <div id="lesson-foot" class="lesson-foot mt-20"></div>
      </div>`;

    const headEl = root.querySelector('#lesson-head');
    const tabsEl = root.querySelector('#lesson-tabs');
    const bodyEl = root.querySelector('#lesson-body');
    const footEl = root.querySelector('#lesson-foot');
    const viewEl = document.getElementById('view');

    // ─────────────── Шапка урока ───────────────
    function checkPill(tab, label, done) {
      return `<button type="button" class="check-pill ${done ? 'done' : ''}" data-goto="${tab}">${done ? icon('check', 13) : '<span class="check-dot"></span>'}<span>${esc(label)}</span></button>`;
    }

    function drawHead() {
      const p = state.progress || {};
      const percent = pct(p);
      const badgeColor = store.catalog.languages.find((l) => l.id === lesson.language)?.color || (isCore ? '#7c5cff' : '#64748b');
      headEl.innerHTML = `
        <div class="row between top wrap gap-16">
          <div class="grow" style="min-width:260px">
            <div class="row wrap gap-8 mb-8">
              <span class="chip accent">${esc(L(lesson.category))}</span>
              ${isCore ? `<span class="chip info">${esc(L(bi('общая тема для всех языков', 'спільна тема для всіх мов')))}</span>` : `<span class="chip info">${esc(langLabel(lesson.language))}</span>`}
              <span class="chip">${esc(t(`level.${lesson.level}`))}</span>
              <span class="chip">${icon('clock', 12)}${lesson.minutes} ${esc(t('common.min'))}</span>
              ${p.status === 'completed' ? `<span class="chip good">${icon('check', 12)}${esc(t('status.completed'))}</span>` : ''}
              ${p.difficult ? `<span class="chip bad">${icon('flag', 12)}${esc(L(bi('сложная тема', 'складна тема')))}</span>` : ''}
            </div>
            <h2 class="lesson-title" style="border-left-color:${esc(badgeColor)}">${esc(L(lesson.title))}</h2>
            <p class="lesson-goal-text mt-8">${esc(L(lesson.goal))}</p>
            <div class="row wrap gap-8 mt-12">
              ${checkPill('theory', L(bi('Теория', 'Теорія')), p.theory_read)}
              ${checkPill('practice', L(bi('Практика', 'Практика')), p.practice_passed)}
              ${checkPill('quiz', L(bi('Тесты', 'Тести')), p.quiz_passed)}
              <span class="tiny faint">${esc(L(bi('Урок засчитывается, когда изучена теория, сдана практика и пройден тест (не менее 60%).', 'Урок зараховується, коли вивчено теорію, складено практику й пройдено тест (щонайменше 60%).')))}</span>
            </div>
          </div>
          <div class="row gap-10 top">
            <button type="button" class="icon-btn ${state.bookmark ? 'active' : ''}" id="btn-bookmark" title="${esc(state.bookmark ? L(bi('Убрать из закладок', 'Прибрати із закладок')) : L(bi('Добавить в закладки', 'Додати до закладок')))}">${icon('bookmark', 19)}</button>
            <button type="button" class="icon-btn ${p.difficult ? 'active danger' : ''}" id="btn-difficult" title="${esc(p.difficult ? L(bi('Убрать из сложных тем', 'Прибрати зі складних тем')) : L(bi('Отметить как сложную тему', 'Позначити як складну тему')))}">${icon('flag', 19)}</button>
            ${ring(percent, { size: 66, stroke: 6, color: p.status === 'completed' ? 'var(--good)' : 'var(--accent)' })}
          </div>
        </div>`;

      headEl.querySelector('#btn-bookmark')?.addEventListener('click', async () => {
        try {
          const res = await api.progress.toggleBookmark(lessonId);
          state.bookmark = res.bookmarked;
          await syncOverview();
          drawHead();
          toast({ title: res.bookmarked ? L(bi('Добавлено в закладки', 'Додано до закладок')) : L(bi('Убрано из закладок', 'Прибрано із закладок')), type: 'success', timeout: 1800 });
        } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
      });
      headEl.querySelector('#btn-difficult')?.addEventListener('click', async () => {
        try {
          const value = !(state.progress?.difficult);
          await api.progress.setDifficult(lessonId, value);
          state.progress = { ...(state.progress || {}), difficult: value };
          await syncOverview();
          drawHead();
          toast({ title: value ? L(bi('Тема отмечена как сложная', 'Тему позначено як складну')) : L(bi('Тема убрана из сложных', 'Тему прибрано зі складних')), type: 'success', timeout: 1800 });
        } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
      });
      headEl.querySelectorAll('[data-goto]').forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.goto)));
    }

    function drawTabs() {
      const p = state.progress || {};
      const tabs = [
        { id: 'theory', icon: 'book', label: bi('Теория', 'Теорія'), done: p.theory_read },
        { id: 'examples', icon: 'code', label: bi('Примеры', 'Приклади'), count: helpers.examples.length },
        { id: 'practice', icon: 'terminal', label: bi('Практика', 'Практика'), done: p.practice_passed },
        { id: 'quiz', icon: 'quiz', label: bi('Тесты', 'Тести'), done: p.quiz_passed, count: (lesson.quiz || []).length },
        { id: 'mistakes', icon: 'alert', label: bi('Типичные ошибки', 'Типові помилки'), count: (lesson.mistakes || []).length },
        { id: 'summary', icon: 'flag', label: bi('Итог', 'Підсумок') },
        { id: 'sources', icon: 'link', label: bi('Источники', 'Джерела'), count: lessonSources.length },
        { id: 'notes', icon: 'edit', label: bi('Конспект', 'Конспект'), done: Boolean(state.note) },
      ];
      tabsEl.innerHTML = tabs.map((tb) => `<button type="button" role="tab" aria-selected="${state.tab === tb.id}" class="tab ${state.tab === tb.id ? 'active' : ''}" data-tab="${tb.id}">
        ${icon(tb.icon, 15)}<span>${esc(L(tb.label))}</span>
        ${tb.count ? `<span class="count">${tb.count}</span>` : ''}
        ${tb.done ? `<span class="tab-done">${icon('check', 13)}</span>` : ''}
      </button>`).join('');
      tabsEl.querySelectorAll('[data-tab]').forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.tab)));
    }

    function drawFoot() {
      const p = state.progress || {};
      const done = p.status === 'completed';
      footEl.innerHTML = `
        <div class="row between wrap gap-12">
          <div>${prev ? `<a class="btn" href="#/lessons/${encodeURIComponent(prev.id)}">${icon('arrowLeft', 15)}<span class="lesson-foot-title">${esc(L(prev.title))}</span></a>` : `<a class="btn" href="#/lessons?course=${esc(lesson.courseId)}">${icon('book', 15)}${esc(L(bi('К списку уроков', 'До списку уроків')))}</a>`}</div>
          <div class="row gap-8">
            ${done ? `<span class="chip good">${icon('check', 13)}${esc(L(bi('Урок завершён', 'Урок завершено')))}</span>` : ''}
            ${next ? `<a class="btn ${done ? 'primary' : ''}" href="#/lessons/${encodeURIComponent(next.id)}"><span class="lesson-foot-title">${esc(L(next.title))}</span>${icon('arrowRight', 15)}</a>` : `<a class="btn primary" href="#/lessons?course=${esc(lesson.courseId)}">${icon('book', 15)}${esc(L(bi('К списку уроков', 'До списку уроків')))}</a>`}
          </div>
        </div>`;
    }

    function destroyTransient() {
      if (state.practiceEditor) { try { state.practiceEditor.destroy(); } catch { /* ignore */ } state.practiceEditor = null; }
      viewEl?.removeEventListener('scroll', onTheoryScroll);
    }

    function setTab(tab) {
      if (!TABS.includes(tab) || state.disposed) return;
      if (state.tab === 'notes' && tab !== 'notes') saveNote(false);
      state.tab = tab;
      flushDraft();
      drawTabs();
      drawBody();
      const query = { tab };
      if (isCore && (tab === 'examples' || tab === 'practice')) query.lang = state.variantLang;
      try { history.replaceState(null, '', `#/lessons/${encodeURIComponent(lessonId)}?${new URLSearchParams(query).toString()}`); } catch { /* ignore */ }
      viewEl?.scrollTo({ top: 0, behavior: 'auto' });
    }

    function drawBody() {
      destroyTransient();
      bodyEl.innerHTML = '';
      const renderers = {
        theory: renderTheory, examples: renderExamples, practice: renderPractice, quiz: renderQuiz,
        mistakes: renderMistakes, summary: renderSummary, sources: renderSources, notes: renderNotes,
      };
      (renderers[state.tab] || renderTheory)();
    }

    // ─────────────── Теория ───────────────
    let theoryMarked = false;
    async function markTheoryOnce(manual = false) {
      if (theoryMarked || state.progress?.theory_read) return;
      theoryMarked = true;
      try {
        const progress = await api.progress.markTheory(lessonId);
        if (state.disposed) return;
        state.progress = progress;
        await syncOverview();
        drawHead(); drawTabs(); drawFoot();
        updateTheoryBanner();
        if (manual) toast({ title: L(bi('Теория отмечена как изученная', 'Теорію позначено як вивчену')), type: 'success', timeout: 2000 });
      } catch (error) {
        theoryMarked = false;
        toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
      }
    }

    function onTheoryScroll() {
      if (state.tab !== 'theory') return;
      const el = bodyEl.querySelector('#theory-md');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vr = viewEl.getBoundingClientRect();
      if (r.bottom <= vr.bottom + 40 && r.top < vr.top) markTheoryOnce(false);
    }

    function updateTheoryBanner() {
      const banner = bodyEl.querySelector('#theory-end');
      if (!banner) return;
      const read = Boolean(state.progress?.theory_read);
      banner.innerHTML = read
        ? `<div class="theory-done">${icon('check', 18)}<div class="grow"><div class="bold">${esc(L(bi('Теория изучена', 'Теорію вивчено')))}</div><div class="small muted">${esc(L(bi('Теперь закрепите материал на примерах и в практике.', 'Тепер закріпіть матеріал на прикладах і в практиці.')))}</div></div><button type="button" class="btn primary" id="to-practice">${icon('terminal', 15)}${esc(L(bi('Перейти к практике', 'Перейти до практики')))}</button></div>`
        : `<div class="theory-done pending">${icon('book', 18)}<div class="grow"><div class="bold">${esc(L(bi('Дочитали теорию?', 'Дочитали теорію?')))}</div><div class="small muted">${esc(L(bi('Отметьте тему изученной, чтобы она засчиталась в прогресс. Можно также просто прокрутить теорию до конца.', 'Позначте тему вивченою, щоб вона зарахувалася в прогрес. Також можна просто прокрутити теорію до кінця.')))}</div></div><button type="button" class="btn primary" id="mark-theory">${icon('check', 15)}${esc(L(bi('Я изучил теорию', 'Я вивчив теорію')))}</button></div>`;
      banner.querySelector('#mark-theory')?.addEventListener('click', () => markTheoryOnce(true));
      banner.querySelector('#to-practice')?.addEventListener('click', () => setTab('practice'));
    }

    function renderTheory() {
      const terminology = lesson.terminology || [];
      bodyEl.innerHTML = `
        <div class="lesson-two-col">
          <article class="card lesson-article">
            <div class="md theory-md" id="theory-md">${renderMarkdown(L(lesson.theory))}</div>
            <div class="mt-16" id="theory-end"></div>
          </article>
          <aside class="col gap-12 lesson-aside">
            ${terminology.length ? `<div class="card"><div class="card-title">${icon('abc', 17)}${esc(L(bi('Терминология', 'Термінологія')))}</div>
              <div class="term-list">${terminology.map((tm) => `<div class="term-item"><div class="term-name">${esc(tm.term)}</div><div class="term-def selectable">${inlineMd(L(tm.definition))}</div></div>`).join('')}</div>
              <a class="btn sm ghost mt-8" href="#/glossary">${esc(L(bi('Открыть словарь терминов', 'Відкрити словник термінів')))} →</a></div>` : ''}
            ${isCore ? `<div class="card soft"><div class="card-title">${icon('info', 17)}${esc(L(bi('Общая тема', 'Спільна тема')))}</div><p class="small muted">${esc(L(bi('Теория одинакова для всех пяти языков и засчитывается один раз. Примеры с пояснениями и практическое задание доступны на C#, C++, Java, JavaScript и Python — выберите язык на вкладках «Примеры» и «Практика».', 'Теорія однакова для всіх п’яти мов і зараховується один раз. Приклади з поясненнями й практичне завдання доступні C#, C++, Java, JavaScript і Python — виберіть мову на вкладках «Приклади» й «Практика».')))}</p></div>` : ''}
            <div class="card soft"><div class="card-title">${icon('check', 17)}${esc(L(bi('Как засчитывается урок', 'Як зараховується урок')))}</div>
              <ul class="plain-list small muted"><li>${esc(L(bi('Изучена теория', 'Вивчено теорію')))}</li><li>${esc(L(bi('Практика прошла все автотесты', 'Практика пройшла всі автотести')))}</li><li>${esc(L(bi('Тест выполнен не менее чем на 60%', 'Тест виконано щонайменше на 60%')))}</li></ul></div>
          </aside>
        </div>`;
      updateTheoryBanner();
      if (state.progress?.theory_read) theoryMarked = true;
      viewEl?.addEventListener('scroll', onTheoryScroll, { passive: true });
    }

    // ─────────────── Примеры ───────────────
    function variantSwitch(activeLang) {
      return `<div class="segmented variant-switch" role="group" aria-label="${esc(L(bi('Язык примеров', 'Мова прикладів')))}">
        ${variantLangs.map((l) => `<button type="button" data-variant="${esc(l)}" class="${l === activeLang ? 'active' : ''}">${esc(langLabel(l))}</button>`).join('')}
      </div>`;
    }

    function changeVariant(lang) {
      if (!isCore || !variantLangs.includes(lang) || lang === state.variantLang) return;
      flushDraft();
      state.variantLang = lang;
      state.lastResult = null;
      state.quizAnswers = {}; state.quizResult = null;
      try { localStorage.setItem('cp.variant', lang); } catch { /* ignore */ }
      if (state.tab === 'practice') state.code = initialCode();
      drawTabs(); drawBody();
      try { history.replaceState(null, '', `#/lessons/${encodeURIComponent(lessonId)}?${new URLSearchParams({ tab: state.tab, lang }).toString()}`); } catch { /* ignore */ }
    }

    function renderExamples() {
      const runtime = helpers.runtime;
      const examples = helpers.examples;
      const variantNote = helpers.variantData?.note;
      bodyEl.innerHTML = `
        ${isCore ? `<div class="row between wrap gap-12 mb-12">
          <div><div class="bold">${esc(L(bi('Примеры на разных языках', 'Приклади різними мовами')))}</div><div class="small muted">${esc(L(bi('Код и построчные объяснения для выбранного языка. Практика на вкладке «Практика» тоже доступна на каждом языке.', 'Код і порядкові пояснення для обраної мови. Практика на вкладці «Практика» також доступна кожною мовою.')))}</div></div>
          ${variantSwitch(state.variantLang)}
        </div>` : ''}
        ${variantNote ? `<div class="alert info mb-16">${icon('info', 17)}<div><b>${esc(L(bi('Особенности языка', 'Особливості мови')))} — ${esc(langLabel(runtime))}:</b> ${inlineMd(L(variantNote))}</div></div>` : ''}
        ${examples.length ? examples.map((ex, i) => `
          <section class="card mb-16 example-card">
            <div class="row between wrap gap-8 mb-12">
              <h3 class="row gap-8"><span class="example-num">${i + 1}</span>${esc(L(ex.title))}</h3>
              <span class="chip info">${esc(langLabel(runtime))}</span>
            </div>
            ${annotatedCode(ex.code, runtime, ex.lineNotes || [])}
          </section>`).join('') : `<div class="card">${emptyState('code', L(bi('Примеров пока нет', 'Прикладів поки немає')))}</div>`}
        <div class="row justify-end"><button type="button" class="btn primary" id="ex-to-practice">${icon('terminal', 15)}${esc(L(bi('Попробовать в практике', 'Спробувати в практиці')))}</button></div>`;

      bodyEl.querySelectorAll('[data-variant]').forEach((btn) => btn.addEventListener('click', () => changeVariant(btn.dataset.variant)));
      bodyEl.querySelector('#ex-to-practice')?.addEventListener('click', () => setTab('practice'));
    }

    // ─────────────── Практика ───────────────
    let autoSave = null;
    function flushDraft() {
      if (!state.practiceEditor || !state.dirty) return;
      const code = state.practiceEditor.getValue();
      if (isCore) writeDraft(state.variantLang, code);
      state.dirty = false;
      api.progress.saveSolution(lessonId, code).then((res) => {
        if (!state.disposed) { state.saved = { code, updatedAt: res.updatedAt }; updateSavedLabel(); }
      }).catch(() => {});
    }

    function updateSavedLabel(text = null) {
      const el = bodyEl.querySelector('#pr-saved');
      if (!el) return;
      el.textContent = text || (state.saved?.updatedAt ? `${L(bi('Сохранено', 'Збережено'))}: ${fmtDate(state.saved.updatedAt)}` : L(bi('Черновик ещё не сохранён', 'Чернетку ще не збережено')));
    }

    async function saveCode(manual = false) {
      if (!state.practiceEditor) return;
      const code = state.practiceEditor.getValue();
      state.code = code;
      if (isCore) writeDraft(state.variantLang, code);
      state.dirty = false;
      try {
        const res = await api.progress.saveSolution(lessonId, code);
        state.saved = { code, updatedAt: res.updatedAt };
        updateSavedLabel();
        if (manual) toast({ title: L(bi('Решение сохранено', 'Рішення збережено')), type: 'success', timeout: 1600 });
      } catch (error) { if (manual) toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
    }

    function renderPracticeResult() {
      const host = bodyEl.querySelector('#practice-result');
      if (!host) return;
      const res = state.lastResult;
      if (!res) { host.innerHTML = ''; return; }
      const runtime = res.runtime || helpers.runtime;
      if (res.status === 'runtime_missing') {
        host.innerHTML = missingToolsHtml(res);
        return;
      }
      if (res.status === 'policy_violation') {
        host.innerHTML = policyHtml(res.policy);
        return;
      }
      if (res.status === 'compile_error') {
        host.innerHTML = `<div class="result-box bad">
          <div class="result-head">${icon('alert', 18)}<div class="grow"><div class="bold">${esc(L(bi('Ошибка компиляции', 'Помилка компіляції')))}</div><div class="small muted">${esc(langLabel(runtime))} · ${(res.durationMs / 1000).toFixed(1)} ${esc(L(bi('с', 'с')))}</div></div><span class="chip bad">${esc(statusLabel(res.status))}</span></div>
          <pre class="out-pre selectable">${esc(res.stderr || res.compile?.output || '')}</pre>
          ${res.hint ? `<div class="alert info mt-8">${icon('info', 16)}<div class="selectable">${esc(L(bi(res.hint.ru, res.hint.uk)))}</div></div>` : ''}
        </div>`;
        return;
      }
      if (res.status === 'error') {
        host.innerHTML = `<div class="alert bad mt-12">${icon('alert', 18)}<div class="selectable">${esc(res.message || res.stderr || L(bi('Не удалось выполнить проверку', 'Не вдалося виконати перевірку')))}</div></div>`;
        return;
      }
      const total = res.total || (res.results || []).length;
      const passed = res.passed || 0;
      const ok = res.status === 'passed';
      const testsHtml = (res.results || []).map((r, i) => {
        const statusText = r.passed ? L(bi('пройден', 'пройдено')) : statusLabel(r.runStatus === 'ok' ? 'failed' : r.runStatus);
        return `<div class="test-row ${r.passed ? 'pass' : 'fail'}">
          <div class="test-row-head">
            <span class="test-mark">${icon(r.passed ? 'check' : 'x', 14)}</span>
            <span class="grow"><b>${esc(r.name || `Тест ${i + 1}`)}</b></span>
            <span class="chip ${r.passed ? 'good' : 'bad'}">${esc(statusText)}</span>
            <span class="tiny faint">${Number(r.durationMs || 0)} ${esc(L(bi('мс', 'мс')))}</span>
          </div>
          ${r.passed ? '' : `<div class="test-details selectable">
            ${r.input ? `<div class="test-io"><div class="test-io-label">${esc(L(bi('Входные данные', 'Вхідні дані')))}</div><pre class="out-pre">${esc(r.input)}</pre></div>` : ''}
            <div class="test-io"><div class="test-io-label">${esc(L(bi('Ожидалось', 'Очікувалося')))}</div><pre class="out-pre">${esc(r.expected)}</pre></div>
            <div class="test-io"><div class="test-io-label">${esc(L(bi('Получено', 'Отримано')))}</div><pre class="out-pre ${r.actual === r.expected ? '' : 'diff'}">${esc(r.actual === '' ? L(bi('(пустой вывод)', '(порожній вивід)')) : r.actual)}</pre></div>
            ${r.stderr ? `<div class="test-io"><div class="test-io-label">stderr</div><pre class="out-pre err">${esc(r.stderr)}</pre></div>` : ''}
            ${r.hint ? `<div class="alert info mt-8">${icon('info', 16)}<div class="selectable">${esc(L(bi(r.hint.ru, r.hint.uk)))}</div></div>` : ''}
            ${r.timedOut ? `<div class="alert warn mt-8">${icon('clock', 16)}<div>${esc(L(bi('Программа не завершилась за отведённое время и была остановлена.', 'Програма не завершилася за відведений час і була зупинена.')))}</div></div>` : ''}
            ${r.outputExceeded ? `<div class="alert warn mt-8">${icon('alert', 16)}<div>${esc(L(bi('Программа вывела слишком много текста и была остановлена.', 'Програма вивела забагато тексту й була зупинена.')))}</div></div>` : ''}
          </div>`}
        </div>`;
      }).join('');
      host.innerHTML = `<div class="result-box ${ok ? 'good' : 'warn'}">
        <div class="result-head">
          <span class="result-ic">${icon(ok ? 'check' : 'alert', 19)}</span>
          <div class="grow"><div class="bold">${esc(ok ? L(bi(`Все тесты пройдены: ${passed} из ${total}`, `Усі тести пройдено: ${passed} з ${total}`)) : L(bi(`Пройдено тестов: ${passed} из ${total}`, `Пройдено тестів: ${passed} з ${total}`)))}</div>
          <div class="small muted">${esc(langLabel(runtime))}${res.compile?.durationMs ? ` · ${esc(L(bi('компиляция', 'компіляція')))} ${(res.compile.durationMs / 1000).toFixed(1)} ${esc(L(bi('с', 'с')))}` : ''} · ${((res.durationMs || 0) / 1000).toFixed(1)} ${esc(L(bi('с', 'с')))}</div></div>
          ${ok ? `<button type="button" class="btn sm primary" id="res-to-quiz">${icon('quiz', 14)}${esc(L(bi('К тестам', 'До тестів')))}</button>` : ''}
        </div>
        ${testsHtml ? `<div class="test-list">${testsHtml}</div>` : ''}
        ${res.note ? `<div class="tiny faint mt-8">${esc(res.note)}</div>` : ''}
      </div>`;
      host.querySelector('#res-to-quiz')?.addEventListener('click', () => setTab('quiz'));
    }

    function refreshHistory() {
      const host = bodyEl.querySelector('#pr-history');
      if (!host) return;
      const list = state.submissions.slice(0, 5);
      if (!list.length) { host.innerHTML = `<div class="tiny faint">${esc(L(bi('Попыток пока не было.', 'Спроб поки не було.')))}</div>`; return; }
      host.innerHTML = list.map((s) => `<div class="hist-row"><span class="chip ${s.status === 'passed' ? 'good' : s.status === 'failed' ? 'warn' : 'bad'}">${esc(statusLabel(s.status))}</span><span class="small muted">${s.passed_count ?? s.passed ?? 0}/${s.total ?? 0} ${esc(L(bi('тестов', 'тестів')))}</span><span class="tiny faint" style="margin-left:auto">${esc(fmtDate(s.created_at))}</span></div>`).join('');
    }

    async function runTests() {
      if (state.running || !state.practiceEditor) return;
      state.running = true;
      const runBtn = bodyEl.querySelector('#pr-run');
      if (runBtn) { runBtn.disabled = true; runBtn.innerHTML = `<span class="spinner" style="width:14px;height:14px;border-width:2px"></span><span>${esc(L(bi('Проверка…', 'Перевірка…')))}</span>`; }
      const resultHost = bodyEl.querySelector('#practice-result');
      if (resultHost) resultHost.innerHTML = `<div class="card soft row gap-10 mt-12"><span class="spinner"></span><span class="small muted">${esc(L(bi('Компиляция и запуск тестов… Это может занять несколько секунд.', 'Компіляція й запуск тестів… Це може зайняти кілька секунд.')))}</span></div>`;
      const code = state.practiceEditor.getValue();
      state.code = code;
      try {
        const res = await api.execution.runPractice({ lessonId, code, language: isCore ? state.variantLang : undefined });
        if (state.disposed) return;
        state.lastResult = res;
        if (isCore) writeDraft(state.variantLang, code);
        if (res.progress) state.progress = res.progress;
        if (res.status !== 'runtime_missing' || res.progress) {
          state.submissions.unshift({ id: res.submissionId, language: res.runtime, status: res.status, passed: res.passed, passed_count: res.passed, total: res.total, duration_ms: res.durationMs, created_at: new Date().toISOString() });
          state.submissions = state.submissions.slice(0, 8);
        }
        await syncOverview();
        if (res.status === 'passed') toast({ title: L(bi('Практика сдана!', 'Практику складено!')), message: L(bi('Все тесты пройдены. Теперь проверьте себя на вкладке «Тесты».', 'Усі тести пройдено. Тепер перевірте себе на вкладці «Тести».')), type: 'success' });
        drawHead(); drawTabs(); drawFoot();
        renderPracticeResult();
        refreshHistory();
      } catch (error) {
        if (resultHost) resultHost.innerHTML = `<div class="alert bad mt-12">${icon('alert', 18)}<div class="selectable">${esc(error.message || String(error))}</div></div>`;
      } finally {
        state.running = false;
        if (!state.disposed) {
          const btn = bodyEl.querySelector('#pr-run');
          if (btn) { btn.disabled = false; btn.innerHTML = `${icon('play', 15)}<span>${esc(L(bi('Запустить тесты', 'Запустити тести')))}</span>`; }
        }
      }
    }

    function renderPractice() {
      const runtime = helpers.runtime;
      const practice = lesson.practice || {};
      const hints = practice.hints || [];
      const solution = helpers.solution;
      const explanation = practice.explanation;
      bodyEl.innerHTML = `
        ${isCore ? `<div class="row between wrap gap-12 mb-12">
          <div><div class="bold">${esc(L(bi('Практика на выбранном языке', 'Практика обраною мовою')))}</div><div class="small muted">${esc(L(bi('Задание одно для всех языков, а решение и автопроверка — на выбранном языке.', 'Завдання одне для всіх мов, а рішення й автоперевірка — обраною мовою.')))}</div></div>
          ${variantSwitch(state.variantLang)}
        </div>` : ''}
        <div class="practice-layout">
          <div class="col gap-12">
            <div class="card">
              <div class="row wrap gap-8 mb-12">
                <h3 class="row gap-8">${icon('target', 18)}${esc(L(bi('Практическое задание', 'Практичне завдання')))}</h3>
                <span class="chip info" style="margin-left:auto">${esc(langLabel(runtime))}</span>
                <span class="chip">${esc(L(bi('тестов', 'тестів')))}: ${(practice.tests || []).length}</span>
                ${state.progress?.practice_passed ? `<span class="chip good">${icon('check', 12)}${esc(L(bi('сдано', 'складено')))}</span>` : ''}
              </div>
              <div class="md task-md selectable">${renderMarkdown(L(practice.prompt))}</div>
              ${state.progress?.practice_passed ? `<div class="alert good mt-12">${icon('check', 17)}<div>${esc(L(bi('Практика уже сдана. Можно повторить решение или перейти к тестам.', 'Практику вже складено. Можна повторити рішення або перейти до тестів.')))}</div></div>` : ''}
            </div>
            ${hints.length ? `<div class="card">
              <div class="card-title">${icon('lightbulb', 17)}${esc(L(bi('Подсказки', 'Підказки')))}<span class="small muted" style="font-weight:400;margin-left:auto">${esc(L(bi('открывайте по одной', 'відкривайте по одній')))}</span></div>
              <div class="col gap-8">${hints.map((h, i) => `<details class="hint-details"><summary>${esc(L(bi(`Подсказка ${i + 1}`, `Підказка ${i + 1}`)))}</summary><div class="hint-text selectable">${inlineMd(L(h))}</div></details>`).join('')}</div>
            </div>` : ''}
            ${solution ? `<div class="card">
              <div class="row between gap-8">
                <div class="card-title" style="margin-bottom:0">${icon('eye', 17)}${esc(L(bi('Разбор решения', 'Розбір рішення')))}</div>
                <button type="button" class="btn sm" id="pr-toggle-solution">${esc(L(bi('Показать решение', 'Показати рішення')))}</button>
              </div>
              <div id="pr-solution" hidden class="mt-12">
                <div class="alert warn mb-8">${icon('lightbulb', 16)}<div>${esc(L(bi('Сначала попробуйте решить задачу самостоятельно — так знания закрепляются лучше.', 'Спершу спробуйте розв’язати задачу самостійно — так знання закріплюються краще.')))}</div></div>
                <div class="code-block"><div class="code-head"><span class="code-lang">${esc(langLabel(runtime))} · ${esc(FILE[runtime] || 'solution')}</span><button type="button" class="code-copy" data-copy-code>${icon('copy', 14)}<span>${esc(L(bi('Копировать', 'Копіювати')))}</span></button></div><pre class="code-pre"><code>${highlight(solution, runtime)}</code></pre></div>
                ${explanation ? `<div class="explanation"><div class="explanation-title">${icon('info', 15)}${esc(L(bi('Почему это работает', 'Чому це працює')))}</div><div class="md small selectable">${renderMarkdown(L(explanation))}</div></div>` : ''}
              </div>
            </div>` : ''}
            <div class="card pad-sm">
              <div class="card-title" style="margin-bottom:8px">${icon('clock', 16)}${esc(L(bi('История проверок', 'Історія перевірок')))}</div>
              <div class="col gap-6" id="pr-history"></div>
            </div>
          </div>
          <div class="col gap-12" style="min-width:0">
            <div class="card pad-sm practice-editor-card">
              <div class="row wrap gap-8 mb-8">
                <button type="button" class="btn primary" id="pr-run">${icon('play', 15)}<span>${esc(L(bi('Запустить тесты', 'Запустити тести')))}</span></button>
                <button type="button" class="btn" id="pr-save">${icon('save', 15)}${esc(t('common.save'))}</button>
                <button type="button" class="btn ghost" id="pr-reset">${icon('reset', 15)}${esc(L(bi('Сбросить код', 'Скинути код')))}</button>
                <span class="tiny faint" id="pr-saved" style="margin-left:auto"></span>
              </div>
              <div id="practice-editor"></div>
            </div>
            <div id="practice-result"></div>
            <div class="alert info">${icon('info', 16)}<div class="small">${esc(L(bi('Код запускается в отдельном процессе: временная папка, ограничение времени и объёма вывода, проверка опасных операций. stdin в тестах подаётся автоматически.', 'Код запускається в окремому процесі: тимчасова тека, обмеження часу й обсягу виводу, перевірка небезпечних операцій. stdin у тестах подається автоматично.')))}</div></div>
          </div>
        </div>`;

      const editorHost = bodyEl.querySelector('#practice-editor');
      state.practiceEditor = new CodeEditor(editorHost, {
        language: runtime,
        value: state.code,
        label: `${langLabel(runtime)} · ${FILE[runtime] || 'solution'}`,
        fontSize: Number(store.settings.editorFontSize) || 15,
        onChange: (value) => {
          state.code = value; state.dirty = true;
          if (store.settings.autosave) { if (!autoSave) autoSave = debounce(() => saveCode(false), 1200); autoSave(); }
        },
        onRun: () => runTests(),
        onSave: () => saveCode(true),
      });
      updateSavedLabel();
      refreshHistory();
      renderPracticeResult();

      bodyEl.querySelectorAll('[data-variant]').forEach((btn) => btn.addEventListener('click', () => { flushDraft(); changeVariant(btn.dataset.variant); }));
      bodyEl.querySelector('#pr-run')?.addEventListener('click', () => runTests());
      bodyEl.querySelector('#pr-save')?.addEventListener('click', () => saveCode(true));
      bodyEl.querySelector('#pr-reset')?.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: L(bi('Сбросить код?', 'Скинути код?')), message: L(bi('Текущее решение будет заменено исходным шаблоном. Сохранённое решение тоже обновится.', 'Поточне рішення буде замінено початковим шаблоном. Збережене рішення також оновиться.')), confirmText: L(bi('Сбросить', 'Скинути')), cancelText: t('common.cancel'), danger: true });
        if (!ok || !state.practiceEditor) return;
        const starter = helpers.starter;
        state.practiceEditor.setValue(starter);
        state.lastResult = null;
        saveCode(false);
        renderPracticeResult();
        drawTabs();
        toast({ title: L(bi('Код сброшен к шаблону', 'Код скинуто до шаблону')), type: 'success', timeout: 1800 });
      });
      bodyEl.querySelector('#pr-toggle-solution')?.addEventListener('click', (e) => {
        const box = bodyEl.querySelector('#pr-solution');
        if (!box) return;
        box.hidden = !box.hidden;
        e.currentTarget.textContent = box.hidden ? L(bi('Показать решение', 'Показати рішення')) : L(bi('Скрыть решение', 'Сховати рішення'));
      });
    }

    // ─────────────── Тесты ───────────────
    function quizStats() {
      const best = Math.max(Number(state.progress?.best_quiz || 0), ...state.attempts.map((a) => a.score || 0));
      const total = (lesson.quiz || []).length;
      return { best, total, attempts: state.attempts.length };
    }

    function renderQuiz() {
      const quiz = lesson.quiz || [];
      const host = document.createElement('div');
      host.className = 'quiz-wrap';
      if (!quiz.length) {
        bodyEl.innerHTML = `<div class="card">${emptyState('quiz', L(bi('В этом уроке нет тестовых вопросов', 'У цьому уроці немає тестових питань')))}</div>`;
        return;
      }
      const res = state.quizResult;
      const st = quizStats();
      const headHtml = `<div class="card quiz-head mb-12">
        <div class="row between wrap gap-12">
          <div><h3 class="row gap-8">${icon('quiz', 18)}${esc(L(bi('Проверка знаний', 'Перевірка знань')))}</h3>
            <div class="small muted mt-4">${esc(L(bi(`Вопросов: ${quiz.length}. Проходной балл — 60%. Правильные ответы и объяснения откроются после проверки.`, `Питань: ${quiz.length}. Прохідний бал — 60%. Правильні відповіді й пояснення відкриються після перевірки.`)))}</div></div>
          <div class="row wrap gap-8">
            ${state.progress?.quiz_passed ? `<span class="chip good">${icon('check', 12)}${esc(L(bi('Тест сдан', 'Тест складено')))}</span>` : ''}
            <span class="chip">${esc(L(bi('Лучший результат', 'Найкращий результат')))}: ${st.best}/${st.total}</span>
            <span class="chip">${esc(L(bi('Попыток', 'Спроб')))}: ${st.attempts}</span>
          </div>
        </div>
      </div>`;

      if (res) {
        const passed = res.passed;
        bodyEl.innerHTML = `${headHtml}
          <div class="result-box ${passed ? 'good' : 'bad'} mb-12">
            <div class="result-head">
              <span class="result-ic">${icon(passed ? 'check' : 'alert', 19)}</span>
              <div class="grow"><div class="bold">${esc(passed ? L(bi('Тест пройден!', 'Тест складено!')) : L(bi('Тест не пройден', 'Тест не складено')))}</div>
              <div class="small muted">${esc(L(bi(`Правильных ответов: ${res.score} из ${res.total} (${res.percent}%). Проходной балл: ${res.passPercent}%.`, `Правильних відповідей: ${res.score} з ${res.total} (${res.percent}%). Прохідний бал: ${res.passPercent}%.`)))}</div></div>
              <button type="button" class="btn primary" id="quiz-retry">${icon('refresh', 15)}${esc(L(bi('Пройти ещё раз', 'Пройти ще раз')))}</button>
            </div>
          </div>
          <div class="col gap-12">${quiz.map((q, qi) => {
            const r = res.results[qi] || { given: -1, isCorrect: false, correct: q.correct };
            return `<div class="card quiz-review ${r.isCorrect ? 'ok' : 'bad'}">
              <div class="row top gap-8 mb-12"><span class="quiz-mark">${icon(r.isCorrect ? 'check' : 'x', 14)}</span><div class="grow quiz-question">${inlineMd(L(q.question))}</div></div>
              <div class="col gap-6">${q.options.map((opt, oi) => {
                const isCorrect = oi === q.correct; const isGiven = oi === r.given;
                return `<div class="quiz-opt static ${isCorrect ? 'correct' : ''} ${isGiven && !isCorrect ? 'wrong' : ''} ${isGiven ? 'given' : ''}"><span class="quiz-letter">${letter(oi)}</span><span class="grow">${inlineMd(L(opt))}</span>${isCorrect ? `<span class="chip good">${icon('check', 11)}${esc(L(bi('верно', 'правильно')))}</span>` : isGiven ? `<span class="chip bad">${esc(L(bi('ваш ответ', 'ваша відповідь')))}</span>` : ''}</div>`;
              }).join('')}</div>
              ${q.explanation ? `<div class="quiz-explain"><b>${esc(L(bi('Объяснение:', 'Пояснення:')))}</b> ${inlineMd(L(q.explanation))}</div>` : ''}
            </div>`;
          }).join('')}</div>`;
        bodyEl.querySelector('#quiz-retry')?.addEventListener('click', () => { state.quizResult = null; state.quizAnswers = {}; renderQuiz(); });
        const nextBtn = bodyEl.querySelector('#quiz-next');
        void nextBtn;
        return;
      }

      bodyEl.innerHTML = `${headHtml}
        <div class="col gap-12" id="quiz-questions">${quiz.map((q, qi) => `
          <div class="card quiz-q" data-qcard="${qi}">
            <div class="row top gap-8 mb-12"><span class="quiz-num">${qi + 1}</span><div class="grow"><div class="tiny muted bold">${esc(L(bi(`Вопрос ${qi + 1} из ${quiz.length}`, `Питання ${qi + 1} з ${quiz.length}`)))}</div><div class="quiz-question mt-4">${inlineMd(L(q.question))}</div></div></div>
            <div class="col gap-6">${q.options.map((opt, oi) => `<button type="button" class="quiz-opt" data-q="${qi}" data-opt="${oi}"><span class="quiz-letter">${letter(oi)}</span><span class="grow">${inlineMd(L(opt))}</span></button>`).join('')}</div>
          </div>`).join('')}</div>
        <div class="card quiz-submit-bar mt-12">
          <div class="grow small muted" id="quiz-progress-text"></div>
          <button type="button" class="btn primary" id="quiz-submit" disabled>${icon('check', 15)}${esc(L(bi('Проверить ответы', 'Перевірити відповіді')))}</button>
        </div>`;

      const updateQuizUi = () => {
        bodyEl.querySelectorAll('.quiz-opt[data-q]').forEach((btn) => btn.classList.toggle('selected', state.quizAnswers[btn.dataset.q] === Number(btn.dataset.opt)));
        const answered = Object.keys(state.quizAnswers).length;
        const submit = bodyEl.querySelector('#quiz-submit');
        if (submit) submit.disabled = answered < quiz.length;
        const txt = bodyEl.querySelector('#quiz-progress-text');
        if (txt) txt.textContent = answered < quiz.length ? L(bi(`Отвечено на ${answered} из ${quiz.length} вопросов`, `Відповідено на ${answered} з ${quiz.length} питань`)) : L(bi('Все вопросы отвечены — можно проверять.', 'Усі питання мають відповіді — можна перевіряти.'));
      };
      bodyEl.querySelectorAll('.quiz-opt[data-q]').forEach((btn) => btn.addEventListener('click', () => {
        state.quizAnswers[btn.dataset.q] = Number(btn.dataset.opt);
        updateQuizUi();
      }));
      bodyEl.querySelector('#quiz-submit')?.addEventListener('click', async () => {
        const btn = bodyEl.querySelector('#quiz-submit');
        if (btn.disabled) return;
        btn.disabled = true; btn.innerHTML = `<span class="spinner" style="width:14px;height:14px;border-width:2px"></span>`;
        try {
          const answers = quiz.map((_q, i) => (Number.isInteger(state.quizAnswers[i]) ? state.quizAnswers[i] : -1));
          const result = await api.progress.submitQuiz(lessonId, answers);
          if (state.disposed) return;
          state.quizResult = result;
          state.progress = result.progress;
          state.attempts.unshift({ score: result.score, total: result.total, created_at: new Date().toISOString() });
          state.attempts = state.attempts.slice(0, 5);
          await syncOverview();
          drawHead(); drawTabs(); drawFoot();
          renderQuiz();
          bodyEl.scrollIntoView({ block: 'start', behavior: 'smooth' });
          toast({ title: result.passed ? L(bi('Тест пройден!', 'Тест складено!')) : L(bi('Пока недостаточно баллов', 'Поки недостатньо балів')), message: `${result.score}/${result.total} · ${result.percent}%`, type: result.passed ? 'success' : 'info', timeout: 2600 });
        } catch (error) {
          toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
          const b = bodyEl.querySelector('#quiz-submit'); if (b) { b.disabled = false; b.innerHTML = `${icon('check', 15)}${esc(L(bi('Проверить ответы', 'Перевірити відповіді')))}`; }
        }
      });
      updateQuizUi();
    }

    function letter(i) { return ['А', 'Б', 'В', 'Г', 'Д', 'Е'][i] || String(i + 1); }

    // ─────────────── Ошибки ───────────────
    function renderMistakes() {
      const list = lesson.mistakes || [];
      bodyEl.innerHTML = list.length ? `
        <div class="card">
          <div class="card-title">${icon('alert', 18)}${esc(L(bi('Типичные ошибки и как их избежать', 'Типові помилки та як їх уникнути')))}</div>
          <div class="mistake-list">${list.map((m, i) => `<div class="mistake-item"><span class="mistake-num">${i + 1}</span><div class="grow selectable">${inlineMd(L(m))}</div></div>`).join('')}</div>
        </div>` : `<div class="card">${emptyState('alert', L(bi('Ошибки не описаны', 'Помилки не описано')))}</div>`;
    }

    // ─────────────── Итог ───────────────
    function renderSummary() {
      const p = state.progress || {};
      const remaining = [];
      if (!p.theory_read) remaining.push({ tab: 'theory', label: L(bi('Изучить теорию', 'Вивчити теорію')) });
      if (!p.practice_passed) remaining.push({ tab: 'practice', label: L(bi('Сдать практику', 'Скласти практику')) });
      if (!p.quiz_passed) remaining.push({ tab: 'quiz', label: L(bi('Пройти тест', 'Пройти тест')) });
      bodyEl.innerHTML = `
        <div class="card summary-card">
          <div class="row top gap-12 mb-12">
            <span class="summary-ic ${remaining.length ? '' : 'done'}">${icon(remaining.length ? 'flag' : 'trophy', 22)}</span>
            <div class="grow"><h3>${esc(L(bi('Итог урока', 'Підсумок уроку')))}</h3><div class="small muted mt-4">${esc(L(lesson.title))}</div></div>
          </div>
          <div class="md selectable">${renderMarkdown(L(lesson.summary))}</div>
          <div class="summary-divider"></div>
          ${remaining.length ? `<div class="bold mb-8">${esc(L(bi('Чтобы засчитать урок, осталось:', 'Щоб зарахувати урок, залишилося:')))}</div>
            <div class="row wrap gap-8">${remaining.map((r) => `<button type="button" class="btn" data-goto2="${r.tab}">${esc(r.label)} ${icon('arrowRight', 14)}</button>`).join('')}</div>`
    : `<div class="alert good">${icon('trophy', 18)}<div><b>${esc(L(bi('Урок полностью завершён!', 'Урок повністю завершено!')))}</b> ${esc(L(bi('Теория изучена, практика сдана, тест пройден.', 'Теорію вивчено, практику складено, тест пройдено.')))}</div></div>`}
          <div class="row wrap gap-8 mt-16">
            ${next ? `<a class="btn primary" href="#/lessons/${encodeURIComponent(next.id)}">${icon('arrowRight', 15)}${esc(L(bi('Следующий урок', 'Наступний урок')))}: <span class="lesson-foot-title">${esc(L(next.title))}</span></a>` : ''}
            <a class="btn" href="#/practice">${icon('terminal', 15)}${esc(L(bi('Вся практика', 'Уся практика')))}</a>
            <a class="btn" href="#/tests">${icon('quiz', 15)}${esc(L(bi('Тренажёр тестов', 'Тренажер тестів')))}</a>
          </div>
        </div>`;
      bodyEl.querySelectorAll('[data-goto2]').forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.goto2)));
    }

    // ─────────────── Источники ───────────────
    function renderSources() {
      bodyEl.innerHTML = `
        <div class="card">
          <div class="card-title">${icon('link', 18)}${esc(L(bi('Источники урока', 'Джерела уроку')))}</div>
          ${lessonSources.length ? `<div class="col gap-8">${lessonSources.map((s, i) => `<div class="src-row">
            <span class="src-num">${i + 1}</span>
            <div class="grow"><div class="bold">${esc(s.title)}</div><div class="small muted">${esc(s.docType || '')}${s.version ? ` · ${esc(s.version)}` : ''}${s.license ? ` · ${esc(L(bi('лицензия', 'ліцензія')))}: ${esc(s.license)}` : ''}</div><div class="tiny mono faint mt-4 selectable" style="word-break:break-all">${esc(s.url)}</div></div>
            <button type="button" class="btn sm" data-ext-url="${esc(s.url)}">${icon('external', 14)}${esc(t('common.open'))}</button>
          </div>`).join('')}</div>` : emptyState('link', L(bi('Источники не указаны', 'Джерела не вказано')))}
          <div class="alert info mt-16">${icon('info', 16)}<div class="small">${esc(L(bi('Ссылки ведут на внешние сайты и требуют интернета: сами источники не входят в офлайн-пакет. Полный список с датой проверки доступности — на странице «Источники».', 'Посилання ведуть на зовнішні сайти й потребують інтернету: самі джерела не входять до офлайн-пакета. Повний список із датою перевірки доступності — на сторінці «Джерела».')))}</div></div>
        </div>`;
      bodyEl.querySelectorAll('[data-ext-url]').forEach((btn) => btn.addEventListener('click', () => { api.system.openExternal(btn.dataset.extUrl).catch((error) => toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' })); }));
    }

    // ─────────────── Конспект ───────────────
    let noteTimer = null;
    async function saveNote(manual = true) {
      const ta = bodyEl.querySelector('#note-text');
      if (!ta) return;
      const text = ta.value;
      if (!manual && text === state.note) return;
      try {
        const res = await api.progress.setNote(lessonId, text);
        if (state.disposed) return;
        state.note = res.note;
        state.noteUpdatedAt = res.note ? new Date().toISOString() : null;
        if (manual) {
          await refreshOverview();
          drawTabs();
          const info = bodyEl.querySelector('#note-info');
          if (info) info.textContent = res.note ? L(bi('Конспект сохранён', 'Конспект збережено')) : L(bi('Конспект очищен', 'Конспект очищено'));
          toast({ title: res.note ? L(bi('Конспект сохранён', 'Конспект збережено')) : L(bi('Конспект очищен', 'Конспект очищено')), type: 'success', timeout: 1600 });
        }
      } catch (error) { if (manual) toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
    }

    function renderNotes() {
      bodyEl.innerHTML = `
        <div class="card">
          <div class="row between wrap gap-8 mb-12">
            <div><div class="card-title" style="margin-bottom:0">${icon('edit', 18)}${esc(L(bi('Личный конспект', 'Особистий конспект')))}</div><div class="small muted mt-4">${esc(L(bi('Запишите главное своими словами: определения, вопросы, которые остались, идеи для практики. Конспект хранится локально и доступен только вам.', 'Запишіть головне своїми словами: визначення, питання, що залишилися, ідеї для практики. Конспект зберігається локально й доступний лише вам.')))}</div></div>
            <span class="tiny faint" id="note-info">${state.noteUpdatedAt ? esc(`${L(bi('Обновлён', 'Оновлено'))}: ${fmtDate(state.noteUpdatedAt)}`) : ''}</span>
          </div>
          <textarea class="textarea note-area" id="note-text" rows="12" maxlength="20000" placeholder="${esc(L(bi('Например: ключевые отличия синтаксиса, типичные ошибки, что повторить…', 'Наприклад: ключові відмінності синтаксису, типові помилки, що повторити…')))}">${esc(state.note)}</textarea>
          <div class="row between wrap gap-8 mt-12">
            <span class="small muted">${esc(L(bi('Автосохранение при переходе на другую вкладку', 'Автозбереження під час переходу на іншу вкладку')))}</span>
            <div class="row gap-8"><button type="button" class="btn" id="note-clear">${icon('trash', 15)}${esc(L(bi('Очистить', 'Очистити')))}</button><button type="button" class="btn primary" id="note-save">${icon('save', 15)}${esc(t('common.save'))}</button></div>
          </div>
        </div>`;
      const ta = bodyEl.querySelector('#note-text');
      ta?.addEventListener('input', () => { if (noteTimer) clearTimeout(noteTimer); noteTimer = setTimeout(() => saveNote(false), 1500); });
      bodyEl.querySelector('#note-save')?.addEventListener('click', () => saveNote(true));
      bodyEl.querySelector('#note-clear')?.addEventListener('click', async () => {
        if (!ta.value.trim()) return;
        const ok = await confirmDialog({ title: L(bi('Очистить конспект?', 'Очистити конспект?')), message: L(bi('Текст конспекта будет удалён.', 'Текст конспекту буде видалено.')), confirmText: L(bi('Очистить', 'Очистити')), cancelText: t('common.cancel'), danger: true });
        if (!ok || !ta.value) return;
        ta.value = '';
        await saveNote(true);
      });
    }

    // ─────────────── Первичная отрисовка ───────────────
    drawHead();
    drawTabs();
    drawFoot();
    drawBody();

    setCopyLabel(L(bi('Копировать', 'Копіювати')));

    return () => {
      state.disposed = true;
      if (noteTimer) clearTimeout(noteTimer);
      if (state.tab === 'notes') { const ta = bodyEl.querySelector('#note-text'); if (ta && ta.value !== state.note) api.progress.setNote(lessonId, ta.value).catch(() => {}); }
      flushDraft();
      destroyTransient();
    };
  },
};
