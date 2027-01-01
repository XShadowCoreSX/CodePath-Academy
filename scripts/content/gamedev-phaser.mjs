import { lesson, q } from './lib.mjs';

// Phaser: два урока по 2D-играм в браузере. Примеры — настоящий Phaser 3,
// практика — исполняемая симуляция физики/коллизий на Node.js.

export const GAMEDEV_PHASER = [
  lesson({
    id: 'phaser-1', courseId: 'game-phaser', language: 'javascript', runtime: 'javascript', syntax: 'javascript', engine: 'phaser', level: 'specialization', order: 1, minutes: 55,
    title: ['Phaser: сцены, загрузка ресурсов, спрайты и физика Arcade', 'Phaser: сцени, завантаження ресурсів, спрайти й фізика Arcade'],
    goal: ['Понять структуру Phaser-игры, жизненный цикл сцены, загрузку ассетов и движение спрайта с физикой Arcade.', 'Зрозуміти структуру Phaser-гри, життєвий цикл сцени, завантаження асетів і рух спрайта з фізикою Arcade.'],
    theory: `## Phaser и игровой цикл
**Phaser** — открытый 2D-движок для браузера (Canvas/WebGL). Игра создаётся объектом \`new Phaser.Game(config)\`: в конфиге указывают \`type: Phaser.AUTO\`, размеры, \`parent\`, \`physics: { default: "arcade", arcade: { gravity: { y: 0 } } }\`, \`scene: [MainScene]\`. Phaser сам запускает \`requestAnimationFrame\`-цикл и вызывает у активной сцены \`preload()\`, \`create()\` и \`update(time, delta)\`.

## Сцены и ассеты
**Сцена** (\`class MainScene extends Phaser.Scene\`) — независимый экран: загрузка, меню, уровень, поражение. В \`preload()\` ресурсы ставят в очередь: \`this.load.image("player", "assets/player.png")\`, \`this.load.spritesheet(...)\`, \`this.load.audio(...)\`, \`this.load.json(...)\`. В \`create()\` ресурсы уже доступны: \`this.add.image\`, \`this.add.sprite\`, \`this.physics.add.sprite\`, \`this.add.text\`. Анимации определяют через \`this.anims.create({ key, frames: this.anims.generateFrameNumbers(...), frameRate: 10, repeat: -1 })\`.

## Физика Arcade и управление
Arcade Physics — быстрая AABB-физика для платформеров и top-down игр: у спрайта появляются \`body.velocity\`, \`body.setCollideWorldBounds(true)\`, \`body.setBounce\`, \`body.setSize\`. В \`update(time, delta)\` читают клавиши (\`this.cursors = this.input.keyboard.createCursorKeys()\`) и задают скорость: \`player.setVelocityX(200)\`. Учитывайте \`delta\` при ручном перемещении: \`sprite.x += speed * delta / 1000\`. Камера следует за игроком: \`this.cameras.main.startFollow(player)\`. Столкновения твёрдых тел — \`this.physics.add.collider(player, platforms)\`, пересечения-триггеры — \`this.physics.add.overlap(player, coins, collectCoin, null, this)\`.

## Сборка
Проект создают через npm (\`npm create phaser-game\` или Vite), устанавливают \`phaser\`, запускают \`npm run dev\` и собирают \`npm run build\`. Готовые файлы — статические HTML/JS/ассеты, их публикуют на любом хостинге. В CodePath Academy Node.js-практика моделирует движение и ограничение мира, чтобы логика была проверяемой без браузера.`,
    terms: [
      ['Phaser.Scene', 'Базовый класс игровых сцен с методами preload/create/update.', 'Базовий клас ігрових сцен із методами preload/create/update.'],
      ['preload / create / update', 'Три этапа жизни сцены: загрузка, инициализация, каждый кадр.', 'Три етапи життя сцени: завантаження, ініціалізація, кожен кадр.'],
      ['Arcade Physics', 'Лёгкий физический движок Phaser с AABB-коллизиями и скоростями.', 'Легкий фізичний рушій Phaser з AABB-колізіями й швидкостями.'],
      ['Спрайт', 'Изображение с анимацией и физическим телом.', 'Зображення з анімацією й фізичним тілом.'],
      ['World bounds', 'Границы игрового мира, за которые тело не выходит при collideWorldBounds.', 'Межі ігрового світу, за які тіло не виходить за collideWorldBounds.'],
      ['delta', 'Время в миллисекундах между кадрами, передаваемое в update.', 'Час у мілісекундах між кадрами, що передається в update.'],
    ],
    examples: [[
      'ex1', ['Сцена Phaser с движением и ограничением мира', 'Сцена Phaser із рухом і обмеженням світу'],
      `const config = {
  type: Phaser.AUTO,
  width: 800,
  height: 600,
  backgroundColor: "#1b1f3b",
  physics: { default: "arcade", arcade: { gravity: { y: 0 }, debug: false } },
  scene: [MainScene],
};

class MainScene extends Phaser.Scene {
  constructor() {
    super("MainScene");
  }

  preload() {
    this.load.image("hero", "assets/hero.png");
  }

  create() {
    this.hero = this.physics.add.sprite(400, 300, "hero");
    this.hero.setCollideWorldBounds(true);
    this.cursors = this.input.keyboard.createCursorKeys();
    this.label = this.add.text(16, 16, "Arrows to move", { fontSize: "18px", color: "#ffffff" });
  }

  update(time, delta) {
    const speed = 240;
    let vx = 0;
    let vy = 0;
    if (this.cursors.left.isDown) vx = -speed;
    else if (this.cursors.right.isDown) vx = speed;
    if (this.cursors.up.isDown) vy = -speed;
    else if (this.cursors.down.isDown) vy = speed;

    this.hero.setVelocity(vx, vy);
    this.label.setText("x=" + Math.round(this.hero.x) + " y=" + Math.round(this.hero.y));
  }
}

new Phaser.Game(config);`,
      [[20, '`physics.add.sprite` создаёт спрайт с телом Arcade Physics.', '`physics.add.sprite` створює спрайт із тілом Arcade Physics.'], [21, '`setCollideWorldBounds(true)` не даёт герою выйти за границы 800×600.', '`setCollideWorldBounds(true)` не дає герою вийти за межі 800×600.'], [22, '`createCursorKeys()` подключает управление стрелками.', '`createCursorKeys()` підключає керування стрілками.'], [35, '`setVelocity` задаёт скорость в пикселях в секунду — Phaser сам умножает на delta.', '`setVelocity` задає швидкість у пікселях за секунду — Phaser сам множить на delta.']],
    ]],
    prompt: ['Смоделируйте движение спрайта с физикой Arcade. Программа читает пять целых чисел `x y vx vy ticks`: начальную позицию, скорость по осям (пикселей за тик) и количество тиков. Каждый тик координаты увеличиваются на скорость, после чего ограничиваются границами мира: `x` в диапазоне `0..800`, `y` в диапазоне `0..600`. Выведите `x=<x> y=<y>` после всех тиков.', 'Змоделюйте рух спрайта з фізикою Arcade. Програма читає п’ять цілих чисел `x y vx vy ticks`: початкову позицію, швидкість за осями (пікселів за тік) і кількість тіків. Кожен тік координати збільшуються на швидкість, після чого обмежуються межами світу: `x` у діапазоні `0..800`, `y` у діапазоні `0..600`. Виведіть `x=<x> y=<y>` після всіх тіків.'],
    hints: [['Прочитайте числа: `const [x0, y0, vx, vy, ticks] = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);`.', 'Зчитайте числові значення: `const [x0, y0, vx, vy, ticks] = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);`.'], ['В цикле: `x = Math.min(800, Math.max(0, x + vx)); y = Math.min(600, Math.max(0, y + vy));`.', 'У циклі: `x = Math.min(800, Math.max(0, x + vx)); y = Math.min(600, Math.max(0, y + vy));`.'], ['Вывод: `console.log("x=" + x + " y=" + y);`.', 'Виведення: `console.log("x=" + x + " y=" + y);`.']],
    explanation: ['На каждом тике позиция сдвигается на скорость, а затем ограничивается мировыми границами сверху и снизу. Это повторяет поведение `setCollideWorldBounds(true)` в Phaser: тело останавливается у края, а не выходит за него. При движении к левому или верхнему краю координата не становится отрицательной.', 'На кожному тіку позиція зсувається на швидкість, а потім обмежується світовими межами зверху й знизу. Це повторює поведінку `setCollideWorldBounds(true)` у Phaser: тіло зупиняється біля краю, а не виходить за нього. Під час руху до лівого чи верхнього краю координата не стає від’ємною.'],
    tests: [['Свободное движение', '100 100 30 20 5', 'x=250 y=200'], ['Упор в правый нижний угол', '780 590 30 20 5', 'x=800 y=600'], ['Упор в левый край', '10 10 -20 0 3', 'x=0 y=10'], ['Без движения', '400 300 0 0 10', 'x=400 y=300']],
    solution: `const fs = require("fs");
const [x0, y0, vx, vy, ticks] = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);
let x = x0;
let y = y0;
for (let i = 0; i < ticks; i++) {
  x = Math.min(800, Math.max(0, x + vx));
  y = Math.min(600, Math.max(0, y + vy));
}
console.log("x=" + x + " y=" + y);`,
    quiz: [
      q('q1', ['В каком методе сцены Phaser загружают изображения и звуки?', 'У якому методі сцени Phaser завантажують зображення й звуки?'], [['`preload()`', '`preload()`'], ['`create()`', '`create()`'], ['`update()`', '`update()`'], ['`constructor()`', '`constructor()`']], 0, ['`preload` ставит ресурсы в очередь загрузки; в `create` они уже доступны.', '`preload` ставить ресурси в чергу завантаження; у `create` вони вже доступні.']),
      q('q2', ['Что делает `this.hero.setCollideWorldBounds(true)`?', 'Що робить `this.hero.setCollideWorldBounds(true)`?'], [['Включает гравитацию', 'Вмикає гравітацію'], ['Не даёт телу выйти за границы мира', 'Не дає тілу вийти за межі світу'], ['Останавливает анимацию', 'Зупиняє анімацію'], ['Делает спрайт невидимым', 'Робить спрайт невидимим']], 1, ['Body сталкивается с мировыми границами и останавливается у края.', 'Body стикається зі світовими межами й зупиняється біля краю.']),
      q('q3', ['Какой параметр `update(time, delta)` помогает сделать ручное перемещение независимым от FPS?', 'Який параметр `update(time, delta)` допомагає зробити ручне переміщення незалежним від FPS?'], [['`time`', '`time`'], ['`delta`', '`delta`'], ['`this`', '`this`'], ['`scene`', '`scene`']], 1, ['`delta` — время кадра в миллисекундах; скорость умножают на `delta / 1000`.', '`delta` — час кадру в мілісекундах; швидкість множать на `delta / 1000`.']),
    ],
    mistakes: [['Создание спрайта с физикой в `preload()` — ресурсы ещё не загружены, текстура отсутствует.', 'Створення спрайта з фізикою в `preload()` — ресурси ще не завантажені, текстура відсутня.'], ['Ручное изменение `sprite.x` без учёта `delta` — скорость зависит от FPS.', 'Ручна зміна `sprite.x` без урахування `delta` — швидкість залежить від FPS.'], ['Ожидание, что `overlap` физически остановит объекты — для твёрдых столкновений нужен `collider`.', 'Очікування, що `overlap` фізично зупинить об’єкти — для твердих зіткнень потрібен `collider`.']],
    summary: ['Phaser-игра состоит из конфига и сцен с методами `preload`/`create`/`update`. Arcade Physics даёт простые тела, скорости и коллизии, а ограничение мира и учёт `delta` делают движение предсказуемым.', 'Phaser-гра складається з конфігу й сцен із методами `preload`/`create`/`update`. Arcade Physics дає прості тіла, швидкості й колізії, а обмеження світу й урахування `delta` роблять рух передбачуваним.'],
    sources: ['phaser-learn', 'phaser-docs', 'phaser-examples', 'mdn-js'], tags: ['game-development-2d', 'core-javascript'],
  }),

  lesson({
    id: 'phaser-2', courseId: 'game-phaser', language: 'javascript', runtime: 'javascript', syntax: 'javascript', engine: 'phaser', level: 'specialization', order: 2, minutes: 55,
    title: ['Phaser: группы, overlap, сбор монет, счёт и сцены поражения', 'Phaser: групи, overlap, збирання монет, рахунок і сцени поразки'],
    goal: ['Научиться создавать группы спрайтов, обрабатывать пересечения `overlap`, вести счёт и переключать сцены.', 'Навчитися створювати групи спрайтів, обробляти перетини `overlap`, вести рахунок і перемикати сцени.'],
    theory: `## Группы объектов
**Group** управляет однотипными спрайтами: \`this.coins = this.physics.add.group({ key: "coin", repeat: 9, setXY: { x: 80, y: 120, stepX: 70 } })\`, \`this.enemies = this.add.group()\`. Группы поддерживают пулы (\`get\`, \`killAndHide\`), массовые операции (\`setVelocityX\`, \`play\`), итерацию \`children.iterate(...)\` и подсчёт \`countActive(true)\`. Для пуль используйте \`this.bullets.get(x, y)\`, чтобы не создавать объекты в каждом кадре.

## Overlap и сбор монет
\`this.physics.add.overlap(player, coins, collectCoin, null, this)\` вызывает колбэк, когда AABB-тела пересекаются, но не расталкивает их. В Phaser 3 аргументы колбэка — \`(player, coin)\`: монету отключают через \`coin.disableBody(true, true)\`, увеличивают счёт и проверяют победу (\`if (this.coins.countActive(true) === 0) this.scene.start("WinScene", { score: this.score })\`). Для коллизий с твёрдыми объектами (платформы, враги) используют \`collider\`. Порядок аргументов зависит от порядка объектов в вызове.

## Сцены, очки, жизнь и звук
Счёт и здоровье хранят в полях сцены или в реестре \`this.registry\`, который доступен из всех сцен и сохраняется при переключении. \`this.scene.start("GameOver", { score })\` передаёт данные в \`init(data)\` новой сцены, \`this.scene.launch("Hud")\` запускает HUD параллельно, \`this.scene.pause()\` останавливает уровень. Звуки загружают в \`preload\` и проигрывают \`this.sound.play("coin")\`. Частицы (\`this.add.particles\`), тряска камеры (\`this.cameras.main.shake(100, 0.01)\`) и твины (\`this.tweens.add\`) добавляют игре отклик. Для отладки физики включают \`arcade: { debug: true }\`.

## Проверка коллизий без браузера
Физика Arcade проверяет пересечение прямоугольников (AABB): \`a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y\`. Строгие неравенства означают, что касание границ без перекрытия не считается пересечением. Эту формулу удобно тестировать в Node.js, как в практике ниже.`,
    terms: [
      ['Group', 'Контейнер Phaser для управления однотипными игровыми объектами.', 'Контейнер Phaser для керування однотипними ігровими об’єктами.'],
      ['overlap', 'Проверка пересечения тел без физического расталкивания.', 'Перевірка перетину тіл без фізичного розштовхування.'],
      ['disableBody', 'Отключает тело и скрывает спрайт, возвращая его в пул.', 'Вимикає тіло й приховує спрайт, повертаючи його в пул.'],
      ['Registry', 'Глобальное хранилище данных, общее для сцен игры.', 'Глобальне сховище даних, спільне для сцен гри.'],
      ['Tween', 'Плавная анимация свойства объекта за заданное время.', 'Плавна анімація властивості об’єкта за заданий час.'],
      ['AABB', 'Прямоугольник, выровненный по осям; основа коллизий Arcade Physics.', 'Прямокутник, вирівняний за осями; основа колізій Arcade Physics.'],
    ],
    examples: [[
      'ex1', ['Сбор монет и переход между сценами', 'Збирання монет і перехід між сценами'],
      `class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");
  }

  preload() {
    this.load.image("player", "assets/player.png");
    this.load.image("coin", "assets/coin.png");
    this.load.audio("pickup", "assets/pickup.mp3");
  }

  create() {
    this.score = 0;
    this.player = this.physics.add.sprite(100, 300, "player");
    this.player.setCollideWorldBounds(true);

    this.coins = this.physics.add.group({
      key: "coin",
      repeat: 5,
      setXY: { x: 180, y: 220, stepX: 90 },
    });
    this.coins.children.iterate((coin) => {
      coin.setBounceY(Phaser.Math.FloatBetween(0.3, 0.6));
    });

    this.scoreText = this.add.text(16, 16, "Score: 0", { fontSize: "20px", color: "#fff" });
    this.physics.add.overlap(this.player, this.coins, this.collectCoin, null, this);
    this.cursors = this.input.keyboard.createCursorKeys();
  }

  update() {
    const speed = 220;
    this.player.setVelocity(
      this.cursors.left.isDown ? -speed : this.cursors.right.isDown ? speed : 0,
      this.cursors.up.isDown ? -speed : this.cursors.down.isDown ? speed : 0
    );
  }

  collectCoin(player, coin) {
    coin.disableBody(true, true);
    this.score += 10;
    this.scoreText.setText("Score: " + this.score);
    this.sound.play("pickup");
    if (this.coins.countActive(true) === 0) {
      this.scene.start("WinScene", { score: this.score });
    }
  }
}`,
      [[17, '`physics.add.group` создаёт несколько монет с шагом 90 пикселей по X.', '`physics.add.group` створює кілька монет із кроком 90 пікселів за X.'], [27, '`overlap` вызывает `collectCoin` при пересечении игрока и монеты.', '`overlap` викликає `collectCoin` під час перетину гравця й монети.'], [40, '`disableBody(true, true)` отключает тело и скрывает спрайт монеты.', '`disableBody(true, true)` вимикає тіло й приховує спрайт монети.'], [44, '`countActive(true)` проверяет, остались ли активные монеты, и запускает сцену победы.', '`countActive(true)` перевіряє, чи залишилися активні монети, і запускає сцену перемоги.']],
    ]],
    prompt: ['Смоделируйте проверку пересечений AABB. Программа читает строку `px py pw ph` — прямоугольник игрока, затем `n`, затем `n` строк `cx cy cw ch` — прямоугольники монет. Пара пересекается, если `px < cx + cw`, `px + pw > cx`, `py < cy + ch` и `py + ph > cy` (касание границ без перекрытия не считается). Выведите `score=<количество пересечённых монет>`.', 'Змоделюйте перевірку перетинів AABB. Програма читає рядок `px py pw ph` — прямокутник гравця, потім `n`, потім `n` рядків `cx cy cw ch` — прямокутники монет. Пара перетинається, якщо `px < cx + cw`, `px + pw > cx`, `py < cy + ch` і `py + ph > cy` (дотик меж без перекриття не вважається). Виведіть `score=<кількість перетнутих монет>`.'],
    hints: [['Прочитайте все числа: `const nums = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);`.', 'Прочитайте всі числа: `const nums = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);`.'], ['Игрок — `nums[0..3]`, количество монет — `nums[4]`, монеты начинаются с индекса 5 по 4 числа.', 'Гравець — `nums[0..3]`, кількість монет — `nums[4]`, монети починаються з індексу 5 по 4 числа.'], ['Напишите функцию `overlaps(a, b)` и увеличивайте счётчик для каждой пересечённой монеты.', 'Напишіть функцію `overlaps(a, b)` і збільшуйте лічильник для кожної перетнутої монети.']],
    explanation: ['Каждая монета сравнивается с прямоугольником игрока по четырём условиям пересечения по обеим осям. Если все четыре истинны, прямоугольники перекрываются и монета считается собранной. Касание стороной без общей площади не засчитывается, что соответствует строгим неравенствам в проверке Arcade Physics.', 'Кожна монета порівнюється з прямокутником гравця за чотирма умовами перетину за обома осями. Якщо всі чотири істинні, прямокутники перекриваються й монета вважається зібраною. Дотик стороною без спільної площі не зараховується, що відповідає суворим нерівностям у перевірці Arcade Physics.'],
    tests: [['Два пересечения', `0 0 10 10
3
5 5 10 10
20 0 5 5
-5 -5 10 10`, 'score=2'], ['Касание не считается', `0 0 10 10
2
10 0 5 5
2 2 3 3`, 'score=1'], ['Нет пересечений', `100 100 20 20
2
0 0 5 5
200 200 10 10`, 'score=0'], ['Все монеты собраны', `50 50 10 10
2
50 50 10 10
45 45 20 20`, 'score=2']],
    solution: `const fs = require("fs");
const nums = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);
const [px, py, pw, ph] = nums;
const n = nums[4];
let score = 0;

function overlaps(cx, cy, cw, ch) {
  return px < cx + cw && px + pw > cx && py < cy + ch && py + ph > cy;
}

for (let i = 0; i < n; i++) {
  const base = 5 + i * 4;
  if (overlaps(nums[base], nums[base + 1], nums[base + 2], nums[base + 3])) {
    score++;
  }
}
console.log("score=" + score);`,
    quiz: [
      q('q1', ['Чем `overlap` отличается от `collider` в Phaser?', 'Чим `overlap` відрізняється від `collider` у Phaser?'], [['`overlap` обнаруживает пересечение, но не расталкивает тела', '`overlap` виявляє перетин, але не розштовхує тіла'], ['`collider` не вызывает колбэк', '`collider` не викликає колбек'], ['`overlap` работает только со звуком', '`overlap` працює лише зі звуком'], ['Между ними нет разницы', 'Між ними немає різниці']], 0, ['`collider` разрешает твёрдое столкновение, а `overlap` — только событие пересечения.', '`collider` забезпечує тверде зіткнення, а `overlap` — лише подію перетину.']),
      q('q2', ['Как отключить монету после сбора, сохранив её в группе?', 'Як вимкнути монету після збирання, зберігши її в групі?'], [['`coin.destroy()`', '`coin.destroy()`'], ['`coin.disableBody(true, true)`', '`coin.disableBody(true, true)`'], ['`this.scene.stop()`', '`this.scene.stop()`'], ['`coin.setVisible(false)` только', 'Лише `coin.setVisible(false)`']], 1, ['`disableBody(true, true)` отключает тело и скрывает объект, не уничтожая его.', '`disableBody(true, true)` вимикає тіло й приховує об’єкт, не знищуючи його.']),
      q('q3', ['Как передать счёт в сцену победы?', 'Як передати рахунок у сцену перемоги?'], [['`this.scene.start("WinScene", { score: this.score })`', '`this.scene.start("WinScene", { score: this.score })`'], ['`console.log(score)`', '`console.log(score)`'], ['`this.score = "WinScene"`', '`this.score = "WinScene"`'], ['`this.scene.pause()`', '`this.scene.pause()`']], 0, ['Второй аргумент `scene.start` попадает в `init(data)` новой сцены.', 'Другий аргумент `scene.start` потрапляє в `init(data)` нової сцени.']),
    ],
    mistakes: [['Путаница порядка аргументов колбэка `overlap` — первый объект соответствует первому аргументу `overlap`.', 'Плутанина порядку аргументів колбеку `overlap` — перший об’єкт відповідає першому аргументу `overlap`.'], ['Создание новых спрайтов пуль в `update` без пула — утечки и просадки FPS.', 'Створення нових спрайтів куль в `update` без пулу — витоки й просідання FPS.'], ['Проверка победы до отключения монеты — `countActive` ещё возвращает 1.', 'Перевірка перемоги до вимкнення монети — `countActive` ще повертає 1.']],
    summary: ['Группы и `overlap` позволяют экономно обрабатывать много монет и врагов. Колбэк пересечения отключает объект, обновляет счёт и при необходимости переключает сцену, а логику AABB легко проверить вне браузера.', 'Групи й `overlap` дозволяють економно обробляти багато монет і ворогів. Колбек перетину вимикає об’єкт, оновлює рахунок і за потреби перемикає сцену, а логіку AABB легко перевірити поза браузером.'],
    sources: ['phaser-docs', 'phaser-examples', 'phaser-learn', 'mdn-js'], tags: ['game-development-2d', 'core-javascript'],
  }),
];
