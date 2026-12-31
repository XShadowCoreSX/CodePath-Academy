'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { sha256, verifyDirectory, compareVersions } = require('./content-service');

// Обновление учебных материалов.
// Источник — URL (http/https) или локальная папка с manifest.json. Пакет скачивается
// во временную папку, каждый файл и aggregateHash проверяются по SHA-256, и только
// после успешной проверки пакет становится активным (с возможностью отката).

const REQUIRED_FILES = ['catalog.json', 'index.json', 'lessons.json', 'routes.json', 'projects.json', 'reference.json', 'glossary.json', 'sources.json', 'source-status.json'];
const SAFE_FILE = /^[a-z0-9._-]+\.json$/i;
const MAX_MANIFEST_BYTES = 5 * 1024 * 1024;
const MAX_FILE_BYTES = 60 * 1024 * 1024;
const MAX_TOTAL_BYTES = 150 * 1024 * 1024;

function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') return 'manifest.json не является объектом';
  if (manifest.schemaVersion !== 1) return `Неподдерживаемая версия схемы контента: ${manifest.schemaVersion}`;
  if (typeof manifest.contentVersion !== 'string' || !manifest.contentVersion) return 'Не указана версия контента';
  if (!Array.isArray(manifest.files) || !manifest.files.length) return 'В manifest.json нет списка файлов';
  if (typeof manifest.aggregateHash !== 'string') return 'В manifest.json нет aggregateHash';
  const seen = new Set();
  let total = 0;
  for (const f of manifest.files) {
    if (!f || typeof f.path !== 'string' || !SAFE_FILE.test(f.path) || f.path === 'manifest.json') return `Недопустимое имя файла в манифесте: ${f && f.path}`;
    if (seen.has(f.path)) return `Файл указан дважды: ${f.path}`;
    seen.add(f.path);
    if (typeof f.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(f.sha256)) return `Некорректный SHA-256 для ${f.path}`;
    if (!Number.isFinite(f.size) || f.size < 0 || f.size > MAX_FILE_BYTES) return `Некорректный размер ${f.path}`;
    total += f.size;
  }
  if (total > MAX_TOTAL_BYTES) return 'Пакет слишком большой';
  const missing = REQUIRED_FILES.filter((name) => !seen.has(name));
  if (missing.length) return `В пакете отсутствуют обязательные файлы: ${missing.join(', ')}`;
  const aggregate = sha256(manifest.files.slice().sort((a, b) => a.path.localeCompare(b.path)).map((f) => `${f.path}:${f.sha256}`).join('\n'));
  if (aggregate !== manifest.aggregateHash) return 'aggregateHash в manifest.json не совпадает с хешами файлов';
  return null;
}

class ContentUpdater {
  constructor({ content, db, userDataDir, onProgress }) {
    this.content = content;
    this.db = db;
    this.onProgress = onProgress || (() => {});
    this.packagesDir = path.join(userDataDir, 'content-updates', 'packages');
    fs.mkdirSync(this.packagesDir, { recursive: true });
  }

  getMeta(key, fallback = null) {
    const row = this.db.get('SELECT value FROM content_meta WHERE key = ?', key);
    if (!row) return fallback;
    try { return JSON.parse(row.value); } catch { return row.value; }
  }

