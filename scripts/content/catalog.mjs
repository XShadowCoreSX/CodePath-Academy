import { t } from './lib.mjs';

// Каталог языков, специализаций и игровых движков.
// Учебные маршруты собираются из уроков с соответствующими тегами.

export const LANGUAGES = [
  {
    id: 'csharp', name: 'C#', icon: 'C#', color: '#6d5dfc', accent: '#9b8cff', runtime: 'csharp', extension: '.cs',
    title: t('C# и платформа .NET', 'C# і платформа .NET'),
    tagline: t('Игры на Unity, настольные приложения и серверные API', 'Ігри на Unity, настільні застосунки й серверні API'),
    description: t('Строго типизированный язык для .NET: от консольных программ до Unity, WPF и ASP.NET Core. Подходит для игр, настольных и серверных приложений.', 'Суворо типізована мова для .NET: від консольних програм до Unity, WPF і ASP.NET Core. Підходить для ігор, настільних і серверних застосунків.'),
    specializationIds: ['game-development-2d', 'game-development-3d', 'game-engine-development', 'desktop-development', 'web-development', 'backend-development'],
    projectIds: ['proj-csharp-manager', 'proj-unity-2d', 'proj-csharp-api'],
  },
  {
    id: 'cpp', name: 'C++', icon: 'C++', color: '#1f9d8b', accent: '#5fd3c2', runtime: 'cpp', extension: '.cpp',
    title: t('C++ и системное программирование', 'C++ і системне програмування'),
    tagline: t('Unreal Engine, игровые движки и высокопроизводительные программы', 'Unreal Engine, ігрові рушії та високопродуктивні програми'),
    description: t('Мощный компилируемый язык с ручным управлением памятью. Используется в Unreal Engine, игровых движках, системном ПО и высоконагруженных приложениях.', 'Потужна компільована мова з ручним керуванням пам’яттю. Використовується в Unreal Engine, ігрових рушіях, системному ПЗ і високонавантажених застосунках.'),
    specializationIds: ['game-development-2d', 'game-development-3d', 'game-engine-development', 'desktop-development', 'backend-development'],
    projectIds: ['proj-cpp-console', 'proj-cpp-mini-engine'],
  },
  {
    id: 'java', name: 'Java', icon: 'J', color: '#e07b39', accent: '#ffb27a', runtime: 'java', extension: '.java',
    title: t('Java и JVM', 'Java і JVM'),
    tagline: t('Backend на Spring Boot, Android и корпоративные системы', 'Backend на Spring Boot, Android і корпоративні системи'),
    description: t('Объектно-ориентированный язык для JVM: надёжный backend, Android-приложения, настольные программы и серверные системы.', 'Об’єктно-орієнтована мова для JVM: надійний backend, Android-застосунки, настільні програми й серверні системи.'),
    specializationIds: ['web-development', 'backend-development', 'mobile-development', 'game-development-2d'],
    projectIds: ['proj-java-api', 'proj-java-android-plan'],
  },
  {
    id: 'javascript', name: 'JavaScript', icon: 'JS', color: '#e8b923', accent: '#ffe07a', runtime: 'javascript', extension: '.js',
    title: t('JavaScript, TypeScript и Node.js', 'JavaScript, TypeScript і Node.js'),
    tagline: t('Веб, Electron, Discord-боты, серверы и игры на Phaser', 'Веб, Electron, Discord-боти, сервери й ігри на Phaser'),
    description: t('Язык веба и универсальная экосистема: браузер, Node.js, React-подобные интерфейсы, Electron, Discord-боты и 2D-игры.', 'Мова вебу й універсальна екосистема: браузер, Node.js, інтерфейси, Electron, Discord-боти й 2D-ігри.'),
    specializationIds: ['web-development', 'desktop-development', 'backend-development', 'discord-bots', 'game-development-2d'],
    projectIds: ['proj-js-dashboard', 'proj-js-electron', 'proj-js-discord', 'proj-phaser-game'],
  },
  {
    id: 'python', name: 'Python', icon: 'Py', color: '#3572a5', accent: '#7cc4ff', runtime: 'python', extension: '.py',
    title: t('Python и прикладной ИИ', 'Python і прикладний ШІ'),
    tagline: t('Искусственный интеллект, автоматизация, backend и Pygame', 'Штучний інтелект, автоматизація, backend і Pygame'),
    description: t('Простой и выразительный язык для автоматизации, анализа данных, машинного обучения, веб-API и игр на Pygame.', 'Проста й виразна мова для автоматизації, аналізу даних, машинного навчання, веб-API та ігор на Pygame.'),
    specializationIds: ['ai-ml', 'automation', 'web-development', 'backend-development', 'game-development-2d', 'discord-bots'],
    projectIds: ['proj-python-automation', 'proj-python-ml', 'proj-pygame-game'],
  },
];

