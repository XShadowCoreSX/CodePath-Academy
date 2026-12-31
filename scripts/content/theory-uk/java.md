=== java-b1 ===
## JDK, JRE та JVM                          
Вихідний файл `.java` компілюється компілятором `javac` у байт-код `.class`, який виконує **Java Virtual Machine (JVM)**. Завдяки цьому байт-код працює на Windows, Linux і macOS без перекомпіляції. **JDK** містить компілятор та інструменти, **JRE** — лише середовище виконання. Команди: `javac Main.java`, потім `java Main`. У застосунку CodePath Academy використовується встановлений JDK.

## Структура програми
Будь-яка програма починається з класу; точка входу — `public static void main(String[] args)`. Ім’я файлу з `public`-класом має збігатися з іменем класу: `public class Main` живе в `Main.java`. Java чутлива до регістру.

## Типи та змінні
Примітивні типи: `byte`, `short`, `int`, `long`, `float`, `double`, `char`, `boolean`. Посилальні типи: `String`, масиви, класи, інтерфейси. Java суворо статично типізована: `int x = "text";` не скомпілюється. Цілочисельне ділення `5 / 2` дає `2`; для дробового результату потрібен хоча б один операнд `double`. Для великих цілих використовуйте `long` із суфіксом `L`.

## Введення та керуючі конструкції
Введення з консолі зручно читати через `java.util.Scanner`: `Scanner sc = new Scanner(System.in); int n = sc.nextInt();`. Для рядків використовуйте `sc.nextLine()`. Умови: `if`, `else if`, `switch` (підтримує `->`). Цикли: `for`, `while`, `do ... while`, а також розширений `for (int x : array)`. Умова в `if` має бути `boolean`, тому `if (x = 5)` не скомпілюється.

=== java-b2 ===
## Методи                       
Метод оголошується всередині класу: `static int add(int a, int b) { return a + b; }`. `static` означає, що метод належить класу й викликається без створення об’єкта. Java передає аргументи **за значенням**: для примітивів копіюється значення, для об’єктів — копія посилання, тому метод може змінити стан об’єкта, але не перепризначити посилання коду, що викликає.

## Масиви
`int[] numbers = new int[5];` — масив фіксованої довжини з полем `length`. Індекси від `0` до `length - 1`; вихід за межі спричиняє `ArrayIndexOutOfBoundsException`. Ініціалізація: `int[] primes = {2, 3, 5, 7};`. Для копіювання використовуйте `Arrays.copyOf` або `System.arraycopy`.

## Колекції
`ArrayList<T>` — динамічний масив (`add`, `remove`, `get`, `size`), `HashMap<K,V>` — хеш-таблиця (`put`, `get`, `getOrDefault`, `containsKey`), `HashSet<T>` — множина унікальних елементів, `LinkedHashMap` зберігає порядок вставлення. Усі вони містяться в `java.util`. Для перебору використовуйте `for-each` або `forEach`.

## Рядки
`String` незмінний: `trim()`, `split()`, `substring()`, `toUpperCase()`, `equals()` повертають нові рядки або значення. Порівнюйте вміст через `equals`, а не `==`. Для частих конкатенацій у циклі застосовуйте `StringBuilder` (`append`, `toString`), тому що кожна операція `+` створює новий об’єкт.

## Винятки
Винятки бувають перевірюваними (нащадки `Exception`, крім `RuntimeException`) та неперевіреними (`RuntimeException`, `Error`). Конструкція `try / catch / finally` перехоплює помилки; `try-with-resources` автоматично закриває ресурси, що реалізують `AutoCloseable`. Не залишайте порожній `catch`.

=== java-i1 ===
## Класи та інкапсуляція                                               
Клас описує поля та методи. Модифікатори доступу: `public`, `protected`, `private` та пакетний (за замовчуванням). Поля роблять `private`, а доступ надають через методи та властивості-геттери/сеттери. `final` у поля забороняє повторне присвоєння, `final` у класу — успадкування, `final` у методу — перевизначення. Конструктор ініціалізує об’єкт; `this` розрізняє поле й параметр з однаковим іменем.

## Успадкування та поліморфізм
У Java одиночне успадкування класів: `class Dog extends Animal`. Усі методи за замовчуванням віртуальні, а анотація `@Override` перевіряє, що метод справді перевизначає батьківський. Абстрактний клас (`abstract`) може містити абстрактні методи без реалізації й не створюється через `new`. Змінна базового типу зберігає об’єкт нащадка, а виклик методу диспетчеризується за фактичним типом об’єкта.

