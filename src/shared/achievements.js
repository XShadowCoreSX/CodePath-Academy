'use strict';

// Определения достижений и чистая функция проверки условий.
// Тексты двуязычные; разблокировка хранится в таблице achievements.

const ACHIEVEMENTS = [
  { id: 'first-steps', icon: '🚀', title: { ru: 'Первые шаги', uk: 'Перші кроки' }, description: { ru: 'Завершить первый урок целиком: теория, практика и тест.', uk: 'Завершити перший урок повністю: теорія, практика й тест.' }, test: (s) => s.completedLessons >= 1 },
  { id: 'first-code', icon: '💻', title: { ru: 'Код пошёл', uk: 'Код пішов' }, description: { ru: 'Пройти все автотесты практического задания.', uk: 'Пройти всі автотести практичного завдання.' }, test: (s) => s.practicePassed >= 1 },
  { id: 'first-quiz', icon: '✅', title: { ru: 'Тест сдан', uk: 'Тест складено' }, description: { ru: 'Успешно пройти проверочный тест урока.', uk: 'Успішно пройти перевірний тест уроку.' }, test: (s) => s.quizPassed >= 1 },
  { id: 'perfect-five', icon: '🎯', title: { ru: 'Пять из пяти', uk: 'П’ять із п’яти' }, description: { ru: 'Ответить без ошибок на все вопросы пяти тестов.', uk: 'Відповісти без помилок на всі питання п’яти тестів.' }, test: (s) => s.perfectQuizAttempts >= 5 },
  { id: 'core-5', icon: '📗', title: { ru: 'Основа заложена', uk: 'Основа закладена' }, description: { ru: 'Завершить 5 общих тем программирования.', uk: 'Завершити 5 загальних тем програмування.' }, test: (s) => s.coreCompleted >= 5 },
  { id: 'core-10', icon: '📘', title: { ru: 'Половина базы', uk: 'Половина бази' }, description: { ru: 'Завершить 10 общих тем программирования.', uk: 'Завершити 10 загальних тем програмування.' }, test: (s) => s.coreCompleted >= 10 },
  { id: 'core-20', icon: '🏛️', title: { ru: 'Фундамент', uk: 'Фундамент' }, description: { ru: 'Завершить все 20 общих тем программирования.', uk: 'Завершити всі 20 загальних тем програмування.' }, test: (s) => s.coreCompleted >= 20 },
  { id: 'language-5', icon: '🗣️', title: { ru: 'Язык пошёл', uk: 'Мова пішла' }, description: { ru: 'Завершить 5 уроков в одном языковом курсе.', uk: 'Завершити 5 уроків в одному мовному курсі.' }, test: (s) => Math.max(0, ...Object.values(s.languageCompleted || {})) >= 5 },
  { id: 'polyglot', icon: '🌍', title: { ru: 'Полиглот', uk: 'Поліглот' }, description: { ru: 'Пройти практику минимум на двух разных языках.', uk: 'Пройти практику щонайменше двома різними мовами.' }, test: (s) => (s.runtimesPassed || []).length >= 2 },
  { id: 'explorer', icon: '🧭', title: { ru: 'Исследователь', uk: 'Дослідник' }, description: { ru: 'Начать изучение уроков в трёх разных языковых курсах.', uk: 'Почати вивчення уроків у трьох різних мовних курсах.' }, test: (s) => Object.keys(s.languageStarted || {}).length >= 3 },
  { id: 'gamedev-3', icon: '🎮', title: { ru: 'В игре', uk: 'У грі' }, description: { ru: 'Завершить 3 урока по игровым движкам.', uk: 'Завершити 3 уроки з ігрових рушіїв.' }, test: (s) => s.gamedevCompleted >= 3 },
  { id: 'streak-3', icon: '🔥', title: { ru: 'Три дня подряд', uk: 'Три дні поспіль' }, description: { ru: 'Заниматься три дня подряд.', uk: 'Займатися три дні поспіль.' }, test: (s) => s.streak.longest >= 3 },
  { id: 'streak-7', icon: '⚡', title: { ru: 'Неделя в ритме', uk: 'Тиждень у ритмі' }, description: { ru: 'Заниматься семь дней подряд.', uk: 'Займатися сім днів поспіль.' }, test: (s) => s.streak.longest >= 7 },
  { id: 'hour', icon: '⏱️', title: { ru: 'Первый час', uk: 'Перша година' }, description: { ru: 'Провести за учёбой не менее 60 минут.', uk: 'Провести за навчанням щонайменше 60 хвилин.' }, test: (s) => s.totalSeconds >= 3600 },
  { id: 'ten-hours', icon: '🕙', title: { ru: 'Десять часов практики', uk: 'Десять годин практики' }, description: { ru: 'Провести за учёбой не менее 10 часов.', uk: 'Провести за навчанням щонайменше 10 годин.' }, test: (s) => s.totalSeconds >= 36000 },
  { id: 'bookworm', icon: '🔖', title: { ru: 'Пять закладок', uk: 'П’ять закладок' }, description: { ru: 'Добавить 5 уроков в закладки.', uk: 'Додати 5 уроків до закладок.' }, test: (s) => s.bookmarks >= 5 },
  { id: 'hard-worker', icon: '🧩', title: { ru: 'Сложное — не страшно', uk: 'Складне — не страшно' }, description: { ru: 'Отметить 3 сложные темы для повторения.', uk: 'Позначити 3 складні теми для повторення.' }, test: (s) => s.difficult >= 3 },
  { id: 'project-starter', icon: '🧱', title: { ru: 'Первый шаг проекта', uk: 'Перший крок проєкту' }, description: { ru: 'Отметить выполненным первый шаг учебного проекта.', uk: 'Позначити виконаним перший крок навчального проєкту.' }, test: (s) => s.projectStepsDone >= 1 },
  { id: 'project-finisher', icon: '🏁', title: { ru: 'Проект готов', uk: 'Проєкт готовий' }, description: { ru: 'Завершить все шаги хотя бы одного проекта.', uk: 'Завершити всі кроки хоча б одного проєкту.' }, test: (s) => s.projectsCompleted >= 1 },
  { id: 'route-creator', icon: '🛠️', title: { ru: 'Автор маршрута', uk: 'Автор маршруту' }, description: { ru: 'Создать собственный учебный маршрут.', uk: 'Створити власний навчальний маршрут.' }, test: (s) => s.customRoutes >= 1 },
];

function syncAchievements(db, stats) {
  const now = new Date().toISOString();
  const existingRows = db.all('SELECT id, unlocked_at FROM achievements');
  const existing = new Map(existingRows.map((r) => [r.id, r.unlocked_at]));
  const newly = [];
  for (const a of ACHIEVEMENTS) {
    if (existing.has(a.id)) continue;
    let ok = false;
    try { ok = Boolean(a.test(stats)); } catch { ok = false; }
    if (ok) {
      db.run('INSERT OR IGNORE INTO achievements (id, unlocked_at) VALUES (?, ?)', a.id, now);
      existing.set(a.id, now);
      newly.push(a.id);
    }
  }
  return {
    newly,
    list: ACHIEVEMENTS.map((a) => ({
      id: a.id, icon: a.icon, title: a.title, description: a.description,
      unlocked: existing.has(a.id), unlockedAt: existing.get(a.id) || null,
    })),
  };
}

module.exports = { ACHIEVEMENTS, syncAchievements };
