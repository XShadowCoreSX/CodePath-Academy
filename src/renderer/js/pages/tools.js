// Проверка инструментов: определение установленных сред выполнения
// (Node.js, Python 3, .NET SDK, GCC/Clang, JDK, Godot), версий, путей и
// инструкций по установке. Приложение ничего не устанавливает автоматически.

import { esc, icon, bi, toast, progressBar, emptyState, debounce } from '../ui.js';
import { api, store, L, t, saveSettings, refreshTools, langLabel, fmtDate } from '../store.js';

const RUNTIME_ORDER = ['javascript', 'python', 'csharp', 'cpp', 'java', 'gdscript'];

const RUNTIME_INFO = {
  javascript: {
    title: bi('JavaScript (Node.js)', 'JavaScript (Node.js)'),
    tools: ['node', 'nodejs'], url: 'https://nodejs.org/en/download',
    steps: {
      ru: ['Скачайте LTS-версию Node.js с nodejs.org (установщик Windows .msi).', 'Запустите установщик и оставьте включённым добавление в PATH.', 'Перезапустите CodePath Academy и нажмите «Проверить снова».', 'Проверка: откройте терминал и выполните node --version.'],
      uk: ['Завантажте LTS-версію Node.js із nodejs.org (інсталятор Windows .msi).', 'Запустіть інсталятор і залиште ввімкненим додавання до PATH.', 'Перезапустіть CodePath Academy і натисніть «Перевірити знову».', 'Перевірка: відкрийте термінал і виконайте node --version.'],
    },
  },
  python: {
    title: bi('Python 3', 'Python 3'),
    tools: ['python', 'python3', 'py'], url: 'https://www.python.org/downloads/',
    steps: {
      ru: ['Скачайте Python 3.10+ с python.org (установщик для Windows).', 'В установщике обязательно отметьте «Add python.exe to PATH».', 'Завершите установку и нажмите «Проверить снова».', 'Проверка: в терминале выполните python --version.'],
      uk: ['Завантажте Python 3.10+ із python.org (інсталятор для Windows).', 'В інсталяторі обов’язково позначте «Add python.exe to PATH».', 'Завершіть установлення й натисніть «Перевірити знову».', 'Перевірка: у терміналі виконайте python --version.'],
    },
  },
  csharp: {
    title: bi('C# (.NET SDK)', 'C# (.NET SDK)'),
    tools: ['dotnet'], url: 'https://dotnet.microsoft.com/download',
    steps: {
      ru: ['Скачайте .NET SDK (не только Runtime) с dotnet.microsoft.com/download.', 'Запустите установщик; SDK добавится в PATH автоматически.', 'Нажмите «Проверить снова». Приложение само определит целевую версию netN.0.', 'Проверка: в терминале выполните dotnet --version (нужно 8.0 или новее).'],
      uk: ['Завантажте .NET SDK (не лише Runtime) із dotnet.microsoft.com/download.', 'Запустіть інсталятор; SDK додасться до PATH автоматично.', 'Натисніть «Перевірити знову». Застосунок сам визначить цільову версію netN.0.', 'Перевірка: у терміналі виконайте dotnet --version (потрібно 8.0 або новіше).'],
    },
  },
  cpp: {
    title: bi('C++ (GCC / Clang)', 'C++ (GCC / Clang)'),
    tools: ['g++', 'gpp', 'clang++', 'clangpp'], url: 'https://www.msys2.org/',
    steps: {
      ru: ['Установите MSYS2 с msys2.org (или MinGW-w64 / LLVM с clang++).', 'В терминале MSYS2 выполните: pacman -S mingw-w64-ucrt-x86_64-gcc', 'Добавьте папку bin (например, C:\\msys64\\ucrt64\\bin) в переменную PATH.', 'Перезапустите приложение, нажмите «Проверить снова»; при необходимости укажите путь к g++.exe вручную.', 'Проверка: g++ --version. CMake для учебных заданий необязателен.'],
      uk: ['Установіть MSYS2 із msys2.org (або MinGW-w64 / LLVM із clang++).', 'У терміналі MSYS2 виконайте: pacman -S mingw-w64-ucrt-x86_64-gcc', 'Додайте теку bin (наприклад, C:\\msys64\\ucrt64\\bin) до змінної PATH.', 'Перезапустіть застосунок, натисніть «Перевірити знову»; за потреби вкажіть шлях до g++.exe вручну.', 'Перевірка: g++ --version. CMake для навчальних завдань необов’язковий.'],
    },
  },
  java: {
    title: bi('Java (JDK)', 'Java (JDK)'),
    tools: ['javac', 'java'], url: 'https://dev.java/download/',
    steps: {
      ru: ['Скачайте JDK 17 или новее (например, Eclipse Temurin) с dev.java/download или adoptium.net.', 'Запустите установщик; папка bin JDK (javac.exe, java.exe) должна быть в PATH.', 'Нажмите «Проверить снова». Нужны оба инструмента: javac и java.', 'Проверка: javac -version и java -version.'],
      uk: ['Завантажте JDK 17 або новіше (наприклад, Eclipse Temurin) із dev.java/download або adoptium.net.', 'Запустіть інсталятор; тека bin JDK (javac.exe, java.exe) має бути в PATH.', 'Натисніть «Перевірити знову». Потрібні обидва інструменти: javac і java.', 'Перевірка: javac -version і java -version.'],
    },
  },
  gdscript: {
    title: bi('GDScript (Godot 4)', 'GDScript (Godot 4)'),
    tools: ['godot'], url: 'https://godotengine.org/download/windows/',
    steps: {
      ru: ['Скачайте Godot 4.x (стандартная сборка) с godotengine.org и распакуйте архив.', 'Переименуйте исполняемый файл в godot.exe (или добавьте папку в PATH).', 'Нажмите «Проверить снова» или укажите полный путь к godot.exe вручную.', 'Практика GDScript запускается в headless-режиме: godot --headless --script. Уроки без Godot доступны для чтения и тестов, но не для автопроверки.'],
      uk: ['Завантажте Godot 4.x (стандартну збірку) із godotengine.org і розпакуйте архів.', 'Перейменуйте виконуваний файл у godot.exe (або додайте теку до PATH).', 'Натисніть «Перевірити знову» або вкажіть повний шлях до godot.exe вручну.', 'Практика GDScript запускається в headless-режимі: godot --headless --script. Уроки без Godot доступні для читання й тестів, але не для автоперевірки.'],
    },
  },
};

