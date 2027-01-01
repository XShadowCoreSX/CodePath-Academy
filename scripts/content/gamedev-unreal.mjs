import { lesson, q } from './lib.mjs';

// Unreal Engine: два урока (2D и 3D). Примеры — C++ в стиле Unreal (UCLASS/AActor),
// практика — исполняемая консольная симуляция на стандартном C++17.

export const GAMEDEV_UNREAL = [
  lesson({
    id: 'unreal-2d-1', courseId: 'game-unreal', language: 'cpp', runtime: 'cpp', syntax: 'cpp', engine: 'unreal', level: 'specialization', order: 1, minutes: 55,
    title: ['Unreal Engine для 2D: акторы, компоненты, очки и сбор предметов', 'Unreal Engine для 2D: актори, компоненти, очки й збирання предметів'],
    goal: ['Понять модель акторов и компонентов Unreal, научиться оформлять классы с `UCLASS`/`UPROPERTY` и реализовать сбор предметов с начислением очков.', 'Зрозуміти модель акторів і компонентів Unreal, навчитися оформлювати класи з `UCLASS`/`UPROPERTY` і реалізувати збирання предметів із нарахуванням очок.'],
    theory: `## Акторы, компоненты, уровни
В Unreal всё, что размещено на уровне и имеет трансформ, — **актор** (\`AActor\`). Актор содержит **компоненты**: \`USceneComponent\` задаёт иерархию трансформов, \`UStaticMeshComponent\`/\`UPaperSpriteComponent\` отвечают за внешний вид, \`USphereComponent\`/\`UBoxComponent\` — за коллизии, \`UCameraComponent\` — за камеру. Логика наследуется от \`AActor\` или \`ACharacter\`. **Blueprint** — визуальный наследник C++-класса: код задаёт основу, дизайнеры настраивают параметры и ассеты.

## C++ и рефлексия Unreal
Unreal Build Tool компилирует модули; заголовки генерируют рефлексию через \`UCLASS()\`, \`USTRUCT()\`, \`UPROPERTY()\`, \`UFUNCTION()\`. Макросы обязательны, чтобы свойства были видны редактору и сборщику мусора. В заголовке подключают \`"Coin.generated.h"\` последним, а конструктор инициализирует компоненты через \`CreateDefaultSubobject<T>(TEXT("Name"))\`. В \`BeginPlay()\` подключают делегаты, в \`Tick(float DeltaSeconds)\` обновляют логику.

## 2D в Unreal: Paper2D
Для 2D используют **Paper2D**: \`UPaperSpriteComponent\` и \`UPaperFlipbookComponent\` рисуют спрайты, \`UPaperSprite\` задаёт нарезку и коллайдер, камера — ортографическая (\`ProjectionMode = Orthographic\`). Персонаж — \`ACharacter\` или \`APawn\` с \`UFloatingPawnMovement\`/\`UCharacterMovementComponent\`; ввод настраивают в Project Settings → Input (Enhanced Input в UE5). Сбор предметов делают через \`OnComponentBeginOverlap\` сферы-триггера: при пересечении с игроком предмет добавляет очки и вызывает \`Destroy()\`.

## Игровой режим и данные
\`AGameModeBase\` управляет правилами, \`APlayerController\` — вводом и UI, \`UGameInstance\` живёт между уровнями. Очки и здоровье игрока удобно хранить в \`UPlayerState\` или отдельном компоненте, а не в глобальных переменных. Не вызывайте тяжёлые операции в \`Tick\` каждого актора — используйте таймеры \`GetWorldTimerManager().SetTimer\` и события.`,
    terms: [
      ['AActor', 'Базовый класс любого объекта уровня Unreal Engine.', 'Базовий клас будь-якого об’єкта рівня Unreal Engine.'],
      ['UCLASS / UPROPERTY', 'Макросы Unreal, регистрирующие класс и свойство для рефлексии, редактора и GC.', 'Макроси Unreal, що реєструють клас і властивість для рефлексії, редактора й GC.'],
      ['Paper2D', 'Плагин Unreal для 2D-спрайтов, флипбуков и пиксельных миров.', 'Плагін Unreal для 2D-спрайтів, фліпбуків і піксельних світів.'],
      ['AGameModeBase', 'Класс правил игры на сервере: спавн, счёт, условия победы.', 'Клас правил гри на сервері: спавн, рахунок, умови перемоги.'],
      ['Делегат', 'Типобезопасный указатель на функцию/событие в C++ Unreal.', 'Типобезпечний вказівник на функцію/подію в C++ Unreal.'],
      ['Blueprint', 'Визуальные ассеты и скрипты, наследующие C++-классы Unreal.', 'Візуальні асети й скрипти, що успадковують C++-класи Unreal.'],
    ],
    examples: [[
      'ex1', ['Актор монеты с начислением очков', 'Актор монети з нарахуванням очок'],
      `// Coin.h
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Coin.generated.h"

class USphereComponent;
class UPaperSpriteComponent;

UCLASS()
class MYGAME_API ACoin : public AActor
{
    GENERATED_BODY()

public:
    ACoin();

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Coin")
    int32 ScoreValue = 10;

protected:
    virtual void BeginPlay() override;

    UFUNCTION()
    void OnOverlap(UPrimitiveComponent* OverlappedComponent, AActor* OtherActor,
        UPrimitiveComponent* OtherComp, int32 OtherBodyIndex, bool bFromSweep,
        const FHitResult& SweepResult);

private:
    UPROPERTY(VisibleAnywhere)
    TObjectPtr<USphereComponent> Trigger;

    UPROPERTY(VisibleAnywhere)
    TObjectPtr<UPaperSpriteComponent> Sprite;
};

// Coin.cpp
ACoin::ACoin()
{
    PrimaryActorTick.bCanEverTick = false;
    Trigger = CreateDefaultSubobject<USphereComponent>(TEXT("Trigger"));
    Trigger->SetSphereRadius(32.f);
    Trigger->SetCollisionProfileName(TEXT("OverlapAllDynamic"));
    RootComponent = Trigger;

    Sprite = CreateDefaultSubobject<UPaperSpriteComponent>(TEXT("Sprite"));
    Sprite->SetupAttachment(Trigger);
}

void ACoin::BeginPlay()
{
    Super::BeginPlay();
    Trigger->OnComponentBeginOverlap.AddDynamic(this, &ACoin::OnOverlap);
}

void ACoin::OnOverlap(UPrimitiveComponent*, AActor* OtherActor, UPrimitiveComponent*,
    int32, bool, const FHitResult&)
{
    if (OtherActor && OtherActor != this)
    {
        // В реальном проекте: OtherActor->GetComponentByClass<UPlayerScore>()
        Destroy();
    }
}`,
      [[19, '`UPROPERTY(EditAnywhere)` открывает значение очков для настройки в редакторе.', '`UPROPERTY(EditAnywhere)` відкриває значення очок для налаштування в редакторі.'], [25, '`UFUNCTION()` обязателен для метода-обработчика делегата пересечения.', '`UFUNCTION()` обов’язковий для методу-обробника делегата перетину.'], [42, '`CreateDefaultSubobject` создаёт встроенный компонент в конструкторе актора.', '`CreateDefaultSubobject` створює вбудований компонент у конструкторі актора.'], [54, '`AddDynamic` связывает событие компонента с методом `OnOverlap`.', '`AddDynamic` зв’язує подію компонента з методом `OnOverlap`.'], [63, '`Destroy()` удаляет актор монеты после сбора.', '`Destroy()` видаляє актор монети після збирання.']],
    ]],
    prompt: ['Смоделируйте подсчёт очков в консольной C++-программе. Программа читает `n`, затем `n` целых чисел — стоимость собранных предметов. Выведите `score=<сумма очков>`. Отрицательные значения игнорируются (предмет не может уменьшать счёт).', 'Змоделюйте підрахунок очок у консольній C++-програмі. Програма читає `n`, потім `n` цілих чисел — вартість зібраних предметів. Виведіть `score=<сума очок>`. Від’ємні значення ігноруються (предмет не може зменшувати рахунок).'],
    hints: [['Прочитайте количество: `int n; std::cin >> n;`, затем цикл `for (int i = 0; i < n; ++i)`.', 'Прочитайте кількість: `int n; std::cin >> n;`, потім цикл `for (int i = 0; i < n; ++i)`.'], ['Если `value > 0`, добавляйте к `long long score`.', 'Якщо `value > 0`, додавайте до `long long score`.'], ['Вывод: `std::cout << "score=" << score << \'\\n\';`.', 'Виведення: `std::cout << "score=" << score << \'\\n\';`.']],
    explanation: ['Цикл читает стоимость каждого собранного предмета и накапливает очки, пропуская неположительные значения. В Unreal эта логика живёт в компоненте или \`AGameModeBase\`: обработчик пересечения вызывает \`AddScore(ScoreValue)\`, а не складывает числа вручную.', 'Цикл читає вартість кожного зібраного предмета й накопичує очки, пропускаючи непозитивні значення. В Unreal ця логіка живе в компоненті або \`AGameModeBase\`: обробник перетину викликає \`AddScore(ScoreValue)\`, а не додає числа вручну.'],
    tests: [['Три предмета', '3 10 20 5', 'score=35'], ['Есть отрицательный', '4 10 -5 7 3', 'score=20'], ['Только отрицательные', '2 -1 -9', 'score=0']],
    solution: `#include <iostream>
using namespace std;

int main()
{
    int n;
    cin >> n;
    long long score = 0;
    for (int i = 0; i < n; ++i)
    {
        int value;
        cin >> value;
        if (value > 0) score += value;
    }
    cout << "score=" << score << '\\n';
    return 0;
}`,
    quiz: [
      q('q1', ['Какой макрос делает класс или структуру видимыми для рефлексии Unreal?', 'Який макрос робить клас або структуру видимими для рефлексії Unreal?'], [['`UCLASS()` / `USTRUCT()`', '`UCLASS()` / `USTRUCT()`'], ['`#pragma once`', '`#pragma once`'], ['`UPROPERTY()`', '`UPROPERTY()`'], ['`GENERATED_BODY()` только', 'Лише `GENERATED_BODY()`']], 0, ['`UCLASS()` и `USTRUCT()` регистрируют типы, а `GENERATED_BODY()` добавляет сгенерированный код внутрь типа.', '`UCLASS()` і `USTRUCT()` реєструють типи, а `GENERATED_BODY()` додає згенерований код усередину типу.']),
      q('q2', ['Что такое `AGameModeBase`?', 'Що таке `AGameModeBase`?'], [['Компонент рендеринга', 'Компонент рендерингу'], ['Класс правил игры на сервере', 'Клас правил гри на сервері'], ['Плагин для 2D-спрайтов', 'Плагін для 2D-спрайтів'], ['Формат файла уровня', 'Формат файлу рівня']], 1, ['GameMode определяет правила матча, спавн игроков и условия победы.', 'GameMode визначає правила матчу, спавн гравців і умови перемоги.']),
      q('q3', ['Какой плагин Unreal используется для 2D-спрайтовых игр?', 'Який плагін Unreal використовується для 2D-спрайтових ігор?'], [['Paper2D', 'Paper2D'], ['Niagara', 'Niagara'], ['Chaos', 'Chaos'], ['MetaSounds', 'MetaSounds']], 0, ['Paper2D добавляет спрайты, флипбуки и тайлмапы для 2D.', 'Paper2D додає спрайти, фліпбуки й тайлмапи для 2D.']),
    ],
    mistakes: [['Забытый `GENERATED_BODY()` или неправильный порядок include (`Coin.generated.h` последним) — ошибки сборки UHT.', 'Забутий `GENERATED_BODY()` або неправильний порядок include (`Coin.generated.h` останнім) — помилки збірки UHT.'], ['Хранение указателей на акторы в обычных полях без `UPROPERTY()` — сборщик мусора может удалить объект.', 'Зберігання вказівників на актори в звичайних полях без `UPROPERTY()` — збирач сміття може видалити об’єкт.'], ['Тяжёлые вычисления в `Tick` каждого актора вместо событий и таймеров.', 'Важкі обчислення в `Tick` кожного актора замість подій і таймерів.']],
    summary: ['Unreal строится на акторах и компонентах. C++-классы оформляются макросами рефлексии, 2D-игры используют Paper2D, а игровые правила и очки стоит держать в GameMode/PlayerState и обновлять по событиям.', 'Unreal будується на акторах і компонентах. C++-класи оформлюються макросами рефлексії, 2D-ігри використовують Paper2D, а ігрові правила й очки варто тримати в GameMode/PlayerState й оновлювати за подіями.'],
    sources: ['unreal-docs', 'unreal-cpp', 'cppreference', 'ms-cpp'], tags: ['game-development-2d', 'core-cpp'],
  }),

  lesson({
    id: 'unreal-3d-1', courseId: 'game-unreal', language: 'cpp', runtime: 'cpp', syntax: 'cpp', engine: 'unreal', level: 'specialization', order: 2, minutes: 60,
    title: ['Unreal Engine для 3D: персонаж, физика, прыжок и фиксированный шаг', 'Unreal Engine для 3D: персонаж, фізика, стрибок і фіксований крок'],
    goal: ['Понять, как в Unreal устроены 3D-персонаж, гравитация и прыжок, и смоделировать движение с фиксированным шагом симуляции.', 'Зрозуміти, як в Unreal влаштовані 3D-персонаж, гравітація й стрибок, і змоделювати рух із фіксованим кроком симуляції.'],
    theory: `## Персонаж и камера
3D-персонаж в Unreal обычно наследуется от \`ACharacter\` — у него уже есть \`UCapsuleComponent\` (капсула коллизии), \`USkeletalMeshComponent\` (модель), \`UCharacterMovementComponent\` (ходьба, бег, прыжок, полёт, плавание) и \`USpringArmComponent\` с \`UCameraComponent\` для камеры от третьего лица. Компонент движения настраивается в конструкторе: \`JumpZVelocity\`, \`AirControl\`, \`GravityScale\`, \`MaxWalkSpeed\`. Наследование от \`ACharacter\` экономит недели разработки по сравнению с самописной физикой.

## Ввод и Enhanced Input
В UE5 ввод описывают **Input Actions** (например, \`IA_Move\`, \`IA_Jump\`) и **Input Mapping Contexts**, привязывающими клавиши и оси. В \`SetupPlayerInputComponent\` действия привязывают к методам \`Move(const FInputActionValue&)\` и \`StartJump()\`. Направление движения преобразуют из локального в мировое через контроллер (\`GetControlRotation\`), а \`AddMovementInput(Direction, Scale)\` передаёт намерение в \`CharacterMovementComponent\`. Старый Input Axis/Action всё ещё поддерживается, но Enhanced Input — рекомендуемый путь.

## Симуляция и Tick
\`Tick(float DeltaSeconds)\` вызывается каждый кадр; физика персонажа обновляется внутри CharacterMovement. Сервер в сетевой игре авторитетен: клиент отправляет ввод, сервер симулирует движение и реплицирует результат (\`Replication\`). Для детерминированной логики и тестов удобно использовать фиксированный шаг: например, 100 мс, как в учебной практике. \`DeltaSeconds\` умножается на скорость и гравитацию, а ограничение кадрового времени (\`MaxDeltaTime\`) защищает от «телепортации» после лага.

## Уровни, свет и сборка
Уровень (\`.umap\`) содержит акторы, освещение (Lumen), туман, ландшафт. Проект собирается через Unreal Build Tool и Cook: \`Development\`/\`Shipping\` конфигурации, упаковка в Windows-пакет. Профилируйте через Unreal Insights и Stat-команды (\`stat fps\`, \`stat unit\`), оптимизируйте количество draw calls, тени и Nanite/Lumen под целевое железо.`,
    terms: [
      ['ACharacter', 'Базовый класс персонажа Unreal с капсулой крана и CharacterMovement.', 'Базовий клас персонажа Unreal із капсулою й CharacterMovement.'],
      ['CharacterMovementComponent', 'Компонент ходьбы, прыжков, гравитации и плавания персонажа.', 'Компонент ходьби, стрибків, гравітації й плавання персонажа.'],
      ['Enhanced Input', 'Современная система ввода UE5 через Input Actions и Mapping Contexts.', 'Сучасна система введення UE5 через Input Actions і Mapping Contexts.'],
      ['SpringArm', 'Компонент-«удочка», удерживающий камеру на расстоянии и обходящий препятствия.', 'Компонент-«вудка», що утримує камеру на відстані й обходить перешкоди.'],
      ['Cook', 'Этап подготовки ассетов и уровней к упаковке игры.', 'Етап підготовки асетів і рівнів до пакування гри.'],
      ['Unreal Insights', 'Встроенный инструмент профилирования производительности Unreal.', 'Вбудований інструмент профілювання продуктивності Unreal.'],
    ],
    examples: [[
      'ex1', ['Прыжок и гравитация в ACharacter', 'Стрибок і гравітація в ACharacter'],
      `// MyCharacter.h
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "MyCharacter.generated.h"

UCLASS()
class MYGAME_API AMyCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    AMyCharacter();

protected:
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

    void Move(const FInputActionValue& Value);
    void StartJump();
    void StopJump();
};

// MyCharacter.cpp (фрагмент)
AMyCharacter::AMyCharacter()
{
    UCharacterMovementComponent* MoveComp = GetCharacterMovement();
    MoveComp->MaxWalkSpeed = 600.f;
    MoveComp->JumpZVelocity = 700.f;
    MoveComp->AirControl = 0.35f;
    MoveComp->GravityScale = 1.f;
}

void AMyCharacter::StartJump()
{
    Jump();
}

void AMyCharacter::StopJump()
{
    StopJumping();
}

void AMyCharacter::Move(const FInputActionValue& Value)
{
    const FVector2D Input = Value.Get<FVector2D>();
    const FRotator YawRotation(0, Controller->GetControlRotation().Yaw, 0);
    const FVector Forward = FRotationMatrix(YawRotation).GetUnitAxis(EAxis::X);
    const FVector Right = FRotationMatrix(YawRotation).GetUnitAxis(EAxis::Y);
    AddMovementInput(Forward, Input.Y);
    AddMovementInput(Right, Input.X);
}`,
      [[29, '`JumpZVelocity` задаёт начальную вертикальную скорость прыжка.', '`JumpZVelocity` задає початкову вертикальну швидкість стрибка.'], [36, '`Jump()` учитывает гравитацию и землю через `CharacterMovementComponent`.', '`Jump()` враховує гравітацію й землю через `CharacterMovementComponent`.'], [47, 'Поворот контроллера по рысканью (Yaw) задаёт направление движения в мире.', 'Поворот контролера за рисканням (Yaw) задає напрямок руху у світі.'], [50, '`AddMovementInput` передаёт намерение движения компоненту персонажа.', '`AddMovementInput` передає намір руху до компонента персонажа.']],
    ]],
    prompt: ['Смоделируйте вертикальный прыжок с фиксированным шагом `0.1` секунды в упрощённых единицах. Программа читает `v0 ticks`: начальную скорость вверх и количество шагов симуляции. На каждом шаге скорость уменьшается на `1` (гравитация), затем позиция `z` увеличивается на новую скорость. Выведите `z=<позиция> v=<скорость>` после всех шагов (целые числа).', 'Змоделюйте вертикальний стрибок із фіксованим кроком `0.1` секунди у спрощених одиницях. Програма читає `v0 ticks`: початкову швидкість угору й кількість кроків симуляції. На кожному кроці швидкість зменшується на `1` (гравітація), потім позиція `z` збільшується на нову швидкість. Виведіть `z=<позиція> v=<швидкість>` після всіх кроків (цілі числа).'],
    hints: [['Храните `int z = 0;` и `int v = v0;`.', 'Зберігайте `int z = 0;` і `int v = v0;`.'], ['Порядок важен: сначала `v -= 1;`, затем `z += v;`.', 'Порядок важливий: спочатку `v -= 1;`, потім `z += v;`.'], ['Вывод: `std::cout << "z=" << z << " v=" << v << \'\\n\';`.', 'Виведення: `std::cout << "z=" << z << " v=" << v << \'\\n\';`.']],
    explanation: ['На каждом шаге гравитация сначала уменьшает скорость, а затем скорость изменяет высоту — это простейший метод Эйлера для вертикального движения. Персонаж поднимается, пока скорость положительна, и начинает падать после прохождения вершины. В Unreal этот расчёт выполняет `CharacterMovementComponent` с реальной гравитацией и `JumpZVelocity`.', 'На кожному кроці гравітація спочатку зменшує швидкість, а потім швидкість змінює висоту — це найпростіший метод Ейлера для вертикального руху. Персонаж підіймається, доки швидкість додатна, і починає падати після проходження вершини. У Unreal цей розрахунок виконує `CharacterMovementComponent` із реальною гравітацією й `JumpZVelocity`.'],
    tests: [['Подъём', '5 3', 'z=9 v=2'], ['Полный прыжок вниз', '2 5', 'z=-5 v=-3'], ['Два шага', '10 2', 'z=17 v=8'], ['Нулевая скорость', '0 2', 'z=-3 v=-2']],
    solution: `#include <iostream>
using namespace std;

int main()
{
    int v, ticks;
    cin >> v >> ticks;
    int z = 0;
    for (int i = 0; i < ticks; ++i)
    {
        v -= 1;
        z += v;
    }
    cout << "z=" << z << " v=" << v << '\\n';
    return 0;
}`,
    quiz: [
      q('q1', ['Какой компонент отвечает за ходьбу, прыжок и гравитацию `ACharacter`?', 'Який компонент відповідає за ходьбу, стрибок і гравітацію `ACharacter`?'], [['`UStaticMeshComponent`', '`UStaticMeshComponent`'], ['`UCharacterMovementComponent`', '`UCharacterMovementComponent`'], ['`USceneComponent`', '`USceneComponent`'], ['`UAudioComponent`', '`UAudioComponent`']], 1, ['`CharacterMovementComponent` реализует передвижение персонажа и настраивается в конструкторе.', '`CharacterMovementComponent` реалізує переміщення персонажа й налаштовується в конструкторі.']),
      q('q2', ['Что делает `AddMovementInput`?', 'Що робить `AddMovementInput`?'], [['Мгновенно телепортирует актор', 'Миттєво телепортує актор'], ['Добавляет вектор намерения движения, который обрабатывает movement-компонент', 'Додає вектор наміру руху, який обробляє movement-компонент'], ['Создаёт новый уровень', 'Створює новий рівень'], ['Запускает анимацию', 'Запускає анімацію']], 1, ['Ввод только задаёт направление и масштаб; физика и коллизии остаются за компонентом движения.', 'Введення лише задає напрямок і масштаб; фізика й колізії залишаються за компонентом руху.']),
      q('q3', ['Зачем умножать скорость на `DeltaSeconds` в `Tick`?', 'Навіщо множити швидкість на `DeltaSeconds` у `Tick`?'], [['Чтобы движение не зависело от частоты кадров', 'Щоб рух не залежав від частоти кадрів'], ['Чтобы отключить гравитацию', 'Щоб вимкнути гравітацію'], ['Чтобы включить репликацию', 'Щоб увімкнути реплікацію'], ['DeltaSeconds не используется в Tick', 'DeltaSeconds не використовується в Tick']], 0, ['`DeltaSeconds` — длительность кадра; умножение переводит скорость в перемещение за этот кадр.', '`DeltaSeconds` — тривалість кадру; множення переводить швидкість у переміщення за цей кадр.']),
    ],
    mistakes: [['Самописная физика на `Tick` вместо `CharacterMovementComponent` — сложности с коллизиями и сетевой игрой.', 'Самописна фізика на `Tick` замість `CharacterMovementComponent` — складнощі з колізіями й мережевою грою.'], ['Забытое ограничение большого `DeltaSeconds` после лага — персонаж «проваливается» сквозь пол.', 'Забуте обмеження великого `DeltaSeconds` після лагу — персонаж «провалюється» крізь підлогу.'], ['Вызов `Jump()` без проверки земли в собственном коде — двойные прыжки и рывки.', 'Виклик `Jump()` без перевірки землі у власному коді — подвійні стрибки й ривки.']],
    summary: ['В Unreal 3D-персонаж наследуется от `ACharacter`, ввод приходит через Enhanced Input, а движение и прыжок выполняет `CharacterMovementComponent`. Фиксированный шаг симуляции и умножение на `DeltaSeconds` обеспечивают предсказуемое поведение.', 'В Unreal 3D-персонаж наслідується від `ACharacter`, введення надходить через Enhanced Input, а рух і стрибок виконує `CharacterMovementComponent`. Фіксований крок симуляції й множення на `DeltaSeconds` забезпечують передбачувану поведінку.'],
    sources: ['unreal-docs', 'unreal-cpp', 'cppreference', 'learncpp'], tags: ['game-development-3d', 'core-cpp'],
  }),
];
