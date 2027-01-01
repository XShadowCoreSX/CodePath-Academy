import { lesson, q } from './lib.mjs';

// Godot: урок 1 — GDScript (практика требует установленного Godot 4 и не запускается
// без него), урок 2 — C# в Godot (практика исполняется на .NET).

export const GAMEDEV_GODOT = [
  lesson({
    id: 'godot-1', courseId: 'game-godot', language: 'gdscript', runtime: 'gdscript', syntax: 'gdscript', engine: 'godot', level: 'specialization', order: 1, minutes: 55,
    title: ['Godot и GDScript: узлы, сцены, жизненный цикл и сигналы', 'Godot і GDScript: вузли, сцени, життєвий цикл і сигнали'],
    goal: ['Понять устройство Godot 4: дерево узлов, сцены, скрипты GDScript, методы жизненного цикла и сигналы.', 'Зрозуміти будову Godot 4: дерево вузлів, сцени, скрипти GDScript, методи життєвого циклу й сигнали.'],
    theory: `## Узлы и сцены
**Node** — базовый строительный блок Godot: \`Node2D\` (2D-трансформ), \`Sprite2D\` (спрайт), \`CharacterBody2D\` (управляемый персонаж), \`Area2D\` (триггер), \`CollisionShape2D\`, \`Camera2D\`, элементы \`Control\` для UI. У каждого узла есть методы \`_ready()\` (после добавления в дерево), \`_process(delta)\` (каждый кадр), \`_physics_process(delta)\` (физика с фиксированным шагом), \`_input(event)\`. **Сцена** — сохранённое дерево узлов (\`.tscn\`); сцены можно вкладывать и создавать экземпляры (\`preload("res://coin.tscn").instantiate()\`). Корневой узел главной сцены задаётся в Project Settings → Application → Run → Main Scene.

## GDScript
GDScript похож на Python: отступы табами, динамическая типизация с необязательными аннотациями (\`var speed: float = 200.0\`), \`func _ready() -> void:\`, \`@export var max_health := 100\` открывает переменную в инспекторе, \`@onready var sprite := $Sprite2D\` получает дочерний узел при готовности. Ввод: \`Input.get_axis("ui_left", "ui_right")\`, \`Input.is_action_just_pressed("jump")\`; действия задаются в Input Map. Движение \`CharacterBody2D\`: \`velocity.x = direction * speed\`, затем \`move_and_slide()\`.

## Сигналы
**Сигнал** — встроенный механизм событий: \`signal score_changed(value: int)\` объявляет сигнал, \`score_changed.emit(score)\` отправляет его, \`score_changed.connect(_on_score_changed)\` подписывает обработчик. В редакторе соединения видны на вкладке Node. Сигналы развязывают UI, звук и игровую логику: HUD подписывается на изменение счёта, не зная о персонаже. Встроенные сигналы (\`Area2D.body_entered\`, \`Button.pressed\`, \`Timer.timeout\`) работают так же.

## Запуск и экспорт
Редактор Godot запускает проект клавишей F5. Экспорт требует шаблонов экспорта (Editor → Manage Export Templates): Windows Desktop, Web, Android и др. Язык GDScript встроен, C# требует .NET-сборки Godot, а C++-код подключается через GDExtension. В CodePath Academy практика на GDScript **не запускается без установленного Godot**: приложение честно сообщит об этом и покажет инструкцию.`,
    terms: [
      ['Node', 'Базовый класс узлов дерева сцены Godot.', 'Базовий клас вузлів дерева сцени Godot.'],
      ['Сцена (.tscn)', 'Сохранённое дерево узлов, которое можно переиспользовать и вкладывать.', 'Збережене дерево вузлів, яке можна повторно використовувати й вкладати.'],
      ['GDScript', 'Встроенный скриптовый язык Godot с синтаксисом в стиле Python.', 'Вбудована скриптова мова Godot із синтаксисом у стилі Python.'],
      ['Сигнал', 'Событие узла, на которое можно подписаться через `connect`.', 'Подія вузла, на яку можна підписатися через `connect`.'],
      ['CharacterBody2D', 'Физическое тело для персонажей с `move_and_slide()`.', 'Фізичне тіло для персонажів із `move_and_slide()`.'],
      ['@export', 'Аннотация, показывающая переменную в инспекторе Godot.', 'Анотація, що показує змінну в інспекторі Godot.'],
    ],
    examples: [[
      'ex1', ['Персонаж и HUD через сигналы (GDScript)', 'Персонаж і HUD через сигнали (GDScript)'],
      `# player.gd
extends CharacterBody2D

signal health_changed(current: int, maximum: int)

@export var speed: float = 240.0
@export var max_health: int = 100

var health: int

func _ready() -> void:
    health = max_health
    health_changed.emit(health, max_health)

func _physics_process(delta: float) -> void:
    var direction := Input.get_axis("ui_left", "ui_right")
    velocity.x = direction * speed
    velocity.y += 980.0 * delta
    move_and_slide()

func take_damage(amount: int) -> void:
    if amount <= 0 or health <= 0:
        return
    health = max(0, health - amount)
    health_changed.emit(health, max_health)

# hud.gd
extends CanvasLayer

@onready var health_bar: ProgressBar = $HealthBar

func _ready() -> void:
    var player := get_tree().get_first_node_in_group("player")
    player.health_changed.connect(_on_health_changed)
    health_bar.max_value = player.max_health
    health_bar.value = player.health

func _on_health_changed(current: int, maximum: int) -> void:
    health_bar.max_value = maximum
    health_bar.value = current`,
      [[4, '`signal health_changed` объявляет сигнал с двумя параметрами.', '`signal health_changed` оголошує сигнал із двома параметрами.'], [11, '`_ready()` вызывается, когда узел и его дети добавлены в дерево сцены.', '`_ready()` викликається, коли вузол і його діти додані до дерева сцени.'], [15, 'Движение в `_physics_process` синхронизировано с физикой и использует `delta`.', 'Рух у `_physics_process` синхронізований із фізикою й використовує `delta`.'], [34, 'HUD подключается к сигналу через `connect`, не имея прямой ссылки на игрока.', 'HUD підключається до сигналу через `connect`, не маючи прямого посилання на гравця.'], [38, 'Обработчик сигнала получает аргументы `current` и `maximum`.', 'Обробник сигналу отримує аргументи `current` і `maximum`.']],
    ]],
    prompt: ['Смоделируйте счёт с сигналом `score_changed`. Программа читает `n`, затем `n` команд: `add x` увеличивает счёт на `x`, `sub x` уменьшает счёт на `x`, но не ниже нуля. Начальный счёт — `0`. Выведите `score=<итог>`. Для запуска требуется установленный Godot 4.2+ (GDScript), без него CodePath Academy покажет инструкцию по установке и не будет имитировать выполнение.', 'Змоделюйте рахунок із сигналом `score_changed`. Програма читає `n`, потім `n` команд: `add x` збільшує рахунок на `x`, `sub x` зменшує рахунок на `x`, але не нижче нуля. Початковий рахунок — `0`. Виведіть `score=<підсумок>`. Для запуску потрібен встановлений Godot 4.2+ (GDScript), без нього CodePath Academy покаже інструкцію зі встановлення й не імітуватиме виконання.'],
    hints: [['Храните счёт в `var score := 0` и разбирайте команды через `line.split(" ")`.', 'Зберігайте рахунок у `var score := 0` і розбирайте команди через `line.split(" ")`.'], ['Для `sub` используйте `score = max(0, score - value)`.', 'Для `sub` використовуйте `score = max(0, score - value)`.'], ['После изменения вызывайте `score_changed.emit(score)` и печатайте `"score=%d" % score`.', 'Після зміни викликайте `score_changed.emit(score)` і друкуйте `"score=%d" % score`.']],
    explanation: ['Счёт хранится в переменной, команды `add` и `sub` меняют её с ограничением снизу нулём. В Godot каждое изменение испускает сигнал `score_changed`, на который подписан HUD. Программа читает данные из стандартного ввода через `OS.read_string_from_stdin()` (Godot 4.2+).', 'Рахунок зберігається у змінній, команди `add` і `sub` змінюють його з обмеженням знизу нулем. У Godot кожна зміна випускає сигнал `score_changed`, на який підписаний HUD. Програма читає дані зі стандартного введення через `OS.read_string_from_stdin()` (Godot 4.2+).'],
    tests: [['Добавление и вычитание', '3\\nadd 10\\nadd 5\\nsub 3', 'score=12'], ['Ниже нуля', '2\\nsub 5\\nadd 4', 'score=4'], ['Только добавление', '1\\nadd 100', 'score=100']],
    starter: `extends SceneTree

signal score_changed(score: int)

func simulate(events: Array) -> int:
    var score := 0
    # TODO: process add/sub events and emit score_changed
    return score

func _init() -> void:
    var lines := OS.read_string_from_stdin().strip_edges().split("\\n")
    var n := int(lines[0])
    var events: Array = []
    for i in range(1, n + 1):
        events.append(lines[i])
    print("score=%d" % simulate(events))
    quit()
`,
    solution: `extends SceneTree

signal score_changed(score: int)

func simulate(events: Array) -> int:
    var score := 0
    for event in events:
        var parts: PackedStringArray = String(event).strip_edges().split(" ")
        if parts.size() < 2:
            continue
        var value := int(parts[1])
        if parts[0] == "add":
            score += value
        elif parts[0] == "sub":
            score = max(0, score - value)
        score_changed.emit(score)
    return score

func _init() -> void:
    var lines := OS.read_string_from_stdin().strip_edges().split("\\n")
    var n := int(lines[0])
    var events: Array = []
    for i in range(1, n + 1):
        events.append(lines[i])
    print("score=%d" % simulate(events))
    quit()
`,
    quiz: [
      q('q1', ['Какой метод узла вызывается каждый физический кадр?', 'Який метод вузла викликається щокадру фізики?'], [['`_ready()`', '`_ready()`'], ['`_physics_process(delta)`', '`_physics_process(delta)`'], ['`_init()`', '`_init()`'], ['`_enter_tree()`', '`_enter_tree()`']], 1, ['`_physics_process` вызывается с фиксированным шагом и подходит для `move_and_slide()`.', '`_physics_process` викликається з фіксованим кроком і підходить для `move_and_slide()`.']),
      q('q2', ['Что делает `@export` перед переменной?', 'Що робить `@export` перед змінною?'], [['Делает переменную константой', 'Робить змінну константою'], ['Показывает переменную в инспекторе', 'Показує змінну в інспекторі'], ['Объявляет сигнал', 'Оголошує сигнал'], ['Создаёт новый узел', 'Створює новий вузол']], 1, ['Экспортированные переменные настраиваются в инспекторе для каждого экземпляра сцены.', 'Експортовані змінні налаштовуються в інспекторі для кожного екземпляра сцени.']),
      q('q3', ['Как отправить сигнал `score_changed` в Godot 4?', 'Як надіслати сигнал `score_changed` у Godot 4?'], [['`emit_signal("score_changed")` или `score_changed.emit()`', '`emit_signal("score_changed")` або `score_changed.emit()`'], ['`score_changed()`', '`score_changed()`'], ['`return score_changed`', '`return score_changed`'], ['`await score_changed`', '`await score_changed`']], 0, ['В Godot 4 сигналы испускают методом `.emit()` или `emit_signal("name")`.', 'У Godot 4 сигнали випускають методом `.emit()` або `emit_signal("name")`.']),
    ],
    mistakes: [['Смешивание пробелов и табов в GDScript — ошибка отступов; используйте табы.', 'Змішування пробілів і табів у GDScript — помилка відступів; використовуйте таби.'], ['Обращение к дочернему узлу в `_init()` вместо `_ready()` — дерево ещё не готово.', 'Звернення до дочірнього вузла в `_init()` замість `_ready()` — дерево ще не готове.'], ['Забытое подключение сигнала через `connect` — HUD не обновляется.', 'Забуте підключення сигналу через `connect` — HUD не оновлюється.']],
    summary: ['Godot организует игру как дерево узлов и сцен. GDScript лаконичен, `_ready`/`_process`/`_physics_process` задают жизненный цикл, а сигналы связывают компоненты. Без установленного Godot практика GDScript честно помечается как недоступная.', 'Godot організовує гру як дерево вузлів і сцен. GDScript лаконічний, `_ready`/`_process`/`_physics_process` задають життєвий цикл, а сигнали зв’язують компоненти. Без встановленого Godot практика GDScript чесно позначається як недоступна.'],
    sources: ['godot-docs', 'godot-start', 'godot-api'], tags: ['game-development-2d', 'game-development-3d', 'game-engine-development'],
  }),

  lesson({
    id: 'godot-2', courseId: 'game-godot', language: 'csharp', runtime: 'csharp', syntax: 'csharp', engine: 'godot', level: 'specialization', order: 2, minutes: 55,
    title: ['Godot на C#: Area2D, сбор монет, сигналы и HUD', 'Godot на C#: Area2D, збирання монет, сигнали й HUD'],
    goal: ['Научиться писать скрипты Godot на C#, обрабатывать столкновения через `Area2D`, использовать сигналы C# и обновлять UI.', 'Навчитися писати скрипти Godot на C#, обробляти зіткнення через `Area2D`, використовувати сигнали C# і оновлювати UI.'],
    theory: `## C# в Godot
Для C# нужна сборка Godot с поддержкой .NET и установленный .NET SDK. Скрипт — класс, наследующий тип узла: \`public partial class Coin : Area2D\`. Ключевое слово \`partial\` обязательно, потому что Godot генерирует исходники для экспортируемых свойств и сигналов. \`[Export] public int Value { get; set; } = 10;\` показывает свойство в инспекторе, \`[Signal] public delegate void CollectedEventHandler(int value);\` объявляет сигнал, а \`EmitSignal(SignalName.Collected, Value)\` его отправляет. Методы жизненного цикла: \`_Ready()\`, \`_Process(double delta)\`, \`_PhysicsProcess(double delta)\`.

## Сбор монет через Area2D
Монета — \`Area2D\` с дочерним \`CollisionShape2D\` и \`Sprite2D\`. В \`_Ready()\` подключают событие: \`BodyEntered += OnBodyEntered;\`. Когда игрок (\`CharacterBody2D\`) входит в область, вызывается \`OnBodyEntered(Node2D body)\`. Проверяйте группу \`body.IsInGroup("player")\`, добавляйте очки через сигнал или менеджер и вызывайте \`QueueFree()\` для удаления монеты. Для реакции на физику используйте \`_PhysicsProcess\`, а для анимаций — \`_Process\`. Не забудьте включить \`Monitoring\` у \`Area2D\` и настроить маски слоёв коллизий.

## Сцены, автозагрузка и HUD
Общие данные (счёт, здоровье) удобно хранить в **autoload**-singleton: Project Settings → Globals → Autoload, класс \`GameState\` доступен по имени из любого скрипта. HUD на \`CanvasLayer\`/\`Label\` подписывается на его сигналы. Сцены создают через \`GD.Load<PackedScene>("res://coin.tscn")\` и \`Instantiate<Coin>()\`, добавляют через \`AddChild\`. Камера \`Camera2D\` может следовать за игроком (\`PositionSmoothingEnabled = true\`). C#-проект собирается командой \`dotnet build\` или кнопкой Build в редакторе; экспорт — через шаблоны экспорта.`,
    terms: [
      ['partial class', 'Обязательный модификатор C#-скриптов Godot для генерации исходников.', 'Обов’язковий модифікатор C#-скриптів Godot для генерації вихідного коду.'],
      ['[Export]', 'Атрибут C#, открывающий свойство в инспекторе Godot.', 'Атрибут C#, що відкриває властивість в інспекторі Godot.'],
      ['[Signal] delegate', 'Объявление сигнала Godot в C#-скрипте.', 'Оголошення сигналу Godot у C#-скрипті.'],
      ['Area2D / Area3D', 'Узел-триггер, сообщающий о входе и выходе тел.', 'Вузол-тригер, що повідомляє про вхід і вихід тіл.'],
      ['Autoload', 'Глобальный узел-одиночка, доступный из всех сцен.', 'Глобальний вузол-одинак, доступний з усіх сцен.'],
      ['QueueFree', 'Безопасное удаление узла в конце текущего кадра.', 'Безпечне видалення вузла наприкінці поточного кадру.'],
    ],
    examples: [[
      'ex1', ['Монета и GameState на C# для Godot', 'Монета й GameState на C# для Godot'],
      `// GameState.cs (Autoload)
using Godot;

public partial class GameState : Node
{
    [Signal] public delegate void ScoreChangedEventHandler(int score);

    public int Score { get; private set; }

    public void AddScore(int amount)
    {
        if (amount <= 0) return;
        Score += amount;
        EmitSignal(SignalName.ScoreChanged, Score);
    }
}

// Coin.cs
using Godot;

public partial class Coin : Area2D
{
    [Export] public int Value { get; set; } = 10;

    public override void _Ready()
    {
        BodyEntered += OnBodyEntered;
    }

    private void OnBodyEntered(Node2D body)
    {
        if (!body.IsInGroup("player")) return;
        GetNode<GameState>("/root/GameState").AddScore(Value);
        QueueFree();
    }
}

// Hud.cs
using Godot;

public partial class Hud : Label
{
    public override void _Ready()
    {
        var state = GetNode<GameState>("/root/GameState");
        state.ScoreChanged += OnScoreChanged;
        Text = "Score: " + state.Score;
    }

    private void OnScoreChanged(int score)
    {
        Text = "Score: " + score;
    }
}`,
      [[6, 'Сигнал `ScoreChanged` объявлен делегатом с суффиксом `EventHandler`.', 'Сигнал `ScoreChanged` оголошений делегатом із суфіксом `EventHandler`.'], [25, '`_Ready` — аналог `_ready()` GDScript; здесь подключается событие `BodyEntered`.', '`_Ready` — аналог `_ready()` GDScript; тут підключається подія `BodyEntered`.'], [32, 'Проверка группы защищает от реакции на врагов и другие тела.', 'Перевірка групи захищає від реакції на ворогів та інші тіла.'], [34, '`QueueFree()` удаляет монету после начисления очков.', '`QueueFree()` видаляє монету після нарахування очок.'], [46, 'HUD подписывается на сигнал и обновляет текст при каждом изменении счёта.', 'HUD підписується на сигнал і оновлює текст за кожної зміни рахунку.']],
    ]],
    prompt: ['Смоделируйте сбор монет. Программа читает `n`, затем `n` целых чисел — стоимость монет, которые подобрал игрок. Монеты с неположительной стоимостью игнорируются. Выведите `score=<сумма очков>`.', 'Змоделюйте збирання монет. Програма читає `n`, потім `n` цілих чисел — вартість монет, які підібрав гравець. Монети з непозитивною вартістю ігноруються. Виведіть `score=<сума очок>`.'],
    hints: [['Прочитайте `n`, затем массив чисел или обрабатывайте их по одному через `Console.In.ReadToEnd().Split(...)`.', 'Прочитайте `n`, потім масив чисел або обробляйте їх по одному через `Console.In.ReadToEnd().Split(...)`.'], ['Добавляйте к сумме только значения `> 0`.', 'Додавайте до суми лише значення `> 0`.'], ['Вывод: `Console.WriteLine("score=" + total);`.', 'Виведення: `Console.WriteLine("score=" + total);`.']],
    explanation: ['Цикл суммирует стоимости собранных монет, пропуская нулевые и отрицательные значения. В Godot каждая монета при пересечении с игроком вызывает `GameState.AddScore(Value)` и удаляется через `QueueFree()`, а HUD получает обновление по сигналу.', 'Цикл підсумовує вартості зібраних монет, пропускаючи нульові й від’ємні значення. У Godot кожна монета під час перетину з гравцем викликає `GameState.AddScore(Value)` і видаляється через `QueueFree()`, а HUD отримує оновлення за сигналом.'],
    tests: [['Четыре монеты', '4 5 -2 10 3', 'score=18'], ['Только отрицательные', '3 -1 -5 0', 'score=0'], ['Нет монет', '0', 'score=0']],
    solution: `using System;
using System.Linq;

class Program
{
    static void Main()
    {
        string[] tokens = Console.In.ReadToEnd()
            .Split((char[])null, StringSplitOptions.RemoveEmptyEntries);
        int n = int.Parse(tokens[0]);
        int total = 0;
        for (int i = 1; i <= n; i++)
        {
            int value = int.Parse(tokens[i]);
            if (value > 0) total += value;
        }
        Console.WriteLine("score=" + total);
    }
}`,
    quiz: [
      q('q1', ['Почему C#-скрипты Godot объявляются как `partial class`?', 'Чому C#-скрипти Godot оголошуються як `partial class`?'], [['Это ускоряет выполнение', 'Це прискорює виконання'], ['Godot генерирует вторую часть класса для свойств и сигналов', 'Godot генерує другу частину класу для властивостей і сигналів'], ['Так требует .NET 8', 'Так вимагає .NET 8'], ['Чтобы класс нельзя было наследовать', 'Щоб клас не можна було наслідувати']], 1, ['Генератор исходников Godot дописывает объявления экспортируемых членов в partial-часть.', 'Генератор вихідного коду Godot дописує оголошення експортованих членів у partial-частину.']),
      q('q2', ['Какое событие `Area2D` сообщает о входе физического тела?', 'Яка подія `Area2D` повідомляє про вхід фізичного тіла?'], [['`BodyEntered`', '`BodyEntered`'], ['`AreaEntered`', '`AreaEntered`'], ['`TreeExited`', '`TreeExited`'], ['`Ready`', '`Ready`']], 0, ['`BodyEntered` срабатывает при входе `PhysicsBody2D`/`PhysicsBody3D` в область.', '`BodyEntered` спрацьовує під час входу `PhysicsBody2D`/`PhysicsBody3D` в область.']),
      q('q3', ['Что делает `QueueFree()`?', 'Що робить `QueueFree()`?'], [['Немедленно завершает игру', 'Негайно завершує гру'], ['Удаляет узел в конце текущего кадра', 'Видаляє вузол наприкінці поточного кадру'], ['Освобождает память C#-объекта вручную', 'Звільняє пам’ять C#-об’єкта вручну'], ['Перезапускает сцену', 'Перезапускає сцену']], 1, ['Узел остаётся до конца кадра, чтобы не сломать обработку сигналов и физики.', 'Вузол залишається до кінця кадру, щоб не зламати обробку сигналів і фізики.']),
    ],
    mistakes: [['Забытый `partial` в объявлении класса — генератор Godot не соберёт проект.', 'Забутий `partial` в оголошенні класу — генератор Godot не збере проєкт.'], ['Удаление монеты через `Free()` внутри обработчика физики — риск падения; используйте `QueueFree()`.', 'Видалення монети через `Free()` всередині обробника фізики — ризик падіння; використовуйте `QueueFree()`.'], ['Отсутствие проверки группы игрока — монета собирается от любого тела.', 'Відсутність перевірки групи гравця — монета збирається від будь-якого тіла.']],
    summary: ['C# в Godot требует .NET-сборки движка и `partial`-классов. `Area2D.BodyEntered` обнаруживает игрока, autoload `GameState` хранит счёт и рассылает сигналы, а HUD обновляется через подписку на них.', 'C# у Godot вимагає .NET-збірки рушія й `partial`-класів. `Area2D.BodyEntered` виявляє гравця, autoload `GameState` зберігає рахунок і розсилає сигнали, а HUD оновлюється через підписку на них.'],
    sources: ['godot-docs', 'godot-api', 'ms-csharp-guide', 'godot-start'], tags: ['game-development-2d', 'game-development-3d', 'core-csharp'],
  }),
];