## Інтерфейси
Інтерфейс задає контракт: `interface Shape { double area(); }`. Клас реалізує інтерфейс через `implements` і може реалізувати кілька інтерфейсів. З Java 8 інтерфейси можуть містити `default`- та `static`-методи. Програмуйте на рівні інтерфейсів: `List<Shape> shapes = new ArrayList<>();`.

## Записи та переліки
`record Point(int x, int y) {}` автоматично створює конструктор, геттери `x()`, `y()`, `equals`, `hashCode` і `toString` — ідеально для незмінних DTO. `enum` задає фіксований набір констант із полями та методами. Для порівняння об’єктів за значенням перевизначайте `equals` і `hashCode` узгоджено.

=== java-i2 ===
## Каркас колекцій        
`List` (`ArrayList`, `LinkedList`) зберігає впорядковані елементи з дублікатами; `Set` (`HashSet`, `LinkedHashSet`, `TreeSet`) — унікальні; `Map` (`HashMap`, `LinkedHashMap`, `TreeMap`) — пари «ключ — значення»; `Deque` (`ArrayDeque`) — черга/стек. Вибирайте інтерфейс в оголошенні змінної та конкретну реалізацію під час створення: `Map<String, Integer> scores = new HashMap<>();`.

## Generics
Узагальнення забезпечують типобезпеку під час компіляції: `List<String> names = new ArrayList<>();` не дозволить додати числове значення. Можна писати власні узагальнені класи та методи: `class Box<T> { T value; }`, `static <T> T first(List<T> list)`. Wildcards `? extends Number` (читання) і `? super Integer` (запис) керують варіантністю.

## Лямбди та функціональні інтерфейси
Лямбда `x -> x * x` реалізує функціональний інтерфейс з одним абстрактним методом. Стандартні: `Function<T,R>`, `Predicate<T>`, `Consumer<T>`, `Supplier<T>`, `Comparator<T>`. Посилання на методи: `String::length`, `Integer::parseInt`, `System.out::println`.

## Stream API
Stream — конвеєр операцій над даними: джерело (`list.stream()`), проміжні операції (`filter`, `map`, `sorted`, `distinct`, `limit`) і термінальні (`collect`, `toList`, `sum`, `count`, `forEach`, `anyMatch`). Проміжні операції ліниві та виконуються лише при термінальній. Числові потоки `IntStream` мають `sum`, `average`, `range`. Стрими не можна використовувати повторно після термінальної операції.

## Винятки
Перевірювані винятки (`IOException`) вимагають `throws` або `try/catch`. Неперевірювані (`IllegalArgumentException`, `NullPointerException`) сигналізують про помилки програми. Використовуйте `try-with-resources` для файлів і потоків, не придушуйте винятки порожнім `catch`, а для користувацьких помилок створюйте власні класи, що успадковують `RuntimeException` або `Exception`.

=== java-a1 ===
## JVM і пам’ять                             
JVM керує пам’яттю автоматично. Основні області: **heap** (об’єкти), **stack** (фрейми методів і локальні змінні кожного потоку), **metaspace** (метадані класів), **code cache** (JIT-код). Збирач сміття (G1, ZGC, Shenandoah) звільняє об’єкти, на які немає досяжних посилань. Локальні змінні живуть, доки досяжні; статичні поля та довгоживучі колекції — часта причина витоків пам’яті.

## Багатопотоковість
Потік створюється через `Thread`, `Runnable`, `Callable` або пул `ExecutorService`. У прикладному коді використовуйте `Executors.newFixedThreadPool`, `CompletableFuture`, паралельні потоки та віртуальні потоки (Java 21). Спільні змінні дані вимагають синхронізації: `synchronized`, `ReentrantLock`, `AtomicInteger`, `ConcurrentHashMap`, `volatile`. Ключове слово `volatile` гарантує видимість, але не атомарність `count++`.

## Продуктивність і профілювання
Вимірюйте, а не вгадуйте: JFR (Java Flight Recorder), `jcmd`, `jstack`, VisualVM, async-profiler, JMH для мікробенчмарків. Часті проблеми: зайві алокації в гарячих циклах, конкатенація рядків, неправильні структури даних, надмірна синхронізація, витоки через статичні колекції.

