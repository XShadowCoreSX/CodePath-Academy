// Прогресс: сводка обучения, серия дней и активность, прогресс по языкам,
// специализациям и движкам, достижения, сложные темы, закладки, проекты и
// последние уроки.

import { esc, icon, bi, progressBar, ring, emptyState, toast } from '../ui.js';
import { store, L, t, refreshOverview, navigate, fmtDuration, fmtDate, langLabel } from '../store.js';

function dayLabel(dateStr, locale) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString(locale === 'uk' ? 'uk-UA' : 'ru-RU', { day: 'numeric', month: 'short' });
}

function shortWeekday(dateStr, locale) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString(locale === 'uk' ? 'uk-UA' : 'ru-RU', { weekday: 'short' });
}

export default {
  title() { return L(bi('Прогресс', 'Прогрес')); },
  subtitle() { return L(bi('Статистика обучения и достижения', 'Статистика навчання й досягнення')); },

  render(root) {
    let disposed = false;
    let goalOpen = false;

    root.innerHTML = `<div class="page progress-page" id="progress-root"></div>`;
    const host = root.querySelector('#progress-root');

    function paint() {
      if (disposed) return;
      const ov = store.overview;
      const totals = ov.totals;
      const streak = ov.streak;
      const coreTotal = ov.core.total || 20;
      const corePct = ov.core.percent || 0;
      const goalPct = streak.dailyGoalMinutes > 0 ? Math.min(100, Math.round(streak.todaySeconds / (streak.dailyGoalMinutes * 60) * 100)) : 0;
      const maxDaily = Math.max(streak.dailyGoalMinutes * 60, ...ov.daily.map((d) => d.seconds), 1);
      const enrolledLangs = store.catalog.languages.filter((l) => ov.languages[l.id]?.enrolled);
      const otherLangs = store.catalog.languages.filter((l) => !ov.languages[l.id]?.enrolled);
      const enrolledSpecs = store.catalog.specializations.filter((s) => ov.specializations[s.id]?.enrolled);
      const enrolledEngines = store.catalog.gameEngines.filter((e) => ov.engines[e.id]?.enrolled);
      const unlocked = ov.achievements.filter((a) => a.unlocked).length;
      const cont = ov.continue ? store.indexById.get(ov.continue.lessonId) : null;
      const difficult = store.index.filter((l) => ov.difficultIds?.includes(l.id));
      const bookmarks = store.index.filter((l) => ov.bookmarkIds?.includes(l.id));
      const projects = store.projects.map((p) => ({ p, st: (ov.projects || []).find((x) => x.projectId === p.id) || { projectId: p.id, status: 'notStarted', completedSteps: 0, total: p.steps.length, percent: 0, stepsDone: [] } }));

      const langRow = (lang, enrolled) => {
        const p = ov.languages[lang.id];
        return `<div class="prog-lang-row ${enrolled ? '' : 'dim'}">
          <span class="lang-badge" style="background:${esc(lang.color)}22;color:${esc(lang.accent || lang.color)};border-color:${esc(lang.color)}44">${esc(lang.icon)}</span>
          <div class="grow" style="min-width:0">
            <div class="row between gap-8"><div class="row gap-6"><b>${esc(lang.name)}</b>${enrolled ? '' : `<span class="chip outline">${esc(L(bi('не выбран', 'не вибрано')))}</span>`}${p.status === 'paused' ? `<span class="chip warn">${esc(t('status.paused'))}</span>` : ''}</div><span class="small muted">${p.done}/${p.total} · ${p.percent}%</span></div>
            <div class="mt-6">${progressBar(p.percent, { size: 'thin', color: lang.color })}</div>
            <div class="tiny faint mt-4">${esc(L(bi('Общие темы', 'Спільні теми')))}: ${p.coreCompleted}/${coreTotal} · ${esc(L(bi('свои уроки', 'власні уроки')))}: ${p.ownCompleted}/${p.ownTotal}${p.specTotal ? ` · ${esc(L(bi('специализация', 'спеціалізація')))}: ${p.specCompleted}/${p.specTotal}` : ''} · ${fmtDuration(p.seconds || 0)}</div>
          </div>
          ${p.nextLessonId ? `<a class="btn sm" href="#/lessons/${encodeURIComponent(p.nextLessonId)}" title="${esc(L(bi('Продолжить', 'Продовжити')))}">${icon('play', 13)}</a>` : `<span class="chip good">${icon('check', 12)}</span>`}
        </div>`;
      };

      host.innerHTML = `
        <div class="page-head">
          <div><h2>${esc(L(bi('Прогресс', 'Прогрес')))}</h2>
          <p>${esc(L(bi('Здесь собрана статистика обучения: завершённые уроки, время занятий, серия дней, достижения, проекты и темы, которые стоит повторить. Данные хранятся только на этом компьютере.', 'Тут зібрано статистику навчання: завершені уроки, час занять, серія днів, досягнення, проєкти й теми, які варто повторити. Дані зберігаються лише на цьому комп’ютері.')))}</p></div>
          <div class="row wrap gap-8"><a class="btn" href="#/offline">${icon('save', 15)}${esc(L(bi('Резервные копии', 'Резервні копії')))}</a><a class="btn" href="#/settings">${icon('settings', 15)}${esc(t('common.edit'))}</a></div>
        </div>

        ${cont ? `<div class="card continue-card mb-16">
          <div class="row between wrap gap-12">
            <div class="row gap-12 grow" style="min-width:240px">
              <span class="continue-ic">${icon('play', 20)}</span>
              <div class="grow"><div class="tiny muted bold">${esc(L(bi('Продолжить с последнего места', 'Продовжити з останнього місця')))}</div>
              <div class="bold mt-2">${esc(L(cont?.title || { ru: ov.continue.lessonId, uk: ov.continue.lessonId }))}</div>
              ${cont ? `<div class="small muted mt-2">${esc(L(cont.category))} · ${esc(cont.courseKind === 'core' ? L(bi('общая тема', 'спільна тема')) : langLabel(cont.language))}</div>` : ''}</div>
            </div>
            <a class="btn primary" href="#/lessons/${encodeURIComponent(ov.continue.lessonId)}${ov.continue.scope && ov.continue.scope !== 'core' ? '' : ''}">${icon('arrowRight', 15)}${esc(L(bi('Продолжить урок', 'Продовжити урок')))}</a>
          </div>
        </div>` : ''}

        <div class="grid grid-4 mb-16">
          <div class="card stat-card">
            <div class="row between top"><span class="stat-label">${esc(L(bi('Завершено уроков', 'Завершено уроків')))}</span><span class="stat-ic accent">${icon('book', 18)}</span></div>
            <div class="stat-val">${totals.completedLessons}<span class="stat-sub">/ ${store.index.length}</span></div>
            <div class="mt-8">${progressBar(store.index.length ? Math.round(totals.completedLessons / store.index.length * 100) : 0)}</div>
            <div class="tiny faint mt-6">${esc(L(bi('Общие темы', 'Спільні теми')))}: ${ov.core.completed} / ${ov.core.total}</div>
          </div>
          <div class="card stat-card">
            <div class="row between top"><span class="stat-label">${esc(L(bi('Время за учёбой', 'Час за навчанням')))}</span><span class="stat-ic info">${icon('clock', 18)}</span></div>
            <div class="stat-val">${esc(fmtDuration(totals.seconds))}</div>
            <div class="row wrap gap-6 mt-8"><span class="chip ${streak.goalMet ? 'good' : ''}">${icon('flame', 11)}${esc(L(bi('сегодня', 'сьогодні')))}: ${esc(fmtDuration(streak.todaySeconds))}</span></div>
            <div class="tiny faint mt-6">${esc(L(bi('Цель на день', 'Ціль на день')))}: ${streak.dailyGoalMinutes} ${esc(t('common.min'))} · ${goalPct}%</div>
          </div>
          <div class="card stat-card">
            <div class="row between top"><span class="stat-label">${esc(L(bi('Серия занятий', 'Серія занять')))}</span><span class="stat-ic warn">${icon('flame', 18)}</span></div>
            <div class="stat-val">${streak.current} <span class="stat-sub">${esc(L(bi('дн. подряд', 'дн. поспіль')))}</span></div>
            <div class="tiny faint mt-8">${esc(L(bi('Лучшая серия', 'Найкраща серія')))}: <b>${streak.longest}</b> · ${esc(L(bi('активных дней', 'активних днів')))}: <b>${streak.activeDays}</b></div>
            <div class="tiny faint mt-4">${streak.todayActive ? esc(L(bi('Сегодня занятие уже было — серия сохранится до завтра.', 'Сьогодні заняття вже було — серія збережеться до завтра.'))) : esc(L(bi('Позанимайтесь сегодня, чтобы продлить серию.', 'Позанимайтеся сьогодні, щоб продовжити серію.')))}</div>
          </div>
          <div class="card stat-card">
            <div class="row between top"><span class="stat-label">${esc(L(bi('Достижения', 'Досягнення')))}</span><span class="stat-ic good">${icon('trophy', 18)}</span></div>
            <div class="stat-val">${unlocked}<span class="stat-sub">/ ${ov.achievements.length}</span></div>
            <div class="mt-8">${progressBar(ov.achievements.length ? Math.round(unlocked / ov.achievements.length * 100) : 0, { color: 'var(--good)' })}</div>
            <div class="tiny faint mt-6">${esc(L(bi('Практик сдано', 'Практик складено')))}: <b>${totals.practicePassed}</b> · ${esc(L(bi('тестов', 'тестів')))}: <b>${totals.quizPassed}</b></div>
          </div>
        </div>

        <div class="progress-two-col mb-16">
          <div class="card">
            <div class="row between wrap gap-8 mb-12">
              <div><div class="card-title" style="margin-bottom:0">${icon('chart', 18)}${esc(L(bi('Активность за 14 дней', 'Активність за 14 днів')))}</div><div class="tiny faint mt-4">${esc(L(bi('Время занятий по дням, минуты', 'Час занять за днями, хвилини')))}</div></div>
              <div class="row gap-8">
                <button type="button" class="btn sm ghost" id="goal-btn">${icon('clock', 14)}${esc(L(bi('Цель:', 'Ціль:')))} ${streak.dailyGoalMinutes} ${esc(t('common.min'))}</button>
              </div>
            </div>
            <div class="daily-chart" role="img" aria-label="${esc(L(bi('График активности за 14 дней', 'Графік активності за 14 днів')))}">
              ${ov.daily.map((d) => {
                const h = Math.round((d.seconds / maxDaily) * 100);
                const goalLine = Math.round((streak.dailyGoalMinutes * 60 / maxDaily) * 100);
                const isToday = d.date === new Date().toISOString().slice(0, 10);
                return `<div class="dc-col ${isToday ? 'today' : ''}" title="${esc(`${dayLabel(d.date, store.locale)}: ${fmtDuration(d.seconds)}`)}">
                  <div class="dc-val">${d.seconds ? esc(String(Math.max(1, Math.round(d.seconds / 60)))) : ''}</div>
                  <div class="dc-bar-wrap"><div class="dc-bar ${d.seconds >= streak.dailyGoalMinutes * 60 && d.seconds > 0 ? 'goal' : ''}" style="height:${Math.max(d.seconds ? 4 : 0, h)}%"></div>${goalLine > 0 && goalLine < 100 ? `<div class="dc-goal-line" style="bottom:${goalLine}%"></div>` : ''}</div>
                  <div class="dc-day">${esc(shortWeekday(d.date, store.locale))}</div>
                  <div class="dc-date">${esc(String(Number(d.date.slice(8, 10))))}</div>
                </div>`;
              }).join('')}
            </div>
            ${goalOpen ? `<div class="row wrap gap-8 mt-12 align-center" id="goal-editor">
              <span class="small muted">${esc(L(bi('Цель в день, минут:', 'Ціль на день, хвилин:')))}</span>
              ${[10, 15, 20, 30, 45, 60, 90].map((m) => `<button type="button" class="chip chip-btn ${streak.dailyGoalMinutes === m ? 'accent' : ''}" data-goal="${m}">${m} ${esc(t('common.min'))}</button>`).join('')}
            </div>` : ''}
            <div class="chart-legend mt-10"><span><i class="lg-bar"></i>${esc(L(bi('минуты занятий', 'хвилини занять')))}</span><span><i class="lg-line"></i>${esc(L(bi('цель на день', 'ціль на день')))}</span></div>
          </div>

          <div class="card">
            <div class="card-title">${icon('target', 18)}${esc(L(bi('Ключевые показатели', 'Ключові показники')))}</div>
            <div class="kpi-grid">
              <div class="kpi"><div class="kpi-val">${totals.practicePassed}</div><div class="kpi-label">${esc(L(bi('практик сдано', 'практик складено')))}</div></div>
              <div class="kpi"><div class="kpi-val">${totals.submissions}</div><div class="kpi-label">${esc(L(bi('запусков проверки', 'запусків перевірки')))}</div></div>
              <div class="kpi"><div class="kpi-val">${totals.quizAttempts}</div><div class="kpi-label">${esc(L(bi('попыток тестов', 'спроб тестів')))}</div></div>
              <div class="kpi"><div class="kpi-val">${totals.quizPassed}</div><div class="kpi-label">${esc(L(bi('тестов сдано', 'тестів складено')))}</div></div>
              <div class="kpi"><div class="kpi-val">${totals.notes}</div><div class="kpi-label">${esc(L(bi('конспектов', 'конспектів')))}</div></div>
              <div class="kpi"><div class="kpi-val">${totals.projectsCompleted}<span class="stat-sub">/${store.projects.length}</span></div><div class="kpi-label">${esc(L(bi('проектов завершено', 'проєктів завершено')))}</div></div>
              <div class="kpi"><div class="kpi-val">${totals.customRoutes}</div><div class="kpi-label">${esc(L(bi('своих маршрутов', 'власних маршрутів')))}</div></div>
              <div class="kpi"><div class="kpi-val">${totals.completedCore}<span class="stat-sub">/${coreTotal}</span></div><div class="kpi-label">${esc(L(bi('общих тем', 'спільних тем')))}</div></div>
            </div>
          </div>
        </div>

        <div class="progress-two-col mb-16">
          <div class="card">
            <div class="card-title">${icon('code', 18)}${esc(L(bi('Прогресс по языкам', 'Прогрес за мовами')))}</div>
            <div class="col gap-12">
              ${enrolledLangs.length ? enrolledLangs.map((l) => langRow(l, true)).join('') : `<div class="small muted">${esc(L(bi('Языки пока не выбраны.', 'Мови поки не вибрано.')))} <a class="md-link" href="#/start">${esc(L(bi('Выбрать языки', 'Вибрати мови')))}</a></div>`}
            </div>
            ${otherLangs.length ? `<details class="more-details mt-12"><summary>${esc(L(bi(`Другие языки (${otherLangs.length})`, `Інші мови (${otherLangs.length})`)))}</summary><div class="col gap-12 mt-12">${otherLangs.map((l) => langRow(l, false)).join('')}</div></details>` : ''}
            <div class="row gap-8 mt-12"><a class="btn sm" href="#/routes">${icon('route', 14)}${esc(L(bi('Все маршруты', 'Усі маршрути')))}</a><a class="btn sm ghost" href="#/start">${esc(L(bi('Изменить выбор', 'Змінити вибір')))}</a></div>
          </div>

          <div class="col gap-12">
            <div class="card">
              <div class="card-title">${icon('target', 18)}${esc(L(bi('Специализации', 'Спеціалізації')))}</div>
              ${enrolledSpecs.length ? `<div class="col gap-10">${enrolledSpecs.map((s) => {
    const p = ov.specializations[s.id];
    return `<div class="prog-spec-row"><span class="spec-ic" style="background:${esc(s.color)}22;color:${esc(s.color)}">${esc(s.icon)}</span><div class="grow"><div class="row between gap-8"><b class="small">${esc(L(s.title))}</b><span class="tiny muted">${p.done}/${p.total} · ${p.percent}%</span></div><div class="mt-4">${progressBar(p.percent, { size: 'thin', color: s.color })}</div></div>${p.nextLessonId ? `<a class="icon-btn sm" href="#/lessons/${encodeURIComponent(p.nextLessonId)}" title="${esc(L(bi('Продолжить', 'Продовжити')))}">${icon('play', 13)}</a>` : ''}</div>`;
  }).join('')}</div>` : `<div class="small muted">${esc(L(bi('Специализации не выбраны.', 'Спеціалізації не вибрано.')))} <a class="md-link" href="#/start">${esc(L(bi('Выбрать', 'Вибрати')))}</a></div>`}
            </div>
            <div class="card">
              <div class="card-title">${icon('gamepad', 18)}${esc(L(bi('Игровые движки', 'Ігрові рушії')))}</div>
              ${enrolledEngines.length ? `<div class="col gap-8">${enrolledEngines.map((e) => {
    const p = ov.engines[e.id];
    return `<a class="eng-row" href="#/lessons/${encodeURIComponent(p.nextLessonId || (store.catalog.courses.find((c) => c.id === e.courseId)?.lessonIds || ['core-01'])[0])}"><span class="spec-ic" style="background:${esc(e.color)}22;color:${esc(e.color)}">${esc(e.icon)}</span><div class="grow"><div class="row between"><b class="small">${esc(e.name)}</b><span class="tiny muted">${p.done}/${p.total} · ${p.percent}%</span></div><div class="mt-4">${progressBar(p.percent, { size: 'thin', color: e.color })}</div></div>${icon('arrowRight', 14)}</a>`;
  }).join('')}</div>` : `<div class="small muted">${esc(L(bi('Движки не выбраны.', 'Рушії не вибрано.')))} <a class="md-link" href="#/gamedev">Game Development →</a></div>`}
            </div>
          </div>
        </div>

        <div class="card mb-16">
          <div class="row between wrap gap-8 mb-12">
            <div><div class="card-title" style="margin-bottom:0">${icon('trophy', 18)}${esc(L(bi('Достижения', 'Досягнення')))}</div><div class="tiny faint mt-4">${esc(L(bi(`Открыто ${unlocked} из ${ov.achievements.length}. Достижения выдаются автоматически за реальные действия в приложении.`, `Відкрито ${unlocked} з ${ov.achievements.length}. Досягнення видаються автоматично за реальні дії в застосунку.`)))}</div></div>
            <span class="chip accent">${unlocked} / ${ov.achievements.length}</span>
          </div>
          <div class="ach-grid">
            ${ov.achievements.map((a) => `<div class="ach-card ${a.unlocked ? 'unlocked' : 'locked'}" title="${esc(a.unlocked && a.unlockedAt ? `${L(bi('Получено', 'Отримано'))}: ${fmtDate(a.unlockedAt)}` : L(bi('Пока не получено', 'Поки не отримано')))}">
              <span class="ach-ic">${esc(a.icon)}</span>
              <div class="grow"><div class="ach-title">${esc(L(a.title))}</div><div class="ach-desc">${esc(L(a.description))}</div>${a.unlocked ? `<div class="tiny good-text mt-4">${icon('check', 11)} ${esc(fmtDate(a.unlockedAt, { dateOnly: true }))}</div>` : `<div class="tiny faint mt-4">${icon('lock', 11)} ${esc(L(bi('не получено', 'не отримано')))}</div>`}</div>
            </div>`).join('')}
          </div>
        </div>

        <div class="progress-two-col mb-16">
          <div class="card">
            <div class="card-title">${icon('flag', 18)}${esc(L(bi('Сложные темы', 'Складні теми')))}<span class="chip" style="margin-left:auto">${difficult.length}</span></div>
            ${difficult.length ? `<div class="col gap-8">${difficult.map((l) => {
    const p = ov.lessonProgress[l.id];
    return `<a class="mini-lesson" href="#/lessons/${encodeURIComponent(l.id)}"><span class="mini-lesson-dot flag">${icon('flag', 11)}</span><span class="grow"><span class="small semibold">${esc(L(l.title))}</span><span class="tiny muted block">${esc(l.courseKind === 'core' ? L(bi('общая тема', 'спільна тема')) : langLabel(l.language))} · ${p?.percent || 0}%</span></span>${icon('arrowRight', 14)}</a>`;
  }).join('')}</div>` : `<div class="small muted">${esc(L(bi('Сложных тем пока нет. Отмечайте флагом уроки, к которым хотите вернуться, — они появятся здесь и в фильтре каталога.', 'Складних тем поки немає. Позначайте прапорцем уроки, до яких хочете повернутися, — вони з’являться тут і у фільтрі каталогу.')))}</div>`}
          </div>
          <div class="card">
            <div class="card-title">${icon('bookmark', 18)}${esc(L(bi('Закладки', 'Закладки')))}<span class="chip" style="margin-left:auto">${bookmarks.length}</span></div>
            ${bookmarks.length ? `<div class="col gap-8">${bookmarks.map((l) => {
    const p = ov.lessonProgress[l.id];
    return `<a class="mini-lesson" href="#/lessons/${encodeURIComponent(l.id)}"><span class="mini-lesson-dot ${p?.status === 'completed' ? 'done' : ''}">${p?.status === 'completed' ? icon('check', 11) : icon('bookmark', 11)}</span><span class="grow"><span class="small semibold">${esc(L(l.title))}</span><span class="tiny muted block">${esc(l.courseKind === 'core' ? L(bi('общая тема', 'спільна тема')) : langLabel(l.language))} · ${p?.percent || 0}%</span></span>${icon('arrowRight', 14)}</a>`;
  }).join('')}</div>` : `<div class="small muted">${esc(L(bi('Закладок пока нет. Нажмите значок закладки в шапке урока, чтобы сохранить его здесь.', 'Закладок поки немає. Натисніть значок закладки в шапці уроку, щоб зберегти його тут.')))}</div>`}
          </div>
        </div>

        <div class="progress-two-col mb-16">
          <div class="card">
            <div class="card-title">${icon('folder', 18)}${esc(L(bi('Проекты', 'Проєкти')))}<a class="btn sm ghost" style="margin-left:auto" href="#/projects">${esc(L(bi('Все', 'Усі')))} →</a></div>
            ${projects.some((x) => x.st.status !== 'notStarted') ? `<div class="col gap-10">${projects.filter((x) => x.st.status !== 'notStarted').map(({ p, st }) => `<a class="prog-project-row" href="#/projects/${encodeURIComponent(p.id)}"><div class="grow"><div class="row between gap-8"><b class="small">${esc(L(p.title))}</b><span class="tiny muted">${st.completedSteps}/${p.steps.length} · ${st.percent}%</span></div><div class="mt-4">${progressBar(st.percent, { size: 'thin', color: st.status === 'completed' ? 'var(--good)' : 'var(--accent)' })}</div></div><span class="chip ${st.status === 'completed' ? 'good' : 'accent'}">${esc(st.status === 'completed' ? L(bi('завершён', 'завершено')) : L(bi('в работе', 'у роботі')))}</span></a>`).join('')}</div>` : `<div class="small muted">${esc(L(bi('Пока нет начатых проектов. Выберите проект и отметьте первый шаг — он появится в статистике.', 'Поки немає розпочатих проєктів. Виберіть проєкт і позначте перший крок — він з’явиться у статистиці.')))} <a class="md-link" href="#/projects">${esc(L(bi('Открыть проекты', 'Відкрити проєкти')))}</a></div>`}
          </div>
          <div class="card">
            <div class="card-title">${icon('clock', 18)}${esc(L(bi('Последние уроки', 'Останні уроки')))}</div>
            ${ov.recent.length ? `<div class="col gap-8">${ov.recent.map((r) => {
    const done = r.status === 'completed';
    return `<a class="mini-lesson" href="#/lessons/${encodeURIComponent(r.lessonId)}"><span class="mini-lesson-dot ${done ? 'done' : ''}">${done ? icon('check', 11) : ''}</span><span class="grow"><span class="small semibold">${esc(L(r.title || { ru: r.lessonId, uk: r.lessonId }))}</span><span class="tiny muted block">${esc(L(r.category || { ru: '', uk: '' }))}${r.updatedAt ? ` · ${esc(fmtDate(r.updatedAt))}` : ''}</span></span><span class="chip ${done ? 'good' : ''}">${done ? esc(t('status.completed')) : `${r.percent || 0}%`}</span></a>`;
  }).join('')}</div>` : `<div class="small muted">${esc(L(bi('Вы ещё не открывали уроки. Начните с первой общей темы или выберите язык.', 'Ви ще не відкривали уроки. Почніть із першої спільної теми або виберіть мову.')))} <a class="md-link" href="#/lessons">${esc(L(bi('К урокам', 'До уроків')))}</a></div>`}
          </div>
        </div>

        <div class="card soft">
          <div class="row between wrap gap-12">
            <div class="row gap-12"><span class="stat-ic accent">${icon('info', 18)}</span><div><div class="bold">${esc(L(bi('Как считается прогресс', 'Як рахується прогрес')))}</div><div class="small muted mt-4">${esc(L(bi('Урок засчитывается, когда изучена теория, практика прошла все автотесты, а тест выполнен не менее чем на 60%. Общие темы (core) засчитываются один раз для всех языков. Время учитывается, пока приложение открыто и вы активно работаете (не более 30 секунд простоя).', 'Урок зараховується, коли вивчено теорію, практика пройшла всі автотести, а тест виконано щонайменше на 60%. Спільні теми (core) зараховуються один раз для всіх мов. Час враховується, поки застосунок відкрито й ви активно працюєте (не більше 30 секунд простою).')))}</div></div></div>
            <button type="button" class="btn sm" id="prog-refresh">${icon('refresh', 14)}${esc(L(bi('Обновить данные', 'Оновити дані')))}</button>
          </div>
        </div>`;

      // Обработчики
      host.querySelector('#prog-refresh')?.addEventListener('click', async () => {
        try { await refreshOverview(); toast({ title: L(bi('Данные обновлены', 'Дані оновлено')), type: 'success', timeout: 1400 }); } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
      });
      host.querySelector('#goal-btn')?.addEventListener('click', () => { goalOpen = !goalOpen; paint(); });
      host.querySelectorAll('[data-goal]').forEach((btn) => btn.addEventListener('click', async () => {
        try {
          const { saveSettings } = await import('../store.js');
          await saveSettings({ dailyGoalMinutes: Number(btn.dataset.goal) });
          await refreshOverview();
          goalOpen = false; paint();
        } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
      }));
      void navigate; void emptyState; void ring;
    }

    // Не перерисовываем страницу на каждый фоновый тик таймера активности:
    // данные обновляются кнопкой «Обновить данные» и при новом входе на страницу.
    paint();
    return () => { disposed = true; };
  },
};
