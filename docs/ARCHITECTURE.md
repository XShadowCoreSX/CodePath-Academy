# Архитектура CodePath Academy

## 1. Общая схема

```text
┌──────────────────────────── Electron ────────────────────────────┐
│ Renderer (Chromium)                                              │
│   index.html + CSS + ES-модули (17 страниц, i18n, markdown)      │
│   window.codepath (contextBridge, preload.js)                    │
└───────────────────────────────┬──────────────────────────────────┘
                                │ IPC (ipcRenderer.invoke / ipcMain.handle)
┌───────────────────────────────┴──────────────────────────────────┐
│ Main-процесс (Node.js)                                           │
│   main.js — окно, жизненный цикл, сервисы                        │
│   ipc.js  — валидация аргументов и маршрутизация каналов         │
│   core/   — ContentService, ProgressService, ExecutionService,   │
│             BackupService, ContentUpdater, ToolDetector,         │
│             sandbox-policy                                       │
│   database/ — Database (node:sqlite, DatabaseSync)               │
└───────────┬──────────────────────────┬───────────────────────────┘
            │                          │
   resources/content/*.json     userData (SQLite, backups,
   (встроенный контент,         content-updates, настройки)
    только чтение)
```

- **Renderer** не имеет доступа к Node.js, `require`, файловой системе и сети: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`. Единственный мост — `src/preload/preload.js`, который через `contextBridge.exposeInMainWorld('codepath', …)` предоставляет ограниченный набор методов и разворачивает ответы main-процесса (`{ ok, data }` / `{ ok:false, error }`).
- **Main-процесс** — единственное место, где выполняются файловые операции, SQL, запуск процессов и сетевые запросы (проверка обновлений). Все обработчики IPC возвращают результат через обёртку `handle()` с перехватом исключений; ошибки передаются как `{ code, message }`.
- **Пользовательские данные** хранятся в `app.getPath('userData')` (обычно `%APPDATA%\CodePath Academy`). Переменная `CODEPATH_USER_DATA` переопределяет папку (используется e2e-тестами). В установленной сборке встроенный контент лежит в `process.resourcesPath/content` (`extraResources`), в режиме разработки — в `<app>/content`.
- **Одноэкземплярность:** `app.requestSingleInstanceLock()`; повторный запуск фокусирует существующее окно.
- **Навигация:** hash-маршруты (`#/home`, `#/lessons/:id`, `#/routes/:id`, …), обрабатываемые в `renderer/js/app.js`; внешние ссылки открываются только в системном браузере (`shell.openExternal` для `http(s)`), навигация внутри окна на внешние URL и подключение `<webview>` запрещены.

## 2. Модули main-процесса и ядра

| Модуль | Ответственность |
| --- | --- |
| `src/main/main.js` | Создание окна (1380×900, минимум 1000×660, скрытая строка заголовка с `titleBarOverlay`), инициализация сервисов, ежедневная автокопия, закрытие БД |
| `src/main/ipc.js` | Регистрация всех IPC-каналов, проверка типов аргументов, диалоги экспорта/импорта бэкапов, открытие внешних ссылок и папок |
| `src/database/database.js` | Обёртка `Database` над `node:sqlite` (`DatabaseSync`): `get`, `all`, `run`, `transaction`, `exportData`, `importData`, закрытие; создание схемы |
| `src/core/content-service.js` | Загрузка встроенного контента, проверка целостности (`verifyDirectory`), подключение проверенного оверлея обновлений, выдача уроков/каталога/маршрутов |
| `src/core/progress-service.js` | Настройки, зачисления, прогресс уроков, квизы, практика, закладки, конспекты, время, проекты, достижения, собственные маршруты, обзор и сброс |
| `src/core/execution-service.js` | Очередь запусков, подготовка временной папки, компиляция/запуск в дочернем процессе с таймаутом и лимитом вывода, проверка практики по тестам |
| `src/core/sandbox-policy.js` | Статический анализ опасного кода по средам выполнения (`analyze`, `normalizeRuntime`) |
| `src/core/backup-service.js` | Резервные копии JSON: создание, список, восстановление, удаление, экспорт/импорт, страховая копия, ротация |
| `src/core/content-updater.js` | Проверка и загрузка пакетов обновления контента по URL, валидация манифеста и файлов, SHA-256, активация и откат |
| `src/core/tool-detector.js` | Обнаружение установленных инструментов (`dotnet`, `g++`, `clang++`, `cmake`, `javac`, `java`, `node`, `python`/`py`/`python3`, `godot`), версии, кэш, доступность сред выполнения |
| `src/shared/achievements.js` | Определения достижений и правила их открытия |

