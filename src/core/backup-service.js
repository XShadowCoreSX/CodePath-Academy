'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Резервные копии: снимок всех пользовательских таблиц в JSON-файл.
// Хранятся в userData/backups; можно создать, восстановить, удалить,
// экспортировать в выбранное место и импортировать из файла.

const BACKUP_FORMAT = 'codepath-academy-backup';
const MAX_AUTO_BACKUPS = 12;
const MAX_TOTAL_BACKUPS = 40;

const stamp = (d = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

class BackupService {
  constructor({ db, userDataDir, content, appVersion }) {
    this.db = db;
    this.userDataDir = userDataDir;
    this.content = content;
    this.appVersion = appVersion;
    this.backupsDir = path.join(userDataDir, 'backups');
    fs.mkdirSync(this.backupsDir, { recursive: true });
  }

  buildPayload({ note = '', kind = 'manual' } = {}) {
    return {
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      appVersion: this.appVersion,
      contentVersion: this.content.info().contentVersion,
      kind,
      note: String(note || '').slice(0, 300),
      tables: this.db.exportData(),
    };
  }

  writeBackup(payload) {
    const fileName = `backup-${stamp()}-${Math.random().toString(36).slice(2, 6)}.json`;
    const filePath = path.join(this.backupsDir, fileName);
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 1), 'utf8');
    this.prune();
    return filePath;
  }

  createBackup(options = {}) {
    const filePath = this.writeBackup(this.buildPayload(options));
    const info = this.describe(filePath);
    return { backup: info, backups: this.listBackups() };
  }

  describe(filePath) {
    const stat = fs.statSync(filePath);
    let meta = {};
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      meta = { note: data.note || '', kind: data.kind || 'manual', createdAt: data.createdAt || null, appVersion: data.appVersion || null, contentVersion: data.contentVersion || null };
    } catch { meta = { corrupt: true }; }
    return { fileName: path.basename(filePath), size: stat.size, modifiedAt: stat.mtime.toISOString(), ...meta };
  }

  listBackups() {
    if (!fs.existsSync(this.backupsDir)) return [];
    return fs.readdirSync(this.backupsDir)
      .filter((f) => /^backup-.*\.json$/i.test(f))
      .map((f) => this.describe(path.join(this.backupsDir, f)))
      .sort((a, b) => String(b.modifiedAt).localeCompare(String(a.modifiedAt)));
  }

  prune() {
    const list = this.listBackups(); // новые сверху
    const autos = list.filter((b) => b.kind === 'auto' || b.kind === 'safety');
    const toDelete = new Set(autos.slice(MAX_AUTO_BACKUPS).map((b) => b.fileName));
    if (list.length - toDelete.size > MAX_TOTAL_BACKUPS) {
      for (const b of list.slice(MAX_TOTAL_BACKUPS)) toDelete.add(b.fileName);
    }
    for (const name of toDelete) {
      try { fs.unlinkSync(path.join(this.backupsDir, name)); } catch { /* ignore */ }
    }
  }

  resolveBackup(fileName) {
    const base = path.basename(String(fileName || ''));
    if (base !== fileName || !/^backup-.*\.json$/i.test(base)) throw new Error('Недопустимое имя файла резервной копии');
    const filePath = path.join(this.backupsDir, base);
    if (!fs.existsSync(filePath)) throw new Error('Резервная копия не найдена');
    return filePath;
  }

  readAndValidate(filePath) {
    let data;
    try { data = JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch (e) { throw new Error(`Файл не является корректным JSON: ${e.message}`); }
    if (!data || data.format !== BACKUP_FORMAT || data.schemaVersion !== 1 || !data.tables || typeof data.tables !== 'object') {
      throw new Error('Файл не является резервной копией CodePath Academy');
    }
    return data;
  }

  restoreBackup(fileName) {
    const filePath = this.resolveBackup(fileName);
    const data = this.readAndValidate(filePath);
    const safety = this.createBackup({ note: 'перед восстановлением', kind: 'safety' }).backup;
    const restored = this.db.importData(data.tables, { replace: true });
    const info = this.content.info();
    if (info) this.db.setSetting('lastAppliedContent', { version: info.contentVersion, hash: info.aggregateHash, source: info.source, appliedAt: new Date().toISOString() });
    return { restoredRows: restored, safetyBackup: safety, backups: this.listBackups(), sourceCreatedAt: data.createdAt || null };
  }

  deleteBackup(fileName) {
    const filePath = this.resolveBackup(fileName);
    fs.unlinkSync(filePath);
    return { backups: this.listBackups() };
  }

  exportBackup(targetPath, note = '') {
    const payload = this.buildPayload({ note, kind: 'export' });
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, JSON.stringify(payload, null, 1), 'utf8');
    return { path: targetPath, size: fs.statSync(targetPath).size };
  }

  importBackup(filePath) {
    const data = this.readAndValidate(filePath);
    const safety = this.createBackup({ note: 'перед импортом', kind: 'safety' }).backup;
    const restored = this.db.importData(data.tables, { replace: true });
    return { restoredRows: restored, safetyBackup: safety, backups: this.listBackups(), sourceCreatedAt: data.createdAt || null };
  }
}

module.exports = { BackupService, BACKUP_FORMAT };