## Патерни та архітектура
SOLID, Dependency Injection (Spring, Dagger, ручний конструктор), Strategy, Factory, Builder, Repository, Observer. Шари: контролер → сервіс → репозиторій; DTO відокремлюють API від сутностей. Не перетворюйте застосунок на «божественний клас».

## JUnit 5
Тести розміщують у `src/test/java`, методи позначають `@Test`, перевірки — `assertEquals`, `assertThrows`, `assertAll`. `@ParameterizedTest` з `@ValueSource`/`@CsvSource` перевіряє набір входів. Запуск: `mvn test` або `gradle test`. Тести мають бути швидкими, незалежними й детермінованими.

=== java-s1 ===
## Структура Android-застосунку                
Android-застосунок збирається Gradle в APK або Android App Bundle (AAB). Ключові частини: `AndroidManifest.xml` (дозволи, активності, точка входу), вихідний код на Java/Kotlin, ресурси (`res/layout`, `res/values`, зображення) та залежності. **Activity** — екран із користувацьким інтерфейсом; **Service**, **BroadcastReceiver** і **ContentProvider** — інші компоненти. Сучасний підхід — Single-Activity + фрагменти або Jetpack Compose (Kotlin).

## Життєвий цикл Activity
Методи життєвого циклу: `onCreate` (ініціалізація, `setContentView`), `onStart`, `onResume` (екран активний), `onPause`, `onStop`, `onDestroy`. При повороті екрана активність перестворюється, якщо не обробити зміну конфігурації або не зберегти стан у `ViewModel`/`onSaveInstanceState`. Ресурси звільняють в `onDestroy`/`onStop`, важкі операції виконують у фоні (`ExecutorService`, корутини), а UI оновлюють у головному потоці.

## Макети та списки
Інтерфейс описується XML-макетами (`ConstraintLayout`, `LinearLayout`) або Compose. `TextView`, `EditText`, `Button`, `RecyclerView` — базові елементи. `RecyclerView` з адаптером і `ViewHolder` ефективно відображає довгі списки, повторно використовуючи елементи. Для навігації використовують `Intent` (явні й неявні) та Navigation Component.

## Публікація
Перед релізом: налаштувати підпис (keystore), зменшити розмір (R8/ProGuard), перевірити дозволи, протестувати на різних версіях Android і екранах, заповнити картку в Google Play Console, підготувати політику конфіденційності. Для публікації потрібен акаунт розробника Google Play.

=== java-s2 ===
## Платформа плагінів                             
Плагіни для Minecraft Java Edition створюються на Java (Paper API — сучасний форк Spigot/Bukkit). Проєкт збирається Maven або Gradle, а головний клас успадковує `JavaPlugin`. Файл `plugin.yml` (або `paper-plugin.yml`) описує ім’я, версію, головний клас, команди та дозволи. Готовий JAR поміщають у папку `plugins/` сервера.

## Події
Сервер викликає **події** при діях гравців і світу: `PlayerJoinEvent`, `PlayerMoveEvent`, `BlockBreakEvent`, `EntityDamageByEntityEvent`. Обробник — метод з анотацією `@EventHandler`, зареєстрований через `getServer().getPluginManager().registerEvents(listener, this)`. Події можна скасовувати (`event.setCancelled(true)`) для типів, що це підтримують. Не виконуйте важкі операції в головному потоці сервера — використовуйте асинхронні задачі `runTaskAsynchronously`, а зміни світу виконуйте в основному потоці.

## Команди та дозволи
Команди оголошуються в `plugin.yml` і обробляються в `onCommand(CommandSender sender, Command command, String label, String[] args)` або через сучасний Brigadier/Lifecycle API в Paper. `sender.hasPermission("myplugin.heal")` перевіряє право. `CommandSender` може бути гравцем (`Player`) або консоллю, тому перевіряйте тип перед приведенням. Повідомлення надсилають через `sender.sendMessage(Component.text(...))`.

## Типова структура
`Main` реєструє команди та слухачів; окремі класи реалізують `CommandExecutor` і `Listener`; конфігурація зберігається в `config.yml` і читається через `getConfig()`. Зберігайте дані гравців у `Map<UUID, ...>` або зовнішній базі, а не в статичних полях.