### 2.1. ContentService

- При старте определяет активную папку контента: встроенную или `userData/content-updates/packages/<id>` из `state.json`. Оверлей используется только если он прошёл `verifyDirectory` и его `contentVersion` не ниже встроенной; иначе фиксируется `overlayError`, и приложение работает со встроенным контентом.
- `verifyDirectory(dir)` проверяет: наличие и формат `manifest.json` (`schemaVersion: 1`), допустимые имена файлов `^[a-z0-9._-]+\.json$`, наличие каждого файла из манифеста, совпадение размера и SHA-256, `aggregateHash` (SHA-256 строк `path:sha256`, отсортированных по пути). Отсутствующие файлы, недопустимые имена, несовпадения размера/хэша и `aggregateHash` попадают в `mismatches`. Дополнительные файлы в папке не проверяются.
- Наружу отдаёт: `bootstrap()` (каталог, маршруты, проекты, справочник, глоссарий, источники, статус источников, информация о контенте), `getLesson(id)`, `verifyIntegrity()`, `info()` (источник, версия, дата, `files`, `totalBytes`, `aggregateHash`, `updateState`, `overlayError`).
- Файлы контента (9 в манифесте + `manifest.json`): `catalog.json`, `index.json`, `lessons.json`, `routes.json`, `projects.json`, `reference.json`, `glossary.json`, `sources.json`, `source-status.json`. Все девять входят в манифест: сборщик включает каждый `*.json` из `content/`, кроме `manifest.json` (включая `source-status.json`, который перед сборкой обновляет `npm run sources:check`). Если в активном оверлее почему-то нет `source-status.json`, `ContentService` не падает, а подставляет пустой статус «не проверялось».

### 2.2. ProgressService и база данных

Все учебные данные хранятся в SQLite (`userData/data/codepath.sqlite`), таблицы создаются при первом запуске:

`settings`, `enrollments`, `route_state`, `lesson_progress`, `quiz_attempts`, `submissions`, `saved_solutions`, `bookmarks`, `notes`, `project_progress`, `project_steps`, `achievements`, `custom_routes`, `activity_sessions`, `content_meta`.

Ключевые инварианты:

- **Настройки:** `DEFAULT_SETTINGS` + allowlist в `updateSettings(patch)`: `locale` (`ru`/`uk`), `theme` (`dark`/`light`), `editorFontSize` (11–28), `autosave`, `dailyGoalMinutes` (целое 5–480), `reduceMotion`, `showHints`, `editorRuntime` (одна из 6 сред), `contentUpdateUrl`, `toolPaths`. Поле `onboardingComplete` через `updateSettings` не меняется — его выставляет только `setupEnrollments`.
- **Зачисления:** `setupEnrollments({ languages, specializations, engines })` сохраняет выбор и при необходимости автоматически подключает языки выбранной специализации. `setEnrollment(kind, id, included, status)` включает/выключает и ставит `active`/`paused`; `setRouteStatus(routeId, status)` — пауза встроенного маршрута.
- **Прогресс урока:** `lesson_progress` хранит `theory_read`, `practice_passed`, `quiz_passed`, `status` (`notStarted` → `inProgress` → `completed`), время, сложность (`difficult`), сохранённое решение. Статус `completed` выставляется только когда все три шага выполнены. Для общих тем (core) прогресс общий и учитывается в каждом языковом маршруте.
- **Квиз:** `submitQuiz(lessonId, answers)` — порог 60%, возвращает `{ score, total, percent, passed, passPercent, results, progress, newlyUnlocked }`, сохраняет попытку (последние 5 отображаются в уроке).
- **Практика:** `recordSubmission` сохраняет попытку (последние 8 — в уроке), при `passed` выставляет `practice_passed`. В историю попадают проваленные тесты, `compile_error` и `policy_violation`; `runtime_missing` и внутренние ошибки запуска не сохраняются. Ни одна из неуспешных попыток не засчитывает шаг.
- **Время:** `addTime(lessonId, seconds)` — шаг ограничен 300 секундами (клиент присылает периоды по 30 секунд), пишется в `activity_sessions` и суммарное время урока; серия дней и активность за 14 дней вычисляются из истории.
- **Проекты:** `setProjectStep(projectId, stepId, done)`, `setProjectNotes(projectId, notes)`.
- **Свои маршруты:** `createCustomRoute({ title, description, lessonIds })`, `updateCustomRoute(id, patch)`, `deleteCustomRoute(id)`; встроенные маршруты не изменяются, только их статус хранится в `route_state`.
- **Сброс:** `resetProgress()` очищает `route_state`, `lesson_progress`, `quiz_attempts`, `submissions`, `saved_solutions`, `bookmarks`, `notes`, `project_progress`, `project_steps`, `achievements`, `custom_routes`, `activity_sessions` и `lastLessonId`; сохраняет настройки, зачисления (выбранные языки/специализации/движки) и `content_meta`.
- **Достижения:** `getOverview()` возвращает список достижений с признаком открытия; новые открытые достижения возвращаются в `newlyUnlocked` из мутаций урока/квиза/практики/проекта.
- **Обзор (`getOverview()`):** `core{total,completed,percent,lessonIds,seconds}`, `languages[id]`, `specializations[id]`, `engines[id]`, `totals`, `streak`, `daily[14]`, `recent[8]`, `continue{lessonId,scope}|null`, `achievements[]`, `customRoutes[]`, `projects[]`, `routeStates`, `bookmarkIds[]`, `difficultIds[]`, `lessonProgress{}`.