export const SPECIALIZATIONS = [
  {
    id: 'game-development-2d', group: 'gamedev', icon: '🎮', color: '#7c5cff',
    title: t('Разработка 2D-игр', 'Розробка 2D-ігор'),
    description: t('Создание двумерных игр: игровой цикл, спрайты, коллизии, уровни, счёт и сборка проектов на Unity, Godot, Phaser и Pygame, а также плагины для Minecraft на Java.', 'Створення двовимірних ігор: ігровий цикл, спрайти, колізії, рівні, рахунок і збирання проєктів на Unity, Godot, Phaser і Pygame, а також плагіни для Minecraft на Java.'),
    languages: ['csharp', 'cpp', 'java', 'javascript', 'python'], engineIds: ['unity', 'godot', 'phaser', 'pygame'], courses: ['game-unity', 'game-godot', 'game-phaser', 'game-pygame'],
  },
  {
    id: 'game-development-3d', group: 'gamedev', icon: '🧊', color: '#4f7cff',
    title: t('Разработка 3D-игр', 'Розробка 3D-ігор'),
    description: t('Трёхмерные миры: персонажи, камеры, физика, освещение и упаковка проектов в Unity, Unreal Engine и Godot.', 'Тривимірні світи: персонажі, камери, фізика, освітлення й пакування проєктів у Unity, Unreal Engine і Godot.'),
    languages: ['csharp', 'cpp'], engineIds: ['unity', 'unreal', 'godot'], courses: ['game-unity', 'game-unreal', 'game-godot'],
  },
  {
    id: 'desktop-development', group: 'directions', icon: '🖥️', color: '#2f9e8f',
    title: t('Разработка настольных приложений', 'Розробка настільних застосунків'),
    description: t('Windows-приложения с удобным интерфейсом: WPF и MVVM на C#, Electron и JavaScript, архитектура приложений и сборка установщиков.', 'Windows-застосунки зі зручним інтерфейсом: WPF і MVVM на C#, Electron і JavaScript, архітектура застосунків і збирання інсталяторів.'),
    languages: ['csharp', 'javascript', 'cpp'], engineIds: [], courses: [],
  },
  {
    id: 'web-development', group: 'directions', icon: '🌐', color: '#2d7ff9',
    title: t('Разработка веб-приложений', 'Розробка веб-застосунків'),
    description: t('От DOM и событий до REST API и веб-фреймворков: JavaScript и TypeScript, ASP.NET Core, Spring Boot, FastAPI и Django.', 'Від DOM і подій до REST API та веб-фреймворків: JavaScript і TypeScript, ASP.NET Core, Spring Boot, FastAPI і Django.'),
    languages: ['javascript', 'csharp', 'java', 'python'], engineIds: [], courses: [],
  },
  {
    id: 'backend-development', group: 'directions', icon: '⚙️', color: '#5a67d8',
    title: t('Разработка серверных приложений', 'Розробка серверних застосунків'),
    description: t('Серверная логика, базы данных, очереди, безопасность и REST API на ASP.NET Core, Spring Boot, Express и FastAPI, а также многопоточность и сети в C++.', 'Серверна логіка, бази даних, черги, безпека й REST API на ASP.NET Core, Spring Boot, Express і FastAPI, а також багатопотоковість і мережі в C++.'),
    languages: ['csharp', 'cpp', 'java', 'javascript', 'python'], engineIds: [], courses: [],
  },
  {
    id: 'mobile-development', group: 'directions', icon: '📱', color: '#3bb273',
    title: t('Разработка мобильных приложений', 'Розробка мобільних застосунків'),
    description: t('Android-разработка на Java: активности, жизненный цикл, макеты, адаптеры списков и подготовка приложения к публикации.', 'Android-розробка на Java: активности, життєвий цикл, макети, адаптери списків і підготовка застосунку до публікації.'),
    languages: ['java'], engineIds: [], courses: [],
  },
  {
    id: 'game-engine-development', group: 'directions', icon: '🛠️', color: '#c05621',
    title: t('Разработка игровых движков', 'Розробка ігрових рушіїв'),
    description: t('Внутреннее устройство движка: игровой цикл, ECS, рендеринг, физика, ресурсы и архитектура на C++ и GDScript.', 'Внутрішня будова рушія: ігровий цикл, ECS, рендеринг, фізика, ресурси й архітектура на C++ і GDScript.'),
    languages: ['cpp', 'csharp'], engineIds: ['godot'], courses: ['game-godot'],
  },
  {
    id: 'ai-ml', group: 'directions', icon: '🤖', color: '#9f5cf5',
    title: t('Искусственный интеллект и машинное обучение', 'Штучний інтелект і машинне навчання'),
    description: t('Python для данных и ИИ: NumPy, scikit-learn, PyTorch, подготовка признаков, обучение и честная оценка моделей.', 'Python для даних і ШІ: NumPy, scikit-learn, PyTorch, підготовка ознак, навчання й чесна оцінка моделей.'),
    languages: ['python'], engineIds: [], courses: [],
  },
  {
    id: 'automation', group: 'directions', icon: '⚡', color: '#d69e2e',
    title: t('Автоматизация и скрипты', 'Автоматизація та скрипти'),
    description: t('Автоматизация рутины на Python: файлы, CSV/JSON, регулярные выражения, планировщик, работа с API и уведомления.', 'Автоматизація рутини на Python: файли, CSV/JSON, регулярні вирази, планувальник, робота з API й повідомлення.'),
    languages: ['python'], engineIds: [], courses: [],
  },
  {
    id: 'discord-bots', group: 'directions', icon: '💬', color: '#5865f2',
    title: t('Разработка Discord-ботов', 'Розробка Discord-ботів'),
    description: t('Боты на Node.js и Python: слэш-команды, события, кнопки, безопасное хранение токенов и хостинг.', 'Боти на Node.js і Python: слеш-команди, події, кнопки, безпечне зберігання токенів і хостинг.'),
    languages: ['javascript', 'python'], engineIds: [], courses: [],
  },
];

