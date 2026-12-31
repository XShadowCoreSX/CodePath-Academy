=== godot-1 ===
## Вузли та сцени
**Node** — базовий будівельний блок Godot: `Node2D` (2D-трансформ), `Sprite2D` (спрайт), `CharacterBody2D` (керований персонаж), `Area2D` (тригер), `CollisionShape2D`, `Camera2D`, елементи `Control` для UI. У кожного вузла є методи `_ready()` (після додавання в дерево), `_process(delta)` (кожен кадр), `_physics_process(delta)` (фізика з фіксованим кроком), `_input(event)`. **Сцена** — збережене дерево вузлів (`.tscn`); сцени можна вкладати й створювати екземпляри (`preload("res://coin.tscn").instantiate()`). Кореневий вузол головної сцени задається в Project Settings → Application → Run → Main Scene.

## GDScript
GDScript схожий на Python: відступи табами, динамічна типізація з необов’язковими анотаціями (`var speed: float = 200.0`), `func _ready() -> void:`, `@export var max_health := 100` відкриває змінну в інспекторі, `@onready var sprite := $Sprite2D` отримує дочірній вузол після готовності. Ввід: `Input.get_axis("ui_left", "ui_right")`, `Input.is_action_just_pressed("jump")`; дії задаються в Input Map. Рух `CharacterBody2D`: `velocity.x = direction * speed`, потім `move_and_slide()`.

## Сигнали
**Сигнал** — вбудований механізм подій: `signal score_changed(value: int)` оголошує сигнал, `score_changed.emit(score)` надсилає його, `score_changed.connect(_on_score_changed)` підписує обробник. У редакторі з’єднання видно на вкладці Node. Сигнали розв’язують UI, звук і ігрову логіку: HUD підписується на зміну рахунку, не знаючи про персонажа. Вбудовані сигнали (`Area2D.body_entered`, `Button.pressed`, `Timer.timeout`) працюють так само.

## Запуск і експорт
Редактор Godot запускає проєкт клавішею F5. Експорт потребує шаблонів експорту (Editor → Manage Export Templates): Windows Desktop, Web, Android тощо. Мова GDScript вбудована, C# потребує .NET-збірки Godot, а C++-код підключається через GDExtension. У CodePath Academy практика на GDScript **не запускається без встановленого Godot**: застосунок чесно повідомить про це й покаже інструкцію.

=== godot-2 ===
## C# у Godot
Для C# потрібна збірка Godot з підтримкою .NET і встановлений .NET SDK. Скрипт — клас, що успадковує тип вузла: `public partial class Coin : Area2D`. Ключове слово `partial` обов’язкове, тому що Godot генерує вихідні файли для властивостей і сигналів, які експортуються. `[Export] public int Value { get; set; } = 10;` показує властивість в інспекторі, `[Signal] public delegate void CollectedEventHandler(int value);` оголошує сигнал, а `EmitSignal(SignalName.Collected, Value)` його надсилає. Методи життєвого циклу: `_Ready()`, `_Process(double delta)`, `_PhysicsProcess(double delta)`.

## Збирання монет через Area2D
Монета — `Area2D` з дочірнім `CollisionShape2D` і `Sprite2D`. У `_Ready()` підключають подію: `BodyEntered += OnBodyEntered;`. Коли гравець (`CharacterBody2D`) входить в область, викликається `OnBodyEntered(Node2D body)`. Перевіряйте групу `body.IsInGroup("player")`, додавайте очки через сигнал або менеджер і викликайте `QueueFree()` для видалення монети. Для реакції на фізику використовуйте `_PhysicsProcess`, а для анімацій — `_Process`. Не забудьте увімкнути `Monitoring` в `Area2D` і налаштувати маски шарів колізій.

## Сцени, автозавантаження і HUD
Загальні дані (рахунок, здоров’я) зручно зберігати в **autoload**-singleton: Project Settings → Globals → Autoload, клас `GameState` доступний за іменем з будь-якого скрипту. HUD на `CanvasLayer`/`Label` підписується на його сигнали. Сцени створюють через `GD.Load<PackedScene>("res://coin.tscn")` і `Instantiate<Coin>()`, додають через `AddChild`. Камера `Camera2D` може слідувати за гравцем (`PositionSmoothingEnabled = true`). C#-проєкт збирається командою `dotnet build` або кнопкою Build у редакторі; експорт — через шаблони експорту.
