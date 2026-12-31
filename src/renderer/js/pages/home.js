// Главная страница: сводка обучения, цель дня, языки, специализации, достижения.

import { esc, icon, bi, ring, progressBar, emptyState } from '../ui.js';
import { store, L, t, fmtDuration, fmtMinutes, pluralLessons, langMeta, specMeta, engineMeta, progressPercent } from '../store.js';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return bi('Доброй ночи', 'Доброї ночі');
  if (h < 12) return bi('Доброе утро', 'Доброго ранку');
  if (h < 18) return bi('Добрый день', 'Доброго дня');
  return bi('Добрый вечер', 'Доброго вечора');
}

function lessonRef(lessonId, fallbackText = '') {
  if (!lessonId) return { title: fallbackText, href: '#/lessons', meta: null };
  const meta = store.indexById.get(lessonId);
  return { title: meta ? L(meta.title) : lessonId, href: `#/lessons/${encodeURIComponent(lessonId)}`, meta };
}

export default {
  title() { return L(bi('Главная', 'Головна')); },
  subtitle() { return L(bi('Сводка обучения и быстрые переходы', 'Зведення навчання та швидкі переходи')); },
  render(root, ctx) {
    const ov = store.overview;
    const st = ov.streak;
    const goalPct = st.dailyGoalMinutes > 0 ? Math.min(100, Math.round((st.todaySeconds / (st.dailyGoalMinutes * 60)) * 100)) : 0;
    const cont = ov.continue ? lessonRef(ov.continue.lessonId) : null;
    const enrolledLangs = store.catalog.languages.filter((l) => ov.languages[l.id]?.enrolled);
    const pausedLangs = enrolledLangs.filter((l) => ov.languages[l.id].status === 'paused');
    const enrolledSpecs = store.catalog.specializations.filter((s) => ov.specializations[s.id]?.enrolled);
    const enrolledEngines = store.catalog.gameEngines.filter((e) => ov.engines[e.id]?.enrolled);
    const unlocked = ov.achievements.filter((a) => a.unlocked).length;
    const dailyMax = Math.max(st.dailyGoalMinutes * 60, ...ov.daily.map((d) => d.seconds), 60);

    const langCard = (lang) => {
      const p = ov.languages[lang.id];
      const next = lessonRef(p.nextLessonId, L(bi('Все уроки языка пройдены', 'Усі уроки мови пройдено')));
      return `<div class="card card-hover lang-card">
        <div class="row between top">
          <div class="row gap-12">
            <span class="lang-badge" style="background:${esc(lang.color)}22;color:${esc(lang.accent || lang.color)};border-color:${esc(lang.color)}44">${esc(lang.icon)}</span>
            <div><div class="bold">${esc(lang.name)}</div><div class="small muted">${esc(L(lang.tagline))}</div></div>
          </div>
          ${ring(p.percent, { size: 52, stroke: 5, color: lang.accent || lang.color })}
        </div>
        <div class="mt-12 small muted">${esc(L(bi('Пройдено', 'Пройдено')))}: <b>${p.done}</b> ${esc(t('common.of'))} ${p.total} · ${esc(L(bi('продолжительность', 'тривалість')))}: ${esc(fmtDuration(p.seconds))}</div>
        <div class="row between mt-12 gap-8">
          <div class="small grow clamp-2"><span class="faint">${esc(L(bi('Далее:', 'Далі:')))}</span> ${esc(next.title)}</div>
          <a class="btn sm primary" href="${p.nextLessonId ? next.href : '#/lessons?language=' + lang.id}">${icon('play', 13)}${esc(p.nextLessonId ? L(bi('Продолжить', 'Продовжити')) : L(bi('Повторить', 'Повторити')))}</a>
        </div>
        ${p.status === 'paused' ? `<div class="chip warn mt-8">${icon('pause', 12)}${esc(L(bi('Маршрут на паузе', 'Маршрут на паузі')))}</div>` : ''}
      </div>`;
    };

    const specCard = (spec) => {
      const p = ov.specializations[spec.id];
      const next = lessonRef(p.nextLessonId, '');
      return `<a class="card card-hover spec-mini" href="#/routes?route=route-${esc(spec.id)}">
        <div class="row gap-10"><span class="spec-ic" style="background:${esc(spec.color)}22;color:${esc(spec.color)}">${esc(spec.icon)}</span><div class="grow"><div class="bold small">${esc(L(spec.title))}</div><div class="tiny muted">${p.done}/${p.total} · ${p.percent}%</div></div>${icon('chevronDown', 14)}</div>
        ${progressBar(p.percent, { color: spec.color, size: 'thin' })}
        ${next.meta ? `<div class="tiny muted mt-8 clamp-2">${esc(L(bi('Далее:', 'Далі:')))} ${esc(next.title)}</div>` : ''}
      </a>`;
    };

    root.innerHTML = `
      <div class="page home">
        <section class="hero card">
          <div class="hero-main">
            <div class="hero-kicker">${icon('rocket', 15)} ${esc(L(bi('Офлайн-обучение программированию', 'Офлайн-навчання програмуванню')))}</div>
            <h2 class="hero-title">${esc(L(greeting()))}!</h2>
            <p class="hero-text">${esc(L(bi('5 языков программирования, 20 общих тем, 10 специализаций и 5 игровых движков — с теорией, примерами, автопроверкой практики и тестами. Всё работает офлайн.', '5 мов програмування, 20 спільних тем, 10 спеціалізацій і 5 ігрових рушіїв — із теорією, прикладами, автоперевіркою практики й тестами. Усе працює офлайн.')))}</p>
            <div class="row wrap gap-10 mt-16">
              ${cont ? `<a class="btn primary lg" href="${cont.href}">${icon('play', 16)}${esc(t('topbar.continue'))}: <span class="hero-cont">${esc(cont.title)}</span></a>` : `<a class="btn primary lg" href="#/${store.settings.onboardingComplete ? 'lessons' : 'start'}">${icon('rocket', 16)}${esc(store.settings.onboardingComplete ? L(bi('Открыть уроки', 'Відкрити уроки')) : t('topbar.continueEmpty'))}</a>`}
              <a class="btn lg outline" href="#/routes">${icon('route', 16)}${esc(L(bi('Учебные маршруты', 'Навчальні маршрути')))}</a>
            </div>
            ${!store.settings.onboardingComplete ? `<a class="setup-banner" href="#/start">${icon('target', 17)}<span>${esc(L(bi('Настройте обучение за минуту: выберите языки, специализации и движки.', 'Налаштуйте навчання за хвилину: виберіть мови, спеціалізації та рушії.')))}</span>${icon('arrowRight', 16)}</a>` : ''}
          </div>
          <div class="hero-side">
            <div class="goal-ring">
              ${ring(goalPct, { size: 128, stroke: 10, label: `${goalPct}%` })}
              <div class="goal-info">
                <div class="tiny muted bold">${esc(L(bi('ЦЕЛЬ НА СЕГОДНЯ', 'ЦІЛЬ НА СЬОГОДНІ')))}</div>
                <div class="goal-time">${esc(fmtDuration(st.todaySeconds))} <span class="faint">/ ${esc(fmtMinutes(st.dailyGoalMinutes))}</span></div>
                <div class="small ${st.goalMet ? 'good-text' : 'muted'}">${esc(st.goalMet ? L(bi('Цель выполнена — отлично!', 'Ціль виконана — чудово!')) : L(bi('Продолжайте в том же духе', 'Продовжуйте в тому ж дусі')))}</div>
              </div>
            </div>
            <div class="hero-streak">
              <span class="streak-flame">${icon('flame', 18)}</span>
              <div><div class="bold">${st.current} ${esc(L(bi('дн. подряд', 'дн. поспіль')))}</div><div class="tiny muted">${esc(L(bi(`Лучшая серия: ${st.longest} · активных дней: ${st.activeDays}`, `Найкраща серія: ${st.longest} · активних днів: ${st.activeDays}`)))}</div></div>
            </div>
          </div>
        </section>

        <section class="grid grid-4 mt-16">
          <div class="card stat-card"><span class="stat-ic accent">${icon('book', 20)}</span><div><div class="stat-val">${ov.totals.completedLessons}<span class="stat-sub">/${store.index.length}</span></div><div class="stat-label">${esc(L(bi('уроков завершено', 'уроків завершено')))}</div></div></div>
          <div class="card stat-card"><span class="stat-ic good">${icon('terminal', 20)}</span><div><div class="stat-val">${ov.totals.practicePassed}</div><div class="stat-label">${esc(L(bi('практик сдано', 'практик складено')))}</div></div></div>
          <div class="card stat-card"><span class="stat-ic info">${icon('quiz', 20)}</span><div><div class="stat-val">${ov.totals.quizPassed}</div><div class="stat-label">${esc(L(bi('тестов пройдено', 'тестів пройдено')))}</div></div></div>
          <div class="card stat-card"><span class="stat-ic warn">${icon('clock', 20)}</span><div><div class="stat-val stat-val-time">${esc(fmtDuration(ov.totals.seconds))}</div><div class="stat-label">${esc(L(bi('время за учёбой', 'час за навчанням')))}</div></div></div>
        </section>

        <div class="home-cols mt-24">
          <div class="col gap-16">
            <section>
              <div class="section-title">${icon('book', 18)}${esc(L(bi('Продолжить обучение', 'Продовжити навчання')))}<a class="more text-link" href="#/lessons">${esc(L(bi('Все уроки', 'Усі уроки')))} →</a></div>
              ${cont ? `<div class="card continue-card">
                <div class="row between wrap gap-16">
                  <div class="grow">
                    <div class="row wrap gap-8 mb-8">${cont.meta ? `<span class="chip accent">${esc(L(cont.meta.category))}</span><span class="chip">${esc(t(`level.${cont.meta.level}`))}</span><span class="chip">${icon('clock', 12)}${esc(fmtMinutes(cont.meta.minutes))}</span>` : ''}</div>
                    <div class="continue-title">${esc(cont.title)}</div>
                    ${cont.meta ? `<div class="muted small mt-4 clamp-2">${esc(L(cont.meta.goal))}</div>` : ''}
                  </div>
                  <a class="btn primary" href="${cont.href}">${icon('play', 15)}${esc(L(bi('Продолжить урок', 'Продовжити урок')))}</a>
                </div>
              </div>` : `<div class="card">${emptyState('book', L(bi('Вы ещё не начали ни одного урока', 'Ви ще не почали жодного уроку')), L(bi('Откройте список уроков или выберите язык и специализацию — прогресс появится здесь.', 'Відкрийте список уроків або виберіть мову й спеціалізацію — прогрес з’явиться тут.')))}<div class="center"><a class="btn primary" href="#/lessons">${icon('book', 15)}${esc(L(bi('К урокам', 'До уроків')))}</a></div></div>`}
              ${ov.recent.length ? `<div class="card flush mt-12 recent-list">
                ${ov.recent.slice(0, 5).map((r) => `<a class="recent-item" href="#/lessons/${encodeURIComponent(r.lessonId)}">
                  <span class="recent-ic">${icon(r.status === 'completed' ? 'check' : 'play', 15)}</span>
                  <span class="grow"><span class="recent-title">${esc(L(r.title))}</span><span class="recent-sub">${esc(r.category ? L(r.category) : '')} · ${r.status === 'completed' ? esc(L(bi('завершён', 'завершено'))) : `${r.percent}%`}</span></span>
                  <span class="recent-bar">${progressBar(r.percent)}</span>
                </a>`).join('')}
              </div>` : ''}
            </section>

            <section>
              <div class="section-title">${icon('gamepad', 18)}${esc(L(bi('Game Development', 'Game Development')))}<a class="more text-link" href="#/gamedev">${esc(L(bi('Все движки', 'Усі рушії')))} →</a></div>
              <div class="grid grid-2">
                ${store.catalog.gameEngines.map((eng) => {
                  const p = ov.engines[eng.id];
                  const course = store.catalog.courses.find((c) => c.id === eng.courseId);
                  return `<a class="card card-hover engine-card" href="#/gamedev">
                    <div class="row between"><div class="row gap-10"><span class="lang-badge sm" style="background:${esc(eng.color)}22;color:${esc(eng.color)}">${esc(eng.icon)}</span><div><div class="bold">${esc(L(eng.title))}</div><div class="tiny muted">${esc(L(eng.tagline))}</div></div></div>${p.enrolled ? `<span class="chip ${p.status === 'paused' ? 'warn' : 'good'}">${esc(p.status === 'paused' ? t('status.paused') : t('status.active'))}</span>` : ''}</div>
                    ${progressBar(p.percent, { color: eng.color, size: 'thin' })}
                    <div class="row between mt-8 tiny muted"><span>${esc(course ? L(course.tagline || '') : '')}</span><span>${p.done}/${p.total}</span></div>
                  </a>`;
                }).join('')}
              </div>
            </section>
          </div>

          <div class="col gap-16">
            <section class="card">
              <div class="card-title">${icon('clock', 17)}${esc(L(bi('Активность за 14 дней', 'Активність за 14 днів')))}</div>
              <div class="daily-chart">
                ${ov.daily.map((d, i) => {
                  const h = Math.max(3, Math.round((d.seconds / dailyMax) * 100));
                  const isToday = i === ov.daily.length - 1;
                  const dt = new Date(`${d.date}T00:00:00`);
                  return `<div class="daily-col ${isToday ? 'today' : ''}" title="${esc(`${d.date}: ${fmtDuration(d.seconds)}`)}"><div class="daily-bar-wrap"><span class="daily-bar" style="height:${h}%"></span></div><span class="daily-label">${dt.getDate()}</span></div>`;
                }).join('')}
              </div>
              <div class="row between small muted mt-8"><span>${esc(L(bi('Цель:', 'Ціль:')))} ${esc(fmtMinutes(st.dailyGoalMinutes))} ${esc(L(bi('в день', 'на день')))}</span><span>${esc(L(bi('Сегодня:', 'Сьогодні:')))} <b>${esc(fmtDuration(st.todaySeconds))}</b></span></div>
            </section>

            <section class="card">
              <div class="card-title">${icon('trophy', 17)}${esc(L(bi('Достижения', 'Досягнення')))}<span class="chip accent" style="margin-left:auto">${unlocked}/${ov.achievements.length}</span></div>
              <div class="ach-grid">
                ${ov.achievements.map((a) => `<div class="ach ${a.unlocked ? 'unlocked' : ''}" title="${esc(`${L(a.title)} — ${L(a.description)}`)}"><span class="ach-icon">${esc(a.icon)}</span><span class="ach-name">${esc(L(a.title))}</span></div>`).join('')}
              </div>
              <a class="btn sm ghost mt-12" href="#/progress">${esc(L(bi('Подробнее в прогрессе', 'Детальніше в прогресі')))} →</a>
            </section>

            <section class="card">
              <div class="card-title">${icon('rocket', 17)}${esc(L(bi('Быстрый доступ', 'Швидкий доступ')))}</div>
              <div class="quick-grid">
                <a class="quick-tile" href="#/practice"><span class="quick-ic accent">${icon('target', 18)}</span><span>${esc(L(bi('Практика', 'Практика')))}</span></a>
                <a class="quick-tile" href="#/editor"><span class="quick-ic info">${icon('code', 18)}</span><span>${esc(L(bi('Редактор кода', 'Редактор коду')))}</span></a>
                <a class="quick-tile" href="#/tests"><span class="quick-ic good">${icon('quiz', 18)}</span><span>${esc(L(bi('Тесты', 'Тести')))}</span></a>
                <a class="quick-tile" href="#/projects"><span class="quick-ic warn">${icon('folder', 18)}</span><span>${esc(L(bi('Проекты', 'Проєкти')))}</span></a>
                <a class="quick-tile" href="#/reference"><span class="quick-ic accent">${icon('layers', 18)}</span><span>${esc(L(bi('Справочник', 'Довідник')))}</span></a>
                <a class="quick-tile" href="#/tools"><span class="quick-ic info">${icon('tools', 18)}</span><span>${esc(L(bi('Инструменты', 'Інструменти')))}</span></a>
              </div>
            </section>
          </div>
        </div>

        <section class="mt-8">
          <div class="section-title">${icon('book', 18)}${esc(L(bi('Мои языки', 'Мої мови')))}<a class="more text-link" href="#/start">${esc(L(bi('Изменить выбор', 'Змінити вибір')))} →</a></div>
          ${enrolledLangs.length ? `<div class="grid grid-3">${enrolledLangs.map(langCard).join('')}</div>` : `<div class="card">${emptyState('compass', L(bi('Языки ещё не выбраны', 'Мови ще не вибрано')), L(bi('Выберите один или несколько языков — для каждого построится независимый маршрут: 20 общих тем + курс языка + уроки специализаций.', 'Виберіть одну або кілька мов — для кожної побудується незалежний маршрут: 20 спільних тем + курс мови + уроки спеціалізацій.')))}<div class="center"><a class="btn primary" href="#/start">${icon('compass', 15)}${esc(L(bi('Выбрать языки', 'Вибрати мови')))}</a></div></div>`}
          <div class="row wrap gap-8 mt-12 small muted"><span>${esc(L(bi('Доступно языков:', 'Доступно мов:')))}</span>${store.catalog.languages.map((l) => `<span class="chip ${ov.languages[l.id]?.enrolled ? 'accent' : 'outline'}">${esc(l.name)} · ${ov.languages[l.id]?.percent ?? 0}%</span>`).join('')}${pausedLangs.length ? `<span class="chip warn">${icon('pause', 12)}${esc(L(bi('на паузе:', 'на паузі:')))} ${pausedLangs.map((l) => esc(l.name)).join(', ')}</span>` : ''}</div>
        </section>

        <section class="mt-16">
          <div class="section-title">${icon('target', 18)}${esc(L(bi('Мои специализации и движки', 'Мої спеціалізації та рушії')))}<a class="more text-link" href="#/routes">${esc(L(bi('Все маршруты', 'Усі маршрути')))} →</a></div>
          ${enrolledSpecs.length || enrolledEngines.length ? `<div class="grid grid-auto-sm">${enrolledSpecs.map(specCard).join('')}${enrolledEngines.map((eng) => { const p = ov.engines[eng.id]; const next = lessonRef(p.nextLessonId); return `<div class="card spec-mini"><div class="row gap-10"><span class="spec-ic" style="background:${esc(eng.color)}22;color:${esc(eng.color)}">${esc(eng.icon)}</span><div class="grow"><div class="bold small">${esc(L(eng.title))}</div><div class="tiny muted">${esc(L(bi('Движок', 'Рушій')))} · ${p.done}/${p.total} · ${p.percent}%</div></div></div>${progressBar(p.percent, { color: eng.color, size: 'thin' })}<div class="row between mt-8 gap-8"><div class="tiny muted grow clamp-2">${esc(L(bi('Далее:', 'Далі:')))} ${esc(next.title)}</div><a class="btn sm" href="#/gamedev">${esc(L(bi('Открыть', 'Відкрити')))}</a></div></div>`; }).join('')}</div>` : `<div class="card soft"><div class="row between wrap gap-12"><div class="row gap-10">${icon('target', 20)}<div><div class="semibold">${esc(L(bi('Специализации не выбраны', 'Спеціалізації не вибрано')))}</div><div class="small muted">${esc(L(bi('10 направлений: от 2D/3D-игр и web до AI/ML, автоматизации и Discord-ботов.', '10 напрямів: від 2D/3D-ігор і web до AI/ML, автоматизації та Discord-ботів.')))}</div></div></div><a class="btn" href="#/routes">${esc(L(bi('Выбрать специализацию', 'Вибрати спеціалізацію')))}</a></div></div>`}
        </section>
      </div>`;
    void specMeta; void engineMeta; void pluralLessons; void progressPercent; void langMeta; void ctx;
  },
};