export const GAME_ENGINES = [
  {
    id: 'unity', name: 'Unity', icon: 'U', color: '#5c6bc0',
    languages: ['csharp'], modes: ['2d', '3d'], courseId: 'game-unity', language: 'csharp',
    title: t('Unity', 'Unity'),
    tagline: t('C# · 2D и 3D · компонентная архитектура', 'C# · 2D і 3D · компонентна архітектура'),
    description: t('Самый распространённый движок для инди-игр и мобильных проектов. Сцена состоит из GameObject и компонентов, а логика пишется на C#.', 'Найпоширеніший рушій для інді-ігор і мобільних проєктів. Сцена складається з GameObject і компонентів, а логіка пишеться на C#.'),
    docsUrl: 'https://docs.unity3d.com/Manual/', apiUrl: 'https://docs.unity3d.com/ScriptReference/', learnUrl: 'https://learn.unity.com/',
    installNote: t('Установите Unity Hub и редактор Unity 6 LTS с модулем Windows Build Support. Приложение не устанавливает движок автоматически.', 'Встановіть Unity Hub і редактор Unity 6 LTS з модулем Windows Build Support. Застосунок не встановлює рушій автоматично.'),
  },
  {
    id: 'unreal', name: 'Unreal Engine', icon: 'UE', color: '#3b4252',
    languages: ['cpp'], modes: ['2d', '3d'], courseId: 'game-unreal', language: 'cpp',
    title: t('Unreal Engine', 'Unreal Engine'),
    tagline: t('C++ и Blueprint · 3D · высокое качество графики', 'C++ і Blueprint · 3D · висока якість графіки'),
    description: t('Профессиональный движок для 3D-игр. Основной код пишется на C++, а Blueprint позволяет быстро собирать прототипы визуально.', 'Професійний рушій для 3D-ігор. Основний код пишеться на C++, а Blueprint дозволяє швидко збирати прототипи візуально.'),
    docsUrl: 'https://dev.epicgames.com/documentation/en-us/unreal-engine/', apiUrl: 'https://dev.epicgames.com/documentation/en-us/unreal-engine/API', learnUrl: 'https://dev.epicgames.com/community/learning',
    installNote: t('Установите Epic Games Launcher, затем Unreal Engine и Visual Studio 2022 с рабочей нагрузкой «Разработка игр на C++».', 'Встановіть Epic Games Launcher, потім Unreal Engine і Visual Studio 2022 із робочим навантаженням «Розробка ігор на C++».'),
  },
  {
    id: 'godot', name: 'Godot', icon: 'G', color: '#478cbf',
    languages: ['gdscript', 'csharp', 'cpp'], modes: ['2d', '3d'], courseId: 'game-godot', language: 'gdscript',
    title: t('Godot Engine', 'Godot Engine'),
    tagline: t('GDScript, C# и C++ модули · 2D и 3D · открытый код', 'GDScript, C# і C++ модулі · 2D і 3D · відкритий код'),
    description: t('Лёгкий открытый движок с собственным языком GDScript, поддержкой C# и расширений на C++. Узел (Node) — базовая единица сцены.', 'Легкий відкритий рушій із власною мовою GDScript, підтримкою C# і розширень на C++. Вузол (Node) — базова одиниця сцени.'),
    docsUrl: 'https://docs.godotengine.org/', apiUrl: 'https://docs.godotengine.org/en/stable/classes/', learnUrl: 'https://docs.godotengine.org/en/stable/getting_started/introduction/index.html',
    installNote: t('Скачайте Godot 4.x с godotengine.org и распакуйте архив. Для C# нужна сборка .NET; для C++ — модуль GDExtension и компилятор.', 'Завантажте Godot 4.x із godotengine.org і розпакуйте архів. Для C# потрібна збірка .NET; для C++ — модуль GDExtension і компілятор.'),
  },
  {
    id: 'phaser', name: 'Phaser', icon: 'P', color: '#8e44ad',
    languages: ['javascript'], modes: ['2d'], courseId: 'game-phaser', language: 'javascript',
    title: t('Phaser', 'Phaser'),
    tagline: t('JavaScript и TypeScript · 2D · HTML5-игры', 'JavaScript і TypeScript · 2D · HTML5-ігри'),
    description: t('Открытый 2D-движок для браузера: сцены, спрайты, физика Arcade, звук и сборка через Vite. Игры запускаются в браузере и упаковываются как веб-приложения.', 'Відкритий 2D-рушій для браузера: сцени, спрайти, фізика Arcade, звук і збирання через Vite. Ігри запускаються в браузері й пакуються як веб-застосунки.'),
    docsUrl: 'https://docs.phaser.io/', apiUrl: 'https://docs.phaser.io/api-documentation/api-documentation', learnUrl: 'https://phaser.io/learn',
    installNote: t('Установите Node.js, создайте проект через npm и подключите пакет phaser. Для сборки используйте Vite.', 'Встановіть Node.js, створіть проєкт через npm і під’єднайте пакет phaser. Для збирання використовуйте Vite.'),
  },
  {
    id: 'pygame', name: 'Pygame', icon: 'PG', color: '#2e8b57',
    languages: ['python'], modes: ['2d'], courseId: 'game-pygame', language: 'python',
    title: t('Pygame', 'Pygame'),
    tagline: t('Python · 2D · идеален для первых игр', 'Python · 2D · ідеальний для перших ігор'),
    description: t('Библиотека SDL для Python: игровой цикл, поверхности, спрайты, события и столкновения. Отличный старт для понимания того, как устроены игры изнутри.', 'Бібліотека SDL для Python: ігровий цикл, поверхні, спрайти, події й зіткнення. Відмінний старт для розуміння того, як влаштовані ігри зсередини.'),
    docsUrl: 'https://www.pygame.org/docs/', apiUrl: 'https://www.pygame.org/docs/ref/', learnUrl: 'https://www.pygame.org/wiki/tutorials',
    installNote: t('Установите Python 3 и выполните `pip install pygame` в виртуальном окружении. Запуск: `python main.py`.', 'Встановіть Python 3 і виконайте `pip install pygame` у віртуальному середовищі. Запуск: `python main.py`.'),
  },
];
