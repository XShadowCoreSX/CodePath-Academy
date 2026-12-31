'use strict';

// Обновление учебных материалов и офлайн-целостность: проверка манифеста,
// SHA-256, активация, откат и защита от повреждённых/поддельных пакетов.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { CONTENT_DIR, makeTempDir, rmDir, readJson } = require('./helpers');
const { ContentService, verifyDirectory, compareVersions } = require('../../src/core/content-service');
const { ContentUpdater, validateManifest, REQUIRED_FILES } = require('../../src/core/content-updater');
const { Database } = require('../../src/database/database.js');

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** Создаёт каталог пакета обновления на основе встроенного контента. */
function buildPackage(dir, { version = '1.1.0', mutate = null } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const files = [...new Set([...REQUIRED_FILES, ...fs.readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.json') && f !== 'manifest.json')])];
  for (const name of files) fs.copyFileSync(path.join(CONTENT_DIR, name), path.join(dir, name));
  const catalog = JSON.parse(fs.readFileSync(path.join(dir, 'catalog.json'), 'utf8'));
  catalog.contentVersion = version;
  catalog.builtAt = '2026-12-29T00:00:00.000Z';
  if (mutate) mutate({ dir, catalog });
  fs.writeFileSync(path.join(dir, 'catalog.json'), JSON.stringify(catalog, null, 2));

  const entries = files.slice().sort().map((name) => {
    const data = fs.readFileSync(path.join(dir, name));
    return { path: name, size: data.length, sha256: sha256(data) };
  });
  const aggregateHash = sha256(entries.map((f) => `${f.path}:${f.sha256}`).join('\n'));
  const manifest = { schemaVersion: 1, contentVersion: version, builtAt: catalog.builtAt, aggregateHash, files: entries };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

// Проверка обновления асинхронная (HTTP/файлы), поэтому окружение закрывается
// только после завершения await fn(...).
async function withUpdater(fn) {
  const tmp = makeTempDir();
  const content = new ContentService({ bundledDir: CONTENT_DIR, userDataDir: tmp });
  const db = new Database(path.join(tmp, 'db.sqlite'));
  const updater = new ContentUpdater({ content, db, userDataDir: tmp });
  try { return await fn({ tmp, content, db, updater }); } finally {
    db.close();
    rmDir(tmp);
  }
}

test('compareVersions сравнивает версии по числовым частям', () => {
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('1.1.0', '1.0.0'), 1);
  assert.equal(compareVersions('1.0.0', '1.10.0'), -1);
  assert.equal(compareVersions('2.0', '1.9.9'), 1);
  assert.equal(compareVersions('1.0.0-beta', '1.0.0'), 0);
});

test('validateManifest отклоняет опасные и некорректные манифесты', () => {
  const pkgDir = path.join(makeTempDir('cp-pkg-'), 'pkg');
  let manifest;
  try {
    manifest = buildPackage(pkgDir, { version: '1.2.0' });
    assert.equal(validateManifest(manifest), null);
  } finally { rmDir(path.dirname(pkgDir)); }

  assert.match(validateManifest(null), /объектом/);
  assert.match(validateManifest({ ...manifest, schemaVersion: 2 }), /версия схемы/);
  assert.match(validateManifest({ ...manifest, contentVersion: '' }), /версия контента/);
  assert.match(validateManifest({ ...manifest, files: [] }), /нет списка файлов/);
  assert.match(validateManifest({ ...manifest, files: [{ ...manifest.files[0], path: '../evil.json' }, ...manifest.files.slice(1)] }), /Недопустимое имя/);
  assert.match(validateManifest({ ...manifest, files: [{ ...manifest.files[0], path: 'manifest.json' }, ...manifest.files.slice(1)] }), /Недопустимое имя/);
  assert.match(validateManifest({ ...manifest, files: [...manifest.files, manifest.files[0]] }), /дважды/);
  assert.match(validateManifest({ ...manifest, files: manifest.files.map((f, i) => (i === 0 ? { ...f, sha256: 'zz' } : f)) }), /SHA-256/);
  assert.match(validateManifest({ ...manifest, aggregateHash: '0'.repeat(64) }), /aggregateHash/);
  assert.match(validateManifest({ ...manifest, files: manifest.files.filter((f) => f.path !== 'lessons.json') }), /обязательные файлы.*lessons\.json/);
});

test('полный цикл: проверка → загрузка → SHA-256 → активация → откат', async () => {
  await withUpdater(async ({ tmp, content, db, updater }) => {
    assert.equal(content.info().source, 'bundled');
    assert.equal(content.info().contentVersion, '1.0.0');
    assert.equal(updater.getUpdateInfo().canRollback, false);
    assert.deepEqual(updater.getUpdateInfo().packages, []);

    const pkgDir = path.join(tmp, 'source-pkg');
    const manifest = buildPackage(pkgDir, { version: '1.1.0' });
    const phases = [];
    const u2 = new ContentUpdater({ content, db, userDataDir: tmp, onProgress: (p) => phases.push(p.phase) });

    const res = await u2.check(pkgDir);
    assert.equal(res.ok, true, JSON.stringify(res));
    assert.equal(res.updated, true);
    assert.equal(res.previousVersion, '1.0.0');
    assert.equal(res.manifestVersion, '1.1.0');
    assert.equal(res.info.source, 'update');
    assert.equal(res.info.contentVersion, '1.1.0');
    assert.equal(content.info().source, 'update');
    assert.equal(content.info().contentVersion, '1.1.0');
    assert.equal(content.info().aggregateHash, manifest.aggregateHash);
    assert.equal(content.getCatalog().contentVersion, '1.1.0');
    assert.equal(content.verifyIntegrity().ok, true);
    assert.ok(phases.includes('manifest') && phases.includes('download') && phases.includes('verify') && phases.includes('done'));
    assert.equal(db.getSetting('contentUpdateUrl'), pkgDir);

    // Пакет сохранён в userData/content-updates/packages и помечен активным.
    const info = u2.getUpdateInfo();
    assert.equal(info.canRollback, true);
    assert.equal(info.packages.length, 1);
    assert.equal(info.packages[0].active, true);
    assert.equal(info.packages[0].contentVersion, '1.1.0');
    assert.equal(info.lastCheck.ok, true);
    assert.equal(info.lastCheck.updated, true);
    assert.ok(fs.existsSync(path.join(tmp, 'content-updates', 'packages', info.packages[0].name, 'manifest.json')));

    // Повторная проверка того же пакета: обновления не требуются.
    const again = await u2.check(pkgDir);
    assert.equal(again.ok, true);
    assert.equal(again.upToDate, true);
    assert.equal(again.updated, undefined);

    // Перезапуск приложения: обновление остаётся активным.
    const reopened = new ContentService({ bundledDir: CONTENT_DIR, userDataDir: tmp });
    assert.equal(reopened.info().source, 'update');
    assert.equal(reopened.info().contentVersion, '1.1.0');

    // Откат к встроенному контенту.
    const rollback = u2.rollback();
    assert.equal(rollback.ok, true);
    assert.equal(rollback.info.source, 'bundled');
    assert.equal(rollback.info.contentVersion, '1.0.0');
    assert.equal(content.info().source, 'bundled');
    assert.equal(u2.getUpdateInfo().canRollback, false);
    assert.equal(u2.rollback().error, 'no_update');
  });
});

test('защита обновления: подмена файла, старая версия, плохой манифест и отсутствующий источник', async () => {
  await withUpdater(async ({ tmp, content, updater }) => {
    // Нет источника.
    assert.equal((await updater.check('')).error, 'no_source');
    assert.equal((await updater.check(path.join(tmp, 'no-such-folder'))).error, 'not_found');

    // Подменённый файл: SHA-256 не совпадает, обновление не активируется.
    const tampered = path.join(tmp, 'tampered');
    buildPackage(tampered, { version: '1.3.0' });
    fs.appendFileSync(path.join(tampered, 'lessons.json'), '\n ');
    const bad = await updater.check(tampered);
    assert.equal(bad.ok, false);
    assert.ok(['hash_mismatch', 'invalid_manifest'].includes(bad.error), `неожиданный код: ${bad.error}`);
    assert.equal(content.info().source, 'bundled', 'повреждённый пакет не должен активироваться');
    assert.equal(updater.listPackages().length, 0, 'временный пакет должен быть удалён');
    assert.equal(updater.getUpdateInfo().lastCheck.ok, false);

    // Подмена размера также ловится.
    const sizeTampered = path.join(tmp, 'size-tampered');
    buildPackage(sizeTampered, { version: '1.3.0' });
    fs.writeFileSync(path.join(sizeTampered, 'glossary.json'), fs.readFileSync(path.join(sizeTampered, 'glossary.json'), 'utf8') + ' ', 'utf8');
    assert.notEqual((await updater.check(sizeTampered)).ok, true);
    assert.equal(content.info().source, 'bundled');

    // Некорректный манифест.
    const invalid = path.join(tmp, 'invalid');
    fs.mkdirSync(invalid, { recursive: true });
    fs.writeFileSync(path.join(invalid, 'manifest.json'), JSON.stringify({ schemaVersion: 1, contentVersion: '9.0.0', files: [], aggregateHash: 'x' }));
    const inv = await updater.check(invalid);
    assert.equal(inv.ok, false);
    assert.equal(inv.error, 'invalid_manifest');

    // Сначала ставим 1.5.0, затем пробуем более старую 1.4.0 — откат через источник запрещён.
    const newer = path.join(tmp, 'newer');
    buildPackage(newer, { version: '1.5.0' });
    assert.equal((await updater.check(newer)).updated, true);
    assert.equal(content.info().contentVersion, '1.5.0');
    const older = path.join(tmp, 'older');
    buildPackage(older, { version: '1.4.0' });
    const oldRes = await updater.check(older);
    assert.equal(oldRes.ok, false);
    assert.equal(oldRes.error, 'older_version');
    assert.equal(content.info().contentVersion, '1.5.0');
  });
});

test('оверлей: повреждённый или устаревший пакет обновления игнорируется, используется встроенный контент', () => {
  const tmp = makeTempDir();
  try {
    const content = new ContentService({ bundledDir: CONTENT_DIR, userDataDir: tmp });
    assert.equal(content.info().source, 'bundled');

    const pkgDir = path.join(tmp, 'content-updates', 'packages', '1.1.0-test');
    const manifest = buildPackage(pkgDir, { version: '1.1.0' });
    content.setUpdateState({ active: path.join('packages', '1.1.0-test'), contentVersion: '1.1.0', aggregateHash: manifest.aggregateHash });
    assert.equal(content.info().source, 'update');

    // Портим файл внутри активного пакета → откат на встроенный с пояснением.
    fs.appendFileSync(path.join(pkgDir, 'glossary.json'), ' ');
    const broken = new ContentService({ bundledDir: CONTENT_DIR, userDataDir: tmp });
    assert.equal(broken.info().source, 'bundled');
    assert.match(broken.info().overlayError, /не прошло проверку целостности/);
    assert.equal(broken.verifyIntegrity().ok, true, 'встроенный контент должен оставаться целым');

    // Восстанавливаем файл, но подменяем состояние на путь вне каталога обновлений.
    buildPackage(pkgDir, { version: '1.1.0' });
    fs.writeFileSync(path.join(tmp, 'content-updates', 'state.json'), JSON.stringify({ active: '..\\..\\..\\Windows', contentVersion: '1.1.0' }));
    const escape = new ContentService({ bundledDir: CONTENT_DIR, userDataDir: tmp });
    assert.equal(escape.info().source, 'bundled');
    assert.ok(escape.info().overlayError, 'должно быть пояснение об отклонённом пути');

    // Пакет с версией ниже встроенной не подключается (манифест при этом целый).
    buildPackage(pkgDir, { version: '0.9.0' });
    fs.writeFileSync(path.join(tmp, 'content-updates', 'state.json'), JSON.stringify({ active: path.join('packages', '1.1.0-test'), contentVersion: '0.9.0' }));
    const stale = new ContentService({ bundledDir: CONTENT_DIR, userDataDir: tmp });
    assert.equal(stale.info().source, 'bundled');
    assert.match(stale.info().overlayError, /новее/);
  } finally { rmDir(tmp); }
});

test('verifyDirectory обнаруживает отсутствующий файл, лишний файл и повреждённый манифест', () => {
  const dir = path.join(makeTempDir('cp-verify-'), 'pkg');
  try {
    buildPackage(dir, { version: '1.1.0' });
    assert.equal(verifyDirectory(dir).ok, true);

    fs.rmSync(path.join(dir, 'glossary.json'));
    const missing = verifyDirectory(dir);
    assert.equal(missing.ok, false);
    assert.ok(missing.mismatches.some((m) => m.path === 'glossary.json' && /отсутствует/.test(m.reason)));

    buildPackage(dir, { version: '1.1.0' });
    fs.appendFileSync(path.join(dir, 'index.json'), '\n');
    const changed = verifyDirectory(dir);
    assert.equal(changed.ok, false);
    assert.ok(changed.mismatches.some((m) => m.path === 'index.json'));

    fs.writeFileSync(path.join(dir, 'manifest.json'), '{сломано');
    const corrupt = verifyDirectory(dir);
    assert.equal(corrupt.ok, false);
    assert.match(corrupt.error, /повреждён/);

    fs.rmSync(path.join(dir, 'manifest.json'));
    assert.equal(verifyDirectory(dir).ok, false);
  } finally { rmDir(path.dirname(dir)); }
});
