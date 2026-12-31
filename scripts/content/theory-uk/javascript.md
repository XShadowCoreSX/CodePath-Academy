=== js-b1 ===
## JavaScript і Node.js
JavaScript — це мова програмування вебу. У браузері вона працює всередині рушія (V8 у Chrome, SpiderMonkey у Firefox, JavaScriptCore у Safari) та має доступ до DOM. **Node.js** — середовище виконання JavaScript поза браузером на рушії V8: сервери, консольні утиліти, збирання проєктів, Electron. У застосунку CodePath Academy програми на JavaScript запускаються через встановлений Node.js.

## Змінні та типи
Сучасний код використовує `const` для значень, що не перепризначаються, і `let` для змінюваних значень. Старий `var` має функціональну область видимості та підняття (hoisting) — уникайте його. Типи: `number` (цілі й дробові разом, включно з `NaN` та `Infinity`), `bigint`, `string`, `boolean`, `undefined`, `null`, `symbol`, `object` (включно з масивами та функціями). Оператор `typeof` повертає тип значення; `typeof null === "object"` — історична особливість.

## Оператори та порівняння
Арифметика: `+`, `-`, `*`, `/`, `%`, `**`. Оператор `+` також склеює рядки, тому `"5" + 2` дає `"52"`. Завжди використовуйте суворе порівняння `===` і `!==`: несуворе `==` виконує заплутані приведення типів (`0 == ""`, `null == undefined`). Логічні оператори `&&`, `||`, `!` і nullish-оператор `??` (значення за замовчуванням лише для `null`/`undefined`) широко застосовуються в сучасному коді.

## Умови, цикли, функції
Умови: `if`, `else`, тернарний `? :`, `switch`. Цикли: `for`, `while`, `do ... while`, `for ... of` для перебору значень, `for ... in` для ключів об’єкта (частіше не рекомендується для масивів). Функції оголошуються через `function`, стрілкові функції `const f = (x) => x * 2;` або методи об’єктів. `console.log` виводить дані в консоль.

=== js-b2 ===
## Функції
Функції оголошуються через `function`, функціональні вирази або стрілкові функції `(a, b) => a + b`. Параметри можуть мати значення за замовчуванням (`function greet(name = "світ")`), а решта аргументів збираються rest-оператором `(...args)`. Функції — це об’єкти першого класу: їх можна передавати як значення. Замикання — функція разом із лексичним середовищем, у якому вона створена: внутрішня функція «пам’ятає» змінні зовнішньої функції навіть після її завершення.

## Масиви
Масив — це упорядкована колекція з індексами від нуля та властивістю `length`. Основні методи: `push`/`pop` (кінець), `shift`/`unshift` (початок, повільніше), `slice` (копія частини), `splice` (зміна), `includes`, `indexOf`, `join`, `reverse`, `sort`. Функціональні методи: `map` (перетворити кожен), `filter` (відібрати), `reduce` (згорнути), `find`, `some`, `every`, `forEach`. Пам’ятайте: `sort()` без компаратора сортує як рядки (`[10, 9].sort()` дає `[10, 9]`), тому передавайте `(a, b) => a - b`.

## Об’єкти та рядки
Об’єкт — це набір пар «ключ — значення»: `const user = { name: "Ada", age: 36 };`, доступ через `user.name` або `user["name"]`. Деструктуризація `const { name, age } = user;` і spread `{ ...user, age: 37 }` спрощують роботу з даними. Рядки незмінні: `length`, `toLowerCase()`, `trim()`, `split()`, `slice()`, `replace()`, `includes()`, `startsWith()`. Для перебору символів використовуйте `for (const ch of text)` — це коректно працює з Unicode.

=== js-i1 ===
## Прототипи та класи
В основі ООП JavaScript лежать **прототипи**: кожен об’єкт має приховане посилання на об’єкт-прототип, звідки беруться властивості під час пошуку. Синтаксис `class` — зручна обгортка над прототипами: `class User { constructor(name) { this.name = name; } greet() { return "Hi, " + this.name; } }`. Методи класу лежать у `User.prototype` і спільні для всіх екземплярів, а поля створюються в конструкторі або як поля класу. Успадкування: `class Admin extends User { constructor(name, level) { super(name); this.level = level; } }`. Для приватних полів використовують `#field` або замикання.

## this і контекст
Значення `this` залежить від способу виклику функції: `obj.method()` — `this` дорівнює `obj`; стрілкова функція бере `this` із зовнішньої області; виклик `const f = obj.method; f();` у строгому режимі дає `this === undefined`. Методи `call`, `apply`, `bind` керують контекстом. В обробниках подій і колбеках використовуйте стрілкові функції або `bind`.

## Модулі
Кожен файл у Node.js (CommonJS) має власну область видимості; експорт задається `module.exports = { ... }`, імпорт — `const { add } = require("./math");`. У браузері і сучасних проєктах застосовують ES-модулі: `export function add() {}` і `import { add } from "./math.js";`. Модулі допомагають уникати глобальних змінних і роблять залежності явними.