  setMeta(key, value) {
    this.db.run('INSERT INTO content_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));
  }

  getUpdateInfo() {
    const info = this.content.info();
    return {
      ...info,
      lastCheck: this.getMeta('lastUpdateCheck', null),
      packages: this.listPackages(),
      canRollback: info.source === 'update',
      requiredFiles: REQUIRED_FILES,
    };
  }

  listPackages() {
    if (!fs.existsSync(this.packagesDir)) return [];
    const out = [];
    for (const name of fs.readdirSync(this.packagesDir)) {
      const dir = path.join(this.packagesDir, name);
      try {
        if (!fs.statSync(dir).isDirectory()) continue;
        const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
        out.push({ name, contentVersion: manifest.contentVersion, aggregateHash: manifest.aggregateHash, builtAt: manifest.builtAt || null, active: info => false });
      } catch { /* повреждённый пакет игнорируем */ }
    }
    const state = this.content.readUpdateState();
    const activeName = state && state.active ? path.basename(state.active) : null;
    return out.map((p) => ({ ...p, active: p.name === activeName })).sort((a, b) => String(b.builtAt).localeCompare(String(a.builtAt)));
  }

  /** Читает manifest.json из источника: http(s)-URL, папка или путь к manifest.json. */
  async readManifest(source) {
    if (/^https?:\/\//i.test(source)) {
      const manifestUrl = /\.json(\?.*)?$/i.test(source) ? source : `${source.replace(/\/+$/, '')}/manifest.json`;
      const res = await fetch(manifestUrl, { signal: AbortSignal.timeout(20000), redirect: 'follow' });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} при загрузке manifest.json`), { code: 'http_error' });
      const text = await res.text();
      if (text.length > MAX_MANIFEST_BYTES) throw Object.assign(new Error('manifest.json слишком большой'), { code: 'invalid' });
      return { manifest: JSON.parse(text), kind: 'http', manifestUrl };
    }
    const resolved = path.resolve(source);
    if (!fs.existsSync(resolved)) throw Object.assign(new Error(`Источник не найден: ${resolved}`), { code: 'not_found' });
    const stat = fs.statSync(resolved);
    const manifestPath = stat.isDirectory() ? path.join(resolved, 'manifest.json') : resolved;
    if (!fs.existsSync(manifestPath)) throw Object.assign(new Error('В папке нет manifest.json'), { code: 'not_found' });
    if (fs.statSync(manifestPath).size > MAX_MANIFEST_BYTES) throw Object.assign(new Error('manifest.json слишком большой'), { code: 'invalid' });
    return { manifest: JSON.parse(fs.readFileSync(manifestPath, 'utf8')), kind: 'local', baseDir: stat.isDirectory() ? resolved : path.dirname(resolved) };
  }

  /** Скачивает один файл пакета, проверяет размер и SHA-256. */
  async fetchFile(entry, sourceInfo) {
    let data;
    if (sourceInfo.kind === 'http') {
      const url = new URL(entry.path, sourceInfo.manifestUrl).toString();
      const res = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'follow' });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} при загрузке ${entry.path}`), { code: 'http_error' });
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length > MAX_FILE_BYTES) throw Object.assign(new Error(`Файл ${entry.path} слишком большой`), { code: 'invalid' });
      data = buffer;
    } else {
      const file = path.join(sourceInfo.baseDir, entry.path);
      if (!file.startsWith(path.resolve(sourceInfo.baseDir) + path.sep)) throw Object.assign(new Error('Недопустимый путь файла'), { code: 'invalid' });
      if (!fs.existsSync(file)) throw Object.assign(new Error(`Файл не найден: ${entry.path}`), { code: 'not_found' });
      const stat = fs.statSync(file);
      if (stat.size > MAX_FILE_BYTES) throw Object.assign(new Error(`Файл ${entry.path} слишком большой`), { code: 'invalid' });
      data = fs.readFileSync(file);
    }
    if (data.length !== entry.size) throw Object.assign(new Error(`Размер ${entry.path} не совпадает с manifest.json (${data.length} ≠ ${entry.size})`), { code: 'hash_mismatch' });
    const hash = sha256(data);
    if (hash !== entry.sha256) throw Object.assign(new Error(`SHA-256 файла ${entry.path} не совпадает с manifest.json`), { code: 'hash_mismatch' });
    return data;
  }

  async check(sourceSpec) {
    const source = String(sourceSpec ?? this.db.getSetting('contentUpdateUrl', '') ?? '').trim();
    const checkedAt = new Date().toISOString();
    if (!source) {
      return { ok: false, error: 'no_source', message: 'Не указан источник обновлений (URL или путь к папке с manifest.json).' };
    }
    this.db.setSetting('contentUpdateUrl', source);
    const current = this.content.info();
    try {
      this.onProgress({ phase: 'manifest', message: 'Чтение manifest.json' });
      const sourceInfo = await this.readManifest(source);
      const manifest = sourceInfo.manifest;
      const invalid = validateManifest(manifest);
      if (invalid) {
        const result = { ok: false, error: 'invalid_manifest', message: invalid, currentVersion: current.contentVersion };
        this.setMeta('lastUpdateCheck', { checkedAt, ok: false, error: result.error, message: invalid, source });
        return result;
      }
      const newer = compareVersions(manifest.contentVersion, current.contentVersion);
      if (newer < 0) {
        const result = { ok: false, error: 'older_version', message: `В источнике версия ${manifest.contentVersion}, а установлена ${current.contentVersion}. Откат на старую версию не выполняется.`, manifestVersion: manifest.contentVersion, currentVersion: current.contentVersion };
        this.setMeta('lastUpdateCheck', { checkedAt, ok: false, error: result.error, message: result.message, source });
        return result;
      }
      if (newer === 0 && manifest.aggregateHash === current.aggregateHash) {
        this.setMeta('lastUpdateCheck', { checkedAt, ok: true, upToDate: true, version: manifest.contentVersion, source });
        return { ok: true, upToDate: true, info: this.content.info(), manifestVersion: manifest.contentVersion };
      }
      const dirName = `${manifest.contentVersion.replace(/[^a-z0-9._-]/gi, '_')}-${manifest.aggregateHash.slice(0, 8)}`;
      const stagingDir = path.join(this.packagesDir, `${dirName}.staging-${Date.now()}`);
      fs.mkdirSync(stagingDir, { recursive: true });
      try {
        let done = 0;
        const totalBytes = manifest.files.reduce((s, f) => s + f.size, 0);
        for (const entry of manifest.files) {
          this.onProgress({ phase: 'download', file: entry.path, done, total: manifest.files.length, bytesDone: done === 0 ? 0 : undefined, totalBytes });
          const data = await this.fetchFile(entry, sourceInfo);
          fs.writeFileSync(path.join(stagingDir, entry.path), data);
          done += 1;
          this.onProgress({ phase: 'download', file: entry.path, done, total: manifest.files.length, totalBytes });
        }
        fs.writeFileSync(path.join(stagingDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
        this.onProgress({ phase: 'verify', message: 'Проверка SHA-256' });
        const check = verifyDirectory(stagingDir);
        if (!check.ok) {
          throw Object.assign(new Error(`Пакет не прошёл проверку целостности: ${check.error}${check.mismatches.length ? ` (${check.mismatches.map((m) => m.path).join(', ')})` : ''}`), { code: 'hash_mismatch' });
        }
        const finalDir = path.join(this.packagesDir, dirName);
        fs.rmSync(finalDir, { recursive: true, force: true });
        fs.renameSync(stagingDir, finalDir);
        this.content.setUpdateState({
          active: path.join('packages', dirName), contentVersion: manifest.contentVersion, aggregateHash: manifest.aggregateHash,
          activatedAt: new Date().toISOString(), source, previousVersion: current.contentVersion,
        });
        this.setMeta('lastUpdateCheck', { checkedAt, ok: true, updated: true, version: manifest.contentVersion, source });
        this.onProgress({ phase: 'done', message: 'Обновление установлено' });
        return { ok: true, updated: true, info: this.content.info(), manifestVersion: manifest.contentVersion, previousVersion: current.contentVersion };
      } catch (error) {
        try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch { /* ignore */ }
        throw error;
      }
    } catch (error) {
      const code = error && error.code ? error.code : (error && error.name === 'TimeoutError' ? 'timeout' : 'network');
      const known = ['http_error', 'not_found', 'invalid', 'hash_mismatch', 'timeout'];
      const errorCode = known.includes(code) ? code : 'network';
      const message = error && error.message ? error.message : String(error);
      this.setMeta('lastUpdateCheck', { checkedAt, ok: false, error: errorCode, message, source });
      return { ok: false, error: errorCode, message, currentVersion: current.contentVersion };
    }
  }

  rollback() {
    const state = this.content.readUpdateState();
    if (!state) return { ok: false, error: 'no_update', message: 'Обновления не установлены — используется встроенный контент.' };
    this.content.setUpdateState(null);
    this.setMeta('lastUpdateCheck', { checkedAt: new Date().toISOString(), ok: true, rolledBack: true, fromVersion: state.contentVersion });
    return { ok: true, rolledBack: true, info: this.content.info() };
  }
}

module.exports = { ContentUpdater, validateManifest, REQUIRED_FILES };