const CUSTOM_LABEL = {
  dotnet: '.NET SDK', gpp: 'g++ (GCC)', clangpp: 'clang++', cmake: 'CMake', javac: 'javac', java: 'java', node: 'Node.js', python: 'Python 3', godot: 'Godot 4',
};

function installSteps(runtime) {
  const info = RUNTIME_INFO[runtime];
  if (!info) return '';
  return `<ol class="install-steps">${(store.locale === 'uk' ? info.steps.uk : info.steps.ru).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;
}

export default {
  title() { return L(bi('Инструменты', 'Інструменти')); },
  subtitle() { return L(bi('Проверка сред выполнения и инструкции по установке', 'Перевірка середовищ виконання та інструкції зі встановлення')); },

  async render(root, ctx) {
    let disposed = false;
    let openInstructions = null;
    const customPaths = { ...(store.settings.toolPaths || {}) };

    root.innerHTML = `<div class="page tools-page" id="tools-root"></div>`;
    const host = root.querySelector('#tools-root');

    function paintLoading(first = false) {
      if (disposed) return;
      if (first) host.innerHTML = `<div class="card soft row gap-10"><span class="spinner"></span><span class="small muted">${esc(L(bi('Проверяем установленные инструменты…', 'Перевіряємо встановлені інструменти…')))}</span></div>`;
    }

    function paint() {
      if (disposed) return;
      const data = store.tools;
      if (!data) { paintLoading(true); return; }
      const runtimes = data.runtimes || {};
      const tools = data.tools || [];
      const toolById = Object.fromEntries(tools.map((x) => [x.id, x]));

      const runtimeCard = (rt) => {
        const info = runtimes[rt] || { available: false, primaryTool: null, requiredTools: [], alternativeTools: [], missing: [] };
        const meta = RUNTIME_INFO[rt];
        const lessonsUsing = store.index.filter((l) => (l.courseKind === 'core' ? rt !== 'gdscript' : l.runtime === rt)).length;
        const open = openInstructions === rt;
        return `<div class="card runtime-card ${info.available ? 'ok' : 'missing'}">
          <div class="row between top gap-12">
            <div class="row top gap-10 grow" style="min-width:0">
              <span class="runtime-ic ${info.available ? 'good' : 'warn'}">${icon(info.available ? 'check' : 'alert', 18)}</span>
              <div class="grow" style="min-width:0">
                <div class="bold">${esc(L(meta ? meta.title : bi(rt, rt)))}</div>
                <div class="tiny muted mt-2">${esc(L(bi(`Уроков и заданий: ${lessonsUsing}`, `Уроків і завдань: ${lessonsUsing}`)))}</div>
              </div>
            </div>
            <span class="chip ${info.available ? 'good' : 'warn'}">${esc(info.available ? L(bi('готово', 'готово')) : L(bi('не найдено', 'не знайдено')))}</span>
          </div>
          <div class="mt-12">
            ${info.available
    ? `<div class="small"><span class="muted">${esc(L(bi('Основной инструмент:', 'Основний інструмент:')))}</span> <b>${esc(toolById[info.primaryTool]?.name || info.primaryTool || '—')}</b>${toolById[info.primaryTool]?.version ? ` <span class="mono tiny faint">${esc(toolById[info.primaryTool].version)}</span>` : ''}</div>
              <div class="tiny faint mt-4 mono selectable" style="word-break:break-all">${esc(toolById[info.primaryTool]?.path || '')}</div>`
    : `<div class="small"><span class="muted">${esc(L(bi('Не найдены:', 'Не знайдено:')))}</span> <b>${esc((info.missing || []).map((id) => CUSTOM_LABEL[id] || id).join(', ') || '—')}</b></div>
              <div class="tiny faint mt-4">${esc(L(bi('Установите инструмент вручную или укажите путь к нему ниже. Приложение не устанавливает программы автоматически.', 'Установіть інструмент вручну або вкажіть шлях до нього нижче. Застосунок не встановлює програми автоматично.')))}</div>`}
          </div>
          <div class="row wrap gap-8 mt-12">
            <button type="button" class="btn sm ${open ? '' : 'ghost'}" data-instr="${rt}">${icon('book', 14)}${esc(open ? L(bi('Скрыть инструкцию', 'Сховати інструкцію')) : L(bi('Как установить', 'Як встановити')))}</button>
            ${meta?.url ? `<button type="button" class="btn sm ghost" data-ext="${esc(meta.url)}">${icon('external', 14)}${esc(L(bi('Страница загрузки', 'Сторінка завантаження')))}</button>` : ''}
          </div>
          ${open ? `<div class="runtime-instr mt-12"><div class="tiny bold mb-6">${esc(L(bi('Инструкция для Windows', 'Інструкція для Windows')))}</div>${installSteps(rt)}<div class="tiny faint mt-6">${esc(L(bi('После установки нажмите «Проверить снова». Если программа установлена в нестандартную папку, укажите полный путь к exe-файлу в разделе ниже.', 'Після встановлення натисніть «Перевірити знову». Якщо програму встановлено в нестандартну теку, вкажіть повний шлях до exe-файлу в розділі нижче.')))}</div></div>` : ''}
        </div>`;
      };

      const readyCount = RUNTIME_ORDER.filter((rt) => runtimes[rt]?.available).length;
      const toolRow = (tool) => {
        const custom = customPaths[tool.id] || '';
        const found = tool.found;
        return `<div class="tool-row ${found ? 'ok' : 'missing'}">
          <div class="row between top wrap gap-10">
            <div class="row top gap-10 grow" style="min-width:220px">
              <span class="runtime-ic sm ${found ? 'good' : 'warn'}">${icon(found ? 'check' : 'x', 15)}</span>
              <div class="grow" style="min-width:0">
                <div class="row wrap gap-8 align-center"><b>${esc(tool.name)}</b><span class="chip ${found ? 'good' : 'warn'}">${esc(found ? L(bi('найдено', 'знайдено')) : L(bi('не найдено', 'не знайдено')))}</span>${tool.required ? `<span class="chip outline">${esc(L(bi('обязателен', 'обов’язковий')))}</span>` : `<span class="chip outline">${esc(L(bi('опционально', 'опціонально')))}</span>`}</div>
                ${found ? `<div class="small muted mt-4">${esc(tool.version || '')}</div><div class="tiny faint mono selectable mt-2" style="word-break:break-all">${esc(tool.path || '')}</div>` : `<div class="tiny faint mt-4">${esc(L(bi(`Искали команду: ${tool.command || tool.id}${tool.alternative ? ` (альтернатива: ${CUSTOM_LABEL[tool.alternative] || tool.alternative})` : ''}`, `Шукали команду: ${tool.command || tool.id}${tool.alternative ? ` (альтернатива: ${CUSTOM_LABEL[tool.alternative] || tool.alternative})` : ''}`)))}</div>`}
                <div class="tiny faint mt-2">${esc(L(bi('Для языка:', 'Для мови:')))} ${esc(langLabel(tool.runtime))}${tool.customPath ? ` · ${esc(L(bi('используется указанный путь', 'використовується вказаний шлях')))}` : ''}</div>
              </div>
            </div>
            ${tool.downloadUrl ? `<button type="button" class="btn sm ghost" data-ext="${esc(tool.downloadUrl)}">${icon('external', 14)}${esc(L(bi('Скачать', 'Завантажити')))}</button>` : ''}
          </div>
          <div class="tool-path-row mt-10">
            <input class="input sm mono" type="text" data-path-for="${esc(tool.id)}" value="${esc(custom)}" placeholder="${esc(L(bi(`Полный путь к файлу, например C:\\Program Files\\...\\${tool.command || tool.id}.exe`, `Повний шлях до файлу, наприклад C:\\Program Files\\...\\${tool.command || tool.id}.exe`)))}" spellcheck="false" autocomplete="off">
            <button type="button" class="btn sm" data-save-path="${esc(tool.id)}">${icon('save', 14)}${esc(L(bi('Указать путь', 'Вказати шлях')))}</button>
            ${custom ? `<button type="button" class="btn sm ghost" data-clear-path="${esc(tool.id)}" title="${esc(L(bi('Сбросить путь', 'Скинути шлях')))}">${icon('x', 14)}</button>` : ''}
          </div>
        </div>`;
      };

      host.innerHTML = `
        <div class="page-head">
          <div><h2>${esc(L(bi('Проверка инструментов', 'Перевірка інструментів')))}</h2>
          <p>${esc(L(bi('Для запуска и автопроверки кода нужны установленные среды выполнения: Node.js для JavaScript, Python 3 для Python, .NET SDK для C#, GCC или Clang для C++, JDK для Java и Godot 4 для GDScript. CodePath Academy не устанавливает их автоматически — она определяет, что уже установлено, показывает версии и даёт инструкции. Общие темы (core) можно решать на любом доступном языке.', 'Для запуску й автоперевірки коду потрібні встановлені середовища виконання: Node.js для JavaScript, Python 3 для Python, .NET SDK для C#, GCC або Clang для C++, JDK для Java й Godot 4 для GDScript. CodePath Academy не встановлює їх автоматично — вона визначає, що вже встановлено, показує версії й дає інструкції. Спільні теми (core) можна розв’язувати будь-якою доступною мовою.')))}</p></div>
          <div class="row wrap gap-8">
            <button type="button" class="btn primary" id="tools-redetect" ${store.toolsLoading ? 'disabled' : ''}>${store.toolsLoading ? `<span class="spinner" style="width:14px;height:14px;border-width:2px"></span>` : icon('refresh', 15)}${esc(L(bi('Проверить снова', 'Перевірити знову')))}</button>
          </div>
        </div>

        <div class="grid grid-3 mb-16">
          <div class="card stat-mini"><span class="stat-mini-ic ${readyCount === RUNTIME_ORDER.length ? 'good' : 'warn'}">${icon('tools', 20)}</span><div><div class="stat-mini-val">${readyCount} / ${RUNTIME_ORDER.length}</div><div class="stat-mini-label">${esc(L(bi('сред выполнения готово', 'середовищ виконання готово')))}</div></div></div>
          <div class="card stat-mini"><span class="stat-mini-ic accent">${icon('check', 20)}</span><div><div class="stat-mini-val">${tools.filter((x) => x.found).length} / ${tools.length}</div><div class="stat-mini-label">${esc(L(bi('инструментов найдено', 'інструментів знайдено')))}</div></div></div>
          <div class="card stat-mini"><span class="stat-mini-ic info">${icon('clock', 20)}</span><div><div class="stat-mini-val" style="font-size:16px">${data.checkedAt ? esc(new Date(data.checkedAt).toLocaleString(store.locale === 'uk' ? 'uk-UA' : 'ru-RU')) : '—'}</div><div class="stat-mini-label">${esc(L(bi('последняя проверка', 'остання перевірка')))}</div></div></div>
        </div>

        ${readyCount === 0 ? `<div class="alert warn mb-16">${icon('info', 18)}<div>${esc(L(bi('Ни одна среда выполнения пока не найдена. Уроки, теория, тесты и проекты работают полностью офлайн и без инструментов, но для практики с автопроверкой установите хотя бы один инструмент (например, Python 3 или Node.js) по инструкции ниже.', 'Жодне середовище виконання поки не знайдено. Уроки, теорія, тести й проєкти працюють повністю офлайн і без інструментів, але для практики з автоперевіркою встановіть хоча б один інструмент (наприклад, Python 3 або Node.js) за інструкцією нижче.')))}</div></div>` : ''}

        <div class="section-title">${icon('play', 18)}${esc(L(bi('Среды выполнения', 'Середовища виконання')))}</div>
        <div class="grid grid-auto mb-20" id="runtime-cards">${RUNTIME_ORDER.map(runtimeCard).join('')}</div>

        <div class="section-title">${icon('tools', 18)}${esc(L(bi('Установленные инструменты и пути', 'Встановлені інструменти та шляхи')))}<span class="chip" style="margin-left:4px">${tools.length}</span></div>
        <div class="card flush mb-16" id="tool-rows">${tools.map(toolRow).join('')}</div>

        <div class="card soft">
          <div class="card-title">${icon('shield', 18)}${esc(L(bi('Как запускается учебный код', 'Як запускається навчальний код')))}</div>
          <div class="grid grid-2 small muted">
            <ul class="plain-list">
              <li>${esc(L(bi('JavaScript (Node.js): node с ограничением доступа к файловой системе только временной папкой задания (--permission).', 'JavaScript (Node.js): node з обмеженням доступу до файлової системи лише тимчасовою текою завдання (--permission).')))}</li>
              <li>${esc(L(bi('Python 3: python -I -X utf8 (изолированный режим без пользовательских site-packages и переменных окружения Python; вывод в UTF-8).', 'Python 3: python -I -X utf8 (ізольований режим без користувацьких site-packages і змінних середовища Python; вивід у UTF-8).')))}</li>
              <li>${esc(L(bi('C#: dotnet build (Release) и запуск собранной сборки через dotnet out/App.dll.', 'C#: dotnet build (Release) і запуск зібраної збірки через dotnet out/App.dll.')))}</li>
            </ul>
            <ul class="plain-list">
              <li>${esc(L(bi('C++: g++ -std=c++17 -O2 -pthread (или clang++), затем запуск исполняемого файла.', 'C++: g++ -std=c++17 -O2 -pthread (або clang++), потім запуск виконуваного файлу.')))}</li>
              <li>${esc(L(bi('Java: javac -encoding UTF-8 Main.java, затем java -cp <папка> Main.', 'Java: javac -encoding UTF-8 Main.java, потім java -cp <тека> Main.')))}</li>
              <li>${esc(L(bi('GDScript: godot --headless --path <папка> --script solution.gd.', 'GDScript: godot --headless --path <тека> --script solution.gd.')))}</li>
            </ul>
          </div>
          <div class="tiny faint mt-8">${esc(L(bi('Каждый запуск: отдельный процесс без повышенных привилегий, временная папка, таймаут, лимит вывода 256 КБ, статическая проверка опасных операций до запуска. Ограничения и их пределы описаны в docs/SECURITY.md.', 'Кожен запуск: окремий процес без підвищених привілеїв, тимчасова тека, тайм-аут, ліміт виводу 256 КБ, статична перевірка небезпечних операцій до запуску. Обмеження та їхні межі описані в docs/SECURITY.md.')))}</div>
        </div>`;

      // Обработчики
      host.querySelector('#tools-redetect')?.addEventListener('click', async () => {
        try { await refreshTools(true); if (!disposed) paint(); } catch (error) { toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' }); }
      });
      host.querySelectorAll('[data-instr]').forEach((btn) => btn.addEventListener('click', () => { openInstructions = openInstructions === btn.dataset.instr ? null : btn.dataset.instr; paint(); }));
      host.querySelectorAll('[data-ext]').forEach((btn) => btn.addEventListener('click', () => { api.system.openExternal(btn.dataset.ext).catch((error) => toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' })); }));
      host.querySelectorAll('[data-save-path]').forEach((btn) => btn.addEventListener('click', async () => {
        const id = btn.dataset.savePath;
        const input = host.querySelector(`[data-path-for="${id}"]`);
        const value = input.value.trim();
        const next = { ...(store.settings.toolPaths || {}) };
        if (value) next[id] = value; else delete next[id];
        await applyToolPaths(next, L(bi(`Путь для ${CUSTOM_LABEL[id] || id} сохранён`, `Шлях для ${CUSTOM_LABEL[id] || id} збережено`))); 
      }));
      host.querySelectorAll('[data-clear-path]').forEach((btn) => btn.addEventListener('click', async () => {
        const id = btn.dataset.clearPath;
        const next = { ...(store.settings.toolPaths || {}) };
        delete next[id];
        customPaths[id] = '';
        await applyToolPaths(next, L(bi(`Путь для ${CUSTOM_LABEL[id] || id} сброшен`, `Шлях для ${CUSTOM_LABEL[id] || id} скинуто`)));
      }));
      host.querySelectorAll('[data-path-for]').forEach((input) => input.addEventListener('input', () => { customPaths[input.dataset.pathFor] = input.value; }));
    }

    async function applyToolPaths(toolPaths, message) {
      try {
        await saveSettings({ toolPaths });
        for (const k of Object.keys(customPaths)) delete customPaths[k];
        Object.assign(customPaths, toolPaths);
        await refreshTools(true);
        if (disposed) return;
        toast({ title: message, type: 'success', timeout: 2000 });
        paint();
      } catch (error) {
        toast({ title: t('toast.error'), message: error.message || String(error), type: 'error' });
      }
    }

    paint();
    try {
      await refreshTools(false);
      if (!disposed) paint();
    } catch (error) {
      if (!disposed) {
        host.innerHTML = `<div class="card">${emptyState('alert', t('common.error'), error.message || String(error))}<div class="center"><button type="button" class="btn primary" id="tools-retry">${esc(t('common.retry'))}</button></div></div>`;
        host.querySelector('#tools-retry')?.addEventListener('click', () => { paintLoading(true); refreshTools(true).then(() => paint()).catch(() => {}); });
      }
    }
    void ctx; void progressBar; void fmtDate; void debounce;

    return () => { disposed = true; };
  },
};
