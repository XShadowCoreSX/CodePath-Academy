// Выбор языков, специализаций и игровых движков (первичная настройка и
// изменение выбора в любой момент). Общие темы не нужно проходить повторно.

import { esc, icon, bi, toast } from '../ui.js';
import { api, store, L, t, emit, navigate, afterMutation } from '../store.js';

export default {
  title() { return store.settings.onboardingComplete ? L(bi('Выбор языков и специализаций', 'Вибір мов і спеціалізацій')) : L(bi('Выбор языков', 'Вибір мов')); },
  subtitle() { return L(bi('Настройка учебных маршрутов', 'Налаштування навчальних маршрутів')); },

  render(root, ctx) {
    const ov = store.overview;
    const editing = Boolean(store.settings.onboardingComplete);
    const state = {
      languages: new Set(store.catalog.languages.filter((l) => ov.languages[l.id]?.enrolled).map((l) => l.id)),
      specs: new Set(store.catalog.specializations.filter((s) => ov.specializations[s.id]?.enrolled).map((s) => s.id)),
      engines: new Set(store.catalog.gameEngines.filter((e) => ov.engines[e.id]?.enrolled).map((e) => e.id)),
    };
    let saving = false;

    root.innerHTML = `
      <div class="page onboarding">
        <div class="page-head">
          <div>
            <h2>${esc(L(editing ? bi('Изменить выбор обучения', 'Змінити вибір навчання') : bi('Чему вы хотите научиться?', 'Чого ви хочете навчитися?')))}</h2>
            <p>${esc(L(bi('Выберите один или несколько языков, специализации и игровые движки. Для каждого языка строится независимый маршрут: 20 общих тем (их не нужно проходить заново для каждого языка — достаточно один раз изучить общую тему и посмотреть примеры на нужном языке) плюс собственные уроки языка и специализаций. Выбор можно изменить в любой момент, а маршрут — приостановить.', 'Виберіть одну або кілька мов, спеціалізації та ігрові рушії. Для кожної мови будується незалежний маршрут: 20 спільних тем (їх не потрібно проходити заново для кожної мови — достатньо один раз вивчити спільну тему й подивитися приклади потрібною мовою) плюс власні уроки мови та спеціалізацій. Вибір можна змінити будь-коли, а маршрут — призупинити.')))}</p>
          </div>
        </div>

        ${editing ? `<div class="alert info mb-16">${icon('info', 17)}<div>${esc(L(bi('Прогресс уже начатых уроков сохранится. Снятие языка, специализации или движка убирает его из активных маршрутов.', 'Прогрес уже розпочатих уроків збережеться. Зняття мови, спеціалізації чи рушія прибирає його з активних маршрутів.')))}</div></div>` : ''}

        <section class="card mb-16">
          <div class="row between wrap gap-12 mb-12">
            <div><h3 class="row gap-8">${icon('code', 18)}${esc(L(bi('Языки программирования', 'Мови програмування')))}</h3><div class="small muted mt-4">${esc(L(bi('Можно выбрать несколько. Каждый язык — отдельный маршрут со своими уроками, практикой и тестами.', 'Можна вибрати кілька. Кожна мова — окремий маршрут зі своїми уроками, практикою й тестами.')))}</div></div>
            <span class="chip accent" id="cnt-langs"></span>
          </div>
          <div class="pick-grid pick-langs" id="pick-langs">
            ${store.catalog.languages.map((l) => {
              const p = ov.languages[l.id];
              return `<button type="button" class="pick-card" data-lang="${esc(l.id)}" style="--pick-color:${esc(l.color)}">
                <span class="pick-top"><span class="pick-ic" style="background:${esc(l.color)}22;color:${esc(l.accent || l.color)}">${esc(l.icon)}</span><span class="pick-check">${icon('check', 15)}</span></span>
                <span class="pick-title">${esc(l.name)}</span>
                <span class="pick-tag">${esc(L(l.title))}</span>
                <span class="pick-desc clamp-3">${esc(L(l.description))}</span>
                <span class="pick-meta">${icon('book', 13)} ${p.total} ${esc(L(bi('уроков в маршруте', 'уроків у маршруті')))}${p.done ? ` · ${esc(L(bi('пройдено', 'пройдено')))} ${p.done}` : ''}</span>
              </button>`;
            }).join('')}
          </div>
        </section>

        <section class="card mb-16">
          <div class="row between wrap gap-12 mb-12">
            <div><h3 class="row gap-8">${icon('target', 18)}${esc(L(bi('Специализации', 'Спеціалізації')))}</h3><div class="small muted mt-4">${esc(L(bi('10 направлений. Выбор специализации автоматически добавляет нужные для неё языки; уроки специализации входят в маршруты этих языков.', '10 напрямів. Вибір спеціалізації автоматично додає потрібні для неї мови; уроки спеціалізації входять до маршрутів цих мов.')))}</div></div>
            <span class="chip accent" id="cnt-specs"></span>
          </div>
          <div class="pick-grid pick-specs" id="pick-specs">
            ${store.catalog.specializations.map((s) => {
              const p = ov.specializations[s.id];
              const langs = (s.languages || []).map((id) => (store.catalog.languages.find((l) => l.id === id)?.name || id)).join(' · ');
              return `<button type="button" class="pick-card compact" data-spec="${esc(s.id)}" style="--pick-color:${esc(s.color)}">
                <span class="pick-top"><span class="pick-ic" style="background:${esc(s.color)}22;color:${esc(s.color)}">${esc(s.icon)}</span><span class="pick-check">${icon('check', 15)}</span></span>
                <span class="pick-title">${esc(L(s.title))}</span>
                <span class="pick-desc clamp-3">${esc(L(s.description))}</span>
                <span class="pick-meta">${icon('code', 13)} ${esc(langs)} · ${p.total} ${esc(L(bi('уроков', 'уроків')))}${p.done ? ` · ${p.done} ${esc(L(bi('пройдено', 'пройдено')))}` : ''}</span>
              </button>`;
            }).join('')}
          </div>
        </section>

        <section class="card mb-16">
          <div class="row between wrap gap-12 mb-12">
            <div><h3 class="row gap-8">${icon('gamepad', 18)}${esc(L(bi('Игровые движки (Game Development)', 'Ігрові рушії (Game Development)')))}</h3><div class="small muted mt-4">${esc(L(bi('Пять движков с отдельными учебными программами. Сами движки не устанавливаются автоматически — инструкции появятся на странице движка.', 'П’ять рушіїв з окремими навчальними програмами. Самі рушії не встановлюються автоматично — інструкції з’являться на сторінці рушія.')))}</div></div>
            <span class="chip accent" id="cnt-engines"></span>
          </div>
          <div class="pick-grid pick-engines" id="pick-engines">
            ${store.catalog.gameEngines.map((e) => {
              const p = ov.engines[e.id];
              return `<button type="button" class="pick-card compact" data-engine="${esc(e.id)}" style="--pick-color:${esc(e.color)}">
                <span class="pick-top"><span class="pick-ic" style="background:${esc(e.color)}22;color:${esc(e.color)}">${esc(e.icon)}</span><span class="pick-check">${icon('check', 15)}</span></span>
                <span class="pick-title">${esc(L(e.title))}</span>
                <span class="pick-tag">${esc(L(e.tagline))}</span>
                <span class="pick-meta">${p.total} ${esc(L(bi('уроков', 'уроків')))}${p.done ? ` · ${p.done} ${esc(L(bi('пройдено', 'пройдено')))}` : ''}</span>
              </button>`;
            }).join('')}
          </div>
        </section>

        <div class="card action-bar">
          <div class="grow">
            <div class="bold" id="pick-summary"></div>
            <div class="small muted" id="pick-hint"></div>
          </div>
          <div class="row wrap gap-8">
            <button type="button" class="btn" id="pick-core" title="${esc(L(bi('Оставить только 20 общих тем', 'Залишити лише 20 спільних тем')))}">${icon('book', 15)}${esc(L(bi('Только общие основы', 'Лише спільні основи')))}</button>
            <button type="button" class="btn primary" id="pick-save">${icon('check', 16)}<span>${esc(L(editing ? bi('Сохранить выбор', 'Зберегти вибір') : bi('Сохранить и продолжить', 'Зберегти й продовжити')))}</span></button>
          </div>
        </div>
      </div>`;

    const q = (sel) => root.querySelector(sel);
    const langName = (id) => store.catalog.languages.find((l) => l.id === id)?.name || id;
    const specTitle = (id) => L(store.catalog.specializations.find((s) => s.id === id)?.title || { ru: id, uk: id });

    function sync() {
      root.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('picked', state.languages.has(b.dataset.lang)));
      root.querySelectorAll('[data-spec]').forEach((b) => b.classList.toggle('picked', state.specs.has(b.dataset.spec)));
      root.querySelectorAll('[data-engine]').forEach((b) => b.classList.toggle('picked', state.engines.has(b.dataset.engine)));
      q('#cnt-langs').textContent = `${state.languages.size} / ${store.catalog.languages.length}`;
      q('#cnt-specs').textContent = `${state.specs.size} / ${store.catalog.specializations.length}`;
      q('#cnt-engines').textContent = `${state.engines.size} / ${store.catalog.gameEngines.length}`;

      const parts = [];
      if (state.languages.size) parts.push(`${L(bi('языки', 'мови'))}: ${[...state.languages].map(langName).join(', ')}`);
      if (state.specs.size) parts.push(`${L(bi('специализации', 'спеціалізації'))}: ${[...state.specs].map(specTitle).join(', ')}`);
      if (state.engines.size) parts.push(`${L(bi('движки', 'рушії'))}: ${[...state.engines].map((id) => store.catalog.gameEngines.find((e) => e.id === id)?.name || id).join(', ')}`);
      q('#pick-summary').textContent = parts.length ? parts.join(' · ') : L(bi('Пока ничего не выбрано — останутся только 20 общих тем', 'Поки нічого не вибрано — залишаться лише 20 спільних тем'));
      const specLangs = new Set();
      for (const id of state.specs) for (const l of (store.catalog.specializations.find((s) => s.id === id)?.languages || [])) specLangs.add(l);
      const extra = [...specLangs].filter((l) => !state.languages.has(l));
      q('#pick-hint').textContent = extra.length
        ? L(bi(`Специализации требуют языки: ${extra.map(langName).join(', ')} — они будут добавлены автоматически.`, `Спеціалізації потребують мови: ${extra.map(langName).join(', ')} — їх буде додано автоматично.`))
        : L(bi('20 общих тем входят в каждый языковой маршрут и засчитываются один раз.', '20 спільних тем входять до кожного мовного маршруту й зараховуються один раз.'));
    }

    root.addEventListener('click', (e) => {
      const lang = e.target.closest('[data-lang]');
      if (lang) { const id = lang.dataset.lang; if (state.languages.has(id)) state.languages.delete(id); else state.languages.add(id); sync(); return; }
      const spec = e.target.closest('[data-spec]');
      if (spec) { const id = spec.dataset.spec; if (state.specs.has(id)) state.specs.delete(id); else state.specs.add(id); sync(); return; }
      const eng = e.target.closest('[data-engine]');
      if (eng) { const id = eng.dataset.engine; if (state.engines.has(id)) state.engines.delete(id); else state.engines.add(id); sync(); return; }
    });

    q('#pick-core').addEventListener('click', () => {
      state.languages.clear(); state.specs.clear(); state.engines.clear(); sync();
    });

    q('#pick-save').addEventListener('click', async () => {
      if (saving) return;
      saving = true;
      const btn = q('#pick-save');
      btn.disabled = true;
      try {
        const languages = new Set(state.languages);
        for (const id of state.specs) for (const l of (store.catalog.specializations.find((s) => s.id === id)?.languages || [])) languages.add(l);
        const res = await api.enroll.setup({ languages: [...languages], specializations: [...state.specs], engines: [...state.engines] });
        store.settings = res.settings;
        emit('settings');
        await afterMutation();
        toast({ title: t('common.saved'), message: L(bi('Маршруты обновлены. Прогресс сохранён.', 'Маршрути оновлено. Прогрес збережено.')), type: 'success' });
        navigate(state.languages.size || state.specs.size || state.engines.size ? 'routes' : 'lessons');
      } catch (error) {
        toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
        btn.disabled = false;
      } finally {
        saving = false;
      }
    });

    sync();
    void ctx;
  },
};
