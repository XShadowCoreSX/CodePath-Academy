=== pygame-1 ===
## Встановлення і перший запуск
Pygame — бібліотека SDL для Python. Встановлення у віртуальному середовищі: `pip install pygame`, перевірка: `python -c "import pygame; pygame.version.ver"`. Мінімальна програма: `pygame.init()`, `screen = pygame.display.set_mode((800, 600))`, `pygame.display.set_caption("Game")`, `clock = pygame.time.Clock()`. Наприкінці — `pygame.quit()`. Без виклику `pygame.event.get()` вікно перестає відповідати системі.

## Ігровий цикл
Класичний цикл виконується, поки `running = True`:
1. **Події**: перебрати `pygame.event.get()`; `QUIT` завершує гру, `KEYDOWN`/`KEYUP` змінюють стан керування.
2. **Оновлення**: змінити позиції, таймери, логіку. `dt = clock.tick(60) / 1000` повертає секунди з попереднього кадру й обмежує 60 FPS; швидкість множать на `dt`.
3. **Малювання**: `screen.fill(color)`, потім `pygame.draw.rect`, `screen.blit(surface, rect)`, наприкінці `pygame.display.flip()`.

## Поверхні, спрайти, координати
`Surface` — прямокутне полотно з пікселями: `player_img = pygame.image.load("player.png").convert_alpha()`, `player_rect = player_img.get_rect(center=(400, 300))`. `Rect` зберігає `x, y, width, height` і методи `move`, `move_ip`, `collidepoint`, `colliderect`. Координати Pygame: `(0, 0)` — лівий верхній кут, вісь Y спрямована вниз. Для анімацій нарізають спрайт-лист через `sheet.subsurface(pygame.Rect(...))` або використовують `pygame.sprite.Sprite` і `pygame.sprite.Group`.

## Ввід і продуктивність
Стан клавіш зручно зберігати в множині: `pressed = set()`; за `KEYDOWN` додавати `event.key`, за `KEYUP` видаляти. Тоді рух опитується кожного кадру і не залежить від частоти автоповтору. Для стрільби використовуйте `pygame.time.set_timer` або кулдаун за часом. Уникайте `pygame.transform.scale` кожного кадру — масштабуйте зображення заздалегідь. У CodePath Academy приклади pygame не запускаються без встановленого пакета, але практична логіка руху й колізій виконується на чистому Python.

=== pygame-2 ===
## Sprite і Group
`pygame.sprite.Sprite` — базовий клас ігрових об’єктів. У `__init__` викликають `super().__init__()`, створюють `self.image` (Surface) і `self.rect = self.image.get_rect(center=pos)`, а в `update(self, dt)` змінюють стан. `pygame.sprite.Group` зберігає спрайти, викликає `update` і `draw(surface)` для всіх одразу. Групи можна комбінувати (`group_a + group_b`) і фільтрувати.

## Зіткнення
У `Rect` є `colliderect(other)` — істина, якщо прямокутники мають спільну площу; `collidepoint(x, y)` — якщо точка всередині; `collidelist(rects)` повертає індекс першого перетину. Для груп: `pygame.sprite.spritecollide(player, coins, True)` повертає список спрайтів, що зіткнулися, і при `dokill=True` видаляє їх із групи; `pygame.sprite.groupcollide(bullets, enemies, True, True)` обробляє пари груп. Дотик меж без перекриття не вважається зіткненням, тому що перевіряються строгі нерівності.

## Шари, камера, рівні
Порядок малювання задає порядок викликів `blit`/`group.draw`: фон, тайли, об’єкти, ефекти, UI. `pygame.sprite.LayeredUpdates` керує шарами через `_layer`. Камера — зсув, що віднімається від координат під час малювання; паралакс-фон рухають повільніше. Рівні зручно зберігати у списках кортежів або в Tiled (`.tmx`) і завантажувати через `pytmx`. Для багатьох об’єктів використовуйте групи й не перестворюйте зображення.

## Звук, шрифти та збірка
`pygame.mixer.Sound("coin.wav").play()`, фонова музика — `pygame.mixer.music.load/play`. Шрифт: `pygame.font.Font(None, 32)`, текст — `font.render("Score: 10", True, color)`. Дистрибуція: `pygame.freetype`, `pyinstaller --onefile --windowed main.py` або `pygbag` для WebAssembly-збірки в браузер. У застосунку CodePath Academy перевіряється логіка AABB на чистому Python — вона збігається з `Rect.colliderect`.
