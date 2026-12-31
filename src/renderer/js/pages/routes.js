// Учебные маршруты: 20 общих тем, 5 языковых маршрутов, 10 специализаций
// и собственные маршруты пользователя. Маршруты можно добавлять, приостанавливать,
// возобновлять, исключать и редактировать.

import { esc, icon, bi, toast, progressBar, openModal, closeModal, confirmDialog, emptyState } from '../ui.js';
import { api, store, L, t, navigate, refreshOverview, afterMutation, langLabel } from '../store.js';

const KIND_LABEL = {
  core: bi('Общие основы', 'Спільні основи'),
  language: bi('Языковой маршрут', 'Мовний маршрут'),
  specialization: bi('Специализация', 'Спеціалізація'),
  custom: bi('Свой маршрут', 'Власний маршрут'),
};

function builtinRoutes() {
  return [...store.routes].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

function routeProgress(route) {
  const ov = store.overview;
  if (route.kind === 'custom') {
    return { selected: true, status: route.status === 'paused' ? 'paused' : 'active', done: route.completed, total: route.total, percent: route.percent, nextLessonId: route.lessonIds.find((id) => ov.lessonProgress[id]?.status !== 'completed') || null };
  }
  if (route.kind === 'language') {
    const p = ov.languages[route.languageId];
    return { selected: p.enrolled, status: p.status, done: p.done, total: p.total, percent: p.percent, nextLessonId: p.nextLessonId };
  }
  if (route.kind === 'specialization') {
    const p = ov.specializations[route.specializationId];
    return { selected: p.enrolled, status: p.status, done: p.done, total: p.total, percent: p.percent, nextLessonId: p.nextLessonId };
  }
  const st = ov.routeStates['route-core'] || { status: 'active' };
  const nextLessonId = ov.core.lessonIds.find((id) => ov.lessonProgress[id]?.status !== 'completed') || null;
  return { selected: true, status: st.status === 'paused' ? 'paused' : 'active', done: ov.core.completed, total: ov.core.total, percent: ov.core.percent, nextLessonId };
}

function statusChip(info) {
  if (!info.selected) return `<span class="chip outline">${esc(t('status.available'))}</span>`;
  if (info.status === 'paused') return `<span class="chip warn">${icon('pause', 12)}${esc(t('status.paused'))}</span>`;
  return `<span class="chip good">${icon('play', 11)}${esc(t('status.active'))}</span>`;
}

function routeIcon(route, size = 'md') {
  const color = route.color || '#7c5cff';
  const text = String(route.icon || '•');
  return `<span class="route-ic route-ic-${size}" style="background:${esc(color)}22;color:${esc(color)};border-color:${esc(color)}44">${esc(text)}</span>`;
}

function lessonRow(lessonId, index, { showCourse = true } = {}) {
  const meta = store.indexById.get(lessonId);
  if (!meta) return '';
  const p = store.overview.lessonProgress[lessonId];
  const done = p?.status === 'completed';
  return `<a class="route-lesson ${done ? 'done' : ''}" href="#/lessons/${encodeURIComponent(lessonId)}">
    <span class="rl-num">${done ? icon('check', 14) : index + 1}</span>
    <span class="grow"><span class="rl-title">${esc(L(meta.title))}</span>
      <span class="rl-meta">${showCourse ? `<span class="chip ${meta.courseKind === 'core' ? 'accent' : ''}">${esc(meta.courseKind === 'core' ? L(bi('общая тема', 'спільна тема')) : L(meta.category))}</span>` : ''}<span class="chip">${esc(t(`level.${meta.level}`))}</span><span class="chip">${icon('clock', 11)}${meta.minutes} ${esc(t('common.min'))}</span>${meta.courseKind !== 'core' ? `<span class="chip info">${esc(langLabel(meta.language))}</span>` : ''}</span>
    </span>
    <span class="rl-status">${p ? (done ? `<span class="good-text small semibold">${esc(t('status.completed'))}</span>` : `<span class="small muted semibold">${p.percent}%</span>`) : ''}${icon('chevronDown', 14)}</span>
  </a>`;
}

export default {
  title() { return L(bi('Учебные маршруты', 'Навчальні маршрути')); },
  subtitle() { return L(bi('Языки, специализации и собственные программы', 'Мови, спеціалізації та власні програми')); },

  render(root, ctx) {
    const openId = ctx.params.routeId || ctx.query.route || null;
    let filter = ctx.query.kind || 'all';
    let renderBound = false;

    const allBuiltin = () => builtinRoutes();
    const findRoute = (id) => allBuiltin().find((r) => r.id === id)
      || (store.overview.customRoutes || []).map((r) => ({ ...r, kind: 'custom' })).find((r) => r.id === id) || null;

    async function perform(fn, okMessage) {
      try {
        await fn();
        await refreshOverview();
        toast({ title: L(bi('Готово', 'Готово')), message: okMessage, type: 'success', timeout: 2200 });
        paint();
      } catch (error) {
        toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
      }
    }

    function paint() {
      const ov = store.overview;
      if (openId) { paintDetail(findRoute(openId)); return; }
      const builtin = allBuiltin();
      const custom = ov.customRoutes || [];
      const groups = filter === 'all' ? ['language', 'specialization', 'core', 'custom'] : [filter];

      const card = (route) => {
        const info = routeProgress(route);
        const isCustom = route.kind === 'custom';
        return `<div class="card card-hover route-card">
          <div class="row between top gap-10">
            <div class="row gap-12 grow" style="min-width:0">${routeIcon(route)}
              <div class="grow" style="min-width:0"><div class="route-title clamp-2">${esc(L(route.title))}</div><div class="tiny muted">${esc(L(KIND_LABEL[route.kind] || KIND_LABEL.custom))}${route.kind === 'custom' ? '' : ` · ${info.total} ${esc(L(bi('уроков', 'уроків')))}`}</div></div>
            </div>
            ${statusChip(info)}
          </div>
          <p class="route-desc clamp-3 mt-12">${esc(L(route.description || route.tagline || ''))}</p>
          <div class="mt-12">${progressBar(info.percent, { color: route.color })}</div>
          <div class="row between mt-8 small muted"><span>${esc(L(bi('Пройдено', 'Пройдено')))}: <b>${info.done}</b> / ${info.total}</span><span>${info.percent}%</span></div>
          <div class="row between mt-12 gap-8">
            <div class="row gap-6">
              <a class="btn sm primary" href="#/routes/${encodeURIComponent(route.id)}">${icon('eye', 14)}${esc(L(bi('Открыть', 'Відкрити')))}</a>
              ${info.nextLessonId ? `<a class="btn sm" href="#/lessons/${encodeURIComponent(info.nextLessonId)}" title="${esc(L(bi('Продолжить с следующего урока', 'Продовжити з наступного уроку')))}">${icon('play', 13)}${esc(L(bi('Продолжить', 'Продовжити')))}</a>` : ''}
            </div>
            <div class="row gap-6">
              ${isCustom ? `<button type="button" class="icon-btn sm" data-edit-route="${esc(route.id)}" title="${esc(L(bi('Изменить маршрут', 'Змінити маршрут')))}">${icon('edit', 15)}</button><button type="button" class="icon-btn sm" data-del-route="${esc(route.id)}" title="${esc(t('common.delete'))}">${icon('trash', 15)}</button>` : ''}
            </div>
          </div>
        </div>`;
      };

      const groupSection = (kind, list, title, iconName, hint, extraHead = '') => {
        if (!list.length) {
          return `<section class="mt-20"><div class="section-title">${icon(iconName, 18)}${esc(title)}</div><div class="card soft"><div class="row between wrap gap-12"><div class="small muted">${esc(hint)}</div>${extraHead}</div></div></section>`;
        }
        return `<section class="mt-20">
          <div class="section-title">${icon(iconName, 18)}${esc(title)}<span class="chip" style="margin-left:4px">${list.length}</span>${extraHead}</div>
          <div class="grid grid-auto">${list.map(card).join('')}</div>
        </section>`;
      };

      const pausedCount = builtin.filter((r) => routeProgress(r).selected && routeProgress(r).status === 'paused').length;
      const activeCount = builtin.filter((r) => routeProgress(r).selected && routeProgress(r).status !== 'paused').length;

      root.innerHTML = `
        <div class="page routes">
          <div class="page-head">
            <div><h2>${esc(L(bi('Учебные маршруты', 'Навчальні маршрути')))}</h2>
            <p>${esc(L(bi('Маршрут — это упорядоченная программа уроков. 20 общих тем входят в каждый языковой маршрут и засчитываются один раз. Выбирайте несколько языков и специализаций, приостанавливайте и возобновляйте маршруты, создавайте собственные.', 'Маршрут — це впорядкована програма уроків. 20 спільних тем входять до кожного мовного маршруту й зараховуються один раз. Вибирайте кілька мов і спеціалізацій, призупиняйте та відновлюйте маршрути, створюйте власні.')))}</p></div>
            <div class="row wrap gap-8">
              <a class="btn" href="#/start">${icon('compass', 15)}${esc(L(bi('Выбрать языки и специализации', 'Вибрати мови й спеціалізації')))}</a>
              <button type="button" class="btn primary" id="new-route">${icon('plus', 15)}${esc(L(bi('Создать свой маршрут', 'Створити власний маршрут')))}</button>
            </div>
          </div>
          <div class="row wrap gap-8 mb-8">
            <span class="chip good">${icon('play', 11)}${esc(L(bi('Активных маршрутов:', 'Активних маршрутів:')))} ${activeCount}</span>
            <span class="chip ${pausedCount ? 'warn' : ''}">${icon('pause', 11)}${esc(L(bi('На паузе:', 'На паузі:')))} ${pausedCount}</span>
            <span class="chip accent">${icon('route', 11)}${esc(L(bi('Своих маршрутов:', 'Власних маршрутів:')))} ${custom.length}</span>
          </div>
          <div class="tabs mb-8" id="route-tabs">
            ${[['all', L(bi('Все маршруты', 'Усі маршрути'))], ['language', L(bi('Языки', 'Мови'))], ['specialization', L(bi('Специализации', 'Спеціалізації'))], ['core', L(bi('Общие основы', 'Спільні основи'))], ['custom', L(bi('Мои маршруты', 'Мої маршрути'))]].map(([k, label]) => `<button type="button" class="tab ${filter === k ? 'active' : ''}" data-filter="${k}">${esc(label)}<span class="count">${k === 'all' ? builtin.length + custom.length : k === 'custom' ? custom.length : builtin.filter((r) => r.kind === k).length}</span></button>`).join('')}
          </div>
          ${groups.map((kind) => {
            if (kind === 'language') return groupSection('language', builtin.filter((r) => r.kind === 'language'), L(bi('Языки программирования', 'Мови програмування')), 'code', L(bi('Языковые маршруты не выбраны. Откройте выбор языков, чтобы добавить маршруты.', 'Мовні маршрути не вибрано. Відкрийте вибір мов, щоб додати маршрути.')), '');
            if (kind === 'specialization') return groupSection('specialization', builtin.filter((r) => r.kind === 'specialization'), L(bi('Специализации', 'Спеціалізації')), 'target', L(bi('Специализации не выбраны — доступны все 10 направлений.', 'Спеціалізації не вибрано — доступні всі 10 напрямів.')), '');
            if (kind === 'core') return groupSection('core', builtin.filter((r) => r.kind === 'core'), L(bi('Общие основы', 'Спільні основи')), 'book', '', '');
            if (kind === 'custom') return groupSection('custom', custom, L(bi('Собственные маршруты', 'Власні маршрути')), 'layers', L(bi('Собственных маршрутов пока нет. Создайте программу из любых уроков — например, для подготовки к проекту или повторения сложных тем.', 'Власних маршрутів поки немає. Створіть програму з будь-яких уроків — наприклад, для підготовки до проєкту або повторення складних тем.')), `<button type="button" class="btn sm primary" id="new-route-2">${icon('plus', 14)}${esc(L(bi('Создать маршрут', 'Створити маршрут')))}</button>`);
            return '';
          }).join('')}
        </div>`;

      root.querySelectorAll('[data-filter]').forEach((btn) => btn.addEventListener('click', () => { filter = btn.dataset.filter; paint(); }));
      root.querySelector('#new-route')?.addEventListener('click', () => openRouteModal(null));
      root.querySelector('#new-route-2')?.addEventListener('click', () => openRouteModal(null));
      root.querySelectorAll('[data-edit-route]').forEach((btn) => btn.addEventListener('click', () => openRouteModal(custom.find((r) => r.id === btn.dataset.editRoute))));
      root.querySelectorAll('[data-del-route]').forEach((btn) => btn.addEventListener('click', async () => {
        const route = custom.find((r) => r.id === btn.dataset.delRoute);
        if (!route) return;
        const ok = await confirmDialog({ title: L(bi('Удалить маршрут?', 'Видалити маршрут?')), message: L(bi(`Маршрут «${route.title}» будет удалён. Прогресс уроков сохранится.`, `Маршрут «${route.title}» буде видалено. Прогрес уроків збережеться.`)), confirmText: t('common.delete'), cancelText: t('common.cancel'), danger: true });
        if (!ok) return;
        await perform(() => api.routes.remove(route.id), L(bi('Маршрут удалён', 'Маршрут видалено')));
      }));
    }

    function paintDetail(route) {
      if (!route) {
        root.innerHTML = `<div class="page">${emptyState('route', L(bi('Маршрут не найден', 'Маршрут не знайдено')), L(bi('Возможно, он был удалён или ссылка устарела.', 'Можливо, його видалено або посилання застаріле.')))}<div class="center"><a class="btn primary" href="#/routes">${esc(L(bi('К списку маршрутов', 'До списку маршрутів')))}</a></div></div>`;
        return;
      }
      const info = routeProgress(route);
      const isCustom = route.kind === 'custom';
      const lessons = route.lessonIds || [];
      const hasNext = Boolean(info.nextLessonId);
      const lessonsHtml = lessons.length ? lessons.map((id, i) => lessonRow(id, i, { showCourse: route.kind !== 'core' })).join('') : emptyState('book', L(bi('В маршруте пока нет уроков', 'У маршруті поки немає уроків')));

      let actions = '';
      let note = '';
      const nextBtn = hasNext
        ? `<a class="btn primary" href="#/lessons/${encodeURIComponent(info.nextLessonId)}">${icon('play', 15)}${esc(L(bi('Продолжить: следующий урок', 'Продовжити: наступний урок')))}</a>`
        : `<a class="btn primary" href="#/lessons/${encodeURIComponent(lessons[0] || 'core-01')}">${icon('refresh', 15)}${esc(L(bi('Все уроки пройдены — повторить', 'Усі уроки пройдено — повторити')))}</a>`;

      if (isCustom) {
        actions = `${nextBtn}
          <button type="button" class="btn" data-action="toggle">${icon(info.status === 'paused' ? 'play' : 'pause', 15)}${esc(info.status === 'paused' ? L(bi('Возобновить', 'Відновити')) : L(bi('Приостановить', 'Призупинити')))}</button>
          <button type="button" class="btn" data-action="edit">${icon('edit', 15)}${esc(t('common.edit'))}</button>
          <button type="button" class="btn danger" data-action="delete">${icon('trash', 15)}${esc(t('common.delete'))}</button>`;
      } else if (route.kind === 'language') {
        const lang = route.languageId;
        actions = `${nextBtn}
          ${info.selected
    ? `<button type="button" class="btn" data-action="toggle">${icon(info.status === 'paused' ? 'play' : 'pause', 15)}${esc(info.status === 'paused' ? L(bi('Возобновить', 'Відновити')) : L(bi('Приостановить', 'Призупинити')))}</button><button type="button" class="btn danger" data-action="remove">${icon('x', 15)}${esc(L(bi('Убрать из обучения', 'Прибрати з навчання')))}</button>`
    : `<button type="button" class="btn primary" data-action="add">${icon('plus', 15)}${esc(L(bi('Добавить в обучение', 'Додати до навчання')))}</button>`}`;
      } else if (route.kind === 'specialization') {
        const spec = store.catalog.specializations.find((s) => s.id === route.specializationId);
        note = `<div class="alert info mb-16">${icon('info', 17)}<div>${esc(L(bi(`Для специализации нужны языки: ${(spec?.languages || []).map(langLabel).join(', ')}. При добавлении они автоматически подключаются к обучению.`, `Для спеціалізації потрібні мови: ${(spec?.languages || []).map(langLabel).join(', ')}. Під час додавання вони автоматично підключаються до навчання.`)))}</div></div>`;
        actions = `${nextBtn}
          ${info.selected
    ? `<button type="button" class="btn" data-action="toggle">${icon(info.status === 'paused' ? 'play' : 'pause', 15)}${esc(info.status === 'paused' ? L(bi('Возобновить', 'Відновити')) : L(bi('Приостановить', 'Призупинити')))}</button><button type="button" class="btn danger" data-action="remove">${icon('x', 15)}${esc(L(bi('Убрать специализацию', 'Прибрати спеціалізацію')))}</button>`
    : `<button type="button" class="btn primary" data-action="add">${icon('plus', 15)}${esc(L(bi('Добавить специализацию', 'Додати спеціалізацію')))}</button>`}`;
      } else {
        actions = `${nextBtn}
          <button type="button" class="btn" data-action="toggle">${icon(info.status === 'paused' ? 'play' : 'pause', 15)}${esc(info.status === 'paused' ? L(bi('Возобновить', 'Відновити')) : L(bi('Приостановить', 'Призупинити')))}</button>`;
      }

      root.innerHTML = `
        <div class="page route-detail">
          <a class="back-link" href="#/routes">${icon('arrowLeft', 15)}${esc(L(bi('Все маршруты', 'Усі маршрути')))}</a>
          <div class="card mb-16">
            <div class="row between top wrap gap-16">
              <div class="row top gap-14 grow" style="min-width:260px">
                ${routeIcon(route, 'lg')}
                <div class="grow">
                  <div class="row wrap gap-8 mb-8"><span class="chip accent">${esc(L(KIND_LABEL[route.kind]))}</span>${statusChip(info)}${route.languageId ? `<span class="chip info">${esc(langLabel(route.languageId))}</span>` : ''}</div>
                  <h2>${esc(L(route.title))}</h2>
                  <p class="muted mt-8 selectable">${esc(L(route.description || route.tagline || ''))}</p>
                </div>
              </div>
              <div class="route-detail-progress">
                ${progressBar(info.percent, { color: route.color })}
                <div class="row between small muted mt-8"><span>${esc(L(bi('Пройдено', 'Пройдено')))}: <b>${info.done}</b> / ${info.total}</span><span>${info.percent}%</span></div>
              </div>
            </div>
            ${isCustom && route.createdAt ? `<div class="tiny faint mt-12">${esc(L(bi('Создан:', 'Створено:')))} ${new Date(route.createdAt).toLocaleDateString(store.locale === 'uk' ? 'uk-UA' : 'ru-RU')}</div>` : ''}
          </div>
          <div class="row wrap gap-8 mb-16">${actions}</div>
          ${note}
          <div class="section-title">${icon('book', 18)}${esc(L(bi('Программа маршрута', 'Програма маршруту')))}<span class="chip">${lessons.length}</span></div>
          <div class="card flush">${lessonsHtml}</div>
        </div>`;

      const onAction = async (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        if (action === 'add') {
          if (route.kind === 'language') await perform(() => api.enroll.set('language', route.languageId, true, 'active'), L(bi('Язык добавлен в обучение', 'Мову додано до навчання')));
          if (route.kind === 'specialization') await perform(() => api.enroll.set('specialization', route.specializationId, true, 'active'), L(bi('Специализация добавлена в обучение', 'Спеціалізацію додано до навчання')));
          return;
        }
        if (action === 'toggle') {
          const next = info.status === 'paused' ? 'active' : 'paused';
          const label = next === 'paused' ? L(bi('Маршрут приостановлен', 'Маршрут призупинено')) : L(bi('Маршрут возобновлён', 'Маршрут відновлено'));
          if (isCustom) await perform(() => api.routes.setStatus(route.id, next), label);
          else if (route.kind === 'language') await perform(() => api.enroll.set('language', route.languageId, true, next), label);
          else if (route.kind === 'specialization') await perform(() => api.enroll.set('specialization', route.specializationId, true, next), label);
          else await perform(() => api.routes.setStatus('route-core', next), label);
          return;
        }
        if (action === 'remove') {
          const ok = await confirmDialog({ title: L(bi('Убрать из обучения?', 'Прибрати з навчання?')), message: L(bi('Маршрут исчезнет из активных, но весь прогресс уроков сохранится. Его можно добавить снова в любой момент.', 'Маршрут зникне з активних, але весь прогрес уроків збережеться. Його можна додати знову будь-коли.')), confirmText: L(bi('Убрать', 'Прибрати')), cancelText: t('common.cancel'), danger: true });
          if (!ok) return;
          if (route.kind === 'language') await perform(() => api.enroll.set('language', route.languageId, false), L(bi('Язык убран из обучения', 'Мову прибрано з навчання')));
          else await perform(() => api.enroll.set('specialization', route.specializationId, false), L(bi('Специализация убрана из обучения', 'Спеціалізацію прибрано з навчання')));
          return;
        }
        if (action === 'edit') { openRouteModal(route); return; }
        if (action === 'delete') {
          const ok = await confirmDialog({ title: L(bi('Удалить маршрут?', 'Видалити маршрут?')), message: L(bi(`Маршрут «${route.title}» будет удалён без возможности восстановления. Прогресс уроков сохранится.`, `Маршрут «${route.title}» буде видалено без можливості відновлення. Прогрес уроків збережеться.`)), confirmText: t('common.delete'), cancelText: t('common.cancel'), danger: true });
          if (!ok) return;
          try {
            await api.routes.remove(route.id);
            await refreshOverview();
            toast({ title: L(bi('Маршрут удалён', 'Маршрут видалено')), type: 'success', timeout: 2000 });
            navigate('routes');
          } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
        }
      };
      root.querySelector('.route-detail')?.addEventListener('click', onAction);
    }

    function openRouteModal(existing) {
      const selected = new Set(existing ? existing.lessonIds : []);
      let query = '';
      const sorted = [...store.index].sort((a, b) => {
        const ca = store.catalog.courses.find((c) => c.id === a.courseId)?.order ?? 99;
        const cb = store.catalog.courses.find((c) => c.id === b.courseId)?.order ?? 99;
        return ca - cb || a.order - b.order;
      });
      openModal(`
        <div class="modal-head"><h3>${esc(existing ? L(bi('Изменить маршрут', 'Змінити маршрут')) : L(bi('Новый учебный маршрут', 'Новий навчальний маршрут')))}</h3><button type="button" class="icon-btn" data-modal-close>${icon('x')}</button></div>
        <div class="col gap-12">
          <div class="field"><label for="cr-title">${esc(L(bi('Название', 'Назва')))}</label><input class="input" id="cr-title" maxlength="120" placeholder="${esc(L(bi('Например: Подготовка к проекту на Python', 'Наприклад: Підготовка до проєкту Python')))}" value="${esc(existing ? existing.title : '')}"></div>
          <div class="field"><label for="cr-desc">${esc(L(bi('Описание (необязательно)', 'Опис (необов’язково)')))}</label><textarea class="textarea" id="cr-desc" rows="2" maxlength="600" placeholder="${esc(L(bi('Цель маршрута и порядок изучения', 'Мета маршруту й порядок вивчення')))}">${esc(existing ? existing.description || '' : '')}</textarea></div>
          <div class="field">
            <label>${esc(L(bi('Уроки маршрута', 'Уроки маршруту')))} <span class="chip accent" id="cr-count"></span></label>
            <div class="search-input">${icon('search', 15)}<input class="input sm" id="cr-search" type="search" placeholder="${esc(L(bi('Поиск урока по названию, языку, теме…', 'Пошук уроку за назвою, мовою, темою…')))}"></div>
            <div class="cr-lessons" id="cr-lessons"></div>
            <div class="hint">${esc(L(bi('Уроки выполняются в выбранном порядке. Можно выбрать уроки разных языков и общие темы.', 'Уроки виконуються в обраному порядку. Можна вибрати уроки різних мов і спільні теми.')))}</div>
          </div>
        </div>
        <div class="modal-actions"><button type="button" class="btn" data-modal-close>${esc(t('common.cancel'))}</button><button type="button" class="btn primary" id="cr-save">${icon('check', 15)}${esc(existing ? t('common.save') : t('common.create'))}</button></div>`,
      {
        className: 'modal-lg',
        onMount: (host, close) => {
          const listEl = host.querySelector('#cr-lessons');
          const countEl = host.querySelector('#cr-count');
          const searchEl = host.querySelector('#cr-search');
          const drawList = () => {
            const q = query.trim().toLowerCase();
            const items = sorted.filter((l) => !q || L(l.title).toLowerCase().includes(q) || (l.title.ru || '').toLowerCase().includes(q) || (l.title.uk || '').toLowerCase().includes(q) || (l.tags || []).some((tg) => tg.includes(q)) || l.id.includes(q) || langLabel(l.language).toLowerCase().includes(q));
            countEl.textContent = selected.size;
            listEl.innerHTML = items.length ? items.map((l) => `<label class="cr-lesson ${selected.has(l.id) ? 'on' : ''}"><input type="checkbox" data-lesson="${esc(l.id)}" ${selected.has(l.id) ? 'checked' : ''}><span class="grow"><span class="cr-lesson-title">${esc(L(l.title))}</span><span class="cr-lesson-meta">${esc(l.courseKind === 'core' ? L(bi('общая тема', 'спільна тема')) : L(l.category))} · ${esc(l.courseKind === 'core' ? 'Core' : langLabel(l.language))} · ${esc(t(`level.${l.level}`))}</span></span></label>`).join('')
              : `<div class="empty small">${esc(L(bi('Уроки не найдены', 'Уроки не знайдено')))}</div>`;
            listEl.querySelectorAll('[data-lesson]').forEach((cb) => cb.addEventListener('change', () => {
              if (cb.checked) selected.add(cb.dataset.lesson); else selected.delete(cb.dataset.lesson);
              cb.closest('.cr-lesson').classList.toggle('on', cb.checked);
              countEl.textContent = selected.size;
            }));
          };
          searchEl.addEventListener('input', () => { query = searchEl.value; drawList(); });
          host.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', close));
          host.querySelector('#cr-save').addEventListener('click', async () => {
            const title = host.querySelector('#cr-title').value.trim();
            const description = host.querySelector('#cr-desc').value.trim();
            if (!title) { toast({ title: t('toast.error'), message: L(bi('Укажите название маршрута', 'Вкажіть назву маршруту')), type: 'error' }); host.querySelector('#cr-title').focus(); return; }
            if (!selected.size) { toast({ title: t('toast.error'), message: L(bi('Выберите хотя бы один урок', 'Виберіть хоча б один урок')), type: 'error' }); return; }
            const payload = { title, description, lessonIds: sorted.filter((l) => selected.has(l.id)).map((l) => l.id) };
            const btn = host.querySelector('#cr-save'); btn.disabled = true;
            try {
              if (existing) await api.routes.update(existing.id, payload);
              else await api.routes.create(payload);
              close();
              await afterMutation();
              toast({ title: L(bi(existing ? 'Маршрут обновлён' : 'Маршрут создан', existing ? 'Маршрут оновлено' : 'Маршрут створено')), type: 'success', timeout: 2200 });
              paint();
            } catch (error) {
              btn.disabled = false;
              toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
            }
          });
          drawList();
        },
      });
    }

    paint();
    void renderBound; void ctx;
  },
};
