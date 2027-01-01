// Локализация оболочки приложения (RU/UK). Тексты страниц хранятся рядом с
// разметкой в виде пар { ru, uk } и выбираются функцией L() из store.js.

const DICT = {
  'nav.group.learn': ['Обучение', 'Навчання'],
  'nav.group.practice': ['Практика', 'Практика'],
  'nav.group.library': ['Библиотека', 'Бібліотека'],
  'nav.group.progress': ['Прогресс', 'Прогрес'],
  'nav.group.system': ['Система', 'Система'],

  'nav.home': ['Главная', 'Головна'],
  'nav.start': ['Выбор языков', 'Вибір мов'],
  'nav.routes': ['Учебные маршруты', 'Навчальні маршрути'],
  'nav.lessons': ['Уроки', 'Уроки'],
  'nav.practice': ['Практика', 'Практика'],
  'nav.editor': ['Редактор кода', 'Редактор коду'],
  'nav.tests': ['Тесты', 'Тести'],
  'nav.projects': ['Проекты', 'Проєкти'],
  'nav.gamedev': ['Game Development', 'Game Development'],
  'nav.reference': ['Справочник', 'Довідник'],
  'nav.glossary': ['Словарь терминов', 'Словник термінів'],
  'nav.sources': ['Источники', 'Джерела'],
  'nav.progress': ['Прогресс', 'Прогрес'],
  'nav.offline': ['Офлайн-материалы', 'Офлайн-матеріали'],
  'nav.tools': ['Инструменты', 'Інструменти'],
  'nav.settings': ['Настройки', 'Налаштування'],

  'app.tagline': ['Офлайн-академия программирования', 'Офлайн-академія програмування'],
  'app.loading': ['Загрузка…', 'Завантаження…'],
  'app.loadError': ['Не удалось запустить приложение', 'Не вдалося запустити застосунок'],
  'app.retry': ['Повторить', 'Повторити'],

  'topbar.search': ['Поиск уроков, терминов, проектов…', 'Пошук уроків, термінів, проєктів…'],
  'topbar.continue': ['Продолжить', 'Продовжити'],
  'topbar.continueEmpty': ['Начать обучение', 'Почати навчання'],
  'topbar.theme': ['Переключить тему', 'Перемкнути тему'],
  'topbar.menu': ['Меню', 'Меню'],
  'topbar.streak': ['дней подряд', 'днів поспіль'],

  'search.title': ['Поиск по академии', 'Пошук по академії'],
  'search.placeholder': ['Введите запрос: урок, термин, проект, команда…', 'Введіть запит: урок, термін, проєкт, команда…'],
  'search.empty': ['Начните вводить запрос', 'Почніть вводити запит'],
  'search.emptyHint': ['Поиск идёт по названиям, целям, терминам и тегам уроков, проектам, глоссарию и справочнику.', 'Пошук іде за назвами, цілями, термінами й тегами уроків, проєктами, глосарієм і довідником.'],
  'search.noResults': ['Ничего не найдено', 'Нічого не знайдено'],
  'search.noResultsHint': ['Попробуйте другой запрос или измените фильтры на странице уроков.', 'Спробуйте інший запит або змініть фільтри на сторінці уроків.'],
  'search.lessons': ['Уроки', 'Уроки'],
  'search.projects': ['Проекты', 'Проєкти'],
  'search.glossary': ['Словарь терминов', 'Словник термінів'],
  'search.reference': ['Справочник', 'Довідник'],
  'search.allResults': ['Показать все результаты в уроках', 'Показати всі результати в уроках'],
  'search.hintNav': ['↑ ↓ — выбор, Enter — открыть, Esc — закрыть', '↑ ↓ — вибір, Enter — відкрити, Esc — закрити'],

  'level.beginner': ['Начальный', 'Початковий'],
  'level.intermediate': ['Средний', 'Середній'],
  'level.advanced': ['Продвинутый', 'Просунутий'],
  'level.specialization': ['Специализация', 'Спеціалізація'],

  'status.notStarted': ['Не начат', 'Не розпочато'],
  'status.inProgress': ['В процессе', 'У процесі'],
  'status.completed': ['Завершён', 'Завершено'],
  'status.active': ['Активен', 'Активний'],
  'status.paused': ['На паузе', 'На паузі'],
  'status.available': ['Доступен', 'Доступний'],

  'common.all': ['Все', 'Усі'],
  'common.allLanguages': ['Все языки', 'Усі мови'],
  'common.allLevels': ['Любой уровень', 'Будь-який рівень'],
  'common.allStatuses': ['Любой статус', 'Будь-який статус'],
  'common.allCategories': ['Все категории', 'Усі категорії'],
  'common.save': ['Сохранить', 'Зберегти'],
  'common.cancel': ['Отмена', 'Скасувати'],
  'common.delete': ['Удалить', 'Видалити'],
  'common.edit': ['Изменить', 'Змінити'],
  'common.create': ['Создать', 'Створити'],
  'common.close': ['Закрыть', 'Закрити'],
  'common.back': ['Назад', 'Назад'],
  'common.next': ['Далее', 'Далі'],
  'common.open': ['Открыть', 'Відкрити'],
  'common.apply': ['Применить', 'Застосувати'],
  'common.reset': ['Сбросить', 'Скинути'],
  'common.copy': ['Копировать', 'Копіювати'],
  'common.copied': ['Скопировано', 'Скопійовано'],
  'common.loading': ['Загрузка…', 'Завантаження…'],
  'common.error': ['Ошибка', 'Помилка'],
  'common.retry': ['Повторить', 'Повторити'],
  'common.min': ['мин', 'хв'],
  'common.hour': ['ч', 'год'],
  'common.minShort': ['м', 'хв'],
  'common.lesson': ['урок', 'урок'],
  'common.lessonsFew': ['урока', 'уроки'],
  'common.lessonsMany': ['уроков', 'уроків'],
  'common.of': ['из', 'з'],
  'common.option': ['Вариант', 'Варіант'],
  'common.yes': ['Да', 'Так'],
  'common.no': ['Нет', 'Ні'],
  'common.done': ['Готово', 'Готово'],
  'common.lessonNotFound': ['Урок не найден', 'Урок не знайдено'],
  'common.goLessons': ['К списку уроков', 'До списку уроків'],
  'common.saved': ['Сохранено', 'Збережено'],

  'toast.achievement': ['Достижение получено!', 'Досягнення отримано!'],
  'toast.achievementMore': ['Открыто новых достижений: {n}', 'Відкрито нових досягнень: {n}'],
  'toast.error': ['Ошибка', 'Помилка'],

  'runtime.csharp': ['C#', 'C#'],
  'runtime.cpp': ['C++', 'C++'],
  'runtime.java': ['Java', 'Java'],
  'runtime.javascript': ['JavaScript', 'JavaScript'],
  'runtime.python': ['Python', 'Python'],
  'runtime.gdscript': ['GDScript', 'GDScript'],

  'course.core': ['Общие основы', 'Загальні основи'],
};

const cache = { ru: {}, uk: {} };
for (const [key, [ru, uk]] of Object.entries(DICT)) {
  cache.ru[key] = ru;
  cache.uk[key] = uk;
}

export const LOCALES = ['ru', 'uk'];

export function t(locale, key, vars = null) {
  const table = cache[locale] || cache.ru;
  let text = table[key];
  if (text === undefined) {
    text = cache.ru[key] !== undefined ? cache.ru[key] : key;
    if (typeof console !== 'undefined') console.warn('[i18n] отсутствует ключ:', key);
  }
  if (vars) {
    for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

export function hasKey(key) { return Object.prototype.hasOwnProperty.call(DICT, key); }
export function dictKeys() { return Object.keys(DICT); }
