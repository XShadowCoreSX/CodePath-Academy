'use strict';

// Слой данных: встроенный node:sqlite, схема, настройки, транзакции, экспорт/импорт.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { makeTempDir, rmDir } = require('./helpers');
const { Database, BACKUP_TABLES } = require('../../src/database/database.js');

function withDb(fn) {
  const dir = makeTempDir();
  const db = new Database(path.join(dir, 'test.sqlite'));
  try { return fn(db, dir); } finally { db.close(); rmDir(dir); }
}

test('схема создаётся и содержит все таблицы, включая резервные', () => {
  withDb((db) => {
    const tables = db.all("SELECT name FROM sqlite_master WHERE type = 'table'").map((r) => r.name);
    for (const t of BACKUP_TABLES) assert.ok(tables.includes(t.name), `нет таблицы ${t.name}`);
    for (const expected of ['settings', 'enrollments', 'lesson_progress', 'bookmarks', 'notes', 'quiz_attempts', 'submissions', 'project_progress', 'project_steps', 'achievements', 'custom_routes', 'activity_sessions', 'content_meta', 'saved_solutions', 'route_state']) {
      assert.ok(tables.includes(expected), `нет таблицы ${expected}`);
    }
    // Повторное открытие существующей базы не должно падать.
    db.close();
    const again = new Database(db.path);
    assert.ok(again.all("SELECT name FROM sqlite_master WHERE type = 'table'").length >= BACKUP_TABLES.length);
    again.close();
  });
});

test('настройки сохраняются как JSON и читаются с запасным значением', () => {
  withDb((db) => {
    assert.equal(db.getSetting('missing', 'fallback'), 'fallback');
    assert.equal(db.getSetting('missing'), null);
    db.setSetting('theme', 'light');
    db.setSetting('dailyGoalMinutes', 45);
    db.setSetting('toolPaths', { python: 'C:\\Python\\python.exe' });
    db.setSetting('flag', true);
    assert.equal(db.getSetting('theme'), 'light');
    assert.equal(db.getSetting('dailyGoalMinutes'), 45);
    assert.deepEqual(db.getSetting('toolPaths'), { python: 'C:\\Python\\python.exe' });
    assert.equal(db.getSetting('flag'), true);
    db.setSetting('theme', 'dark');
    assert.equal(db.getSetting('theme'), 'dark');
    const all = db.getAllSettings();
    assert.equal(all.theme, 'dark');
    assert.equal(all.dailyGoalMinutes, 45);
  });
});

test('транзакция откатывает изменения при ошибке и фиксирует при успехе', () => {
  withDb((db) => {
    db.run("INSERT INTO bookmarks (lesson_id, created_at) VALUES (?, ?)", 'py-b1', '2026-01-01T00:00:00.000Z');
    assert.throws(() => {
      db.transaction(() => {
        db.run("INSERT INTO bookmarks (lesson_id, created_at) VALUES (?, ?)", 'js-b1', '2026-01-01T00:00:00.000Z');
        throw new Error('сбой внутри транзакции');
      });
    }, /сбой внутри транзакции/);
    assert.deepEqual(db.all('SELECT lesson_id FROM bookmarks').map((r) => r.lesson_id), ['py-b1']);

    const result = db.transaction(() => {
      db.run("INSERT INTO bookmarks (lesson_id, created_at) VALUES (?, ?)", 'js-b1', '2026-01-01T00:00:00.000Z');
      return 'ok';
    });
    assert.equal(result, 'ok');
    assert.equal(db.all('SELECT lesson_id FROM bookmarks').length, 2);
  });
});

test('exportData / importData: полный снимок пользовательских таблиц и восстановление', () => {
  withDb((db) => {
    db.setSetting('locale', 'uk');
    db.run("INSERT INTO enrollments (kind, id, status, created_at, updated_at) VALUES ('language', 'python', 'active', '2026-01-01', '2026-01-01')");
    db.run("INSERT INTO lesson_progress (scope, lesson_id, status, theory_read, practice_passed, quiz_passed, best_quiz, quiz_total, seconds, difficult, last_viewed_at, completed_at, updated_at) VALUES ('python', 'py-b1', 'completed', 1, 1, 1, 3, 3, 120, 0, '2026-01-01', '2026-01-01', '2026-01-01')");
    db.run("INSERT INTO notes (lesson_id, text, updated_at) VALUES ('py-b1', 'конспект', '2026-01-01')");
    db.run("INSERT INTO custom_routes (id, title, description, lesson_ids, created_at, updated_at) VALUES ('custom-1', 'Мой', '', '[\"py-b1\"]', '2026-01-01', '2026-01-01')");

    const snapshot = db.exportData();
    assert.ok(snapshot.enrollments.length === 1);
    assert.ok(snapshot.notes.length === 1);
    assert.equal(snapshot.lesson_progress[0].lesson_id, 'py-b1');

    // Меняем состояние и восстанавливаем снимок с заменой.
    db.run('DELETE FROM notes');
    db.run('DELETE FROM enrollments');
    db.setSetting('locale', 'ru');
    const restored = db.importData(snapshot, { replace: true });
    assert.ok(restored >= 5, `восстановлено строк: ${restored}`);
    assert.equal(db.getSetting('locale'), 'uk');
    assert.equal(db.all('SELECT * FROM enrollments').length, 1);
    assert.equal(db.get("SELECT text FROM notes WHERE lesson_id = 'py-b1'").text, 'конспект');
    assert.equal(db.get("SELECT status FROM lesson_progress WHERE lesson_id = 'py-b1'").status, 'completed');
    assert.equal(db.all('SELECT * FROM custom_routes').length, 1);

    // Некорректная структура отклоняется, данные не теряются.
    assert.throws(() => db.importData(null), /Некорректная структура/);
    assert.equal(db.all('SELECT * FROM notes').length, 1);
  });
});

test('importData игнорирует неизвестные столбцы и таблицы', () => {
  withDb((db) => {
    const restored = db.importData({
      notes: [{ lesson_id: 'js-b1', text: 'ok', updated_at: '2026-01-01', unknown_column: 'x' }],
      unknown_table: [{ a: 1 }],
    });
    assert.equal(restored, 1);
    assert.equal(db.get("SELECT text FROM notes WHERE lesson_id = 'js-b1'").text, 'ok');
  });
});
