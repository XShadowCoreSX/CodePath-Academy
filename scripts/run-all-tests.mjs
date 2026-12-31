#!/usr/bin/env node
// Запуск всех тестов проекта: модульные (node --test) + сквозной smoke (Electron/Playwright).
//
// Использование:
//   node scripts/run-all-tests.mjs            — модульные + e2e
//   node scripts/run-all-tests.mjs --no-e2e   — только модульные
//   node scripts/run-all-tests.mjs --e2e-only — только e2e
//
// Код возврата: 0 — все шаги успешны; 1 — хотя бы один шаг завершился ошибкой.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const argv = new Set(process.argv.slice(2));
const noE2e = argv.has('--no-e2e');
const e2eOnly = argv.has('--e2e-only');

const stripAnsi = (s) => s.replace(/\u001b\[[0-9;]*m/g, '');

function run(label, command, args) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(command, args, { cwd: ROOT, env: process.env, shell: false, windowsHide: true });
    let output = '';
    const onData = (chunk) => {
      output += chunk.toString('utf8');
      process.stdout.write(chunk);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (err) => {
      output += `\n[ошибка запуска] ${err.message}\n`;
      resolve({ label, ok: false, code: -1, durationMs: Date.now() - started, output });
    });
    child.on('close', (code, signal) => {
      resolve({ label, ok: code === 0, code: code ?? -1, signal, durationMs: Date.now() - started, output });
    });
  });
}

function unitGlob() {
  // Передаём список файлов явно (глоб раскрывает Node, но явный список надёжнее в cmd/PowerShell).
  const dir = path.join(ROOT, 'tests', 'unit');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.test.js')).sort().map((f) => path.join('tests', 'unit', f));
}

function parseUnit(output) {
  const clean = stripAnsi(output);
  const grab = (name) => {
    const m = clean.match(new RegExp(`\\b${name} (\\d+)`));
    return m ? Number(m[1]) : null;
  };
  return { tests: grab('tests'), pass: grab('pass'), fail: grab('fail'), skipped: grab('skipped') };
}

function parseE2e(output) {
  const clean = stripAnsi(output);
  const m = clean.match(/TOTAL ok=(\d+) failed=(\d+)/);
  return m ? { ok: Number(m[1]), failed: Number(m[2]) } : null;
}

const steps = [];
const unitFiles = unitGlob();

console.log('══════════════ CodePath Academy: все тесты ══════════════');
console.log(`Node.js ${process.version}, платформа ${process.platform} ${process.arch}`);

if (!e2eOnly) {
  console.log(`\n── Модульные тесты (${unitFiles.length} файлов) ──────────────`);
  const res = await run('unit', process.execPath, ['--test', ...unitFiles]);
  res.parsed = parseUnit(res.output);
  steps.push(res);
}

if (!noE2e) {
  console.log('\n── Сквозной e2e smoke (Electron + Playwright) ──────────────');
  const res = await run('e2e', process.execPath, [path.join('tests', 'e2e', 'smoke.mjs')]);
  res.parsed = parseE2e(res.output);
  steps.push(res);
}

console.log('\n══════════════ Сводка ══════════════');
let allOk = true;
for (const s of steps) {
  const secs = (s.durationMs / 1000).toFixed(1);
  if (s.label === 'unit' && s.parsed) {
    const p = s.parsed;
    console.log(`${s.ok ? 'PASS' : 'FAIL'}  модульные: тестов ${p.tests ?? '?'}, успешно ${p.pass ?? '?'}, провалено ${p.fail ?? '?'}, пропущено ${p.skipped ?? 0} (${secs} с)`);
  } else if (s.label === 'e2e' && s.parsed) {
    console.log(`${s.ok ? 'PASS' : 'FAIL'}  e2e smoke: сценариев успешно ${s.parsed.ok}, провалено ${s.parsed.failed} (${secs} с)`);
  } else {
    console.log(`${s.ok ? 'PASS' : 'FAIL'}  ${s.label}: код выхода ${s.code} (${secs} с)`);
  }
  if (!s.ok) allOk = false;
}
console.log(allOk ? '\nИТОГ: все тесты пройдены.' : '\nИТОГ: есть проваленные тесты.');
process.exitCode = allOk ? 0 : 1;
