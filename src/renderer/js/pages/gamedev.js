// Game Development: пять игровых движков (Unity, Unreal Engine, Godot,
// Phaser, Pygame) с отдельными учебными программами. Движки не
// устанавливаются автоматически — здесь инструкции и ссылки на документацию.

import { esc, icon, bi, toast, progressBar, emptyState } from '../ui.js';
import { api, store, L, t, langLabel, afterMutation, refreshOverview } from '../store.js';

export default {
  title() { return L(bi('Game Development', 'Game Development')); },
  subtitle() { return L(bi('Пять движков — отдельные программы обучения', 'П’ять рушіїв — окремі програми навчання')); },

  async render(root, ctx) {
    let disposed = false;
    root.innerHTML = `<div class="page"><div class="card soft row gap-10"><span class="spinner"></span><span class="small muted">${esc(t('common.loading'))}</span></div></div>`;
    if (!store.tools) {
      try { store.tools = await api.tools.detect(false); } catch { /* покажем статусы как «не проверялось» */ }
    }
    if (disposed) return undefined;
    const engines = store.catalog.gameEngines || [];
    const opened = engines.some((e) => e.id === ctx.query.engine) ? ctx.query.engine : engines[0]?.id || null;
    let activeEngine = opened;
    const lessonFor = (id) => store.indexById.get(id);
    const courseFor = (engine) => store.catalog.courses.find((c) => c.id === engine.courseId);

    const toolForRuntime = (runtime) => {
      const tools = store.tools?.runtimes?.[runtime];
      if (!tools) return null;
      return { available: tools.available, missing: tools.missing || [] };
    };

    function paint() {
      const ov = store.overview;
      const enrolledCount = engines.filter((e) => ov.engines[e.id]?.enrolled).length;
      const doneCount = engines.reduce((sum, e) => sum + (ov.engines[e.id]?.done || 0), 0);
      const totalCount = engines.reduce((sum, e) => sum + (ov.engines[e.id]?.total || 0), 0);

      root.innerHTML = `
        <div class="page gamedev-page">
          <div class="gamedev-hero card mb-16">
            <div class="row between top wrap gap-16">
              <div class="grow" style="min-width:260px">
                <div class="row wrap gap-8 mb-8"><span class="chip accent">${icon('gamepad', 12)}Game Development</span><span class="chip">${engines.length} ${esc(L(bi('движка', 'рушії')))}</span><span class="chip">${totalCount} ${esc(L(bi('уроков', 'уроків')))}</span></div>
                <h2>${esc(L(bi('Разработка игр на пяти движках', 'Розробка ігор на п’яти рушіях')))}</h2>
                <p class="muted mt-8 selectable">${esc(L(bi('У каждого движка собственная программа: особенности редактора, сцены и узлы, игровой цикл, ввод, физика, спрайты, звук и сборка проекта. Движки не устанавливаются автоматически — приложение только учит и проверяет код в учебном режиме. Установите нужный движок вручную по инструкции ниже.', 'У кожного рушія власна програма: особливості редактора, сцени й вузли, ігровий цикл, ввід, фізика, спрайти, звук і збірка проєкту. Рушії не встановлюються автоматично — застосунок лише навчає й перевіряє код у навчальному режимі. Установіть потрібний рушій вручну за інструкцією нижче.')))}</p>
              </div>
              <div class="gamedev-hero-side">
                <div class="row between small muted"><span>${esc(L(bi('Прогресс по движкам', 'Прогрес за рушіями')))}</span><span><b>${doneCount}</b> / ${totalCount}</span></div>
                <div class="mt-8">${progressBar(totalCount ? Math.round(doneCount / totalCount * 100) : 0, { color: '#ec4899' })}</div>
                <div class="tiny faint mt-6">${esc(L(bi(`Выбрано движков: ${enrolledCount} из ${engines.length}. Движок можно добавить или приостановить в любой момент.`, `Вибрано рушіїв: ${enrolledCount} з ${engines.length}. Рушій можна додати або призупинити будь-коли.`)))}</div>
              </div>
            </div>
          </div>

          <div class="grid grid-5 engine-grid mb-16">
            ${engines.map((e) => {
    const p = ov.engines[e.id] || { total: 0, done: 0, percent: 0 };
    const active = activeEngine === e.id;
    return `<button type="button" class="engine-card card card-hover ${active ? 'active' : ''} ${p.enrolled ? 'enrolled' : ''}" data-engine="${esc(e.id)}" style="--eng-color:${esc(e.color)}">
                <span class="engine-ic" style="background:${esc(e.color)}22;color:${esc(e.color)};border-color:${esc(e.color)}55">${esc(e.icon)}</span>
                <span class="engine-name">${esc(e.name)}</span>
                <span class="engine-tag clamp-2">${esc(L(e.tagline))}</span>
                <span class="engine-bar">${progressBar(p.percent, { size: 'thin', color: e.color })}</span>
                <span class="engine-meta"><span>${p.done}/${p.total} ${esc(L(bi('уроков', 'уроків')))}</span><span class="chip ${p.enrolled ? (p.status === 'paused' ? 'warn' : 'good') : 'outline'}">${esc(p.enrolled ? (p.status === 'paused' ? t('status.paused') : t('status.active')) : t('status.available'))}</span></span>
              </button>`;
  }).join('')}
          </div>

          <div id="engine-detail"></div>
        </div>`;

      root.querySelectorAll('[data-engine]').forEach((btn) => btn.addEventListener('click', () => {
        activeEngine = btn.dataset.engine;
        paint();
      }));
      drawDetail();
    }

    function drawDetail() {
      const host = root.querySelector('#engine-detail');
      const e = engines.find((x) => x.id === activeEngine);
      if (!e) { host.innerHTML = `<div class="card">${emptyState('gamepad', L(bi('Движок не выбран', 'Рушій не вибрано')))}</div>`; return; }
      const ov = store.overview;
      const p = ov.engines[e.id] || { total: 0, done: 0, percent: 0, lessonIds: [], enrolled: false, status: 'available', nextLessonId: null };
      const course = courseFor(e);
      const lessonIds = (p.lessonIds && p.lessonIds.length ? p.lessonIds : (course?.lessonIds || []));

      host.innerHTML = `
        <div class="card engine-detail mb-16" style="--eng-color:${esc(e.color)}">
          <div class="row between top wrap gap-16">
            <div class="row top gap-14 grow" style="min-width:260px">
              <span class="engine-ic lg" style="background:${esc(e.color)}22;color:${esc(e.color)};border-color:${esc(e.color)}55">${esc(e.icon)}</span>
              <div class="grow">
                <div class="row wrap gap-8 mb-8">
                  <span class="chip" style="background:${esc(e.color)}22;color:${esc(e.color)}">${esc(e.name)}</span>
                  ${(e.languages || []).map((l) => `<span class="chip info">${esc(langLabel(l))}</span>`).join('')}
                  ${(e.modes || []).map((m) => `<span class="chip">${esc(m.toUpperCase())}</span>`).join('')}
                  <span class="chip ${p.enrolled ? (p.status === 'paused' ? 'warn' : 'good') : 'outline'}">${esc(p.enrolled ? (p.status === 'paused' ? t('status.paused') : t('status.active')) : t('status.available'))}</span>
                </div>
                <h3>${esc(L(e.title))}</h3>
                <div class="small muted mt-4">${esc(L(e.tagline))}</div>
                <p class="mt-10 selectable">${esc(L(e.description))}</p>
              </div>
            </div>
            <div class="engine-side">
              ${progressBar(p.percent, { color: e.color })}
              <div class="row between small muted mt-8"><span>${esc(L(bi('Пройдено', 'Пройдено')))}: <b>${p.done}</b> / ${p.total}</span><span><b>${p.percent}%</b></span></div>
              <div class="row wrap gap-8 mt-12">
                ${p.nextLessonId ? `<a class="btn primary" href="#/lessons/${encodeURIComponent(p.nextLessonId)}">${icon('play', 15)}${esc(L(bi('Продолжить', 'Продовжити')))}</a>` : ''}
                ${p.enrolled
    ? `<button type="button" class="btn" data-act="pause">${icon(p.status === 'paused' ? 'play' : 'pause', 15)}${esc(p.status === 'paused' ? L(bi('Возобновить', 'Відновити')) : L(bi('Приостановить', 'Призупинити')))}</button><button type="button" class="btn ghost" data-act="remove">${icon('x', 15)}${esc(L(bi('Убрать', 'Прибрати')))}</button>`
    : `<button type="button" class="btn primary" data-act="add">${icon('plus', 15)}${esc(L(bi('Добавить движок в обучение', 'Додати рушій до навчання')))}</button>`}
              </div>
            </div>
          </div>
        </div>

        <div class="engine-detail-grid">
          <div class="col gap-12" style="min-width:0">
            <div class="card">
              <div class="row between wrap gap-8 mb-12">
                <div class="card-title" style="margin-bottom:0">${icon('book', 18)}${esc(L(bi('Учебная программа', 'Навчальна програма')))}<span class="chip" style="margin-left:6px">${lessonIds.length}</span></div>
                ${p.enrolled ? `<span class="small muted">${esc(L(bi('Движок добавлен в обучение', 'Рушій додано до навчання')))}</span>` : `<span class="small muted">${esc(L(bi('Добавьте движок, чтобы включить его в маршруты', 'Додайте рушій, щоб увімкнути його в маршрути')))}</span>`}
              </div>
              <div class="col gap-8" id="engine-lessons"></div>
            </div>
          </div>

          <aside class="col gap-12">
            <div class="card">
              <div class="card-title">${icon('download', 18)}${esc(L(bi('Установка движка', 'Встановлення рушія')))}</div>
              <p class="small selectable">${esc(L(e.installNote || bi('Установите движок с официального сайта.', 'Установіть рушій з офіційного сайту.')))}</p>
              <div class="alert info mt-12">${icon('info', 16)}<div class="small">${esc(L(bi('Приложение не скачивает и не устанавливает движки автоматически. Учебный код запускается только при наличии нужного инструмента в системе.', 'Застосунок не завантажує й не встановлює рушії автоматично. Навчальний код запускається лише за наявності потрібного інструмента в системі.')))}</div></div>
            </div>
            <div class="card">
              <div class="card-title">${icon('link', 18)}${esc(L(bi('Официальные материалы', 'Офіційні матеріали')))}</div>
              <div class="col gap-8">
                ${e.docsUrl ? `<button type="button" class="src-link" data-ext="${esc(e.docsUrl)}"><span class="src-link-ic">${icon('book', 15)}</span><span class="grow"><b>${esc(L(bi('Документация', 'Документація')))}</b><span class="tiny muted block selectable" style="word-break:break-all">${esc(e.docsUrl)}</span></span>${icon('external', 14)}</button>` : ''}
                ${e.apiUrl ? `<button type="button" class="src-link" data-ext="${esc(e.apiUrl)}"><span class="src-link-ic">${icon('layers', 15)}</span><span class="grow"><b>${esc(L(bi('Справочник API', 'Довідник API')))}</b><span class="tiny muted block selectable" style="word-break:break-all">${esc(e.apiUrl)}</span></span>${icon('external', 14)}</button>` : ''}
                ${e.learnUrl ? `<button type="button" class="src-link" data-ext="${esc(e.learnUrl)}"><span class="src-link-ic">${icon('compass', 15)}</span><span class="grow"><b>${esc(L(bi('Обучающие руководства', 'Навчальні посібники')))}</b><span class="tiny muted block selectable" style="word-break:break-all">${esc(e.learnUrl)}</span></span>${icon('external', 14)}</button>` : ''}
              </div>
              <div class="tiny faint mt-8">${esc(L(bi('Ссылки открываются в браузере и требуют интернета.', 'Посилання відкриваються в браузері й потребують інтернету.')))}</div>
            </div>
            <div class="card soft">
              <div class="card-title">${icon('tools', 18)}${esc(L(bi('Проверка инструментов', 'Перевірка інструментів')))}</div>
              <div class="col gap-8" id="engine-tools"></div>
              <a class="btn sm mt-12" href="#/tools">${icon('tools', 14)}${esc(L(bi('Открыть проверку инструментов', 'Відкрити перевірку інструментів')))}</a>
            </div>
            <div class="card soft">
              <div class="card-title">${icon('target', 18)}${esc(L(bi('Специализации', 'Спеціалізації')))}</div>
              <div class="col gap-8">
                ${(store.catalog.specializations || []).filter((s) => (s.engineIds || []).includes(e.id)).map((s) => {
    const sp = ov.specializations[s.id];
    return `<a class="row gap-8 spec-link" href="#/routes/route-${esc(s.id)}"><span class="spec-ic" style="background:${esc(s.color)}22;color:${esc(s.color)}">${esc(s.icon)}</span><span class="grow"><span class="small semibold">${esc(L(s.title))}</span><span class="tiny muted block">${sp?.done || 0}/${sp?.total || 0} · ${sp?.percent || 0}%</span></span>${icon('arrowRight', 14)}</a>`;
  }).join('') || `<div class="small muted">${esc(L(bi('Нет связанных специализаций', 'Немає пов’язаних спеціалізацій')))}</div>`}
              </div>
            </div>
          </aside>
        </div>`;

      // Уроки движка
      const listEl = host.querySelector('#engine-lessons');
      const lessons = lessonIds.map(lessonFor).filter(Boolean);
      listEl.innerHTML = lessons.length ? lessons.map((l, i) => {
        const lp = ov.lessonProgress[l.id];
        const done = lp?.status === 'completed';
        const rt = store.tools?.runtimes?.[l.runtime];
        return `<a class="eng-lesson ${done ? 'done' : ''}" href="#/lessons/${encodeURIComponent(l.id)}">
          <span class="rl-num">${done ? icon('check', 14) : i + 1}</span>
          <span class="grow" style="min-width:0">
            <span class="rl-title">${esc(L(l.title))}</span>
            <span class="eng-lesson-goal clamp-2">${esc(L(l.goal))}</span>
            <span class="rl-meta"><span class="chip">${esc(t(`level.${l.level}`))}</span><span class="chip">${esc(L(l.category))}</span><span class="chip info">${esc(langLabel(l.runtime))}</span><span class="chip">${icon('clock', 11)}${l.minutes} ${esc(t('common.min'))}</span>${rt && !rt.available ? `<span class="chip warn">${esc(L(bi('нужен инструмент', 'потрібен інструмент')))}</span>` : ''}</span>
          </span>
          <span class="rl-status">${lp ? (done ? `<span class="chip good">${esc(t('status.completed'))}</span>` : `<span class="small muted semibold">${lp.percent}%</span>`) : icon('chevronDown', 14)}</span>
        </a>`;
      }).join('') : `<div class="small muted">${esc(L(bi('В программе пока нет уроков.', 'У програмі поки немає уроків.')))}</div>`;

      // Инструменты, связанные с движком
      const toolsEl = host.querySelector('#engine-tools');
      const runtimes = [...new Set(lessons.length ? lessons.map((l) => l.runtime) : [e.language])];
      toolsEl.innerHTML = runtimes.map((r) => {
        const info = toolForRuntime(r);
        if (!info) return `<div class="row between gap-8"><span class="small">${esc(langLabel(r))}</span><span class="chip outline">${esc(L(bi('не проверялось', 'не перевірялося')))}</span></div>`;
        return `<div class="row between gap-8"><span class="small">${esc(langLabel(r))}</span><span class="chip ${info.available ? 'good' : 'warn'}">${info.available ? esc(L(bi('доступно', 'доступно'))) : esc(L(bi('не найдено', 'не знайдено')))}</span></div>${!info.available && info.missing.length ? `<div class="tiny faint">${esc(L(bi('Нужно:', 'Потрібно:')))} ${esc(info.missing.join(', '))}</div>` : ''}`;
      }).join('');

      // Действия
      host.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', async () => {
        const act = btn.dataset.act;
        try {
          if (act === 'add') await api.enroll.set('engine', e.id, true, 'active');
          if (act === 'pause') await api.enroll.set('engine', e.id, true, p.status === 'paused' ? 'active' : 'paused');
          if (act === 'remove') await api.enroll.set('engine', e.id, false, 'active');
          await refreshOverview();
          toast({ title: L(bi('Выбор движков обновлён', 'Вибір рушіїв оновлено')), type: 'success', timeout: 1800 });
          paint();
        } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
      }));
      host.querySelectorAll('[data-ext]').forEach((btn) => btn.addEventListener('click', () => {
        api.system.openExternal(btn.dataset.ext).catch((error) => toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }));
      }));
    }

    paint();
    void afterMutation;
    void refreshOverview;
    return () => { disposed = true; };
  },
};
