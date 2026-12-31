// Каталог первоисточников. Материалы сайтов не копируются в приложение:
// сохраняются только собственные объяснения и ссылка на оригинал.
// Поле license — краткая пометка; точные условия всегда смотрите на сайте.

const doc = (id, title, url, languages, category, docType, license, priority = 1) => ({
  id, title, url, languages, category, docType, license, priority,
  version: 'Актуальная онлайн-версия (rolling); фиксированного номера нет',
  onlineOnly: true,
});

export const SOURCES = [
  // C# и .NET
  doc('ms-csharp-guide', 'Руководство по C# — Microsoft Learn', 'https://learn.microsoft.com/en-us/dotnet/csharp/', ['csharp'], 'language', 'Официальное руководство по языку', 'CC BY 4.0 (документация Microsoft Learn); примеры кода — MIT', 1),
  doc('ms-csharp-reference', 'Справочник по C# — Microsoft Learn', 'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/', ['csharp'], 'language-reference', 'Официальный справочник по языку', 'CC BY 4.0 (документация Microsoft Learn)', 1),
  doc('ms-dotnet', 'Документация .NET — Microsoft Learn', 'https://learn.microsoft.com/en-us/dotnet/', ['csharp'], 'platform', 'Официальная документация платформы', 'CC BY 4.0 (документация Microsoft Learn)', 1),
  doc('ms-dotnet-api', 'Справочник API .NET — Microsoft Learn', 'https://learn.microsoft.com/en-us/dotnet/api/', ['csharp'], 'api-reference', 'Официальный справочник API', 'CC BY 4.0 (документация Microsoft Learn)', 1),
  doc('dotnet-home', 'Официальный сайт .NET', 'https://dotnet.microsoft.com/', ['csharp'], 'platform', 'Портал загрузки и обзоров платформы', 'Условия использования сайта Microsoft', 1),
  doc('ms-aspnet-core', 'Документация ASP.NET Core — Microsoft Learn', 'https://learn.microsoft.com/en-us/aspnet/core/', ['csharp'], 'framework', 'Официальная документация веб-фреймворка', 'CC BY 4.0 (документация Microsoft Learn)', 1),
  doc('ms-wpf', 'Документация WPF — Microsoft Learn', 'https://learn.microsoft.com/en-us/dotnet/desktop/wpf/', ['csharp'], 'framework', 'Официальная документация настольного фреймворка', 'CC BY 4.0 (документация Microsoft Learn)', 1),
  doc('ms-efcore', 'Документация Entity Framework Core — Microsoft Learn', 'https://learn.microsoft.com/en-us/ef/core/', ['csharp'], 'framework', 'Официальная документация ORM', 'CC BY 4.0 (документация Microsoft Learn)', 1),
  doc('unity-manual', 'Руководство Unity Manual', 'https://docs.unity3d.com/Manual/', ['csharp', 'unity'], 'engine', 'Официальное руководство игрового движка', 'Проприетарная документация Unity Technologies; копирование и распространение не разрешены', 1),
  doc('unity-scriptref', 'Справочник API Unity ScriptReference', 'https://docs.unity3d.com/ScriptReference/', ['csharp', 'unity'], 'api-reference', 'Официальный справочник API движка', 'Проприетарная документация Unity Technologies', 1),
  doc('learn-unity', 'Unity Learn — официальные учебные материалы', 'https://learn.unity.com/', ['csharp', 'unity'], 'learning-platform', 'Официальная образовательная платформа', 'Условия использования Unity Learn', 1),

  // C++
  doc('isocpp', 'isocpp.org — стандарт C++ и новости комитета', 'https://isocpp.org/', ['cpp'], 'language', 'Официальный портал стандарта C++', 'Условия сайта isocpp.org; отдельные материалы имеют собственные лицензии', 1),
  doc('cppreference', 'cppreference.com — справочник по C++', 'https://en.cppreference.com/w/', ['cpp'], 'language-reference', 'Справочник по языку и стандартной библиотеке', 'CC BY-SA 4.0 (текст), код примеров — CC0', 2),
  doc('ms-cpp', 'Документация по C++ — Microsoft Learn', 'https://learn.microsoft.com/en-us/cpp/', ['cpp'], 'language', 'Официальная документация по C++ в экосистеме Microsoft', 'CC BY 4.0 (документация Microsoft Learn)', 1),
  doc('learncpp', 'LearnCpp.com — учебник по C++', 'https://www.learncpp.com/', ['cpp'], 'learning-platform', 'Учебный сайт', '© LearnCpp.com; копирование и перепубликация без разрешения запрещены', 2),
  doc('gcc-docs', 'Документация GCC', 'https://gcc.gnu.org/onlinedocs/', ['cpp'], 'toolchain', 'Официальная документация компилятора', 'GFDL 1.3 для документации; GPL для кода', 1),
  doc('clang-docs', 'Документация Clang', 'https://clang.llvm.org/docs/', ['cpp'], 'toolchain', 'Официальная документация компилятора', 'Apache 2.0 with LLVM Exceptions', 1),
  doc('cmake-docs', 'Документация CMake', 'https://cmake.org/documentation/', ['cpp'], 'toolchain', 'Официальная документация системы сборки', 'BSD 3-Clause (проект CMake)', 1),
  doc('unreal-docs', 'Документация Unreal Engine', 'https://dev.epicgames.com/documentation/en-us/unreal-engine/', ['cpp', 'unreal'], 'engine', 'Официальная документация игрового движка', 'Условия Epic Games; документация проприетарная', 1),
  doc('unreal-cpp', 'Программирование на C++ в Unreal Engine', 'https://dev.epicgames.com/documentation/en-us/unreal-engine/programming-with-cplusplus-in-unreal-engine', ['cpp', 'unreal'], 'engine', 'Официальное руководство по C++ в движке', 'Условия Epic Games', 1),

  // Java
  doc('dev-java', 'dev.java — официальный портал для разработчиков Java', 'https://dev.java/', ['java'], 'language', 'Официальный учебный портал', 'Условия Oracle; отдельные материалы могут иметь собственные лицензии', 1),
  doc('oracle-java-docs', 'Документация Java — Oracle', 'https://docs.oracle.com/en/java/', ['java'], 'language-reference', 'Официальная документация платформы', 'Условия Oracle; документация проприетарная', 1),
  doc('oracle-javase', 'Документация Java SE — Oracle', 'https://docs.oracle.com/en/java/javase/', ['java'], 'api-reference', 'Официальная документация и API Java SE', 'Условия Oracle', 1),
  doc('dev-java-learn', 'dev.java/learn — официальные уроки Java', 'https://dev.java/learn/', ['java'], 'learning-platform', 'Официальные учебные материалы', 'Условия Oracle', 1),
  doc('oracle-tutorial', 'The Java Tutorials — Oracle', 'https://docs.oracle.com/javase/tutorial/', ['java'], 'learning-platform', 'Официальное руководство (архивное)', 'Условия Oracle', 1),
  doc('baeldung', 'Baeldung — руководства по Java и Spring', 'https://www.baeldung.com/', ['java'], 'learning-platform', 'Учебные статьи сообщества', '© Baeldung; условия сайта, перепубликация запрещена', 2),
  doc('spring-guides', 'Spring Guides — официальные руководства', 'https://spring.io/guides', ['java'], 'framework', 'Официальные учебные руководства', 'Apache 2.0 для примеров кода; условия сайта Spring', 1),
  doc('android-dev', 'Android Developers — документация', 'https://developer.android.com/develop', ['java', 'kotlin'], 'platform', 'Официальная документация платформы', 'CC BY 2.5 (текст), Apache 2.0 (примеры кода), если не указано иное', 1),
  doc('maven-guides', 'Руководства Apache Maven', 'https://maven.apache.org/guides/', ['java'], 'toolchain', 'Официальная документация системы сборки', 'Apache 2.0', 1),
  doc('gradle-docs', 'Gradle User Manual', 'https://docs.gradle.org/current/userguide/userguide.html', ['java'], 'toolchain', 'Официальное руководство пользователя', 'Apache 2.0 (проект Gradle); уточняйте условия документации', 1),

  // JavaScript / Web
  doc('mdn-js', 'MDN Web Docs — JavaScript', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript', ['javascript'], 'language', 'Справочник и руководства по языку', 'CC BY-SA 2.5 (текст); примеры кода — CC0 / MIT', 1),
  doc('mdn-webapi', 'MDN Web Docs — Web APIs', 'https://developer.mozilla.org/en-US/docs/Web/API', ['javascript'], 'api-reference', 'Справочник браузерных API', 'CC BY-SA 2.5 (текст); примеры кода — CC0 / MIT', 1),
  doc('javascript-info', 'javascript.info — современный учебник JavaScript', 'https://javascript.info/', ['javascript'], 'learning-platform', 'Учебник', 'CC BY-NC-SA 4.0 (текст); код примеров — MIT; коммерческое копирование ограничено', 2),
  doc('ecma262', 'ECMAScript Language Specification (ECMA-262)', 'https://tc39.es/ecma262/', ['javascript'], 'specification', 'Официальная спецификация языка', '© Ecma International; условия Ecma', 1),
  doc('node-docs', 'Документация Node.js', 'https://nodejs.org/docs/latest/api/', ['javascript'], 'platform', 'Официальная документация среды выполнения', 'MIT (проект Node.js); условия документации уточняйте на сайте', 1),
  doc('npm-docs', 'Документация npm', 'https://docs.npmjs.com/', ['javascript'], 'toolchain', 'Документация пакетного менеджера', 'Условия npm, Inc.; открытая лицензия не указана', 1),
  doc('express-guide', 'Руководство Express', 'https://expressjs.com/en/guide/', ['javascript'], 'framework', 'Официальное руководство веб-фреймворка', 'MIT (проект Express); условия документации уточняйте на сайте', 1),
  doc('electron-docs', 'Документация Electron', 'https://www.electronjs.org/docs/latest/', ['javascript'], 'framework', 'Официальная документация фреймворка', 'MIT', 1),
  doc('typescript-docs', 'Документация TypeScript', 'https://www.typescriptlang.org/docs/', ['javascript', 'typescript'], 'language', 'Официальная документация надстройки над JavaScript', 'Apache 2.0 (проект TypeScript)', 1),
  doc('phaser-learn', 'Phaser Learn — учебные материалы', 'https://phaser.io/learn', ['javascript', 'phaser'], 'engine', 'Официальные обучающие материалы', 'MIT (проект Phaser)', 1),
  doc('phaser-docs', 'Документация Phaser', 'https://docs.phaser.io/', ['javascript', 'phaser'], 'engine', 'Официальная документация движка', 'MIT (проект Phaser)', 1),
  doc('phaser-examples', 'Phaser Examples — официальные примеры', 'https://phaser.io/examples', ['javascript', 'phaser'], 'engine', 'Галерея официальных примеров', 'MIT (проект Phaser)', 1),
  doc('discordjs-guide', 'discord.js Guide', 'https://discordjs.guide/', ['javascript'], 'framework', 'Официальное руководство библиотеки', 'MIT (репозиторий руководства); условия сайта уточняйте', 2),

  // Python
  doc('python-docs', 'Документация Python 3', 'https://docs.python.org/3/', ['python'], 'language-reference', 'Официальная документация языка и библиотеки', 'PSF License Agreement v2; примеры кода — PSF', 1),
  doc('python-tutorial', 'Учебник Python 3', 'https://docs.python.org/3/tutorial/', ['python'], 'learning-platform', 'Официальный учебник', 'PSF License Agreement v2', 1),
  doc('peps', 'Python Enhancement Proposals (PEPs)', 'https://peps.python.org/', ['python'], 'specification', 'Официальные предложения по развитию языка', 'Разные лицензии (часто public domain / CC0); смотрите каждый PEP', 1),
  doc('packaging', 'Python Packaging User Guide', 'https://packaging.python.org/', ['python'], 'toolchain', 'Официальное руководство по упаковке', 'CC BY-SA 4.0 / PSF; уточняйте на сайте', 1),
  doc('pypi', 'PyPI — Python Package Index', 'https://pypi.org/', ['python'], 'package-registry', 'Каталог пакетов', 'Условия использования PyPI; лицензии пакетов разные', 1),
  doc('pytest', 'Документация pytest', 'https://pytest.org/', ['python'], 'toolchain', 'Официальная документация фреймворка тестирования', 'MIT', 1),
  doc('fastapi', 'Документация FastAPI', 'https://fastapi.tiangolo.com/', ['python'], 'framework', 'Официальная документация веб-фреймворка', 'MIT', 1),
  doc('django', 'Документация Django', 'https://docs.djangoproject.com/', ['python'], 'framework', 'Официальная документация веб-фреймворка', 'BSD 3-Clause (проект Django)', 1),
  doc('numpy', 'Документация NumPy', 'https://numpy.org/doc/', ['python'], 'library', 'Официальная документация библиотеки', 'BSD 3-Clause', 1),
  doc('pytorch', 'Документация PyTorch', 'https://pytorch.org/docs/stable/index.html', ['python'], 'library', 'Официальная документация библиотеки', 'BSD 3-Clause (код); тексты документации могут иметь отдельную лицензию', 1),
  doc('sklearn', 'Руководство пользователя scikit-learn', 'https://scikit-learn.org/stable/user_guide.html', ['python'], 'library', 'Официальное руководство библиотеки', 'BSD 3-Clause', 1),
  doc('pygame', 'Документация Pygame', 'https://www.pygame.org/docs/', ['python', 'pygame'], 'engine', 'Официальная документация библиотеки', 'LGPL 2.1+ (проект Pygame)', 1),

  // Godot
  doc('godot-docs', 'Документация Godot Engine', 'https://docs.godotengine.org/', ['gdscript', 'godot'], 'engine', 'Официальная документация движка', 'CC BY 4.0 (документация); MIT (код движка)', 1),
  doc('godot-api', 'Справочник классов Godot', 'https://docs.godotengine.org/en/stable/classes/', ['gdscript', 'godot'], 'api-reference', 'Официальный справочник API', 'CC BY 4.0 (документация); MIT (код движка)', 1),
  doc('godot-start', 'Руководство по началу работы с Godot', 'https://docs.godotengine.org/en/stable/getting_started/introduction/index.html', ['gdscript', 'godot'], 'learning-platform', 'Официальные обучающие материалы', 'CC BY 4.0 (документация)', 1),

  // Общие темы
  doc('git-book', 'Pro Git (2-е издание, русский перевод)', 'https://git-scm.com/book/ru/v2', ['common'], 'toolchain', 'Книга по системе контроля версий', 'CC BY-NC-SA 3.0 (оригинал); перевод может иметь свои условия', 2),
];

export const SOURCE_MAP = Object.fromEntries(SOURCES.map((s) => [s.id, s]));