### 2.3. ExecutionService

- **Очередь:** запуски выполняются строго по одному (`enqueue`), чтобы не перегружать машину.
- **Временная папка:** `<os.tmpdir()>/codepath-academy-runs/run-<timestamp>-<random>`; после запуска удаляется (`fs.rmSync` с повторами).
- **Лимиты:** таймаут решения по умолчанию: C# 15 с, C++ 10 с, Java 12 с, JavaScript 10 с, Python 10 с, GDScript 10 с; для свободного запуска пользовательский таймаут зажимается в 1–30 с. Лимит `stdout`/`stderr` — 256 КБ на поток (компиляция — 128 КБ), лимит `stdin` — 64 КБ, максимальная длина кода — 200 000 символов. Таймауты компиляции: C# 120 с, C++ 45 с, Java 45 с.
- **Запуск:** только `spawn` с `shell: false`, без повышения привилегий, в `cwd` временной папки; дочерний процесс завершается при превышении лимита вывода или таймаута (`taskkill /T /F` в Windows).
- **Команды:**

| Среда | Файлы | Компиляция | Запуск |
| --- | --- | --- | --- |
| C# | `Program.cs`, `App.csproj` (TFM `net<major>.0` по версии `dotnet`, минимум `net6.0`) | `dotnet build App.csproj -c Release -o out --nologo -v q /p:UseSharedCompilation=false /p:RestoreIgnoreFailedSources=true` | `dotnet <workdir>/out/App.dll` |
| C++ | `main.cpp` | `g++` или `clang++`: `-std=c++17 -O2 -pthread -o app.exe main.cpp` | `<workdir>/app.exe` |
| Java | `Main.java` | `javac -encoding UTF-8 Main.java` | `java -Dfile.encoding=UTF-8 -Dsun.stdout.encoding=UTF-8 -Dsun.stderr.encoding=UTF-8 -cp <workdir> Main` |
| JavaScript | `solution.js` | — | `node --permission --allow-fs-read=<workdir> --allow-fs-write=<workdir> solution.js` |
| Python | `solution.py` | — | `python -I -X utf8 solution.py` |
| GDScript | `project.godot`, `solution.gd` | — | `godot --headless --path <workdir> --script solution.gd` |

- **Нормализация вывода:** `\r\n`/`\r` → `\n`, удаление хвостовых пробелов в строках и пустых строк в конце. Сравнение с эталоном — точное после нормализации; для тестов практики важны пробелы внутри строк и регистр.
- **Статусы `runFree`:** `ok`, `compile_error`, `runtime_error`, `timeout`, `output_limit`, `policy_violation`, `runtime_missing`, `spawn_error`, `error`.
- **Статусы `runPractice`:** `passed`, `failed`, `compile_error`, `policy_violation`, `runtime_missing`, `error`; возвращаются `results[]` по каждому тесту (ожидалось/получено, статус, stderr, длительность), `policy`, `progress`, `submissionId`.

### 2.4. BackupService

- Папка `userData/backups`, формат `codepath-academy-backup` (JSON с версией приложения, версией контента, датой, примечанием, видом `manual`/`auto`/`safety`/`export` и снимком всех 15 пользовательских таблиц, включая `content_meta`).
- `exportData()`/`importData()` в `Database` переносят только пользовательские таблицы, игнорируя неизвестные столбцы и таблицы; это защищает от подмены схемы.
- `restoreBackup(fileName)` и `importBackup(path)` сначала создают страховую копию текущего состояния, затем восстанавливают данные в транзакции. Имена файлов проверяются регулярным выражением `^backup-.*\.json$` и не могут выходить за пределы папки копий.
- Ротация: хранится не более 12 автоматических и страховых копий (самые новые) и не более 40 копий всего; при превышении общего лимита удаляются самые старые копии (в том числе ручные, если их вытесняют более новые).
- Ежедневная автокопия создаётся при старте, если есть прогресс (записи в `lesson_progress`, `custom_routes` или `project_steps`) и сегодняшней автоматической или ручной копии ещё нет.

