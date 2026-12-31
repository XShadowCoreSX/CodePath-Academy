// Проекты: практические проекты по шагам. Отметки шагов и заметки
// сохраняются в базе; завершённые шаги учитываются в прогрессе и достижениях.

import { esc, icon, bi, toast, progressBar, emptyState, confirmDialog, debounce } from '../ui.js';
import { api, store, L, t, langLabel, afterMutation, refreshOverview, notifyAchievements } from '../store.js';

function projectState(projectId) {
  return (store.overview.projects || []).find((p) => p.projectId === projectId) || null;
}

function normState(project, st) {
  const total = project.steps.length;
  const done = new Set(st?.stepsDone || []);
  return { done, total, completed: done.size, percent: total ? Math.round(done.size / total * 100) : 0, status: st?.status || 'notStarted', notes: st?.notes || '', updatedAt: st?.updatedAt || null };
}

function statusText(status) {
  if (status === 'completed') return L(bi('Завершён', 'Завершено'));
  if (status === 'inProgress') return L(bi('В работе', 'У роботі'));
  return t('status.notStarted');
}

export default {
  title(ctx) {
    if (ctx?.params?.projectId) {
      const p = store.projects.find((x) => x.id === ctx.params.projectId);
      if (p) return L(p.title);
    }
    return L(bi('Проекты', 'Проєкти'));
  },
  subtitle(ctx) {
    if (ctx?.params?.projectId) return L(bi('Практический проект', 'Практичний проєкт'));
    return L(bi('Практика на реальных задачах', 'Практика на реальних завданнях'));
  },

  render(root, ctx) {
    const projectId = ctx.params.projectId || null;
    const state = {
      lang: ctx.query.lang || 'all',
      spec: ctx.query.spec || 'all',
      status: ctx.query.status || 'all',
    };
    void state;

    if (projectId) { renderDetail(projectId); return undefined; }

    function renderList() {
      const projects = store.projects || [];
      const langs = [...new Set(projects.flatMap((p) => p.languageIds || []))];
      const specs = [...new Set(projects.flatMap((p) => p.specializationIds || []))];
      const statuses = [['all', t('common.allStatuses')], ['notStarted', t('status.notStarted')], ['inProgress', t('status.inProgress')], ['completed', t('status.completed')]];

      function paint() {
        const list = projects.filter((p) => {
          if (state.lang !== 'all' && !(p.languageIds || []).includes(state.lang)) return false;
          if (state.spec !== 'all' && !(p.specializationIds || []).includes(state.spec)) return false;
          const st = normState(p, projectState(p.id));
          if (state.status !== 'all' && st.status !== state.status) return false;
          return true;
        });
        const cards = list.map((p) => {
          const st = normState(p, projectState(p.id));
          return `<a class="card card-hover project-card" href="#/projects/${encodeURIComponent(p.id)}">
            <div class="row between top gap-8">
              <div class="row wrap gap-6">${(p.languageIds || []).map((l) => `<span class="chip info">${esc(langLabel(l))}</span>`).join('')}${p.engine ? `<span class="chip warn">${esc(langLabel(p.engine))}</span>` : ''}</div>
              <span class="chip ${st.status === 'completed' ? 'good' : st.status === 'inProgress' ? 'accent' : 'outline'}">${esc(statusText(st.status))}</span>
            </div>
            <h3 class="project-title clamp-2 mt-12">${esc(L(p.title))}</h3>
            <p class="small muted clamp-3 mt-6">${esc(L(p.description))}</p>
            <div class="row wrap gap-6 mt-10">${(p.specializationIds || []).map((id) => `<span class="chip">${esc(L(store.catalog.specializations.find((s) => s.id === id)?.title || { ru: id, uk: id }))}</span>`).join('')}</div>
            <div class="mt-14">${progressBar(st.percent, { color: st.status === 'completed' ? 'var(--good)' : 'var(--accent)' })}</div>
            <div class="row between mt-8 small muted"><span>${esc(L(bi('Шаги', 'Кроки')))}: <b>${st.completed}</b> / ${st.total}</span><span>${esc(t(`level.${p.level}`))}</span></div>
          </a>`;
        }).join('');

        root.innerHTML = `
          <div class="page projects-page">
            <div class="page-head">
              <div><h2>${esc(L(bi('Проекты', 'Проєкти')))}</h2>
              <p>${esc(L(bi('Проекты помогают применить знания на практике: каждый разбит на шаги с понятным результатом. Отмечайте выполненные шаги и ведите заметки — прогресс сохраняется локально. Проект засчитывается, когда выполнены все шаги.', 'Проєкти допомагають застосувати знання на практиці: кожен розбито на кроки зі зрозумілим результатом. Позначайте виконані кроки й ведіть нотатки — прогрес зберігається локально. Проєкт зараховується, коли виконано всі кроки.')))}</p></div>
              <div class="row wrap gap-8"><a class="btn" href="#/practice">${icon('terminal', 15)}${esc(L(bi('Практические задания', 'Практичні завдання')))}</a><a class="btn" href="#/editor">${icon('code', 15)}${esc(L(bi('Редактор кода', 'Редактор коду')))}</a></div>
            </div>
            <div class="card pad-sm filters mb-16">
              <select class="select" id="pj-lang" aria-label="Language"><option value="all">${esc(t('common.allLanguages'))}</option>${langs.map((l) => `<option value="${esc(l)}" ${state.lang === l ? 'selected' : ''}>${esc(langLabel(l))}</option>`).join('')}</select>
              <select class="select" id="pj-spec" aria-label="Specialization"><option value="all">${esc(L(bi('Все специализации', 'Усі спеціалізації')))}</option>${specs.map((s) => `<option value="${esc(s)}" ${state.spec === s ? 'selected' : ''}>${esc(L(store.catalog.specializations.find((x) => x.id === s)?.title || { ru: s, uk: s }))}</option>`).join('')}</select>
              <select class="select" id="pj-status" aria-label="Status">${statuses.map(([v, label]) => `<option value="${v}" ${state.status === v ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>
              <span class="small muted" style="margin-left:auto">${esc(L(bi('Найдено:', 'Знайдено:')))} <b>${list.length}</b> ${esc(t('common.of'))} ${projects.length}</span>
            </div>
            ${list.length ? `<div class="grid grid-auto">${cards}</div>` : `<div class="card">${emptyState('folder', L(bi('Проекты не найдены', 'Проєкти не знайдено')), L(bi('Измените фильтры, чтобы увидеть другие проекты.', 'Змініть фільтри, щоб побачити інші проєкти.')))}</div>`}
          </div>`;

        root.querySelector('#pj-lang')?.addEventListener('change', (e) => { state.lang = e.target.value; paint(); });
        root.querySelector('#pj-spec')?.addEventListener('change', (e) => { state.spec = e.target.value; paint(); });
        root.querySelector('#pj-status')?.addEventListener('change', (e) => { state.status = e.target.value; paint(); });
      }
      paint();
    }

    function renderDetail(id) {
      const project = store.projects.find((p) => p.id === id);
      if (!project) {
        root.innerHTML = `<div class="page"><div class="card">${emptyState('folder', L(bi('Проект не найден', 'Проєкт не знайдено')), L(bi('Возможно, ссылка устарела. Откройте список проектов.', 'Можливо, посилання застаріло. Відкрийте список проєктів.')))}<div class="center"><a class="btn primary" href="#/projects">${esc(L(bi('Все проекты', 'Усі проєкти')))}</a></div></div></div>`;
        return;
      }
      let st = normState(project, projectState(id));
      let noteTimer = null;
      let disposed = false;

      const relatedLessons = () => {
        const specSet = new Set(project.specializationIds || []);
        return store.index.filter((l) => {
          if (l.courseKind === 'language' && (project.languageIds || []).includes(l.language)) return true;
          if (l.courseKind === 'core' && (project.languageIds || []).some((lang) => l.variants?.[lang] || ['csharp', 'cpp', 'java', 'javascript', 'python'].includes(lang))) return true;
          const specIds = store.catalog.specLessonIds || {};
          for (const sid of specSet) if ((specIds[sid] || []).includes(l.id)) return true;
          return false;
        }).slice(0, 6);
      };

      function paint() {
        const stData = projectState(id);
        st = normState(project, stData);
        const nextStep = project.steps.find((s) => !st.done.has(s.id));
        root.innerHTML = `
          <div class="page project-detail">
            <a class="back-link" href="#/projects">${icon('arrowLeft', 15)}${esc(L(bi('Все проекты', 'Усі проєкти')))}</a>
            <div class="card mb-16">
              <div class="row between top wrap gap-16">
                <div class="grow" style="min-width:260px">
                  <div class="row wrap gap-6 mb-8">
                    ${(project.languageIds || []).map((l) => `<span class="chip info">${esc(langLabel(l))}</span>`).join('')}
                    ${project.engine ? `<span class="chip warn">${esc(langLabel(project.engine))}</span>` : ''}
                    <span class="chip">${esc(t(`level.${project.level}`))}</span>
                    <span class="chip ${st.status === 'completed' ? 'good' : st.status === 'inProgress' ? 'accent' : 'outline'}">${esc(statusText(st.status))}</span>
                  </div>
                  <h2>${esc(L(project.title))}</h2>
                  <p class="muted mt-8 selectable">${esc(L(project.description))}</p>
                </div>
                <div class="project-progress">
                  ${progressBar(st.percent, { color: st.status === 'completed' ? 'var(--good)' : 'var(--accent)' })}
                  <div class="row between small muted mt-8"><span>${esc(L(bi('Выполнено шагов', 'Виконано кроків')))}: <b>${st.completed}</b> / ${st.total}</span><span><b>${st.percent}%</b></span></div>
                </div>
              </div>
              ${st.status === 'completed' ? `<div class="alert good mt-16">${icon('trophy', 18)}<div><b>${esc(L(bi('Проект завершён!', 'Проєкт завершено!')))}</b> ${esc(L(bi('Все шаги отмечены. Можно улучшить проект по критериям приёмки или взять следующий.', 'Усі кроки позначено. Можна покращити проєкт за критеріями приймання або взяти наступний.')))}</div></div>` : nextStep ? `<div class="alert info mt-16">${icon('arrowRight', 18)}<div><b>${esc(L(bi('Следующий шаг:', 'Наступний крок:')))}</b> ${esc(L(nextStep.title))}</div></div>` : ''}
            </div>

            <div class="project-layout">
              <div class="col gap-12" style="min-width:0">
                <div class="card">
                  <div class="card-title">${icon('list', 18)}${esc(L(bi('Шаги проекта', 'Кроки проєкту')))}<span class="chip" style="margin-left:auto">${st.completed}/${st.total}</span></div>
                  <div class="col gap-8" id="pj-steps">
                    ${project.steps.map((step, i) => {
                      const done = st.done.has(step.id);
                      return `<div class="step-row ${done ? 'done' : ''}">
                        <button type="button" class="step-check ${done ? 'on' : ''}" data-step-toggle="${esc(step.id)}" role="checkbox" aria-checked="${done}" title="${esc(done ? L(bi('Снять отметку', 'Зняти позначку')) : L(bi('Отметить шаг выполненным', 'Позначити крок виконаним')))}">${done ? icon('check', 15) : `<span>${i + 1}</span>`}</button>
                        <div class="grow"><div class="step-title">${esc(L(step.title))}</div><div class="tiny faint mt-2">${esc(L(bi(`Шаг ${i + 1} из ${project.steps.length}`, `Крок ${i + 1} з ${project.steps.length}`)))}</div></div>
                        <button type="button" class="icon-btn sm" data-step-toggle="${esc(step.id)}" title="${esc(done ? L(bi('Снять отметку', 'Зняти позначку')) : L(bi('Выполнено', 'Виконано')))}">${icon(done ? 'refresh' : 'check', 15)}</button>
                      </div>`;
                    }).join('')}
                  </div>
                </div>

                <div class="card">
                  <div class="card-title">${icon('target', 18)}${esc(L(bi('Критерии приёмки', 'Критерії приймання')))}</div>
                  <div class="md selectable acceptance-md">${renderAcceptance(L(project.acceptance))}</div>
                </div>

                <div class="card">
                  <div class="row between wrap gap-8 mb-8">
                    <div class="card-title" style="margin-bottom:0">${icon('edit', 18)}${esc(L(bi('Заметки по проекту', 'Нотатки до проєкту')))}</div>
                    <span class="tiny faint" id="pj-note-status">${stData?.updatedAt ? `${esc(L(bi('Обновлено', 'Оновлено')))}: ${new Date(stData.updatedAt).toLocaleDateString(store.locale === 'uk' ? 'uk-UA' : 'ru-RU')}` : ''}</span>
                  </div>
                  <textarea class="textarea note-area" id="pj-notes" rows="6" maxlength="10000" placeholder="${esc(L(bi('План, идеи, что получилось и что осталось доделать…', 'План, ідеї, що вдалося й що залишилося доробити…')))}">${esc(stData?.notes || '')}</textarea>
                  <div class="row between wrap gap-8 mt-8">
                    <span class="small muted">${esc(L(bi('Заметки сохраняются автоматически', 'Нотатки зберігаються автоматично')))}</span>
                    <button type="button" class="btn sm primary" id="pj-notes-save">${icon('save', 14)}${esc(t('common.save'))}</button>
                  </div>
                </div>
              </div>

              <aside class="col gap-12">
                ${(project.specializationIds || []).length ? `<div class="card soft"><div class="card-title">${icon('target', 17)}${esc(L(bi('Специализации', 'Спеціалізації')))}</div><div class="col gap-8">${project.specializationIds.map((sid) => {
                  const spec = store.catalog.specializations.find((s) => s.id === sid);
                  return spec ? `<a class="row gap-8 spec-link" href="#/routes/route-${esc(spec.id)}"><span class="spec-ic" style="background:${esc(spec.color)}22;color:${esc(spec.color)}">${esc(spec.icon)}</span><span class="grow small semibold">${esc(L(spec.title))}</span>${icon('arrowRight', 14)}</a>` : '';
                }).join('')}</div></div>` : ''}
                <div class="card">
                  <div class="card-title">${icon('book', 17)}${esc(L(bi('Полезные уроки', 'Корисні уроки')))}</div>
                  <div class="col gap-8">${relatedLessons().map((l) => {
                    const p = store.overview.lessonProgress[l.id];
                    return `<a class="mini-lesson" href="#/lessons/${encodeURIComponent(l.id)}"><span class="mini-lesson-dot ${p?.status === 'completed' ? 'done' : ''}">${p?.status === 'completed' ? icon('check', 11) : ''}</span><span class="grow clamp-2">${esc(L(l.title))}</span>${icon('arrowRight', 13)}</a>`;
                  }).join('') || `<div class="small muted">${esc(L(bi('Для этого проекта нет отдельных уроков.', 'Для цього проєкту немає окремих уроків.')))}</div>`}</div>
                </div>
                <div class="card soft">
                  <div class="card-title">${icon('info', 17)}${esc(L(bi('Как работать над проектом', 'Як працювати над проєктом')))}</div>
                  <ul class="plain-list small muted">
                    <li>${esc(L(bi('Делайте по одному шагу и отмечайте выполненное.', 'Робіть по одному кроку й позначайте виконане.')))}</li>
                    <li>${esc(L(bi('Проверяйте код в редакторе или своей среде разработки.', 'Перевіряйте код у редакторі або власному середовищі розробки.')))}</li>
                    <li>${esc(L(bi('Перед завершением сверьтесь с критериями приёмки.', 'Перед завершенням звіртеся з критеріями приймання.')))}</li>
                    <li>${esc(L(bi('Записывайте вопросы и идеи в заметки.', 'Записуйте питання та ідеї в нотатки.')))}</li>
                  </ul>
                </div>
              </aside>
            </div>
          </div>`;

        root.querySelectorAll('[data-step-toggle]').forEach((btn) => btn.addEventListener('click', async () => {
          const stepId = btn.dataset.stepToggle;
          const done = !st.done.has(stepId);
          // Несохранённый черновик заметок (до автосохранения) переносим в базу,
          // иначе перерисовка карточки шага потеряет только что набранный текст.
          const notesEl = root.querySelector('#pj-notes');
          const draft = notesEl ? notesEl.value : null;
          try {
            const res = await api.projects.setStep(id, stepId, done);
            if (disposed) return;
            if (res.newlyUnlocked?.length) notifyAchievements(res.newlyUnlocked);
            if (draft !== null && draft !== (projectState(id)?.notes || '')) {
              try { await api.projects.setNotes(id, draft); } catch { /* заметки сохранятся при следующем вводе */ }
            }
            await refreshOverview();
            paint();
            if (done) {
              const nowDone = normState(project, projectState(id));
              if (nowDone.status === 'completed') toast({ title: L(bi('Проект завершён!', 'Проєкт завершено!')), message: L(project.title), type: 'success' });
            }
          } catch (error) {
            toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
          }
        }));

        const ta = root.querySelector('#pj-notes');
        let dirty = false;
        const saveNotes = async (manual = false) => {
          if (!ta || !dirty) { if (manual) toast({ title: t('common.saved'), type: 'success', timeout: 1400 }); return; }
          try {
            await api.projects.setNotes(id, ta.value);
            dirty = false;
            if (manual) toast({ title: L(bi('Заметки сохранены', 'Нотатки збережено')), type: 'success', timeout: 1600 });
          } catch (error) { if (manual) toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
        };
        ta?.addEventListener('input', () => {
          dirty = true;
          if (noteTimer) clearTimeout(noteTimer);
          noteTimer = setTimeout(() => saveNotes(false), 1200);
        });
        root.querySelector('#pj-notes-save')?.addEventListener('click', () => saveNotes(true));
      }

      // Сохранение заметок при уходе со страницы.
      const beforeUnload = () => { const ta = root.querySelector('#pj-notes'); if (ta) api.projects.setNotes(id, ta.value).catch(() => {}); };
      window.addEventListener('hashchange', beforeUnload, { once: true });
      paint();
      return () => {
        disposed = true;
        if (noteTimer) clearTimeout(noteTimer);
      };
    }

    renderList();
    void afterMutation; void confirmDialog; void debounce;
    return undefined;
  },
};

// Критерии приёмки в контенте — многострочный текст; аккуратно превращаем
// строки и маркеры списка в читаемую разметку без исполнения HTML.
function renderAcceptance(text) {
  const lines = String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return '';
  const html = [];
  let inList = false;
  for (const line of lines) {
    const item = line.match(/^[-*•]\s+(.*)$/) || line.match(/^\d+[.)]\s+(.*)$/);
    if (item) {
      if (!inList) { html.push('<ul class="plain-list">'); inList = true; }
      html.push(`<li>${esc(item[1])}</li>`);
    } else {
      if (inList) { html.push('</ul>'); inList = false; }
      html.push(`<p>${esc(line)}</p>`);
    }
  }
  if (inList) html.push('</ul>');
  return html.join('');
}
