=== unreal-2d-1 ===
## Актори, компоненти, рівні
В Unreal усе, що розміщено на рівні й має трансформ, — **актор** (`AActor`). Кожен актор містить **компоненти**: `USceneComponent` задає ієрархію трансформів, `UStaticMeshComponent`/`UPaperSpriteComponent` відповідають за зовнішній вигляд, `USphereComponent`/`UBoxComponent` — за колізії, `UCameraComponent` — за камеру. Логіка гри успадковується від `AActor` або `ACharacter`. **Blueprint** — візуальний спадкоємець C++-класу: код задає основу, дизайнери налаштовують параметри й асети.

## C++ та рефлексія Unreal
Unreal Build Tool компілює модулі; заголовки генерують рефлексію через `UCLASS()`, `USTRUCT()`, `UPROPERTY()`, `UFUNCTION()`. Макроси обов’язкові, щоб властивості були видимі редактору та збирачу сміття. У заголовку підключають `"Coin.generated.h"` останнім, а конструктор ініціалізує всі компоненти через `CreateDefaultSubobject<T>(TEXT("Name"))`. У `BeginPlay()` підключають делегати, у `Tick(float DeltaSeconds)` оновлюють логіку.

## 2D в Unreal: Paper2D
Для 2D використовують **Paper2D**: `UPaperSpriteComponent` і `UPaperFlipbookComponent` малюють спрайти, `UPaperSprite` задає нарізання й колайдер, камера — ортографічна (`ProjectionMode = Orthographic`). Персонаж — `ACharacter` або `APawn` з `UFloatingPawnMovement`/`UCharacterMovementComponent`; ввід налаштовують у Project Settings → Input (Enhanced Input у UE5). Збір предметів роблять через `OnComponentBeginOverlap` сфери-тригера: при перетині з гравцем предмет додає очки й викликає `Destroy()`.

## Ігровий режим і дані
`AGameModeBase` керує правилами, `APlayerController` — вводом і UI, `UGameInstance` живе між рівнями. Очки й здоров’я гравця зручно зберігати в `UPlayerState` або окремому компоненті, а не в глобальних змінних. Не викликайте важкі операції в `Tick` кожного актора — використовуйте таймери `GetWorldTimerManager().SetTimer` і події.

=== unreal-3d-1 ===
## Персонаж і камера
3D-персонаж в Unreal зазвичай успадковується саме від `ACharacter` — у нього вже є `UCapsuleComponent` (капсула колізії), `USkeletalMeshComponent` (модель), `UCharacterMovementComponent` (ходьба, біг, стрибок, політ, плавання) і `USpringArmComponent` з `UCameraComponent` для камери від третьої особи. Компонент руху персонажа налаштовується в конструкторі: `JumpZVelocity`, `AirControl`, `GravityScale`, `MaxWalkSpeed`. Успадкування від `ACharacter` економить цілі тижні розробки порівняно з власною фізикою.

## Ввід і Enhanced Input
У UE5 ввід описують **Input Actions** (наприклад, `IA_Move`, `IA_Jump`) і **Input Mapping Contexts**, що прив’язують клавіші й осі вводу. У `SetupPlayerInputComponent` дії прив’язують до методів `Move(const FInputActionValue&)` і `StartJump()`. Напрямок руху перетворюють із локального у світовий через контролер (`GetControlRotation`), а `AddMovementInput(Direction, Scale)` передає намір у `CharacterMovementComponent`. Старий Input Axis/Action усе ще підтримується, але Enhanced Input — рекомендований шлях.

## Симуляція та Tick
`Tick(float DeltaSeconds)` викликається кожен кадр; фізика персонажа оновлюється всередині CharacterMovement. Сервер у мережевій грі авторитетний: клієнт надсилає ввід, сервер симулює рух і реплікує результат (`Replication`). Для детермінованої логіки й тестів зручно використовувати фіксований крок: наприклад, 100 мс, як у навчальній практиці. `DeltaSeconds` множиться на швидкість і гравітацію, а обмеження кадрового часу (`MaxDeltaTime`) захищає від «телепортації» після лагу.

## Рівні, світло та збірка
Рівень (`.umap`) містить різні актори, освітлення (Lumen), туман, ландшафт. Проєкт збирається через Unreal Build Tool і Cook: `Development`/`Shipping` конфігурації, пакування в Windows-пакет. Профілюйте через Unreal Insights і Stat-команди (`stat fps`, `stat unit`), оптимізуйте кількість draw calls, тіні та Nanite/Lumen під цільове залізо.
