// Офлайн-материалы: сведения о контенте, проверка целостности, обновление
// учебных материалов из доверенного источника (папка или URL) с проверкой
// SHA-256 и откатом, а также резервные копии пользовательских данных.

import { esc, icon, bi, toast, confirmDialog, emptyState } from '../ui.js';
import { api, store, L, t, saveSettings, refreshOverview, reloadContent, fmtDate, fmtBytes, emit } from '../store.js';

const PHASE_LABEL = {
  manifest: bi('Чтение манифеста', 'Читання маніфесту'),
  download: bi('Загрузка файлов', 'Завантаження файлів'),
  verify: bi('Проверка SHA-256', 'Перевірка SHA-256'),
  activate: bi('Активация пакета', 'Активація пакета'),
  done: bi('Готово', 'Готово'),
};

function sourceLabel(source) {
  if (source === 'bundled') return L(bi('встроенный пакет (resources/content)', 'вбудований пакет (resources/content)'));
  if (source === 'update') return L(bi('загруженное обновление', 'завантажене оновлення'));
  return source || '—';
}

export default {
  title() { return L(bi('Офлайн-материалы', 'Офлайн-матеріали')); },
  subtitle() { return L(bi('Целостность, обновления и резервные копии', 'Цілісність, оновлення та резервні копії')); },

  async render(root, ctx) {
    let disposed = false;
    const state = {
      info: null,
      updater: null,
      backups: [],
      backupsDir: '',
      integrity: null,
      verifying: false,
      updateLog: [],
      updating: false,
      updateResult: null,
      updateUrl: store.settings.contentUpdateUrl || '',
      backupNote: '',
      busy: false,
    };

    root.innerHTML = `<div class="page offline-page" id="offline-root"><div class="card soft row gap-10"><span class="spinner"></span><span class="small muted">${esc(t('common.loading'))}</span></div></div>`;
    const host = root.querySelector('#offline-root');

    const unsubProgress = api.updater.onProgress((payload) => {
      if (disposed) return;
      state.updateLog.push(payload);
      if (state.updateLog.length > 40) state.updateLog = state.updateLog.slice(-40);
      drawLog();
    });

    async function load(initial = false) {
      try {
        const [updater, backups] = await Promise.all([api.updater.info(), api.backup.list()]);
        if (disposed) return;
        state.updater = updater;
        state.info = updater;
        state.backups = backups.backups || [];
        state.backupsDir = backups.dir || '';
        if (initial) state.updateUrl = store.settings.contentUpdateUrl || '';
        paint();
      } catch (error) {
        if (initial && !disposed) host.innerHTML = `<div class="card">${emptyState('alert', t('common.error'), error.message || String(error))}<div class="center"><button type="button" class="btn primary" id="offline-retry">${esc(t('common.retry'))}</button></div></div>`;
        host.querySelector('#offline-retry')?.addEventListener('click', () => load(true));
      }
    }

    function drawLog() {
      const el = host.querySelector('#update-log');
      if (!el) return;
      const log = state.updateLog;
      el.innerHTML = log.length ? log.map((p) => `<div class="log-line"><span class="log-phase">${esc(L(PHASE_LABEL[p.phase] || bi(p.phase || '', p.phase || '')))}</span><span class="grow">${esc(p.message || '')}</span>${p.total ? `<span class="tiny faint">${p.done || 0}/${p.total}</span>` : ''}</div>`).join('') : `<div class="tiny faint">${esc(L(bi('Журнал появится во время проверки обновлений.', 'Журнал з’явиться під час перевірки оновлень.')))}</div>`;
    }

    function paint() {
      if (disposed) return;
      const info = state.info || {};
      const upd = state.updater || {};
      const counts = info.counts || {};
      const packages = upd.packages || [];
      const lastCheck = upd.lastCheck || null;
      const integ = state.integrity;

      host.innerHTML = `
        <div class="page-head">
          <div><h2>${esc(L(bi('Офлайн-материалы', 'Офлайн-матеріали')))}</h2>
          <p>${esc(L(bi('Уроки, примеры, тесты, справочник и словарь уже находятся на этом компьютере и работают без интернета. Здесь можно проверить целостность файлов, обновить учебные материалы из доверенного источника и управлять резервными копиями вашего прогресса.', 'Уроки, приклади, тести, довідник і словник уже на цьому комп’ютері й працюють без інтернету. Тут можна перевірити цілісність файлів, оновити навчальні матеріали з довіреного джерела й керувати резервними копіями вашого прогресу.')))}</p></div>
          <div class="row wrap gap-8"><button type="button" class="btn" id="btn-show-data">${icon('folder', 15)}${esc(L(bi('Папка с копиями', 'Тека з копіями')))}</button></div>
        </div>

        <div class="offline-grid mb-16">
          <div class="card">
            <div class="row between top wrap gap-12 mb-12">
              <div><div class="card-title" style="margin-bottom:0">${icon('cloud', 18)}${esc(L(bi('Учебные материалы', 'Навчальні матеріали')))}</div><div class="tiny faint mt-4">${esc(L(bi('Активный источник контента', 'Активне джерело контенту')))}</div></div>
              <span class="chip ${info.source === 'update' ? 'info' : 'good'}">${icon(info.source === 'update' ? 'download' : 'check', 12)}${esc(L(bi(info.source === 'update' ? 'Доступно офлайн · обновление' : 'Доступно офлайн · встроенный пакет', info.source === 'update' ? 'Доступно офлайн · оновлення' : 'Доступно офлайн · вбудований пакет')))}</span>
            </div>
            <div class="kv-list">
              <div class="kv"><span>${esc(L(bi('Версия контента', 'Версія контенту')))}</span><b>${esc(info.contentVersion || '—')}</b></div>
              <div class="kv"><span>${esc(L(bi('Собран', 'Зібрано')))}</span><b>${info.builtAt ? esc(fmtDate(info.builtAt)) : '—'}</b></div>
              <div class="kv"><span>${esc(L(bi('Источник', 'Джерело')))}</span><b>${esc(sourceLabel(info.source))}</b></div>
              <div class="kv"><span>${esc(L(bi('Файлов в пакете', 'Файлів у пакеті')))}</span><b>${esc(String(info.files || 0))}</b></div>
              <div class="kv"><span>${esc(L(bi('Размер контента', 'Розмір контенту')))}</span><b>${esc(fmtBytes(info.totalBytes || 0))}</b></div>
              <div class="kv"><span>aggregateHash</span><b class="mono tiny selectable" style="word-break:break-all">${esc(info.aggregateHash || '—')}</b></div>
            </div>
            ${info.overlayError ? `<div class="alert warn mt-12">${icon('alert', 17)}<div class="small"><b>${esc(L(bi('Обновление не применено.', 'Оновлення не застосовано.')))}</b> ${esc(info.overlayError)} ${esc(L(bi('Используется встроенный пакет.', 'Використовується вбудований пакет.')))}</div></div>` : ''}
            <div class="offline-counts mt-12">
              <div class="oc"><b>${counts.lessons ?? store.index.length}</b><span>${esc(L(bi('уроков', 'уроків')))}</span></div>
              <div class="oc"><b>${counts.core ?? 20}</b><span>${esc(L(bi('общих тем', 'спільних тем')))}</span></div>
              <div class="oc"><b>${counts.projects ?? store.projects.length}</b><span>${esc(L(bi('проектов', 'проєктів')))}</span></div>
              <div class="oc"><b>${counts.glossary ?? store.glossary.length}</b><span>${esc(L(bi('терминов', 'термінів')))}</span></div>
              <div class="oc"><b>${counts.sources ?? store.sources.length}</b><span>${esc(L(bi('источников', 'джерел')))}</span></div>
            </div>
          </div>

          <div class="card">
            <div class="card-title">${icon('shield', 18)}${esc(L(bi('Проверка целостности', 'Перевірка цілісності')))}</div>
            <p class="small muted">${esc(L(bi('Каждый файл контента сверяется с SHA-256 из manifest.json, а общий хеш пакета — с ожидаемым. Проверка выполняется полностью офлайн и ничего не изменяет.', 'Кожен файл контенту звіряється з SHA-256 із manifest.json, а загальний хеш пакета — з очікуваним. Перевірка виконується повністю офлайн і нічого не змінює.')))}</p>
            <button type="button" class="btn primary mt-12" id="btn-verify" ${state.verifying ? 'disabled' : ''}>${state.verifying ? `<span class="spinner" style="width:14px;height:14px;border-width:2px"></span>` : icon('shield', 15)}${esc(L(bi('Проверить целостность', 'Перевірити цілісність')))}</button>
            ${integ ? `<div class="result-box ${integ.ok ? 'good' : 'bad'} mt-12">
              <div class="result-head"><span class="result-ic">${icon(integ.ok ? 'check' : 'alert', 18)}</span><div class="grow"><div class="bold">${esc(integ.ok ? L(bi('Целостность подтверждена', 'Цілісність підтверджено')) : L(bi('Обнаружены расхождения', 'Виявлено розбіжності')))}</div>
              <div class="small muted">${esc(L(bi(`Проверено файлов: ${integ.filesChecked}. Версия: ${integ.contentVersion}.`, `Перевірено файлів: ${integ.filesChecked}. Версія: ${integ.contentVersion}.`)))} ${integ.checkedAt ? esc(fmtDate(integ.checkedAt)) : ''}</div></div></div>
              ${integ.error ? `<div class="small mt-8 selectable">${esc(integ.error)}</div>` : ''}
              ${(integ.mismatches || []).length ? `<ul class="small mt-8 selectable">${integ.mismatches.slice(0, 20).map((m) => `<li><code>${esc(m.path || m.file || '')}</code> — ${esc(m.reason || m.error || JSON.stringify(m))}</li>`).join('')}</ul>` : ''}
            </div>` : ''}
            <div class="alert info mt-12">${icon('info', 16)}<div class="small">${esc(L(bi('Онлайн нужен только для двух вещей: открытия внешних источников (ссылки на документацию и учебные сайты — они не входят в офлайн-пакет) и загрузки обновлений контента из указанного вами источника.', 'Інтернет потрібен лише для двох речей: відкриття зовнішніх джерел (посилання на документацію й навчальні сайти — вони не входять до офлайн-пакета) та завантаження оновлень контенту з указаного вами джерела.')))}</div></div>
          </div>
        </div>

        <div class="card mb-16">
          <div class="row between top wrap gap-12 mb-8">
            <div><div class="card-title" style="margin-bottom:0">${icon('download', 18)}${esc(L(bi('Обновление учебных материалов', 'Оновлення навчальних матеріалів')))}</div>
            <div class="tiny faint mt-4">${esc(L(bi('Источник — папка с manifest.json (например, распакованный пакет) или HTTP(S)-адрес, по которому доступны manifest.json и файлы. Пакет принимается только при совпадении всех SHA-256; откат отключает загруженное обновление и возвращает встроенный контент.', 'Джерело — тека з manifest.json (наприклад, розпакований пакет) або HTTP(S)-адреса, за якою доступні manifest.json і файли. Пакет приймається лише за збігу всіх SHA-256; відкат вимикає завантажене оновлення й повертає вбудований контент.')))}</div></div>
            ${lastCheck ? `<span class="chip ${lastCheck.ok ? 'good' : 'warn'}">${icon('clock', 11)}${esc(L(bi('Последняя проверка', 'Остання перевірка')))}: ${esc(fmtDate(lastCheck.checkedAt))}</span>` : ''}
          </div>
          <div class="update-row">
            <input class="input mono" id="upd-url" type="text" spellcheck="false" autocomplete="off" placeholder="${esc(L(bi('Например: C:\\Updates\\content-1.1.0 или https://example.org/codepath/', 'Наприклад: C:\\Updates\\content-1.1.0 або https://example.org/codepath/')))}" value="${esc(state.updateUrl)}" ${state.updating ? 'disabled' : ''}>
            <button type="button" class="btn primary" id="btn-update" ${state.updating ? 'disabled' : ''}>${state.updating ? `<span class="spinner" style="width:14px;height:14px;border-width:2px"></span><span>${esc(L(bi('Проверка и загрузка…', 'Перевірка й завантаження…')))}</span>` : `${icon('download', 15)}<span>${esc(L(bi('Проверить обновления', 'Перевірити оновлення')))}</span>`}</button>
            ${upd.canRollback ? `<button type="button" class="btn" id="btn-rollback" ${state.updating ? 'disabled' : ''}>${icon('refresh', 15)}${esc(L(bi('Откатить обновление', 'Відкотити оновлення')))}</button>` : ''}
          </div>
          <div class="tiny faint mt-6">${esc(L(bi('Используйте только доверенные источники: обновление меняет тексты уроков и тестов. Приложение не загружает и не запускает исполняемый код из пакетов контента.', 'Використовуйте лише довірені джерела: оновлення змінює тексти уроків і тестів. Застосунок не завантажує й не запускає виконуваний код із пакетів контенту.')))}</div>
          ${state.updateResult ? `<div class="alert ${state.updateResult.ok ? (state.updateResult.updated ? 'good' : 'info') : 'bad'} mt-12">${icon(state.updateResult.ok ? 'check' : 'alert', 18)}<div class="grow"><b>${esc(updateResultTitle(state.updateResult))}</b>${state.updateResult.message ? `<div class="small mt-4 selectable">${esc(state.updateResult.message)}</div>` : ''}${state.updateResult.error && state.updateResult.error !== 'no_source' && !state.updateResult.message ? `<div class="small mt-4 selectable">${esc(state.updateResult.error)}</div>` : ''}${state.updateResult.previousVersion && state.updateResult.manifestVersion ? `<div class="tiny faint mt-4">${esc(L(bi(`Версия ${state.updateResult.previousVersion} → ${state.updateResult.manifestVersion}`, `Версія ${state.updateResult.previousVersion} → ${state.updateResult.manifestVersion}`)))}</div>` : ''}</div></div>` : ''}
          ${state.updateLog.length ? `<div class="update-log mt-12" id="update-log"></div>` : `<div class="update-log mt-12" id="update-log"></div>`}
          ${packages.length ? `<div class="mt-12"><div class="tiny bold mb-6">${esc(L(bi('Сохранённые пакеты обновлений', 'Збережені пакети оновлень')))}</div>
            <div class="col gap-6">${packages.map((p) => `<div class="pkg-row"><span class="chip ${p.active ? 'good' : ''}">${p.active ? esc(L(bi('активен', 'активний'))) : esc(L(bi('не активен', 'не активний')))}</span><span class="grow mono small">${esc(p.name || p.contentVersion || '')}</span><span class="tiny faint">${esc(fmtDate(p.builtAt))}</span></div>`).join('')}</div></div>` : ''}
        </div>

        <div class="card">
          <div class="row between top wrap gap-12 mb-12">
            <div><div class="card-title" style="margin-bottom:0">${icon('save', 18)}${esc(L(bi('Резервные копии', 'Резервні копії')))}</div>
            <div class="tiny faint mt-4">${esc(L(bi('Копия содержит прогресс уроков, историю тестов и запусков, решения, конспекты, закладки, достижения, проекты, маршруты и настройки. Файлы копий хранятся в папке данных приложения; их можно экспортировать в любое место и импортировать обратно.', 'Копія містить прогрес уроків, історію тестів і запусків, рішення, конспекти, закладки, досягнення, проєкти, маршрути й налаштування. Файли копій зберігаються в теці даних застосунку; їх можна експортувати будь-куди й імпортувати назад.')))}</div></div>
            <div class="row wrap gap-8">
              <button type="button" class="btn" id="btn-import" ${state.busy ? 'disabled' : ''}>${icon('upload', 15)}${esc(L(bi('Импортировать из файла', 'Імпортувати з файлу')))}</button>
              <button type="button" class="btn" id="btn-export" ${state.busy ? 'disabled' : ''}>${icon('download', 15)}${esc(L(bi('Экспортировать копию', 'Експортувати копію')))}</button>
            </div>
          </div>
          <div class="update-row mb-12">
            <input class="input" id="backup-note" type="text" maxlength="200" placeholder="${esc(L(bi('Комментарий к новой копии (необязательно)', 'Коментар до нової копії (необов’язково)')))}" value="${esc(state.backupNote || '')}">
            <button type="button" class="btn primary" id="btn-backup" ${state.busy ? 'disabled' : ''}>${icon('plus', 15)}${esc(L(bi('Создать копию', 'Створити копію')))}</button>
          </div>
          ${state.backups.length ? `<div class="col gap-8" id="backup-list">${state.backups.map((b) => `<div class="backup-row ${b.corrupt ? 'corrupt' : ''}">
            <span class="backup-ic">${icon(b.corrupt ? 'alert' : b.kind === 'auto' ? 'refresh' : b.kind === 'safety' ? 'shield' : 'save', 18)}</span>
            <div class="grow" style="min-width:0">
              <div class="row wrap gap-8 align-center"><b class="small mono" style="word-break:break-all">${esc(b.fileName)}</b><span class="chip ${b.kind === 'manual' ? 'accent' : b.kind === 'auto' ? '' : 'info'}">${esc(kindLabel(b.kind))}</span>${b.corrupt ? `<span class="chip bad">${esc(L(bi('повреждён', 'пошкоджено')))}</span>` : ''}</div>
              <div class="tiny muted mt-4">${esc(fmtDate(b.createdAt || b.modifiedAt))} · ${esc(fmtBytes(b.size || 0))}${b.appVersion ? ` · v${esc(b.appVersion)}` : ''}${b.contentVersion ? ` · ${esc(L(bi('контент', 'контент')))} ${esc(b.contentVersion)}` : ''}${b.note ? ` · ${esc(b.note)}` : ''}</div>
            </div>
            <div class="row gap-6">
              <button type="button" class="btn sm" data-restore="${esc(b.fileName)}" ${b.corrupt || state.busy ? 'disabled' : ''} title="${esc(L(bi('Восстановить данные из этой копии', 'Відновити дані з цієї копії')))}">${icon('refresh', 14)}${esc(L(bi('Восстановить', 'Відновити')))}</button>
              <button type="button" class="icon-btn sm" data-delete="${esc(b.fileName)}" ${state.busy ? 'disabled' : ''} title="${esc(t('common.delete'))}">${icon('trash', 15)}</button>
            </div>
          </div>`).join('')}</div>` : `<div class="card soft">${emptyState('save', L(bi('Резервных копий пока нет', 'Резервних копій поки немає')), L(bi('Создайте первую копию перед важными изменениями или сбросом прогресса.', 'Створіть першу копію перед важливими змінами або скиданням прогресу.')))}</div>`}
          <div class="tiny faint mt-10">${esc(L(bi('Папка с копиями:', 'Тека з копіями:')))} <span class="mono selectable">${esc(state.backupsDir || '—')}</span></div>
        </div>`;

      // Обработчики
      host.querySelector('#btn-show-data')?.addEventListener('click', async () => {
        try { await api.system.showInFolder(state.backupsDir || ''); } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
      });
      host.querySelector('#btn-verify')?.addEventListener('click', async () => {
        if (state.verifying) return;
        state.verifying = true; paint();
        try {
          const res = await api.content.verifyIntegrity();
          if (disposed) return;
          state.integrity = res;
          toast({ title: res.ok ? L(bi('Целостность подтверждена', 'Цілісність підтверджено')) : L(bi('Обнаружены расхождения', 'Виявлено розбіжності')), message: res.ok ? L(bi(`Проверено файлов: ${res.filesChecked}`, `Перевірено файлів: ${res.filesChecked}`)) : (res.error || ''), type: res.ok ? 'success' : 'error' });
        } catch (error) {
          toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
        } finally {
          state.verifying = false;
          if (!disposed) paint();
        }
      });
      const urlInput = host.querySelector('#upd-url');
      urlInput?.addEventListener('input', () => { state.updateUrl = urlInput.value; });
      host.querySelector('#btn-update')?.addEventListener('click', async () => {
        if (state.updating) return;
        const url = state.updateUrl.trim();
        if (!url) { toast({ title: L(bi('Укажите источник обновлений', 'Вкажіть джерело оновлень')), message: L(bi('Введите путь к папке с manifest.json или HTTP(S)-адрес.', 'Введіть шлях до теки з manifest.json або HTTP(S)-адресу.')), type: 'info' }); urlInput?.focus(); return; }
        state.updating = true; state.updateResult = null; state.updateLog = []; paint();
        try {
          await saveSettings({ contentUpdateUrl: url });
          const res = await api.updater.check(url);
          if (disposed) return;
          state.updateResult = res;
          if (res.ok && res.updated) {
            await reloadContent();
            await refreshOverview();
            toast({ title: L(bi('Материалы обновлены', 'Матеріали оновлено')), message: L(bi(`Новая версия контента: ${res.manifestVersion || ''}`, `Нова версія контенту: ${res.manifestVersion || ''}`)), type: 'success' });
          } else if (res.ok && res.upToDate) {
            toast({ title: L(bi('Обновления не требуются', 'Оновлення не потрібні')), message: L(bi('Установлена актуальная версия материалов.', 'Встановлено актуальну версію матеріалів.')), type: 'success' });
          } else {
            toast({ title: L(bi('Обновление не применено', 'Оновлення не застосовано')), message: res.message || res.error || '', type: 'error' });
          }
        } catch (error) {
          if (!disposed) state.updateResult = { ok: false, error: error.code || 'error', message: error.message || String(error) };
          toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
        } finally {
          state.updating = false;
          if (!disposed) await load();
        }
      });
      host.querySelector('#btn-rollback')?.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: L(bi('Откатить обновление материалов?', 'Відкотити оновлення матеріалів?')), message: L(bi('Активный пакет обновления будет отключён, и приложение вернётся к встроенной версии учебных материалов. Прогресс и резервные копии не затрагиваются.', 'Активний пакет оновлення буде вимкнено, і застосунок повернеться до вбудованої версії навчальних матеріалів. Прогрес і резервні копії не зачіпаються.')), confirmText: L(bi('Откатить', 'Відкотити')), cancelText: t('common.cancel') });
        if (!ok) return;
        try {
          const res = await api.updater.rollback();
          if (res.ok && res.rolledBack) { await reloadContent(); toast({ title: L(bi('Обновление откатано', 'Оновлення відкочено')), type: 'success' }); }
          else toast({ title: L(bi('Откат не выполнен', 'Відкат не виконано')), message: res.message || res.error || L(bi('Нет активного пакета обновления.', 'Немає активного пакета оновлення.')), type: 'info' });
          await load();
        } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
      });

      // Резервные копии
      const noteInput = host.querySelector('#backup-note');
      noteInput?.addEventListener('input', () => { state.backupNote = noteInput.value; });
      host.querySelector('#btn-backup')?.addEventListener('click', async () => {
        if (state.busy) return;
        state.busy = true; paint();
        try {
          const res = await api.backup.create(state.backupNote.trim());
          state.backupNote = '';
          toast({ title: L(bi('Резервная копия создана', 'Резервну копію створено')), message: res.backup?.fileName || '', type: 'success' });
        } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
        finally { state.busy = false; if (!disposed) await load(); }
      });
      host.querySelector('#btn-export')?.addEventListener('click', async () => {
        if (state.busy) return;
        try {
          const res = await api.backup.exportDialog(state.backupNote.trim());
          if (res.canceled) return;
          state.backupNote = '';
          toast({ title: L(bi('Копия экспортирована', 'Копію експортовано')), message: res.path ? `${res.path} · ${fmtBytes(res.size || 0)}` : '', type: 'success' });
          await load();
        } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
      });
      host.querySelector('#btn-import')?.addEventListener('click', async () => {
        if (state.busy) return;
        const ok = await confirmDialog({ title: L(bi('Импортировать резервную копию?', 'Імпортувати резервну копію?')), message: L(bi('Текущие данные (прогресс, конспекты, настройки) будут заменены содержимым выбранного файла. Перед заменой автоматически создаётся страховая копия текущего состояния.', 'Поточні дані (прогрес, конспекти, налаштування) буде замінено вмістом вибраного файлу. Перед заміною автоматично створюється страхова копія поточного стану.')), confirmText: L(bi('Выбрать файл и импортировать', 'Вибрати файл та імпортувати')), cancelText: t('common.cancel') });
        if (!ok) return;
        state.busy = true; paint();
        try {
          const res = await api.backup.importDialog();
          if (res.canceled) { state.busy = false; paint(); return; }
          await onRestored(res);
        } catch (error) {
          if (error.code !== 'canceled') toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
        } finally { state.busy = false; if (!disposed) await load(); }
      });
      host.querySelectorAll('[data-restore]').forEach((btn) => btn.addEventListener('click', async () => {
        if (state.busy) return;
        const fileName = btn.dataset.restore;
        const ok = await confirmDialog({ title: L(bi('Восстановить данные из копии?', 'Відновити дані з копії?')), message: L(bi(`Текущий прогресс, конспекты, достижения, проекты, маршруты и настройки будут заменены данными из копии ${fileName}. Перед восстановлением автоматически создаётся страховая копия текущего состояния.`, `Поточний прогрес, конспекти, досягнення, проєкти, маршрути й налаштування буде замінено даними з копії ${fileName}. Перед відновленням автоматично створюється страхова копія поточного стану.`)), confirmText: L(bi('Восстановить', 'Відновити')), cancelText: t('common.cancel'), danger: true });
        if (!ok) return;
        state.busy = true; paint();
        try {
          const res = await api.backup.restore(fileName);
          await onRestored(res);
        } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
        finally { state.busy = false; if (!disposed) await load(); }
      }));
      host.querySelectorAll('[data-delete]').forEach((btn) => btn.addEventListener('click', async () => {
        if (state.busy) return;
        const fileName = btn.dataset.delete;
        const ok = await confirmDialog({ title: L(bi('Удалить резервную копию?', 'Видалити резервну копію?')), message: L(bi(`Файл ${fileName} будет удалён с диска без возможности восстановления.`, `Файл ${fileName} буде видалено з диска без можливості відновлення.`)), confirmText: t('common.delete'), cancelText: t('common.cancel'), danger: true });
        if (!ok) return;
        state.busy = true; paint();
        try { await api.backup.remove(fileName); toast({ title: L(bi('Копия удалена', 'Копію видалено')), type: 'success', timeout: 1600 }); } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
        finally { state.busy = false; if (!disposed) await load(); }
      }));

      drawLog();
    }

    async function onRestored(res) {
      // После восстановления перечитываем настройки, контент и прогресс.
      try {
        store.settings = await api.settings.get();
        emit('settings');
        await reloadContent();
        await refreshOverview();
      } catch { /* восстановление уже выполнено */ }
      toast({ title: L(bi('Данные восстановлены', 'Дані відновлено')), message: L(bi(`Восстановлено записей: ${res.restoredRows ?? '—'}. Страховая копия: ${res.safetyBackup || '—'}`, `Відновлено записів: ${res.restoredRows ?? '—'}. Страхова копія: ${res.safetyBackup || '—'}`)), type: 'success', timeout: 6000 });
    }

    function updateResultTitle(res) {
      if (res.ok && res.updated) return L(bi('Обновление установлено', 'Оновлення встановлено'));
      if (res.ok && res.upToDate) return L(bi('Обновления не требуются', 'Оновлення не потрібні'));
      if (res.error === 'no_source') return L(bi('Не указан источник обновлений', 'Не вказано джерело оновлень'));
      if (res.error === 'older_version') return L(bi('В источнике более старая версия', 'У джерелі старіша версія'));
      if (res.error === 'invalid_manifest') return L(bi('Некорректный манифест пакета', 'Некоректний маніфест пакета'));
      return L(bi('Обновление не применено', 'Оновлення не застосовано'));
    }

    function kindLabel(kind) {
      if (kind === 'auto') return L(bi('авто', 'авто'));
      if (kind === 'safety') return L(bi('страховая', 'страхова'));
      if (kind === 'imported') return L(bi('импорт', 'імпорт'));
      return L(bi('вручную', 'вручну'));
    }

    await load(true);
    void ctx;

    return () => { disposed = true; try { unsubProgress(); } catch { /* ignore */ } };
  },
};
