# Формат контента и как его изменять

## 1. Принцип

Учебный контент хранится в двух видах:

1. **Исходники** — `scripts/content/*.mjs` (ES-модули с данными и хелперами). Это единственный источник правды для уроков, каталога, проектов, справочника, глоссария и списка источников.
2. **Собранные файлы** — `content/*.json` и `content/manifest.json`, которые читает приложение. Они генерируются командой:

```powershell
npm run content:build
```

Сборщик `scripts/content/build-content.mjs` проверяет структуру, переводы, ссылки на источники, диапазоны строк в `lineNotes`, считает SHA-256 файлов и `aggregateHash`. Если есть ошибки, сборка завершается с ненулевым кодом и печатает список проблем (файлы при этом уже перезаписаны — поэтому после исправления ошибок обязательно пересоберите контент).

Не редактируйте `content/*.json` вручную: изменения будут потеряны при следующей сборке. `content/source-status.json`, `SOURCES.md`, `SOURCE_STATUS.md` генерируются скриптом `npm run sources:check`.

## 2. Языковая политика

- **Код одинаков для RU и UK:** примеры, стартовый код, решения, строки тестов (`input`/`expected`) не переводятся и не дублируются.
- **Тексты двуязычны:** поля `{ ru, uk }` обязательны для названий, целей, теории, терминов, ошибок, итогов, условий практики, подсказок, объяснений, вопросов и вариантов квиза, заголовков и построчных заметок к примерам, проектов, справочника, глоссария, каталога.
- **Украинский текст не должен совпадать с русским** (кроме кодовых фрагментов, чисел, имён собственных и названий движков) и не должен содержать русских букв `ы э ъ ё` и русских слов из списка проверки `tests/unit/content.test.js` (`RU_WORDS`), например `число`, `свою`, `значение`, `функция`. Используйте украинские соответствия: `значення`, `числове значення`, `ціле значення`, `власну`, `функція` и т. п. Код в обратных кавычках и блоках ``` исключается из проверки.
- **Теория не-core уроков** пишется по-русски в поле `theory`, а украинский перевод — в `scripts/content/theory-uk/<course>.md` блоками:

```text
=== py-b1 ===
## Заголовок
Текст теории с разметкой Markdown...
```

Имя блока совпадает с `id` урока. Файлы `core-01-10.md` и `core-11-20.md` содержат украинский перевод теорий 20 общих тем.

- **Теория общих тем (core)** в исходнике — массив из 5–6 русских абзацев (склеиваются через пустую строку), украинский перевод подключается из `theory-uk/core-*.md`. Допустим и парный формат `[ru, uk]` из двух элементов.

## 3. Вспомогательные функции (`scripts/content/lib.mjs`)

| Функция | Назначение |
| --- | --- |
| `t(ru, uk)` | Двуязычная строка `{ ru, uk }` |
| `tt([ru, uk])` | То же из пары |
| `q(id, question, options, correct, explanation)` | Вопрос квиза; `question` и `explanation` — пары `[ru, uk]`, `options` — массив пар, `correct` — индекс правильного варианта (с 0) |
| `term(name, ru, uk)` | Термин `{ term, definition: { ru, uk } }` |
| `note(line, ru, uk)` / `[line, ru, uk]` | Построчное пояснение |
| `example(id, title, code, notes)` | Пример кода для урока конкретного языка |
| `tests(...rows)` | Тесты практики из строк `[name, input, expected]`; `id` — `t1`, `t2`, … |
| `coreLesson({...})` | Конструктор общего урока (20 тем) |
| `lesson({...})` | Конструктор урока конкретного языка, специализации или движка |

В тестовых строках литеральные последовательности `\n` и `\t` автоматически превращаются в реальные переводы строк и табуляции.

## 4. Урок конкретного языка / движка (`lesson`)

```js
lesson({
  id: 'py-b1', courseId: 'python', language: 'python', level: 'beginner', order: 1, minutes: 55,
  title: ['...', '...'],                    // [ru, uk]
  goal: ['...', '...'],
  theory: `## ...`,                         // RU-строка; UK — в theory-uk/python.md, блок === py-b1 ===
  terms: [['Термин', 'Определение RU', 'Визначення UK'], ...], // минимум 3
  examples: [
    ['ex1', ['Заголовок RU', 'Заголовок UK'], `код`, [
      [2, 'Пояснение RU', 'Пояснення UK'],  // номер строки в коде (с 1)
      // ...
    ]],
  ],
  prompt: ['Условие RU', 'Умова UK'],
  hints: [['Подсказка RU', 'Підказка UK'], ...],   // минимум 1
  explanation: ['Разбор RU', 'Розбір UK'],
  tests: [['Имя теста', 'вход', 'ожидаемый вывод'], ...], // минимум 1, expected непустой
  starter: `...`, solution: `...`,          // если starter не указан — STANDARD_STARTER[language]
  quiz: [ q('q1', [...], [[...], ...], 0, ['...', '...']), ... ], // минимум 3
  mistakes: [['Ошибка RU', 'Помилка UK'], ...], // минимум 2
  summary: ['Итог RU', 'Підсумок UK'],      // RU не короче 40 символов
  sources: ['python-docs', 'python-tutorial', 'peps'], // id из sources.mjs
  tags: ['core-python', 'ai-ml'],           // теги специализаций см. ниже
  runtime: 'python',                        // csharp | cpp | java | javascript | python | gdscript (по умолчанию language)
  engine: null,                             // id движка для уроков движков
})
```

Особенности:

- `courseId` — `csharp`, `cpp`, `java`, `javascript`, `python` или `game-unity`, `game-unreal`, `game-godot`, `game-phaser`, `game-pygame` (список курсов строится в `build-content.mjs`: `CORE_COURSE`, `languageCourses`, `engineCourses`).
- `category` и `courseKind` подставляются сборщиком из курса. Название курса движка берётся из `ENGINE_COURSE_TITLES` (двуязычное), а не из имени движка.
- `language` определяет язык уроков для языкового маршрута; у уроков движений `language` — язык движка (`csharp`, `cpp`, `gdscript`, `javascript`, `python`), а `syntax`/`runtime` могут отличаться (например, `godot-1`: `language: 'gdscript'`, `runtime: 'gdscript'`).
- `lineNotes` должны ссылаться на **реальные содержательные строки кода**: номер строки в пределах кода, без дублей, строка не пустая и не состоит только из скобки/фигурной скобки; пояснение должно объяснять именно эту строку.

## 5. Общий урок (`coreLesson`)

```js
coreLesson({
  id: 'core-05', order: 5, minutes: 45,
  title: ['...', '...'], goal: ['...', '...'],
  theory: [`абзац 1`, `абзац 2`, ...],      // 5–6 русских абзацев; UK — в theory-uk/core-*.md
  terms: [['Имя', 'RU', 'UK'], ...],
  prompt: ['...', '...'],
  hints: [['...', '...'], ...],
  explanation: ['...', '...'],
  tests: [['Имя', 'вход', 'ожидаемый вывод'], ...],
  quiz: [ ... ],
  mistakes: [['...', '...'], ...],
  summary: ['...', '...'],
  sources: ['...'],
  variants: {
    python: {
      note: ['Заметка RU', 'Нотатка UK'],   // чем отличается тема в этом языке
      solution: `...`,
      starter: `...`,                       // необязательно
      examples: [ ['ex1', ['Заголовок RU', 'Заголовок UK'], `код`, [[2, 'RU', 'UK'], ...]], ... ],
    },
    csharp: { ... }, cpp: { ... }, java: { ... }, javascript: { ... },
  },
})
```

- Нужны все 5 вариантов (`csharp`, `cpp`, `java`, `javascript`, `python`).
- `practice` (условие, тесты, подсказки, объяснение) — общая для всех языков.
- Заголовок примера автоматически дополняется подписью «— Пример на <Язык>» / «— Приклад на <Мова>».
- Прогресс по общему уроку один; в интерфейсе можно переключать язык примеров и язык выполнения практики.

## 6. Каталог, специализации, маршруты

`scripts/content/catalog.mjs`:

- `LANGUAGES` — 5 языков: `id`, `name`, `icon`, `color`, `accent`, `runtime`, `extension`, `title`, `tagline`, `description`, `specializationIds`, `projectIds`.
- `SPECIALIZATIONS` — 10 специализаций: `id`, `group`, `icon`, `color`, `title`, `description`, `languages`, `engineIds`, `courses`.
- `GAME_ENGINES` — 5 движков: `id`, `name`, `icon`, `color`, `languages`, `modes`, `courseId`, `language`, `title`, `tagline`, `description`, `docsUrl`, `apiUrl`, `learnUrl`, `installNote`.

Правила согласованности (проверяются тестами):

- `language.specializationIds` должен совпадать со списком специализаций, в которых указан этот язык.
- Урок попадает в маршрут специализации, если у него есть тег `spec.id` (кроме core-уроков) или он относится к движковому курсу из `spec.courses`.
- Язык урока, тегированного специализацией, должен входить в `spec.languages`.
- У каждой специализации должно быть не менее 2 уроков; у каждого языка — не менее 7 собственных уроков.
- Уроки движковых курсов автоматически входят в маршрут своей специализации (если курс указан в `courses`) и в языковой маршрут, если тег специализации входит в `specializationIds` языка (через `engineSpecLessonsForLang`).

Текущие теги специализаций: `game-development-2d`, `game-development-3d`, `desktop-development`, `web-development`, `backend-development`, `mobile-development`, `game-engine-development`, `ai-ml`, `automation`, `discord-bots`.

## 7. Проекты, справочник, глоссарий, источники

- `scripts/content/extras.mjs` — `PROJECTS` (14), `REFERENCE` (7 листов), `GLOSSARY` (39 терминов). У проекта: `id`, `title`, `description`, `languageIds`, `specializationIds`, `level`, `engine?`, `steps[{ id, title, description? }]`, `acceptance`; шаги и тексты двуязычны.
- `scripts/content/sources.mjs` — 59 источников: `id`, `title` (`{ ru, uk }`), `url`, `languages`/`tags`, `category`, `kind`, `license`, `priority` и др. Ссылки на источники в уроках указываются по `id`; неизвестный `id` — ошибка сборки.
- После изменения `sources.mjs` пересоберите контент и выполните `npm run sources:check` — скрипт реально проверит URL и перегенерирует отчёт. Не выдумывайте версии и лицензии: для онлайн-документации указывается «актуальная онлайн-версия (rolling)», лицензия — по данным сайта.

## 8. Собранные файлы (`content/`)

| Файл | Содержимое |
| --- | --- |
| `manifest.json` | `schemaVersion: 1`, `contentVersion`, `builtAt`, `aggregateHash`, `files[{ path, size, sha256 }]` |
| `catalog.json` | `languages`, `specializations`, `gameEngines`, `courses`, `routes`, `specLessonIds`, `counts`, `contentVersion`, `builtAt` |
| `index.json` | Облегчённый индекс уроков для поиска и списков: `id`, `courseId`, `courseKind`, `shared`, `language`, `syntax`, `runtime`, `engine`, `level`, `order`, `minutes`, `tags`, `title`, `goal`, `category`, `sources`, `searchText` |
| `lessons.json` | `{ schemaVersion, contentVersion, builtAt, lessons[] }` — полные уроки |
| `routes.json` | `{ routes[] }` — 16 маршрутов: `id`, `kind` (`core`/`language`/`specialization`), `lessonIds`, `courseIds`, `lessonIds` и др. |
| `projects.json` | `{ projects[] }` |
| `reference.json` | `{ sheets[] }` |
| `glossary.json` | `{ terms[] }` |
| `sources.json` | `{ sources[] }` |
| `source-status.json` | Результат последней проверки источников (создаётся `npm run sources:check`; включается в манифест) |

Манифест включает все 9 перечисленных JSON-файлов: сборщик берёт каждый `*.json` в `content/`, кроме `manifest.json`. При изменении версии контента увеличьте `CONTENT_VERSION` в `build-content.mjs` и пересоберите манифест; упаковка обновления для `ContentUpdater` — это папка с 10 файлами (9 JSON + `manifest.json`). Все 9 файлов обязательны (`REQUIRED_FILES` в `content-updater.js`): без любого из них, включая `source-status.json`, пакет обновления отклоняется ещё на этапе проверки манифеста. После `npm run sources:check` всегда выполняйте `npm run content:build`, чтобы манифест содержал актуальный SHA-256 обновлённого `source-status.json`.

## 9. Как добавить или изменить урок

1. Отредактируйте соответствующий файл `scripts/content/*.mjs` (или добавьте урок в массив и подключите его в `build-content.mjs`).
2. Для не-core урока добавьте/обновите украинскую теорию в `scripts/content/theory-uk/<course>.md` (блок `=== <id> ===`); для core — в `core-01-10.md` или `core-11-20.md`.
3. Проверьте, что все тексты двуязычны, украинские не содержат русских слов из списка проверки, `lineNotes` указывают на реальные строки кода, тесты имеют непустой `expected`, а источники существуют в `sources.mjs`.
4. Выполните `npm run content:build`.
5. Выполните `npm test` (тесты контента и остальные модульные) и при необходимости `npm run test:e2e`.
6. Если менялись источники — `npm run sources:check`.

## 10. Версии и целостность

- `contentVersion` текущего контента — `1.0.0`, `schemaVersion` — `1`.
- Приложение при старте и по кнопке «Проверить целостность» сверяет размер и SHA-256 каждого файла манифеста и `aggregateHash`. Повреждённый встроенный контент приводит к ошибке запуска с понятным сообщением (пересоберите контент командой `npm run content:build`).
- Повреждённый или устаревший пакет обновления не активируется; используется встроенный контент.