## Винятки
Помилки створюють через `throw new Error("message")` чи нащадків `Error` (`TypeError`, `RangeError`, власний `class ValidationError extends Error`). Обробка: `try { ... } catch (error) { ... } finally { ... }`. У `catch` перевіряйте `error instanceof ValidationError`, щоб не ковтати несподівані помилки. `async`-функції повертають відхилені проміси, які ловлять за допомогою `try/catch` навколо `await`.

=== js-i2 ===
## Event loop
JavaScript є однопотоковим: в один момент виконується один фрагмент коду. Асинхронність забезпечує **цикл подій**: синхронний код виконується в стеку викликів, а колбеки таймерів і мережевих операцій потрапляють до черг завдань і виконуються, коли стек порожній. Мікрозавдання (проміси, `queueMicrotask`) мають пріоритет перед макрозавданнями (`setTimeout`, події I/O). Тому `Promise.resolve().then(...)` виконається раніше, ніж `setTimeout(..., 0)`.

## Проміси
**Promise** — об’єкт стану асинхронної операції: `pending`, `fulfilled`, `rejected`. Створення: `new Promise((resolve, reject) => { ... })`. Споживання: `.then(onFulfilled)`, `.catch(onRejected)`, `.finally(...)`. Комбінатори: `Promise.all([...])` чекає всі проміси (або відхиляється при першій помилці), `Promise.allSettled` повертає статуси всіх, `Promise.race` — перший завершений, `Promise.any` — перший успішний. Ніколи не залишайте проміс без обробки помилки.

## async/await
`async`-функція завжди повертає проміс. `await` призупиняє її виконання до завершення проміса, не блокуючи потік. Помилки від відхилених промісів ловлять через `try/catch`:

```js
async function loadUser(id) {
  try {
    const response = await fetch("https://api.example.com/users/" + id);
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } catch (error) {
    console.error("Failed:", error.message);
    throw error;
  }
}
```

## Паралельність і таймери
Послідовні `await` виконують операції по черзі; якщо вони незалежні, запускайте їх паралельно: `const [a, b] = await Promise.all([loadA(), loadB()]);`. `setTimeout` і `setInterval` планують виконання через указаний час, але гарантій точності немає. `AbortController` дає змогу скасовувати `fetch` та інші операції. Для циклів очікування використовуйте `for ... of` з `await`, а не `forEach` (він не чекає асинхронні колбеки).

=== js-a1 ===
## Модулі та npm
Node.js використовує CommonJS (`require`, `module.exports`) і ES-модулі (`import`/`export` при `"type": "module"`). Вбудовані модулі: `fs`, `path`, `http`, `os`, `crypto`, `stream`, `events`, `child_process`. Пакети встановлюються за допомогою npm: `npm init -y`, `npm install express`, `npm install --save-dev nodemon`. Файл `package.json` зберігає залежності та скрипти (`npm run start`, `npm test`), а `package-lock.json` фіксує точні версії. Перед публікацією перевіряйте пакети на вразливості (`npm audit`).

## Файли та шляхи
Модуль `fs` надає синхронні, колбек- та проміс-API: `fs.readFileSync`, `fs.promises.readFile`, `fs.writeFile`, `fs.mkdir`, `fs.readdir`. У серверному коді віддавайте перевагу асинхронним версіям, щоб не блокувати event loop. Модуль `path` будує кросплатформні шляхи: `path.join(__dirname, "data", "file.json")`, `path.resolve`, `path.extname`.

## Потоки та HTTP
**Потоки (Streams)** обробляють дані по частинах й економлять пам’ять: `fs.createReadStream` → `transform` → `fs.createWriteStream`, `pipeline` із `stream/promises` коректно обробляє помилки та закриття. HTTP-сервер створюється через `http.createServer((req, res) => { ... })`; `req.method`, `req.url`, `req.headers` описують запит, а `res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(data));` надсилає відповідь. На практиці зазвичай використовують фреймворки Express, Fastify, NestJS.

## Обробка помилок і безпека
Перевіряйте помилки в кожному колбеку та `try/catch` навколо `await`. Обробляйте `uncaughtException` і `unhandledRejection` як аварійні ситуації з логуванням і коректним завершенням. Не виконуйте код із користувацького вводу, екрануйте HTML, обмежуйте розмір тіла запиту, не зберігайте секрети в коді — використовуйте змінні середовища.

=== js-a2 ===
## Map, Set і WeakMap
`Map` зберігає пари «ключ — значення» з ключами будь-якого типу, порядок вставлення і має методи `set`, `get`, `has`, `delete`, `size`. На відміну від звичайного об’єкта, ключі не приводяться до рядків, а ключ `"__proto__"` не ламає структуру. `Set` зберігає унікальні значення: `new Set(array)` швидко видаляє дублікати, `has`/`add`/`delete` працюють у середньому за `O(1)`. `WeakMap`/`WeakSet` тримають слабкі посилання на об’єкти й не заважають збиранню сміття — зручні для кешів і приватних даних.

