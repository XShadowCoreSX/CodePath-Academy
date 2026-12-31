// Настройки: тема, язык интерфейса, редактор, цель на день, подсказки,
// данные пользователя (сброс прогресса) и сведения о приложении.

import { esc, icon, bi, toast, confirmDialog, openModal, closeModal } from '../ui.js';
import { api, store, L, t, saveSettings, refreshOverview, langLabel, emit } from '../store.js';

const RUNTIMES = ['javascript', 'python', 'csharp', 'cpp', 'java'];

export default {
  title() { return L(bi('Настройки', 'Налаштування')); },
  subtitle() { return L(bi('Интерфейс, редактор и данные', 'Інтерфейс, редактор і дані')); },

  async render(root, ctx) {
    let appInfo = null;
    try { appInfo = await api.app.info(); } catch { /* игнорируем */ }
    const s = store.settings;

    root.innerHTML = `
      <div class="page settings-page">
        <div class="page-head">
          <div><h2>${esc(L(bi('Настройки', 'Налаштування')))}</h2>
          <p>${esc(L(bi('Настройте внешний вид, язык интерфейса, редактор кода и цель на день. Все параметры сохраняются локально и применяются сразу.', 'Налаштуйте вигляд, мову інтерфейсу, редактор коду й ціль на день. Усі параметри зберігаються локально й застосовуються одразу.')))}</p></div>
        </div>

        <div class="settings-grid">
          <div class="col gap-16" style="min-width:0">
            <section class="card">
              <div class="card-title">${icon('sun', 18)}${esc(L(bi('Внешний вид', 'Вигляд')))}</div>
              <div class="setting-row">
                <div class="setting-info"><div class="bold">${esc(L(bi('Тема оформления', 'Тема оформлення')))}</div><div class="small muted">${esc(L(bi('Тёмная тема снижает нагрузку на глаза при долгой работе, светлая — удобна днём.', 'Темна тема зменшує навантаження на очі під час довгої роботи, світла — зручна вдень.')))}</div></div>
                <div class="theme-picker">
                  <button type="button" class="theme-opt ${s.theme === 'dark' ? 'active' : ''}" data-theme="dark"><span class="theme-prev dark"><span></span><span></span><span></span></span><span>${esc(L(bi('Тёмная', 'Темна')))}</span></button>
                  <button type="button" class="theme-opt ${s.theme === 'light' ? 'active' : ''}" data-theme="light"><span class="theme-prev light"><span></span><span></span><span></span></span><span>${esc(L(bi('Светлая', 'Світла')))}</span></button>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-info"><div class="bold">${esc(L(bi('Язык интерфейса', 'Мова інтерфейсу')))}</div><div class="small muted">${esc(L(bi('Переводятся интерфейс, теория, задания, тесты, подсказки и объяснения. Код во всех языках интерфейса одинаковый.', 'Перекладаються інтерфейс, теорія, завдання, тести, підказки й пояснення. Код в обох мовах інтерфейсу однаковий.')))}</div></div>
                <div class="segmented lang-switch" role="group" aria-label="Language">
                  <button type="button" data-locale="ru" class="${s.locale === 'ru' ? 'active' : ''}">Русский</button>
                  <button type="button" data-locale="uk" class="${s.locale === 'uk' ? 'active' : ''}">Українська</button>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-info"><div class="bold">${esc(L(bi('Уменьшить анимации', 'Зменшити анімації')))}</div><div class="small muted">${esc(L(bi('Отключает плавные переходы и эффекты — полезно на медленных компьютерах и при чувствительности к движению.', 'Вимикає плавні переходи й ефекти — корисно на повільних комп’ютерах і за чутливості до руху.')))}</div></div>
                <label class="switch"><input type="checkbox" data-setting="reduceMotion" ${s.reduceMotion ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
            </section>

            <section class="card">
              <div class="card-title">${icon('code', 18)}${esc(L(bi('Редактор кода', 'Редактор коду')))}</div>
              <div class="setting-row">
                <div class="setting-info"><div class="bold">${esc(L(bi('Размер шрифта в редакторе', 'Розмір шрифту в редакторі')))}</div><div class="small muted">${esc(L(bi('От 11 до 28 пикселей. Применяется к редактору в уроках и на странице редактора.', 'Від 11 до 28 пікселів. Застосовується до редактора в уроках і на сторінці редактора.')))}</div></div>
                <div class="row gap-8 align-center"><input type="range" id="font-range" min="11" max="28" step="1" value="${Number(s.editorFontSize) || 15}" class="range"><span class="chip" id="font-val">${Number(s.editorFontSize) || 15}px</span></div>
              </div>
              <div class="setting-row">
                <div class="setting-info"><div class="bold">${esc(L(bi('Язык по умолчанию в редакторе', 'Мова за замовчуванням у редакторі')))}</div><div class="small muted">${esc(L(bi('Используется при первом открытии редактора и как предпочитаемый язык примеров общих тем.', 'Використовується під час першого відкриття редактора й як бажана мова прикладів спільних тем.')))}</div></div>
                <select class="select" id="default-runtime">${RUNTIMES.map((r) => `<option value="${r}" ${s.editorRuntime === r ? 'selected' : ''}>${esc(langLabel(r))}</option>`).join('')}</select>
              </div>
              <div class="setting-row">
                <div class="setting-info"><div class="bold">${esc(L(bi('Автосохранение решений', 'Автозбереження рішень')))}</div><div class="small muted">${esc(L(bi('Черновик решения в практике сохраняется через пару секунд после ввода. Отключать не рекомендуется.', 'Чернетка рішення в практиці зберігається за кілька секунд після введення. Вимикати не рекомендується.')))}</div></div>
                <label class="switch"><input type="checkbox" data-setting="autosave" ${s.autosave ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
              <div class="setting-row">
                <div class="setting-info"><div class="bold">${esc(L(bi('Подсказки в практических заданиях', 'Підказки в практичних завданнях')))}</div><div class="small muted">${esc(L(bi('Показывать блок подсказок (по одной, по желанию) в заданиях.', 'Показувати блок підказок (по одній, за бажанням) у завданнях.')))}</div></div>
                <label class="switch"><input type="checkbox" data-setting="showHints" ${s.showHints !== false ? 'checked' : ''}><span class="switch-track"></span></label>
              </div>
            </section>

            <section class="card">
              <div class="card-title">${icon('target', 18)}${esc(L(bi('Учёба', 'Навчання')))}</div>
              <div class="setting-row">
                <div class="setting-info"><div class="bold">${esc(L(bi('Цель занятий в день', 'Ціль занять на день')))}</div><div class="small muted">${esc(L(bi('Используется для отслеживания ежедневной активности и серии дней.', 'Використовується для відстеження щоденної активності й серії днів.')))}</div></div>
                <div class="row wrap gap-6">${[10, 15, 20, 30, 45, 60].map((m) => `<button type="button" class="chip chip-btn ${s.dailyGoalMinutes === m ? 'accent' : ''}" data-goal="${m}">${m} ${esc(t('common.min'))}</button>`).join('')}</div>
              </div>
              <div class="setting-row">
                <div class="setting-info"><div class="bold">${esc(L(bi('Выбранные языки и специализации', 'Вибрані мови й спеціалізації')))}</div><div class="small muted">${esc(L(bi('Языки и специализации можно добавлять, убирать и приостанавливать в любой момент.', 'Мови й спеціалізації можна додавати, прибирати й призупиняти будь-коли.')))}</div></div>
                <a class="btn" href="#/start">${icon('compass', 15)}${esc(L(bi('Изменить выбор', 'Змінити вибір')))}</a>
              </div>
            </section>
          </div>

          <div class="col gap-16" style="min-width:0">
            <section class="card">
              <div class="card-title">${icon('save', 18)}${esc(L(bi('Данные и резервные копии', 'Дані та резервні копії')))}</div>
              <p class="small muted">${esc(L(bi('Прогресс, конспекты, решения, история и настройки хранятся в локальной базе данных на этом компьютере. Приложение не отправляет их в интернет. Регулярно делайте резервные копии, чтобы не потерять результаты при переустановке системы.', 'Прогрес, конспекти, рішення, історія й налаштування зберігаються в локальній базі даних на цьому комп’ютері. Застосунок не надсилає їх в інтернет. Регулярно робіть резервні копії, щоб не втратити результати під час перевстановлення системи.')))}</p>
              <div class="row wrap gap-8 mt-12">
                <a class="btn" href="#/offline">${icon('cloud', 15)}${esc(L(bi('Резервные копии и офлайн-материалы', 'Резервні копії й офлайн-матеріали')))}</a>
                <button type="button" class="btn" id="btn-export">${icon('download', 15)}${esc(L(bi('Экспортировать копию', 'Експортувати копію')))}</button>
              </div>
            </section>

            <section class="card">
              <div class="card-title">${icon('info', 18)}${esc(L(bi('О приложении', 'Про застосунок')))}</div>
              <div class="kv-list">
                <div class="kv"><span>${esc(L(bi('Название', 'Назва')))}</span><b>CodePath Academy</b></div>
                <div class="kv"><span>${esc(L(bi('Версия', 'Версія')))}</span><b>${esc(appInfo?.version || '1.0.0')}</b></div>
                <div class="kv"><span>${esc(L(bi('Версия контента', 'Версія контенту')))}</span><b>${esc(store.info?.contentVersion || '—')}</b></div>
                <div class="kv"><span>${esc(L(bi('Уроков в базе', 'Уроків у базі')))}</span><b>${store.index.length}</b></div>
                <div class="kv"><span>Electron / Node.js</span><b>${esc(appInfo?.electron || '—')} / ${esc(appInfo?.node || '—')}</b></div>
                <div class="kv"><span>${esc(L(bi('Платформа', 'Платформа')))}</span><b>${esc(appInfo?.platform || 'win32')}</b></div>
              </div>
              <div class="row wrap gap-8 mt-12">
                <a class="btn sm" href="#/sources">${icon('link', 14)}${esc(L(bi('Источники', 'Джерела')))}</a>
                <a class="btn sm" href="#/offline">${icon('shield', 14)}${esc(L(bi('Целостность материалов', 'Цілісність матеріалів')))}</a>
              </div>
            </section>

            <section class="card danger-zone">
              <div class="card-title bad-text">${icon('alert', 18)}${esc(L(bi('Опасная зона', 'Небезпечна зона')))}</div>
              <p class="small muted">${esc(L(bi('Сброс удаляет весь прогресс уроков, историю тестов и запусков, решения, конспекты, закладки, достижения, отметки проектов и собственные маршруты. Настройки и выбранные языки при этом не меняются. Действие необратимо — при необходимости сначала создайте резервную копию.', 'Скидання видаляє весь прогрес уроків, історію тестів і запусків, рішення, конспекти, закладки, досягнення, позначки проєктів і власні маршрути. Налаштування й вибрані мови при цьому не змінюються. Дія незворотна — за потреби спочатку створіть резервну копію.')))}</p>
              <button type="button" class="btn danger mt-12" id="btn-reset">${icon('trash', 15)}${esc(L(bi('Сбросить весь прогресс', 'Скинути весь прогрес')))}</button>
            </section>
          </div>
        </div>
      </div>`;

    const q = (sel) => root.querySelector(sel);

    // Тема
    root.querySelectorAll('[data-theme]').forEach((btn) => btn.addEventListener('click', async () => {
      await saveSettings({ theme: btn.dataset.theme });
      root.querySelectorAll('[data-theme]').forEach((b) => b.classList.toggle('active', b.dataset.theme === btn.dataset.theme));
    }));
    // Локаль (смена перерисует страницу через app.js)
    root.querySelectorAll('[data-locale]').forEach((btn) => btn.addEventListener('click', async () => {
      await saveSettings({ locale: btn.dataset.locale });
    }));
    // Переключатели
    root.querySelectorAll('[data-setting]').forEach((input) => input.addEventListener('change', async () => {
      try { await saveSettings({ [input.dataset.setting]: input.checked }); toast({ title: t('common.saved'), type: 'success', timeout: 1400 }); } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
    }));
    // Шрифт
    const range = q('#font-range');
    const fontVal = q('#font-val');
    range?.addEventListener('input', () => { fontVal.textContent = `${range.value}px`; });
    range?.addEventListener('change', async () => {
      try { await saveSettings({ editorFontSize: Number(range.value) }); toast({ title: L(bi('Размер шрифта сохранён', 'Розмір шрифту збережено')), type: 'success', timeout: 1400 }); } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
    });
    q('#default-runtime')?.addEventListener('change', async (e) => {
      try { await saveSettings({ editorRuntime: e.target.value }); toast({ title: t('common.saved'), type: 'success', timeout: 1400 }); } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
    });
    // Цель
    root.querySelectorAll('[data-goal]').forEach((btn) => btn.addEventListener('click', async () => {
      try {
        await saveSettings({ dailyGoalMinutes: Number(btn.dataset.goal) });
        await refreshOverview();
        root.querySelectorAll('[data-goal]').forEach((b) => b.classList.toggle('accent', Number(b.dataset.goal) === Number(btn.dataset.goal)));
        toast({ title: L(bi(`Цель: ${btn.dataset.goal} минут в день`, `Ціль: ${btn.dataset.goal} хвилин на день`)), type: 'success', timeout: 1600 });
      } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
    }));
    // Экспорт копии
    q('#btn-export')?.addEventListener('click', async () => {
      try {
        const res = await api.backup.exportDialog(L(bi('Экспорт из настроек', 'Експорт із налаштувань')));
        if (!res.canceled) toast({ title: L(bi('Резервная копия сохранена', 'Резервну копію збережено')), message: res.path || '', type: 'success' });
      } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
    });
    // Сброс прогресса — подтверждение вводом слова
    q('#btn-reset')?.addEventListener('click', () => {
      openModal(`
        <div class="modal-head"><h3 class="bad-text">${icon('alert', 20)} ${esc(L(bi('Сбросить весь прогресс?', 'Скинути весь прогрес?')))}</h3><button type="button" class="icon-btn" data-modal-close>${icon('x')}</button></div>
        <div class="col gap-12">
          <div class="alert bad">${icon('alert', 18)}<div>${esc(L(bi('Будут удалены: прогресс уроков, история тестов и запусков, сохранённые решения, конспекты, закладки, сложные темы, достижения, отметки шагов проектов, собственные маршруты и статистика времени. Восстановить это без резервной копии невозможно.', 'Буде видалено: прогрес уроків, історію тестів і запусків, збережені рішення, конспекти, закладки, складні теми, досягнення, позначки кроків проєктів, власні маршрути й статистику часу. Відновити це без резервної копії неможливо.')))}</div></div>
          <div class="field"><label for="reset-word">${esc(L(bi('Для подтверждения введите слово СБРОС', 'Для підтвердження введіть слово СКИДАННЯ')))}</label><input class="input" id="reset-word" autocomplete="off" spellcheck="false" placeholder="${esc(L(bi('СБРОС', 'СКИДАННЯ')))}"></div>
          <div class="row wrap gap-8"><button type="button" class="btn" id="reset-backup">${icon('save', 15)}${esc(L(bi('Сначала создать резервную копию', 'Спершу створити резервну копію')))}</button></div>
        </div>
        <div class="modal-actions"><button type="button" class="btn" data-modal-close>${esc(t('common.cancel'))}</button><button type="button" class="btn danger" id="reset-confirm" disabled>${icon('trash', 15)}${esc(L(bi('Сбросить прогресс', 'Скинути прогрес')))}</button></div>`,
      {
        onMount: (host, close) => {
          const input = host.querySelector('#reset-word');
          const btn = host.querySelector('#reset-confirm');
          const expected = L(bi('СБРОС', 'СКИДАННЯ'));
          host.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', close));
          input.addEventListener('input', () => { btn.disabled = input.value.trim().toUpperCase() !== expected; });
          host.querySelector('#reset-backup').addEventListener('click', async () => {
            try {
              const res = await api.backup.create(L(bi('Перед сбросом прогресса', 'Перед скиданням прогресу')));
              toast({ title: L(bi('Резервная копия создана', 'Резервну копію створено')), message: res.backup?.fileName || '', type: 'success' });
              input.focus();
            } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
          });
          btn.addEventListener('click', async () => {
            if (input.value.trim().toUpperCase() !== expected) return;
            btn.disabled = true;
            btn.innerHTML = `<span class="spinner" style="width:14px;height:14px;border-width:2px"></span>`;
            try {
              await api.progress.reset();
              close();
              await refreshOverview();
              emit('content');
              toast({ title: L(bi('Прогресс сброшен', 'Прогрес скинуто')), message: L(bi('Все учебные данные удалены. Настройки сохранены.', 'Усі навчальні дані видалено. Налаштування збережено.')), type: 'success' });
              ctx.navigate('home');
            } catch (error) {
              toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
              btn.disabled = false; btn.textContent = L(bi('Сбросить прогресс', 'Скинути прогрес'));
            }
          });
          setTimeout(() => input.focus(), 30);
          void closeModal; void confirmDialog;
        },
      });
    });
  },
};
