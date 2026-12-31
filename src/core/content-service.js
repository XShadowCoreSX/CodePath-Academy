'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// Загрузка учебного контента. Базовый контент поставляется вместе с приложением
// (resources/content), а обновлённые пакеты, прошедшие проверку SHA-256,
// подключаются из userData/content-updates/packages/<id>.

const sha256 = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

const compareVersions = (a, b) => {
  const pa = String(a || '0').split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '0').split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
};

function verifyDirectory(dir) {
  const manifestPath = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return { ok: false, error: 'manifest.json не найден', mismatches: [] };
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch (e) { return { ok: false, error: `manifest.json повреждён: ${e.message}`, mismatches: [] }; }
  if (!manifest || manifest.schemaVersion !== 1 || !Array.isArray(manifest.files)) {
    return { ok: false, error: 'Неизвестный формат manifest.json', mismatches: [] };
  }
  const mismatches = [];
  for (const entry of manifest.files) {
    if (!entry || typeof entry.path !== 'string' || !/^[a-z0-9._-]+\.json$/i.test(entry.path)) {
      mismatches.push({ path: String(entry && entry.path), reason: 'недопустимое имя файла' });
      continue;
    }
    const file = path.join(dir, entry.path);
    if (!fs.existsSync(file)) { mismatches.push({ path: entry.path, reason: 'файл отсутствует' }); continue; }
    const data = fs.readFileSync(file);
    const hash = sha256(data);
    if (data.length !== entry.size || hash !== entry.sha256) mismatches.push({ path: entry.path, reason: 'хэш или размер не совпадает' });
  }
  const aggregate = sha256(manifest.files.slice().sort((a, b) => a.path.localeCompare(b.path)).map((f) => `${f.path}:${f.sha256}`).join('\n'));
  if (aggregate !== manifest.aggregateHash) mismatches.push({ path: 'manifest.json', reason: 'aggregateHash не совпадает' });
  return { ok: mismatches.length === 0, error: mismatches.length ? 'Целостность файлов нарушена' : null, mismatches, manifest };
}

class ContentService {
  constructor({ bundledDir, userDataDir }) {
    this.bundledDir = bundledDir;
    this.userDataDir = userDataDir;
    this.updatesRoot = path.join(userDataDir, 'content-updates');
    this.statePath = path.join(this.updatesRoot, 'state.json');
    this.overlayError = null;
    this.reload();
  }

  readUpdateState() {
    try {
      if (!fs.existsSync(this.statePath)) return null;
      return JSON.parse(fs.readFileSync(this.statePath, 'utf8'));
    } catch { return null; }
  }

  setUpdateState(state) {
    fs.mkdirSync(this.updatesRoot, { recursive: true });
    if (state === null) {
      if (fs.existsSync(this.statePath)) fs.unlinkSync(this.statePath);
      this.reload();
      return;
    }
    fs.writeFileSync(this.statePath, JSON.stringify(state, null, 2), 'utf8');
    this.reload();
  }

  resolveActiveDir() {
    const bundledManifest = (() => {
      try { return JSON.parse(fs.readFileSync(path.join(this.bundledDir, 'manifest.json'), 'utf8')); } catch { return null; }
    })();
    const state = this.readUpdateState();
    this.overlayError = null;
    if (state && state.active) {
      const candidate = path.resolve(this.updatesRoot, state.active);
      if (candidate.startsWith(path.resolve(this.updatesRoot) + path.sep)) {
        const check = verifyDirectory(candidate);
        if (check.ok) {
          const newer = !bundledManifest || compareVersions(check.manifest.contentVersion, bundledManifest.contentVersion) >= 0;
          if (newer) {
            return { dir: candidate, source: 'update', manifest: check.manifest };
          }
          this.overlayError = 'Встроенный контент новее установленного обновления — используется встроенный контент.';
        } else {
          this.overlayError = `Обновление не прошло проверку целостности (${check.error}); используется встроенный контент.`;
        }
      } else {
        this.overlayError = 'Некорректный путь обновления — используется встроенный контент.';
      }
    }
    return { dir: this.bundledDir, source: 'bundled', manifest: bundledManifest };
  }

  reload() {
    const active = this.resolveActiveDir();
    this.activeDir = active.dir;
    this.source = active.source;
    this.manifest = active.manifest;
    const read = (name) => {
      const file = path.join(this.activeDir, name);
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    };
    this.catalog = read('catalog.json');
    this.indexData = read('index.json');
    this.index = this.indexData.lessons;
    this.lessonsData = read('lessons.json');
    this.lessons = this.lessonsData.lessons;
    this.routes = read('routes.json').routes;
    this.projects = read('projects.json').projects;
    this.reference = read('reference.json').sheets;
    this.glossary = read('glossary.json').terms;
    this.sources = read('sources.json').sources;
    // source-status.json обязателен в манифесте, но если оверлей без него всё же
    // оказался активным, приложение не должно падать — показываем статус «не проверялось».
    try {
      this.sourceStatus = read('source-status.json');
    } catch {
      this.sourceStatus = {
        schemaVersion: 1, checkedAt: null, method: 'network-check',
        summary: { total: this.sources.length, ok: 0, failed: 0, unchecked: this.sources.length },
        entries: {},
      };
    }
    this.indexById = new Map(this.index.map((x) => [x.id, x]));
    this.lessonById = new Map(this.lessons.map((x) => [x.id, x]));
    this.projectById = new Map(this.projects.map((x) => [x.id, x]));
  }

  getCatalog() { return this.catalog; }
  getIndex() { return this.index; }
  getRoutes() { return this.routes; }
  getLesson(id) { return this.lessonById.get(id) || null; }
  getLessonMeta(id) { return this.indexById.get(id) || null; }
  getProjects() { return this.projects; }
  getProject(id) { return this.projectById.get(id) || null; }
  getReference() { return this.reference; }
  getGlossary() { return this.glossary; }
  getSources() { return this.sources; }
  getSourceStatus() { return this.sourceStatus; }

  /** Учебные уроки для языка: core (20) + курс языка + движковые/специализированные уроки этого языка. */
  getLanguageLessonIds(languageId) {
    const route = this.routes.find((r) => r.kind === 'language' && r.languageId === languageId);
    return route ? route.lessonIds : [];
  }

  getSpecLessonIds(specId) {
    return this.catalog.specLessonIds[specId] || [];
  }

  getRoute(routeId) {
    return this.routes.find((r) => r.id === routeId) || null;
  }

  info() {
    return {
      source: this.source,
      overlayError: this.overlayError,
      contentVersion: this.catalog.contentVersion,
      builtAt: this.catalog.builtAt,
      aggregateHash: this.manifest ? this.manifest.aggregateHash : null,
      counts: this.catalog.counts,
      files: this.manifest ? this.manifest.files.length : 0,
      totalBytes: this.manifest && Array.isArray(this.manifest.files)
        ? this.manifest.files.reduce((sum, f) => sum + (Number(f.size) || 0), 0)
        : 0,
      updateState: this.readUpdateState(),
    };
  }

  verifyIntegrity() {
    const result = verifyDirectory(this.activeDir);
    return {
      ok: result.ok,
      source: this.source,
      contentVersion: this.catalog.contentVersion,
      aggregateHash: this.manifest ? this.manifest.aggregateHash : null,
      error: result.error,
      mismatches: result.mismatches,
      filesChecked: result.manifest ? result.manifest.files.length : 0,
      checkedAt: new Date().toISOString(),
    };
  }
}

module.exports = { ContentService, verifyDirectory, compareVersions, sha256 };