## Сучасний синтаксис
Деструктуризація: `const { name, age = 18 } = user;`, `const [first, ...rest] = list;`. Optional chaining `user?.address?.city` і nullish coalescing `value ?? "default"` захищають від `undefined`/`null`. `Object.entries`/`fromEntries`, `Array.from`, `flat`, `flatMap`, `at`, `structuredClone` (глибока копія) і `Array.prototype.toSorted` (сучасних версій Node) спрощують роботу з даними. Модулі ES (`import`/`export`) — стандарт для нових проєктів.

## Тестування
Вбудований модуль `node:test` і `node:assert/strict`: `test("adds numbers", () => { assert.equal(add(2, 2), 4); });`, запуск `node --test`. Популярні Vitest і Jest. Пишіть тести на межі (`0`, порожній масив, від’ємні числа), ізолюйте побічні ефекти.

## Продуктивність і пам’ять
V8 використовує JIT-компіляцію та приховані класи об’єктів, тому:
- зберігайте стабільну форму об’єктів (не додавайте й не видаляйте властивості динамічно в гарячих циклах);
- обирайте відповідні структури: `Set`/`Map` для частого пошуку замість `Array.includes` (`O(n)`);
- уникайте зайвих алокацій у гарячих шляхах, використовуйте `for` замість ланцюжків `map/filter` там, де важлива швидкість;
- профілюйте через `node --prof`, Chrome DevTools (`--inspect`), `process.memoryUsage()` і heap snapshots;
- витоки часто спричинені глобальними кешами, незакритими таймерами/підписками і замиканнями, що утримують великі об’єкти.

=== js-s1 ===
## Процеси Electron
Electron-застосунок складається з **головного процесу (main)**, який керує вікнами та має повний доступ до Node.js і ОС, та **процесів рендерингу (renderer)**, у яких відображається інтерфейс (Chromium). Кожне вікно (`BrowserWindow`) — це окремий renderer. Головний процес створює вікно:

```js
const { app, BrowserWindow } = require("electron");
app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1100, height: 720,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile("index.html");
});
```

## IPC і preload
Renderer не повинен мати прямого доступу до Node.js. Натомість `preload.js` виконується в ізольованому контексті й публікує вузький API через `contextBridge.exposeInMainWorld("api", { ... })`. Обмін іде через **IPC**: `ipcRenderer.invoke("channel", args)` → `ipcMain.handle("channel", handler)` для запитів-відповідей і `webContents.send` → `ipcRenderer.on` для подій. В `invoke`-обробниках перевіряйте аргументи й права, ніколи не передавайте канали цілком і не розкривайте `ipcRenderer` напряму.

## Безпека
Обов’язкові заходи: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, Content Security Policy без `unsafe-eval`, заборона навігації на зовнішні сайти (`will-navigate`), відкриття зовнішніх посилань лише через системний браузер (`shell.openExternal` після перевірки схеми `https:`), валідація всіх IPC-аргументів. Не завантажуйте віддалений контент у вікно з привілеями.

## Збирання та публікація
Для пакування використовують electron-builder або Electron Forge: налаштовують `build` у `package.json`, іконки, NSIS-інсталятор для Windows, DMG для macOS, AppImage/deb для Linux, а також автоматичне оновлення через `electron-updater`. Код рендерера можна писати на чистому JavaScript або збирати React/Vue через Vite.

=== js-s2 ===
## Підключення бота
Бот — це застосунок у Discord Developer Portal із токеном. У Node.js використовують бібліотеку `discord.js` (вона встановлюється через npm). Клієнт створюється з необхідними **intents** (намірами отримувати події): `Guilds`, `GuildMessages`, `MessageContent` (останній є привілейованим і вмикається в порталі). Токен зберігають у змінній середовища `process.env.DISCORD_TOKEN`, а не в коді та не в Git. Підключення: `client.login(process.env.DISCORD_TOKEN)`.

## Події та слеш-команди
Основною подією готовності є `client.once("ready", ...)`. Всі взаємодії приходять подією `interactionCreate`: слеш-команди (`isChatInputCommand()`), кнопки (`isButton()`), меню і модальні вікна. На команду потрібно відповісти протягом 3 секунд: `interaction.reply(...)`, для тривалих операцій — `interaction.deferReply()` і потім `interaction.editReply()`. Команди реєструють через REST API (`Routes.applicationGuildCommands`) або за допомогою `client.application.commands.create`. У кожної команди є `name`, `description` і `options` із типами.

## Структура проєкту
Типова структура: `index.js` — запуск клієнта, `commands/` — модулі команд із `data` і `execute`, `events/` — обробники, `deploy-commands.js` — реєстрація слеш-команд. Завантажуйте модулі команд динамічно з папки. Обробляйте помилки в кожному обробнику, щоб одна команда не валила бота.

## Безпека та хостинг
Не публікуйте токен; у разі витоку негайно перевипустіть його в Developer Portal. Перевіряйте права користувача (`interaction.memberPermissions`) перед виконанням модераційних дій. Обмежуйте частоту відповідей, щоб не впертися в rate limits (discord.js обробляє їх автоматично, але масові розсилки все одно небезпечні). Для хостингу підійдуть VPS, Railway, Fly.io, Replit; процес має автоматично перезапускатися (pm2, systemd, Docker).
