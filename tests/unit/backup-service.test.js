'use strict';

// Резервные копии: создание, список, восстановление со страховой копией,
// удаление, экспорт/импорт и защита от некорректных файлов.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createEnv, makeTempDir, rmDir } = require('./helpers');
const { BackupService } = require('../../src/core/backup-service');

function withBackup(fn) {
  const env = createEnv();
  const backup = new BackupService({ db: env.db, userDataDir: env.tmp, content: env.content, appVersion: '1.0.1' });
  try { return fn({ ...env, backup }); } finally { env.cleanup(); }
}

test('создание копии и список: файл содержит все пользовательские данные', () => {
  withBackup(({ backup, progress, db, tmp }) => {
    progress.setupEnrollments({ languages: ['python'], specializations: [], engines: [] });
    progress.setNote('py-b1', 'важный конспект');
    progress.toggleBookmark('py-b1');
    progress.updateSettings({ theme: 'light' });

    const res = backup.createBackup({ note: 'перед экспериментами', kind: 'manual' });
    assert.ok(res.backup.fileName.startsWith('backup-'));
    assert.equal(res.backup.note, 'перед экспериментами');
    assert.equal(res.backup.kind, 'manual');
    assert.equal(res.backup.appVersion, '1.0.1');
    assert.equal(res.backup.contentVersion, '1.0.1');
    assert.equal(res.backup.corrupt, undefined);
    assert.equal(res.backups.length, 1);

    const file = path.join(tmp, 'backups', res.backup.fileName);
    assert.ok(fs.existsSync(file));
    const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(payload.format, 'codepath-academy-backup');
    assert.equal(payload.schemaVersion, 1);
    assert.equal(payload.tables.notes.length, 1);
    assert.equal(payload.tables.bookmarks.length, 1);
    assert.ok(payload.tables.enrollments.length >= 1);
    assert.ok(payload.tables.settings.some((r) => r.key === 'theme'));
    assert.ok(Array.isArray(db.exportData().notes));
  });
});

test('восстановление: возвращает данные снимка и создаёт страховую копию текущего состояния', () => {
  withBackup(({ backup, progress, db }) => {
    progress.markTheory('py-b1');
    progress.setNote('py-b1', 'версия 1');
    const first = backup.createBackup({ note: 'v1', kind: 'manual' }).backup;

    // Меняем данные после снимка.
    progress.setNote('py-b1', 'версия 2');
    progress.markTheory('js-b1');
    progress.toggleBookmark('js-b1');
    progress.updateSettings({ theme: 'light' });

    const restored = backup.restoreBackup(first.fileName);
    assert.ok(restored.safetyBackup && restored.safetyBackup.kind === 'safety', 'должна быть создана страховая копия');
    assert.ok(restored.safetyBackup.fileName !== first.fileName);
    assert.equal(restored.sourceCreatedAt, first.createdAt);
    assert.ok(restored.restoredRows > 0);
    assert.ok(restored.backups.some((b) => b.kind === 'safety'));

    // Данные вернулись к состоянию снимка.
    assert.equal(db.get("SELECT text FROM notes WHERE lesson_id = 'py-b1'").text, 'версия 1');
    assert.equal(db.get("SELECT COUNT(*) AS c FROM lesson_progress WHERE lesson_id = 'js-b1'").c, 0);
    assert.equal(db.get("SELECT COUNT(*) AS c FROM bookmarks WHERE lesson_id = 'js-b1'").c, 0);
    // В снимке тема ещё не сохранялась (было значение по умолчанию) — действует 'dark'.
    assert.equal(db.getSetting('theme', 'dark'), 'dark');
    assert.equal(progress.getSettings().theme, 'dark');

    // Страховая копия содержит данные «до восстановления».
    const safetyPath = path.join(backup.backupsDir, restored.safetyBackup.fileName);
    const safetyPayload = JSON.parse(fs.readFileSync(safetyPath, 'utf8'));
    assert.equal(safetyPayload.tables.notes.find((n) => n.lesson_id === 'py-b1').text, 'версия 2');
    assert.equal(safetyPayload.tables.bookmarks.length, 1);

    // Восстановление из страховой копии возвращает версию 2.
    backup.restoreBackup(restored.safetyBackup.fileName);
    assert.equal(db.get("SELECT text FROM notes WHERE lesson_id = 'py-b1'").text, 'версия 2');
  });
});

test('удаление, экспорт и импорт копий; импорт создаёт страховую копию', () => {
  withBackup(({ backup, progress, db }) => {
    progress.setNote('py-b1', 'экспортируемый конспект');
    const created = backup.createBackup({ note: 'для экспорта' }).backup;
    const exportDir = makeTempDir('cp-export-');
    try {
      const exported = backup.exportBackup(path.join(exportDir, 'my-backup.json'), 'ручной экспорт');
      assert.equal(exported.path, path.join(exportDir, 'my-backup.json'));
      assert.ok(exported.size > 100);
      assert.ok(fs.existsSync(exported.path));

      // Меняем данные и импортируем экспортированный файл.
      backup.deleteBackup(created.fileName);
      assert.equal(backup.listBackups().length, 0);
      progress.setNote('py-b1', 'испорчено');
      const imported = backup.importBackup(exported.path);
      assert.ok(imported.restoredRows > 0);
      assert.equal(imported.safetyBackup.kind, 'safety');
      assert.equal(db.get("SELECT text FROM notes WHERE lesson_id = 'py-b1'").text, 'экспортируемый конспект');
      assert.ok(backup.listBackups().some((b) => b.kind === 'safety'));
    } finally { rmDir(exportDir); }
  });
});

test('защита: путь за пределами папки копий, повреждённый JSON и чужой формат отклоняются', () => {
  withBackup(({ backup, progress }) => {
    assert.throws(() => backup.restoreBackup('../database.sqlite'), /Недопустимое имя/);
    assert.throws(() => backup.restoreBackup('..\\..\\evil.json'), /Недопустимое имя/);
    assert.throws(() => backup.restoreBackup('backup-missing.json'), /не найдена/);
    assert.throws(() => backup.deleteBackup('settings.json'), /Недопустимое имя/);

    // Повреждённый файл.
    fs.writeFileSync(path.join(backup.backupsDir, 'backup-20000101-000000-bad1.json'), '{не json', 'utf8');
    const list = backup.listBackups();
    assert.ok(list.some((b) => b.corrupt === true));
    assert.throws(() => backup.restoreBackup('backup-20000101-000000-bad1.json'), /корректным JSON/);

    // Чужой формат.
    fs.writeFileSync(path.join(backup.backupsDir, 'backup-20000101-000000-foreign.json'), JSON.stringify({ format: 'other', tables: {} }), 'utf8');
    assert.throws(() => backup.restoreBackup('backup-20000101-000000-foreign.json'), /не является резервной копией/);

    // Данные пользователя не пострадали.
    progress.setNote('py-b1', 'цел');
    assert.throws(() => backup.importBackup(path.join(backup.backupsDir, 'backup-20000101-000000-bad1.json')));
    assert.equal(backup.listBackups().filter((b) => b.kind === 'safety').length, 0, 'неудачный импорт не должен создавать страховую копию');
  });
});
