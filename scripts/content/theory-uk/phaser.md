=== phaser-1 ===
## Phaser і ігровий цикл
**Phaser** — відкритий 2D-рушій для браузера (Canvas/WebGL). Гра створюється об’єктом `new Phaser.Game(config)`: у конфігу вказують `type: Phaser.AUTO`, розміри, `parent`, `physics: { default: "arcade", arcade: { gravity: { y: 0 } } }`, `scene: [MainScene]`. Phaser сам запускає `requestAnimationFrame`-цикл і викликає в активної сцени `preload()`, `create()` і `update(time, delta)`.

## Сцени та асети
**Сцена** (`class MainScene extends Phaser.Scene`) — незалежний екран: завантаження, меню, рівень, поразка. У `preload()` ресурси ставлять у чергу: `this.load.image("player", "assets/player.png")`, `this.load.spritesheet(...)`, `this.load.audio(...)`, `this.load.json(...)`. У `create()` ресурси вже доступні: `this.add.image`, `this.add.sprite`, `this.physics.add.sprite`, `this.add.text`. Анімації визначають через `this.anims.create({ key, frames: this.anims.generateFrameNumbers(...), frameRate: 10, repeat: -1 })`.

## Фізика Arcade і керування
Arcade Physics — швидка AABB-фізика для платформерів і top-down ігор: у спрайта з’являються `body.velocity`, `body.setCollideWorldBounds(true)`, `body.setBounce`, `body.setSize`. У `update(time, delta)` читають клавіші (`this.cursors = this.input.keyboard.createCursorKeys()`) і задають швидкість: `player.setVelocityX(200)`. Враховуйте `delta` під час ручного переміщення: `sprite.x += speed * delta / 1000`. Камера слідує за гравцем: `this.cameras.main.startFollow(player)`. Зіткнення твердих тіл — `this.physics.add.collider(player, platforms)`, перетини-тригери — `this.physics.add.overlap(player, coins, collectCoin, null, this)`.

## Збірка
Проєкт створюють через npm (`npm create phaser-game` або Vite), встановлюють `phaser`, запускають `npm run dev` і збирають `npm run build`. Готові файли — статичні HTML/JS/асети, їх публікують на будь-якому хостингу. У CodePath Academy Node.js-практика моделює рух і обмеження світу, щоб логіку можна було перевірити без браузера.

=== phaser-2 ===
## Групи об’єктів
**Group** керує однотипними спрайтами: `this.coins = this.physics.add.group({ key: "coin", repeat: 9, setXY: { x: 80, y: 120, stepX: 70 } })`, `this.enemies = this.add.group()`. Групи підтримують пули (`get`, `killAndHide`), масові операції (`setVelocityX`, `play`), ітерацію `children.iterate(...)` і підрахунок `countActive(true)`. Для куль використовуйте `this.bullets.get(x, y)`, щоб не створювати об’єкти в кожному кадрі.

## Overlap і збирання монет
`this.physics.add.overlap(player, coins, collectCoin, null, this)` викликає колбек, коли AABB-тіла перетинаються, але не розштовхує їх. У Phaser 3 аргументи колбека — `(player, coin)`: монету вимикають через `coin.disableBody(true, true)`, збільшують рахунок і перевіряють перемогу (`if (this.coins.countActive(true) === 0) this.scene.start("WinScene", { score: this.score })`). Для колізій з твердими об’єктами (платформи, вороги) використовують `collider`. Порядок аргументів залежить від порядку об’єктів у виклику.

## Сцени, очки, життя та звук
Рахунок і здоров’я зберігають у полях сцени або в реєстрі `this.registry`, який доступний з усіх сцен і зберігається під час перемикання. `this.scene.start("GameOver", { score })` передає дані в `init(data)` нової сцени, `this.scene.launch("Hud")` запускає HUD паралельно, `this.scene.pause()` зупиняє рівень. Звуки завантажують у `preload` і відтворюють `this.sound.play("coin")`. Частинки (`this.add.particles`), трясіння камери (`this.cameras.main.shake(100, 0.01)`) і твіни (`this.tweens.add`) додають грі відгуку. Для налагодження фізики вмикають `arcade: { debug: true }`.

## Перевірка колізій без браузера
Фізика Arcade перевіряє перетин прямокутників (AABB): `a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y`. Строгі нерівності означають, що дотик меж без перекриття не вважається перетином. Цю формулу зручно тестувати в Node.js, як у практиці нижче.
