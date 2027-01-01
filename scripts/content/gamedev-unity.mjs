import { lesson, q } from './lib.mjs';

// Unity: два урока (2D и 3D). Примеры — настоящий C# для Unity, практика — исполняемая
// консольная симуляция той же логики на C# (компилируется установленным .NET SDK).

export const GAMEDEV_UNITY = [
  lesson({
    id: 'unity-2d-1', courseId: 'game-unity', language: 'csharp', runtime: 'csharp', syntax: 'csharp', engine: 'unity', level: 'specialization', order: 1, minutes: 55,
    title: ['Unity для 2D-игр: GameObject, компоненты и компонент Health', 'Unity для 2D-ігор: GameObject, компоненти й компонент Health'],
    goal: ['Понять компонентную архитектуру Unity и написать C#-компонент здоровья с уроном, лечением, ограничением значений и событием смерти.', 'Зрозуміти компонентну архітектуру Unity і написати C#-компонент здоров’я з уроном, лікуванням, обмеженням значень і подією смерті.'],
    theory: `## Как устроена сцена Unity
Сцена состоит из **GameObject** — контейнеров, к которым присоединяют **компоненты**: \`Transform\` (позиция, поворот, масштаб), \`SpriteRenderer\` (отрисовка 2D-спрайта), \`Collider2D\` и \`Rigidbody2D\` (коллизии и физика), \`Animator\`, \`AudioSource\` и ваши скрипты. Логика пишется в классах, наследующих \`MonoBehaviour\`. Unity сама вызывает методы жизненного цикла: \`Awake\` (инициализация ссылок), \`Start\` (до первого кадра), \`Update\` (каждый кадр), \`FixedUpdate\` (физика с фиксированным шагом), \`OnDestroy\`. Имя файла скрипта должно совпадать с именем класса, иначе компонент не добавить в инспектор.

## Компоненты и взаимодействие
Компоненты общаются через ссылки: \`[SerializeField] private Health health;\` позволяет перетащить объект в инспекторе, а \`GetComponent<Health>()\` находит компонент на том же GameObject. События C# (\`event Action\`) развязывают отправителя и подписчиков: полоска здоровья, звук и экран поражения реагируют на изменение HP, не меняя код Health. Не ищите объекты через \`GameObject.Find\` в каждом кадре — кешируйте ссылки.

## 2D-физика и игровой цикл
Движение твёрдого тела выполняют в \`FixedUpdate\` через \`Rigidbody2D.linearVelocity\`, а не телепортацией \`Transform.position\`, иначе коллизии работают нестабильно. \`Update\` подходит для ввода, анимаций и таймеров. Для триггеров (сбор монет, зоны урона) используют \`OnTriggerEnter2D(Collider2D other)\` и слой \`Physics2D.OverlapCircle\`. Спрайты настраивают в Sprite Editor (нарезка, пивот, коллайдер по контуру).

## Здоровье и смерть
Компонент \`Health\` хранит \`maxHealth\` и текущее \`CurrentHealth\`, методы \`TakeDamage\` и \`Heal\` ограничивают значение диапазоном \`0..maxHealth\`, а при достижении нуля вызывают событие смерти ровно один раз. Проверка \`IsAlive\` защищает от повторного урона. В реальном проекте такие данные часто выносят в ScriptableObject, чтобы настраивать баланс без изменения кода.`,
    terms: [
      ['GameObject', 'Базовый объект сцены Unity, к которому добавляются компоненты.', 'Базовий об’єкт сцени Unity, до якого додаються компоненти.'],
      ['MonoBehaviour', 'Базовый класс скриптов Unity с методами жизненного цикла.', 'Базовий клас скриптів Unity із методами життєвого циклу.'],
      ['FixedUpdate', 'Шаг физики с фиксированным интервалом, независимым от FPS.', 'Крок фізики з фіксованим інтервалом, незалежним від FPS.'],
      ['Rigidbody2D', 'Компонент физического тела для 2D-объектов.', 'Компонент фізичного тіла для 2D-об’єктів.'],
      ['OnTriggerEnter2D', 'Колбэк входа в триггерный коллайдер.', 'Колбек входу в тригерний колайдер.'],
      ['SerializeField', 'Атрибут, открывающий приватное поле в инспекторе без нарушения инкапсуляции.', 'Атрибут, що відкриває приватне поле в інспекторі без порушення інкапсуляції.'],
    ],
    examples: [[
      'ex1', ['Компонент Health для Unity', 'Компонент Health в Unity'],
      `using System;
using UnityEngine;

public class Health : MonoBehaviour
{
    [SerializeField] private int maxHealth = 100;
    private int currentHealth;

    public event Action<int, int> Changed;
    public event Action Died;

    public int CurrentHealth => currentHealth;
    public int MaxHealth => maxHealth;
    public bool IsAlive => currentHealth > 0;

    private void Awake()
    {
        currentHealth = maxHealth;
    }

    public void TakeDamage(int amount)
    {
        if (amount <= 0 || !IsAlive) return;
        SetHealth(currentHealth - amount);
        if (currentHealth == 0) Died?.Invoke();
    }

    public void Heal(int amount)
    {
        if (amount <= 0 || !IsAlive) return;
        SetHealth(currentHealth + amount);
    }

    private void SetHealth(int value)
    {
        currentHealth = Mathf.Clamp(value, 0, maxHealth);
        Changed?.Invoke(currentHealth, maxHealth);
    }
}`,
      [[9, 'Событие `Changed` передаёт подписчикам текущее и максимальное здоровье.', 'Подія `Changed` передає підписникам поточне й максимальне здоров’я.'], [16, '`Awake` вызывается при загрузке компонента — здесь задаётся стартовое HP.', '`Awake` викликається під час завантаження компонента — тут задається стартове HP.'], [23, 'Мёртвый персонаж не получает урон повторно благодаря проверке `IsAlive`.', 'Мертвий персонаж не отримує шкоди повторно завдяки перевірці `IsAlive`.'], [36, '`Mathf.Clamp` не позволяет здоровью выйти за пределы `0..maxHealth`.', '`Mathf.Clamp` не дозволяє здоров’ю вийти за межі `0..maxHealth`.'], [37, '`?.Invoke` безопасно вызывает событие, даже если подписчиков нет.', '`?.Invoke` безпечно викликає подію, навіть якщо підписників немає.']],
    ]],
    prompt: ['Смоделируйте компонент `Health` в консольной программе на C#. Изначально у персонажа `100` HP (максимум `100`). Программа читает `n`, затем `n` команд: `damage x` уменьшает здоровье на `x`, `heal x` увеличивает на `x`. Значение всегда ограничено диапазоном `0..100`. После всех команд выведите `hp=<здоровье> alive=<true|false>`, где `alive` истинно, если HP больше нуля. Урон и лечение не действуют на мёртвого персонажа.', 'Змоделюйте компонент `Health` у консольній програмі на C#. Спочатку в персонажа `100` HP (максимум `100`). Програма читає `n`, потім `n` команд: `damage x` зменшує здоров’я на `x`, `heal x` збільшує на `x`. Значення завжди обмежене діапазоном `0..100`. Після всіх команд виведіть `hp=<здоров’я> alive=<true|false>`, де `alive` істинне, якщо HP більше за нуль. Шкода й лікування не діють на мертвого персонажа.'],
    hints: [['Храните HP в `int hp = 100;` и обрабатывайте команды в цикле `for (int i = 0; i < n; i++)`.', 'Зберігайте HP в `int hp = 100;` і обробляйте команди в циклі `for (int i = 0; i < n; i++)`.'], ['Для ограничения используйте `Math.Clamp(value, 0, 100)` и проверяйте `if (hp > 0)` перед изменением.', 'Для обмеження використовуйте `Math.Clamp(value, 0, 100)` і перевіряйте `if (hp > 0)` перед зміною.'], ['Вывод: `Console.WriteLine($"hp={hp} alive={(hp > 0 ? "true" : "false")}");`.', 'Виведення: `Console.WriteLine($"hp={hp} alive={(hp > 0 ? "true" : "false")}");`.']],
    explanation: ['Программа повторяет логику компонента `Health`: стартовое значение 100, команды меняют HP с ограничением диапазона, а мёртвый персонаж игнорирует дальнейшие воздействия. В Unity этот же код работает внутри `MonoBehaviour`, а ввод приходит от игрока или врагов через вызовы `TakeDamage`/`Heal`.', 'Програма повторює логіку компонента `Health`: стартове значення 100, команди змінюють HP з обмеженням діапазону, а мертвий персонаж ігнорує подальші впливи. У Unity цей самий код працює всередині `MonoBehaviour`, а введення надходить від гравця чи ворогів через виклики `TakeDamage`/`Heal`.'],
    tests: [['Урон и лечение', '2\ndamage 30\nheal 10', 'hp=80 alive=true'], ['Смертельный урон', '1\ndamage 150', 'hp=0 alive=false'], ['Лечение после смерти', '3\ndamage 120\nheal 50\ndamage 20', 'hp=0 alive=false'], ['Лечение выше максимума', '1\nheal 250', 'hp=100 alive=true']],
    solution: `using System;

class Program
{
    static void Main()
    {
        int hp = 100;
        int n = int.Parse(Console.ReadLine().Trim());
        for (int i = 0; i < n; i++)
        {
            string[] parts = Console.ReadLine().Trim().Split(" ");
            string command = parts[0];
            int value = int.Parse(parts[1]);
            if (hp <= 0) continue;
            if (command == "damage") hp = Math.Clamp(hp - value, 0, 100);
            else if (command == "heal") hp = Math.Clamp(hp + value, 0, 100);
        }
        Console.WriteLine($"hp={hp} alive={(hp > 0 ? "true" : "false")}");
    }
}`,
    quiz: [
      q('q1', ['Где в Unity выполняется физика твёрдых тел?', 'Де в Unity виконується фізика твердих тіл?'], [['В `Update`', 'У `Update`'], ['В `FixedUpdate`', 'У `FixedUpdate`'], ['В `OnDestroy`', 'У `OnDestroy`'], ['В `Awake`', 'У `Awake`']], 1, ['`FixedUpdate` вызывается с фиксированным шагом, синхронизированным с физическим движком.', '`FixedUpdate` викликається з фіксованим кроком, синхронізованим із фізичним рушієм.']),
      q('q2', ['Зачем нужен атрибут `[SerializeField]`?', 'Навіщо потрібен атрибут `[SerializeField]`?'], [['Показывает приватное поле в инспекторе Unity', 'Показує приватне поле в інспекторі Unity'], ['Делает поле статическим', 'Робить поле статичним'], ['Ускоряет компиляцию', 'Прискорює компіляцію'], ['Создаёт новый GameObject', 'Створює новий GameObject']], 0, ['Поле остаётся приватным в коде, но его значение можно задать в редакторе.', 'Поле залишається приватним у коді, але його значення можна задати в редакторі.']),
      q('q3', ['Какой метод вызывается у коллайдера при входе в триггер в 2D?', 'Який метод викликається в колайдера під час входу в тригер у 2D?'], [['`OnCollisionEnter2D`', '`OnCollisionEnter2D`'], ['`OnTriggerEnter2D`', '`OnTriggerEnter2D`'], ['`OnTriggerStay`', '`OnTriggerStay`'], ['`OnMouseEnter2D`', '`OnMouseEnter2D`']], 1, ['Для триггеров (isTrigger) вызывается `OnTriggerEnter2D(Collider2D other)`.', 'Для тригерів (isTrigger) викликається `OnTriggerEnter2D(Collider2D other)`.']),
    ],
    mistakes: [['Изменение `Transform.position` у объекта с `Rigidbody2D` каждый кадр — дрожание и пролёт сквозь коллайдеры.', 'Зміна `Transform.position` в об’єкта з `Rigidbody2D` щокадру — тремтіння й проліт крізь колайдери.'], ['Имя файла скрипта не совпадает с именем класса — компонент не добавляется в инспектор.', 'Ім’я файлу скрипту не збігається з ім’ям класу — компонент не додається до інспектора.'], ['Повторный вызов события смерти при каждом ударе — проверяйте `IsAlive` и вызывайте `Died` один раз.', 'Повторний виклик події смерті за кожного удару — перевіряйте `IsAlive` і викликайте `Died` один раз.']],
    summary: ['Unity строится на GameObject и компонентах. Логика живёт в `MonoBehaviour`, физика — в `FixedUpdate`, а события связывают компоненты без жёстких зависимостей. Компонент `Health` с ограничением значений и однократным событием смерти — типичный пример игровой логики.', 'Unity будується на GameObject і компонентах. Логіка живе в `MonoBehaviour`, фізика — у `FixedUpdate`, а події зв’язують компоненти без жорстких залежностей. Компонент `Health` з обмеженням значень і однократною подією смерті — типовий приклад ігрової логіки.'],
    sources: ['unity-manual', 'unity-scriptref', 'learn-unity', 'ms-csharp-guide'], tags: ['game-development-2d', 'core-csharp'],
  }),

  lesson({
    id: 'unity-3d-1', courseId: 'game-unity', language: 'csharp', runtime: 'csharp', syntax: 'csharp', engine: 'unity', level: 'specialization', order: 2, minutes: 55,
    title: ['Unity для 3D-игр: персонаж, камера, deltaTime и физика', 'Unity для 3D-ігор: персонаж, камера, deltaTime і фізика'],
    goal: ['Научиться двигать 3D-персонажа с учётом времени кадра, настроить камеру, коллайдеры и понять разницу между Transform и CharacterController.', 'Навчитися рухати 3D-персонажа з урахуванням часу кадру, налаштувати камеру, колайдери й зрозуміти різницю між Transform і CharacterController.'],
    theory: `## 3D-сцена и координаты
В 3D к \`Transform\` добавляется ось \`Z\`: \`Vector3(x, y, z)\`. Направления \`Vector3.forward\`, \`right\`, \`up\` задают локальные оси. Камера (\`Camera\`) смотрит из позиции в направлении \`transform.forward\`; для слежения за игроком используют отдельный скрипт, \`Cinemachine\` или \`Vector3.SmoothDamp\`. В сцену добавляют освещение (Directional Light, Light Probes), Skybox и постобработку.

## Движение и время кадра
Скорость в Unity измеряется в единицах в секунду, поэтому перемещение умножают на \`Time.deltaTime\` — время между кадрами. Простое перемещение: \`transform.position += direction * speed * Time.deltaTime;\`. Для физического персонажа используют \`Rigidbody\` (\`linearVelocity\` в \`FixedUpdate\`) или \`CharacterController.Move\`, который обрабатывает столкновения со стенами и склоны. Ввод из новой Input System читают через \`Keyboard.current\` или действиями \`InputAction\`; старый \`Input.GetAxis\` всё ещё встречается в учебных проектах.

## Камера от третьего лица
Камера-«пружина» следует за целью с запаздыванием: \`Vector3.SmoothDamp\` или \`LateUpdate\` после движения персонажа. Вращение мышью выполняют через \`Input.GetAxis("Mouse X")\` / \`Mouse.current.delta\`, ограничивая угол по вертикали. Камера не должна проходить сквозь стены — \`Physics.SphereCast\` от цели к камере и \`Mathf.Clamp\` дистанции решают эту задачу.

## Физика и производительность
Коллайдеры (\`BoxCollider\`, \`CapsuleCollider\`, \`MeshCollider\`) и \`Rigidbody\` с массой, drag и ограничениями rotations задают поведение. Гравитация — \`Physics.gravity\`. Для многих объектов применяйте префабы, пулы объектов и \`CompareTag\` вместо сравнения строк. Профилируйте через Profiler и Frame Debugger.`,
    terms: [
      ['Vector3', 'Структура трёх координат или направления в 3D-пространстве.', 'Структура трьох координат або напрямку в 3D-просторі.'],
      ['Time.deltaTime', 'Время в секундах между предыдущим и текущим кадрами.', 'Час у секундах між попереднім і поточним кадрами.'],
      ['CharacterController', 'Компонент движения персонажа с обработкой столкновений без Rigidbody.', 'Компонент руху персонажа з обробкою зіткнень без Rigidbody.'],
      ['Rigidbody', 'Компонент, подчиняющий объект физическому движку Unity.', 'Компонент, що підпорядковує об’єкт фізичному рушію Unity.'],
      ['LateUpdate', 'Метод жизненного цикла, вызываемый после всех Update (удобен для камеры).', 'Метод життєвого циклу, що викликається після всіх Update (зручний для камери).'],
      ['Cinemachine', 'Пакет виртуальных камер Unity для слежения и композиции кадра.', 'Пакет віртуальних камер Unity для стеження й композиції кадру.'],
    ],
    examples: [[
      'ex1', ['Движение персонажа от третьего лица', 'Рух персонажа від третьої особи'],
      `using UnityEngine;

[RequireComponent(typeof(CharacterController))]
public class PlayerMovement : MonoBehaviour
{
    [SerializeField] private float speed = 5f;
    [SerializeField] private float gravity = -19.62f;
    [SerializeField] private Transform cameraTransform;

    private CharacterController controller;
    private Vector3 velocity;

    private void Awake()
    {
        controller = GetComponent<CharacterController>();
    }

    private void Update()
    {
        float h = Input.GetAxis("Horizontal");
        float v = Input.GetAxis("Vertical");

        Vector3 forward = cameraTransform.forward;
        Vector3 right = cameraTransform.right;
        forward.y = 0f;
        right.y = 0f;
        Vector3 move = (forward.normalized * v + right.normalized * h);

        controller.Move(move * speed * Time.deltaTime);

        if (controller.isGrounded && velocity.y < 0f) velocity.y = -2f;
        velocity.y += gravity * Time.deltaTime;
        controller.Move(velocity * Time.deltaTime);
    }
}`,
      [[8, 'Ссылка на камеру задаётся в инспекторе, чтобы движение шло относительно взгляда.', 'Посилання на камеру задається в інспекторі, щоб рух ішов відносно погляду.'], [25, 'Обнуление `y` у направлений камеры не даёт персонажу лететь вверх или вниз.', 'Занулення `y` у напрямків камери не дає персонажу летіти вгору чи вниз.'], [29, 'Умножение на `Time.deltaTime` делает скорость независимой от FPS.', 'Множення на `Time.deltaTime` робить швидкість незалежною від FPS.'], [32, 'Гравитация накапливается в `velocity.y` и применяется отдельным `Move`.', 'Гравітація накопичується в `velocity.y` і застосовується окремим `Move`.']],
    ]],
    prompt: ['Смоделируйте движение 3D-персонажа по оси X с фиксированным шагом. Программа читает два целых числа `speed ticks`: скорость в единицах в секунду и количество тиков. Один тик длится `0.5` секунды (упрощённый `deltaTime`). Каждый тик позиция увеличивается на `speed * 0.5`. Выведите `x=<позиция>` с одним знаком после точки (например, `x=6.0`).', 'Змоделюйте рух 3D-персонажа по осі X із фіксованим кроком. Програма читає два цілих числа `speed ticks`: швидкість в одиницях за секунду й кількість тіків. Один тік триває `0.5` секунди (спрощений `deltaTime`). Кожен тік позиція збільшується на `speed * 0.5`. Виведіть `x=<позиція>` з одним знаком після точки (наприклад, `x=6.0`).'],
    hints: [['Прочитайте строку и разделите её: `string[] parts = Console.ReadLine().Trim().Split(" ");`.', 'Прочитайте рядок і розділіть його: `string[] parts = Console.ReadLine().Trim().Split(" ");`.'], ['Используйте `double x = 0;` и в цикле `for (int i = 0; i < ticks; i++) x += speed * 0.5;`.', 'Використовуйте `double x = 0;` і в циклі `for (int i = 0; i < ticks; i++) x += speed * 0.5;`.'], ['Формат: `Console.WriteLine($"x={x:F1}");` — точка не зависит от локали в .NET.', 'Формат: `Console.WriteLine($"x={x:F1}");` — крапка не залежить від локалі в .NET.']],
    explanation: ['Каждый тик добавляет к позиции перемещение `speed * dt`, где `dt = 0.5` секунды. Суммарное перемещение равно `speed * ticks * 0.5`. В Unity аналогичный расчёт выполняется каждый кадр с `Time.deltaTime`, поэтому скорость не зависит от частоты кадров.', 'Кожен тік додає до позиції переміщення `speed * dt`, де `dt = 0.5` секунди. Сумарне переміщення дорівнює `speed * ticks * 0.5`. У Unity аналогічний розрахунок виконується щокадру з `Time.deltaTime`, тому швидкість не залежить від частоти кадрів.'],
    tests: [['Скорость 4, три тика', '4 3', 'x=6.0'], ['Один тик', '5 1', 'x=2.5'], ['Нулевая скорость', '0 10', 'x=0.0']],
    solution: `using System;
using System.Globalization;

class Program
{
    static void Main()
    {
        string[] parts = Console.ReadLine().Trim().Split(" ");
        double speed = double.Parse(parts[0], CultureInfo.InvariantCulture);
        int ticks = int.Parse(parts[1]);
        double x = 0;
        for (int i = 0; i < ticks; i++)
        {
            x += speed * 0.5;
        }
        Console.WriteLine("x=" + x.ToString("F1", CultureInfo.InvariantCulture));
    }
}`,
    quiz: [
      q('q1', ['Почему перемещение умножают на `Time.deltaTime`?', 'Чому переміщення множать на `Time.deltaTime`?'], [['Чтобы скорость не зависела от FPS', 'Щоб швидкість не залежала від FPS'], ['Чтобы включить гравитацию', 'Щоб увімкнути гравітацію'], ['Чтобы камера двигалась плавнее', 'Щоб камера рухалася плавніше'], ['Это требование синтаксиса C#', 'Це вимога синтаксису C#']], 0, ['`deltaTime` — время кадра; умножение переводит скорость «в секунду» в перемещение за кадр.', '`deltaTime` — час кадру; множення переводить швидкість «за секунду» в переміщення за кадр.']),
      q('q2', ['В каком методе удобно обновлять позицию камеры, следующей за игроком?', 'У якому методі зручно оновлювати позицію камери, що слідує за гравцем?'], [['`Awake`', '`Awake`'], ['`LateUpdate`', '`LateUpdate`'], ['`OnDestroy`', '`OnDestroy`'], ['`Start`', '`Start`']], 1, ['`LateUpdate` вызывается после всех `Update`, поэтому персонаж уже переместился.', '`LateUpdate` викликається після всіх `Update`, тому персонаж уже перемістився.']),
      q('q3', ['Чем `CharacterController` отличается от `Rigidbody`?', 'Чим `CharacterController` відрізняється від `Rigidbody`?'], [['Это одно и то же', 'Це те саме'], ['Он двигает персонажа через `Move` и обрабатывает столкновения без физического тела', 'Він рухає персонажа через `Move` і обробляє зіткнення без фізичного тіла'], ['Он работает только в 2D', 'Він працює лише у 2D'], ['Он отвечает за рендеринг', 'Він відповідає за рендеринг']], 1, ['`CharacterController` — кинематический контроллер, удобный для персонажей от третьего лица.', '`CharacterController` — кінематичний контролер, зручний для персонажів від третьої особи.']),
    ],
    mistakes: [['Забытое умножение на `Time.deltaTime` — на быстром компьютере персонаж движется быстрее.', 'Забуте множення на `Time.deltaTime` — на швидкому комп’ютері персонаж рухається швидше.'], ['Использование `cameraTransform.forward` без обнуления `y` — персонаж «взлетает» при взгляде вниз или вверх.', 'Використання `cameraTransform.forward` без занулення `y` — персонаж «злітає» під час погляду вниз або вгору.'], ['Перемещение физического `Rigidbody` напрямую через `transform.position` в `Update`.', 'Переміщення фізичного `Rigidbody` напряму через `transform.position` в `Update`.']],
    summary: ['В 3D-игре персонаж движется в мировых координатах с учётом `Time.deltaTime`, камера обновляется в `LateUpdate`, а физика работает через `Rigidbody` или `CharacterController`. Разделяйте ввод, движение и камеру по компонентам.', 'У 3D-грі персонаж рухається у світових координатах із урахуванням `Time.deltaTime`, камера оновлюється в `LateUpdate`, а фізика працює через `Rigidbody` або `CharacterController`. Розділяйте введення, рух і камеру за компонентами.'],
    sources: ['unity-manual', 'unity-scriptref', 'learn-unity', 'ms-csharp-guide'], tags: ['game-development-3d', 'core-csharp'],
  }),
];