### 2.5. ContentUpdater

- Источник (`source`): локальный путь к папке или файлу `manifest.json`/JSON-манифесту, либо `http(s)://` URL манифеста.
- Ограничения: манифест ≤ 5 МБ (в том числе для локального файла), файл ≤ 60 МБ, суммарно ≤ 150 МБ, только имена `^[a-z0-9._-]+\.json$`, без дублей, `schemaVersion: 1`, версия пакета не ниже активной. Обязательны все 9 файлов контента (`REQUIRED_FILES`: 8 основных + `source-status.json`).
- Порядок: чтение манифеста → валидация (`validateManifest`) → загрузка файлов в промежуточную папку `packages/<версия>-<хеш>.staging-*` → проверка размера и SHA-256 каждого файла → `verifyDirectory` → переименование в `packages/<версия>-<хеш>` → активация: `state.json` с `active`, `contentVersion`, `aggregateHash`, `activatedAt`, `source`, `previousVersion` → перезагрузка `ContentService`. При ошибке промежуточная папка удаляется.
- Откат (`rollback()`): отключает загруженное обновление (`state.json` удаляется) и возвращает встроенный контент из `resources/content`; возвращает `{ ok:true, rolledBack:true, info }`. Если активного обновления нет — `{ ok:false, error:'no_update' }`. Ранее загруженные пакеты остаются в `content-updates/packages/` как неактивные; откат к предыдущему загруженному пакету (а не к встроенному контенту) не выполняется.
- Коды ошибок: `no_source`, `not_found`, `invalid_manifest`, `older_version`, `hash_mismatch`, `http_error`, `timeout`, `invalid` (слишком большой манифест или недопустимый ответ), `network`.
- Прогресс передаётся в renderer событием `updater:progress`.

### 2.6. ToolDetector

- Приложение ничего не устанавливает и не изменяет в системе. `detect({ force })` проверяет 9 инструментов (`dotnet`, `g++`, `clang++`, `cmake`, `javac`, `java`, `node`, `python`/`py`/`python3`, `godot`/`godot4`) с учётом `toolPaths` из настроек: для пользовательского пути сначала проверяется его существование, затем кандидаты запускаются с `--version`/`-version` с таймаутом 6 с; полный путь найденного в `PATH` инструмента уточняется через `where.exe`. Результат кэшируется на 20 с.
- Возвращает `{ checkedAt, tools, runtimes }`: список инструментов (найдено, путь, версия, обязательный/альтернативный, ссылка на загрузку, пользовательский путь и попытки запуска) и доступность сред (`available`, `primaryTool`, `requiredTools`, `alternativeTools`, `missing`).
- Для C++ достаточно `g++` или `clang++`; `cmake` — необязательный. Для GDScript нужен `godot` (необязателен для остальных языков).

## 3. IPC-контракт

Каждый канал возвращает `{ ok: true, data }` или `{ ok: false, error: { code, message } }`; preload разворачивает успешный ответ в `data` и бросает `Error` с `code` при ошибке.

| Группа | Каналы |
| --- | --- |
| Приложение | `app:info` |
| Настройки | `settings:get`, `settings:update` |
| Контент | `content:bootstrap`, `content:lesson`, `content:verifyIntegrity` |
| Прогресс | `progress:overview`, `lesson:touch`, `lesson:theory`, `lesson:quiz`, `lesson:bookmark`, `lesson:note`, `lesson:difficult`, `lesson:time`, `lesson:saveSolution`, `progress:reset`, `activity:time` |
| Зачисления | `enroll:setup`, `enroll:set`, `route:setStatus` |
| Маршруты | `routes:create`, `routes:update`, `routes:delete` |
| Проекты | `projects:setStep`, `projects:setNotes` |
| Запуск кода | `editor:run`, `practice:runTests` |
| Инструменты | `tools:detect` |
| Бэкапы | `backup:list`, `backup:create`, `backup:restore`, `backup:delete`, `backup:export`, `backup:import` |
| Обновления | `updater:info`, `updater:check`, `updater:rollback` (+ событие `updater:progress`) |
| Система | `system:openExternal` (только `http`/`https`), `system:setTheme`, `system:showInFolder` |

Формы результатов ключевых мутаций:

- `lesson:touch` → `{ lessonId, scope, progress, bookmark, note, noteUpdatedAt, saved, attempts[5], submissions[8] }`; `progress` в snake_case (`theory_read`, `practice_passed`, `quiz_passed`, `status`).
- `lesson:quiz` → `{ score, total, percent, passed, passPercent: 60, results, progress, newlyUnlocked }`.
- `practice:runTests` → `{ status, lessonId, runtime, total, passed, results[], compile?, policy?, durationMs, progress, newlyUnlocked, submissionId? }`.
- `editor:run` → `{ status, runtime, stdout, stderr, exitCode, durationMs, compile?, policy?, note? }`.
- `backup:list` → `{ backups: [{ fileName, size, modifiedAt, note, kind, createdAt, appVersion, contentVersion, corrupt? }], dir }`.
- `updater:info` → `{ ...content.info(), lastCheck, packages[], canRollback, requiredFiles }`; `updater:check` → `{ ok, updated?, upToDate?, error?, message?, info?, manifestVersion?, previousVersion?, currentVersion? }`; `updater:rollback` → `{ ok:true, rolledBack:true, info }` или `{ ok:false, error:'no_update', message }`.
- `system:showInFolder` принимает только путь внутри папки данных приложения (`userData`); для остальных путей выбрасывает ошибку. `system:openExternal` принимает только `http:`/`https:`.

## 4. Renderer

- `src/renderer/index.html` — оболочка: сайдбар, топбар, область `#view`, модальное окно поиска, экран загрузки.
- `js/app.js` — загрузка `content:bootstrap` и `progress:overview`, разрешение hash-маршрутов, рендер страниц, глобальный поиск (`Ctrl+K` или `Ctrl+F`), таймер активности (каждые 30 с: если окно видимо, не открыт диалог/поиск и была активность пользователя за последние 3 минуты, добавляет 30 с к текущему уроку или к активности приложения), переключение темы/языка, обработка ошибок.
- `js/store.js` — состояние приложения (каталог, контент, обзор прогресса, настройки, текущий маршрут).
- `js/i18n.js` — словарь интерфейса RU/UK (`t(key)`, `bi(ru, uk)`), форматирование дат и чисел.
- `js/ui.js`, `js/markdown.js`, `js/editor.js`, `js/shell.js` — DOM-хелперы и безопасный рендер Markdown (без `innerHTML` из непроверенных данных, с экранированием), подсветка синтаксиса и редактор кода.
- `js/pages/*.js` — 17 страниц, каждая экспортирует `title()` и `render(ctx)`; `offline.js` — офлайн-материалы, бэкапы и обновления; `tools.js` — проверка инструментов; `lesson.js` — урок (теория, примеры, практика, квиз, ошибки, итог, источники, конспект, закладки); `tests.js` — тренажёр вопросов (результаты тренировки не записываются в прогресс; зачёт урока выставляется только на вкладке «Тесты» внутри урока).
- Безопасность renderer: нет inline-обработчиков (`onclick`/`onerror`), нет `eval`/`new Function`; все литеральные ключи перевода проверяются тестом.

## 5. Тестовый контур

- `tests/unit/*.test.js` — модульные тесты на `node --test` (63 теста): `content`, `database`, `progress-service`, `backup-service`, `content-updater`, `execution`, `sandbox-policy`, `i18n`.
- `tests/e2e/smoke.mjs` — запускает собранный/исходный Electron с временной папкой `CODEPATH_USER_DATA`, управляет окном через `playwright-core` (`_electron.launch`) и проходит 19 сценариев (онбординг, 29 адресов разделов/маршрутов, урок, практика, квиз, общие темы, редактор, тренажёр, свои маршруты, проекты, поиск, инструменты, офлайн/бэкапы/обновление, настройки, сброс).
- `scripts/run-all-tests.mjs` — запускает модульные и e2e-тесты, печатает сводку и возвращает ненулевой код при падении.
- `scripts/check-sources.mjs` — реальная HTTP-проверка источников и генерация `SOURCES.md`, `SOURCE_STATUS.md`, `content/source-status.json`.

## 6. Сборка и упаковка

- `electron-builder` (конфигурация в `package.json`): `asar: true`, `files: src/**/*, package.json, build/icon.ico`, `extraResources: content → content`, цель `nsis` x64, `artifactName: CodePath-Academy-Setup-${version}.${ext}`.
- NSIS: интерактивная установка (`oneClick: false`), без прав администратора (`perMachine: false`), выбор папки, ярлыки на рабочем столе и в меню «Пуск», данные при удалении не удаляются.
- Иконка генерируется скриптом `scripts/make-icon.mjs` процедурно (ICO 16–256 px и PNG 256×256).
