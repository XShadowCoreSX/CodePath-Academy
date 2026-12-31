'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

// Локальная база SQLite (встроенный модуль node:sqlite, без нативных npm-зависимостей).
// Хранит настройки, прогресс, попытки, решения, закладки, заметки, проекты, достижения и маршруты.

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS enrollments (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (kind, id)
);

CREATE TABLE IF NOT EXISTS route_state (
  route_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  scope TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'notStarted',
  theory_read INTEGER NOT NULL DEFAULT 0,
  practice_passed INTEGER NOT NULL DEFAULT 0,
  quiz_passed INTEGER NOT NULL DEFAULT 0,
  best_quiz INTEGER NOT NULL DEFAULT 0,
  quiz_total INTEGER NOT NULL DEFAULT 0,
  seconds INTEGER NOT NULL DEFAULT 0,
  difficult INTEGER NOT NULL DEFAULT 0,
  last_viewed_at TEXT,
  completed_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (scope, lesson_id)
);
CREATE INDEX IF NOT EXISTS idx_lesson_progress_lesson ON lesson_progress (lesson_id);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  answers TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_lesson ON quiz_attempts (lesson_id, created_at);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL,
  lesson_id TEXT,
  language TEXT NOT NULL,
  code TEXT NOT NULL,
  status TEXT NOT NULL,
  passed INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  passed_count INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_submissions_lesson ON submissions (lesson_id, created_at);

CREATE TABLE IF NOT EXISTS saved_solutions (
  scope TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  code TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (scope, lesson_id)
);

CREATE TABLE IF NOT EXISTS bookmarks (
  lesson_id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notes (
  lesson_id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_progress (
  project_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'planned',
  notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_steps (
  project_id TEXT NOT NULL,
  step_id TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (project_id, step_id)
);

CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY,
  unlocked_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS custom_routes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  lesson_ids TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  seconds INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'study',
  lesson_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_activity_started ON activity_sessions (started_at);

CREATE TABLE IF NOT EXISTS content_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

const BACKUP_TABLES = [
  { name: 'settings', key: 'key' },
  { name: 'enrollments', key: 'kind, id' },
  { name: 'route_state', key: 'route_id' },
  { name: 'lesson_progress', key: 'scope, lesson_id' },
  { name: 'quiz_attempts', key: 'id' },
  { name: 'submissions', key: 'id' },
  { name: 'saved_solutions', key: 'scope, lesson_id' },
  { name: 'bookmarks', key: 'lesson_id' },
  { name: 'notes', key: 'lesson_id' },
  { name: 'project_progress', key: 'project_id' },
  { name: 'project_steps', key: 'project_id, step_id' },
  { name: 'achievements', key: 'id' },
  { name: 'custom_routes', key: 'id' },
  { name: 'activity_sessions', key: 'id' },
  { name: 'content_meta', key: 'key' },
];

class Database {
  constructor(dbPath) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.path = dbPath;
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec('PRAGMA busy_timeout = 3000;');
    this.db.exec(SCHEMA);
  }

  exec(sql) { return this.db.exec(sql); }

  run(sql, ...params) { return this.db.prepare(sql).run(...params); }

  get(sql, ...params) { return this.db.prepare(sql).get(...params); }

  all(sql, ...params) { return this.db.prepare(sql).all(...params); }

  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      try { this.db.exec('ROLLBACK'); } catch { /* ignore */ }
      throw error;
    }
  }

  // ── Настройки (JSON-значения) ──
  getSetting(key, fallback = null) {
    const row = this.get('SELECT value FROM settings WHERE key = ?', key);
    if (!row) return fallback;
    try { return JSON.parse(row.value); } catch { return row.value; }
  }

  setSetting(key, value) {
    this.run(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key, JSON.stringify(value),
    );
    return value;
  }

  getAllSettings() {
    const out = {};
    for (const row of this.all('SELECT key, value FROM settings ORDER BY key')) {
      try { out[row.key] = JSON.parse(row.value); } catch { out[row.key] = row.value; }
    }
    return out;
  }

  // ── Экспорт/импорт для резервных копий ──
  exportData() {
    const tables = {};
    for (const t of BACKUP_TABLES) {
      tables[t.name] = this.all(`SELECT * FROM ${t.name} ORDER BY ${t.key}`);
    }
    return tables;
  }

  importData(tables, { replace = true } = {}) {
    if (!tables || typeof tables !== 'object') throw new Error('Некорректная структура резервной копии');
    return this.transaction(() => {
      if (replace) {
        for (const t of [...BACKUP_TABLES].reverse()) this.exec(`DELETE FROM ${t.name}`);
      }
      let restored = 0;
      for (const t of BACKUP_TABLES) {
        const rows = Array.isArray(tables[t.name]) ? tables[t.name] : [];
        if (!rows.length) continue;
        const allowed = new Set(this.all(`PRAGMA table_info(${t.name})`).map((c) => c.name));
        for (const row of rows) {
          const cols = Object.keys(row).filter((c) => allowed.has(c));
          if (!cols.length) continue;
          const sql = `INSERT OR REPLACE INTO ${t.name} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
          this.run(sql, ...cols.map((c) => (row[c] === undefined ? null : row[c])));
          restored += 1;
        }
      }
      return restored;
    });
  }

  close() {
    try { this.db.close(); } catch { /* ignore */ }
  }
}

module.exports = { Database, BACKUP_TABLES };
