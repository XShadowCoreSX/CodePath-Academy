'use strict';

// Общие вспомогательные функции модульных тестов.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const CONTENT_DIR = path.join(ROOT, 'content');

function makeTempDir(prefix = 'cp-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmDir(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 }); } catch { /* ignore */ }
}

function readJson(name, dir = CONTENT_DIR) {
  return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
}

/** Создаёт временное окружение: ContentService + БД + ProgressService. */
function createEnv() {
  const { Database } = require('../../src/database/database.js');
  const { ContentService } = require('../../src/core/content-service.js');
  const { ProgressService } = require('../../src/core/progress-service.js');
  const tmp = makeTempDir();
  const content = new ContentService({ bundledDir: CONTENT_DIR, userDataDir: tmp });
  const db = new Database(path.join(tmp, 'codepath.sqlite'));
  const progress = new ProgressService(db, content);
  return {
    tmp, content, db, progress,
    cleanup() { db.close(); rmDir(tmp); },
  };
}

module.exports = { ROOT, CONTENT_DIR, makeTempDir, rmDir, readJson, createEnv };
