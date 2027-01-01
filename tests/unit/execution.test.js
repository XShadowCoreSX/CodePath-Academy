'use strict';

// Запуск учебного кода: ограничения процесса (таймаут, лимит вывода),
// статическая политика, проверка практики на реальных средах выполнения.
// Тесты реального запуска Python/JavaScript пропускаются, если среда не найдена.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createEnv, readJson } = require('./helpers');
const { ToolDetector } = require('../../src/core/tool-detector');
const { ExecutionService, runChild, normalizeOutput, errorHint, DEFAULT_TIMEOUTS } = require('../../src/core/execution-service');

const LESSONS = new Map(readJson('lessons.json').lessons.map((l) => [l.id, l]));

let detectPromise = null;
function realTools(progress) {
  if (!detectPromise) {
    const detector = new ToolDetector({ progress });
    detectPromise = detector.detect({ force: true }).then((res) => ({ detector, res }));
  }
  return detectPromise;
}

test('normalizeOutput: переводы строк, хвостовые пробелы и края', () => {
  assert.equal(normalizeOutput('a\r\nb\r\n'), 'a\nb');
  assert.equal(normalizeOutput('  a  \nb\t\n\n'), '  a\nb');
  assert.equal(normalizeOutput(null), '');
  assert.equal(normalizeOutput(undefined), '');
});

test('errorHint: понятные подсказки к типичным ошибкам новичков (RU/UK)', () => {
  const js = errorHint('javascript', "evalmachine.<anonymous>:1\nConsole.log('hi');\n^\n\nReferenceError: Console is not defined\n    at ...");
  assert.equal(js.id, 'js-console-case');
  assert.match(js.ru, /console\.log/);
  assert.match(js.uk, /console\.log/);
  assert.notEqual(js.ru, js.uk);
  assert.equal(errorHint('javascript', 'TypeError: console.Log is not a function').id, 'js-console-case');
  assert.equal(errorHint('javascript', 'ReferenceError: print is not defined').id, 'js-print');
  assert.equal(errorHint('python', "NameError: name 'Print' is not defined").id, 'py-print-case');
  assert.equal(errorHint('python', 'SyntaxError: Missing parentheses in call to \'print\'').id, 'py-print-parens');
  assert.equal(errorHint('python', 'IndentationError: unexpected indent').id, 'py-indentation');
  assert.equal(errorHint('csharp', "Program.cs(3,9): error CS0103: The name 'console' does not exist in the current context").id, 'cs-console-case');
  const ns = errorHint('csharp', "Program.cs(3,9): error CS0103: The name 'Console' does not exist in the current context");
  assert.equal(ns.id, 'cs-console-namespace');
  assert.match(ns.ru, /using System;/);
  assert.equal(errorHint('csharp', "Program.cs(3,17): error CS0117: 'Console' does not contain a definition for 'log'").id, 'cs-console-log');
  assert.equal(errorHint('java', "Main.java:3: error: cannot find symbol\n        Console.log(\"hi\");\n        ^\n  symbol:   variable Console\n  location: class Main").id, 'java-console');
  assert.equal(errorHint('java', "Main.java:3: error: cannot find symbol\n  symbol:   variable console\n  location: class Main").id, 'java-console');
  // Код языка не смешивается: подсказка JavaScript не срабатывает для Python, и наоборот.
  assert.equal(errorHint('python', 'ReferenceError: Console is not defined'), null);
  assert.equal(errorHint('javascript', "NameError: name 'Print' is not defined"), null);
  assert.equal(errorHint('javascript', 'TypeError: x is not a function'), null);
  assert.equal(errorHint('javascript', ''), null);
  assert.equal(errorHint('javascript', null), null);
});

test('runChild: таймаут убивает процесс и возвращает status=timeout', async () => {
  const started = Date.now();
  const res = await runChild(process.execPath, ['-e', 'setTimeout(() => {}, 30000);'], { cwd: process.cwd(), timeoutMs: 400 });
  assert.equal(res.status, 'timeout');
  assert.equal(res.timedOut, true);
  assert.ok(Date.now() - started < 8000, 'процесс должен быть остановлен быстро');
});

test('runChild: лимит вывода останавливает процесс и возвращает status=output_limit', async () => {
  const script = 'let i = 0; const t = setInterval(() => { console.log("x".repeat(500)); if (++i > 100000) clearInterval(t); }, 1);';
  const res = await runChild(process.execPath, ['-e', script], { cwd: process.cwd(), timeoutMs: 8000, outputLimit: 2000 });
  assert.equal(res.status, 'output_limit');
  assert.equal(res.outputExceeded, true);
  assert.ok(res.stdout.length <= 2000 + 8, `вывод должен быть ограничен, получено ${res.stdout.length}`);
});

test('runChild: нормальный запуск, stdin и ошибка запуска несуществующей программы', async () => {
  const ok = await runChild(process.execPath, ['-e', 'let s=""; process.stdin.on("data", d => s += d); process.stdin.on("end", () => console.log("echo:" + s.trim()));'], { cwd: process.cwd(), input: 'привет', timeoutMs: 5000 });
  assert.equal(ok.status, 'ok');
  assert.equal(ok.exitCode, 0);
  assert.equal(ok.stdout.trim(), 'echo:привет');

  const code = await runChild(process.execPath, ['-e', 'console.error("бум"); process.exit(3);'], { cwd: process.cwd(), timeoutMs: 5000 });
  assert.equal(code.status, 'ok');
  assert.equal(code.exitCode, 3);
  assert.match(code.stderr, /бум/);

  const missing = await runChild(path.join(process.cwd(), 'no-such-program-xyz.exe'), [], { cwd: process.cwd(), timeoutMs: 2000 });
  assert.equal(missing.status, 'spawn_error');
  assert.equal(missing.exitCode, null);
});

test('runFree: статическая политика блокирует опасный код до запуска процесса', async () => {
  const env = createEnv();
  try {
    let detectCalled = false;
    const service = new ExecutionService({ progress: env.progress, toolDetector: { detect: async () => { detectCalled = true; return { tools: [], runtimes: {} }; } }, content: env.content });
    for (const [runtime, code] of [['python', 'import os\nos.system("echo hacked")'], ['javascript', 'eval("1+1")'], ['cpp', 'int main(){ system("calc"); }'], ['csharp', 'using System.Diagnostics;\nclass P{ static void Main(){ Process.Start("cmd"); } }'], ['java', 'class Main { void f() throws Exception { Runtime.getRuntime().exec("cmd"); } }']]) {
      const res = await service.runFree({ runtime, code });
      assert.equal(res.status, 'policy_violation', runtime);
      assert.equal(res.policy.ok, false);
      assert.ok(res.policy.violations.length >= 1);
      assert.equal(res.stdout, '');
    }
    assert.equal(detectCalled, false, 'при нарушении политики среда выполнения даже не опрашивается');
    assert.equal(fs.readdirSync(service.tempRoot).length, 0, 'временные папки не должны оставаться');
  } finally { env.cleanup(); }
});

test('runFree: отсутствующая среда выполнения даёт runtime_missing с подсказкой по инструментам', async () => {
  const env = createEnv();
  try {
    const fakeDetector = {
      detect: async () => ({
        checkedAt: new Date().toISOString(),
        tools: [],
        runtimes: { gdscript: { available: false, primaryTool: null, requiredTools: ['godot'], alternativeTools: [], missing: ['godot'] } },
      }),
    };
    const service = new ExecutionService({ progress: env.progress, toolDetector: fakeDetector, content: env.content });
    const res = await service.runFree({ runtime: 'gdscript', code: 'extends SceneTree\nfunc _init():\n\tprint(1)\n\tquit()\n' });
    assert.equal(res.status, 'runtime_missing');
    assert.deepEqual(res.missingTools, ['godot']);
    assert.deepEqual(res.requiredTools, ['godot']);
    assert.equal(res.stdout, '');

    const practice = await service.runPractice({ lessonId: 'godot-1', code: LESSONS.get('godot-1').practice.solution });
    assert.equal(practice.status, 'runtime_missing');
    assert.equal(practice.lessonId, 'godot-1');
    assert.deepEqual(practice.missingTools, ['godot']);
    assert.equal(fs.readdirSync(service.tempRoot).length, 0);
  } finally { env.cleanup(); }
});

test('runPractice: ошибки валидации (неизвестный урок, неизвестный вариант общего урока)', async () => {
  const env = createEnv();
  try {
    const service = new ExecutionService({ progress: env.progress, toolDetector: { detect: async () => ({ tools: [], runtimes: {} }) }, content: env.content });
    const missingLesson = await service.runPractice({ lessonId: 'nope', code: 'print(1)' });
    assert.equal(missingLesson.status, 'error');
    assert.equal(missingLesson.error, 'lesson_not_found');
    const wrongVariant = await service.runPractice({ lessonId: 'core-01', code: 'print(1)', language: 'cobol' });
    assert.equal(wrongVariant.status, 'error');
    assert.equal(wrongVariant.error, 'variant_not_found');
  } finally { env.cleanup(); }
});

test('ExecutionService: конфигурация запуска для каждой среды (prepare) и очистка временной папки', async () => {
  const env = createEnv();
  try {
    const fakeDetector = {
      detect: async () => ({
        checkedAt: new Date().toISOString(),
        tools: [
          { id: 'node', found: true, path: 'C:\\fake\\node.exe', command: 'node', args: ['--version'] },
          { id: 'python', found: true, path: 'C:\\fake\\python.exe', command: 'python', args: ['--version'] },
          { id: 'gpp', found: true, path: 'C:\\fake\\g++.exe', command: 'g++', args: ['--version'] },
          { id: 'clangpp', found: true, path: 'C:\\fake\\clang++.exe', command: 'clang++', args: ['--version'] },
          { id: 'javac', found: true, path: 'C:\\fake\\javac.exe', command: 'javac', args: ['-version'] },
          { id: 'java', found: true, path: 'C:\\fake\\java.exe', command: 'java', args: ['-version'] },
          { id: 'dotnet', found: true, path: 'C:\\fake\\dotnet.exe', command: 'dotnet', args: ['--version'], version: '9.0.100' },
          { id: 'godot', found: true, path: 'C:\\fake\\godot.exe', command: 'godot', args: ['--version'] },
        ],
        runtimes: {
          javascript: { available: true, primaryTool: 'node', requiredTools: ['node'], alternativeTools: [], missing: [] },
          python: { available: true, primaryTool: 'python', requiredTools: ['python'], alternativeTools: [], missing: [] },
          cpp: { available: true, primaryTool: 'gpp', requiredTools: [], alternativeTools: ['gpp', 'clangpp'], missing: [] },
          java: { available: true, primaryTool: 'javac', requiredTools: ['javac', 'java'], alternativeTools: [], missing: [] },
          csharp: { available: true, primaryTool: 'dotnet', requiredTools: ['dotnet'], alternativeTools: [], missing: [] },
          gdscript: { available: true, primaryTool: 'godot', requiredTools: ['godot'], alternativeTools: [], missing: [] },
        },
      }),
    };
    const service = new ExecutionService({ progress: env.progress, toolDetector: fakeDetector, content: env.content });
    const workdir = service.makeWorkdir();
    try {
      assert.ok(workdir.startsWith(service.tempRoot));
      const js = await service.prepare('javascript', 'console.log(1)', workdir);
      assert.equal(js.ok, true);
      assert.ok(js.run.args.includes('--permission'));
      assert.ok(js.run.args.some((a) => a.startsWith('--allow-fs-read=')));
      assert.ok(js.run.args.includes('solution.js'));
      assert.equal(js.build, null);

      const py = await service.prepare('python', 'print(1)', workdir);
      assert.deepEqual(py.run.args.slice(-4), ['-I', '-X', 'utf8', 'solution.py']);
      assert.equal(py.build, null);

      const cpp = await service.prepare('cpp', 'int main(){}', workdir);
      assert.ok(cpp.build.args.includes('-std=c++17'));
      assert.equal(cpp.build.args[0], '-std=c++17');
      assert.ok(cpp.build.args.includes('-pthread'));
      assert.ok(cpp.run.exe.endsWith('app.exe') || cpp.run.exe.endsWith('app'));

      const java = await service.prepare('java', 'class Main {}', workdir);
      assert.ok(java.build.args.includes('-encoding') && java.build.args.includes('UTF-8'));
      assert.ok(java.build.args.includes('Main.java'));
      assert.deepEqual(java.run.args.slice(-3), ['-cp', workdir, 'Main']);
      // Локаль JVM фиксирована на en-US: Scanner.nextDouble() и String.format используют точку.
      assert.ok(java.run.args.includes('-Duser.language=en'));
      assert.ok(java.run.args.includes('-Duser.country=US'));

      const cs = await service.prepare('csharp', 'class P {}', workdir);
      assert.match(cs.build.args.join(' '), /build App\.csproj -c Release -o out/);
      const csproj = fs.readFileSync(path.join(workdir, 'App.csproj'), 'utf8');
      assert.match(csproj, /<TargetFramework>net9\.0<\/TargetFramework>/);
      assert.match(csproj, /<AssemblyName>App<\/AssemblyName>/);
      assert.ok(cs.run.args[cs.run.args.length - 1].endsWith(path.join('out', 'App.dll')));
      // Инициализатор кодировки переключает ввод/вывод C# на UTF-8 до запуска Main.
      const initCs = fs.readFileSync(path.join(workdir, 'EncodingInit.cs'), 'utf8');
      assert.match(initCs, /\[ModuleInitializer\]/);
      assert.match(initCs, /Console\.InputEncoding = new UTF8Encoding\(false\)/);
      assert.match(initCs, /Console\.OutputEncoding = new UTF8Encoding\(false\)/);
      assert.equal(fs.readFileSync(path.join(workdir, 'Program.cs'), 'utf8'), 'class P {}');

      const gd = await service.prepare('gdscript', 'extends SceneTree', workdir);
      assert.deepEqual(gd.run.args.slice(-6), ['--headless', '--no-header', '--path', workdir, '--script', 'solution.gd']);
      assert.equal(gd.build, null);
      assert.equal(gd.note, null);

      // Окружение запуска изолировано: APPDATA/LOCALAPPDATA указывают во временную
      // рабочую папку (иначе .NET SDK/NuGet не собирает проект, а Godot пишет в профиль).
      const envProbe = await runChild(process.execPath, ['-e', 'process.stdout.write(JSON.stringify([process.env.APPDATA, process.env.LOCALAPPDATA, process.env.HOME]))'], { cwd: workdir, timeoutMs: 10000 });
      assert.equal(envProbe.status, 'ok');
      const probed = JSON.parse(envProbe.stdout);
      assert.equal(probed[0], path.join(workdir, '.appdata'));
      assert.equal(probed[1], path.join(workdir, '.localappdata'));
      assert.equal(probed[2], workdir);
      assert.ok(fs.existsSync(probed[0]) && fs.existsSync(probed[1]));

      const unknown = await service.prepare('cobol', 'DISPLAY "HI"', workdir);
      assert.equal(unknown.ok, false);
      assert.equal(unknown.missing, true);
    } finally { service.cleanup(workdir); }
    assert.equal(fs.existsSync(workdir), false);
    assert.ok(DEFAULT_TIMEOUTS.python >= 5000 && DEFAULT_TIMEOUTS.javascript >= 5000);
  } finally { env.cleanup(); }
});

test('реальный запуск JavaScript: редактор и проверка практики js-b1', async (t) => {
  const env = createEnv();
  try {
    const { detector, res } = await realTools(env.progress);
    if (!res.runtimes.javascript.available) return t.skip('Node.js не найден в среде тестирования');
    const service = new ExecutionService({ progress: env.progress, toolDetector: detector, content: env.content });

    const free = await service.runFree({ runtime: 'javascript', code: 'const name = "CodePath";\nconsole.log("Hello, " + name + "!");\nconsole.error("предупреждение");\n' });
    assert.equal(free.status, 'ok', JSON.stringify(free));
    assert.equal(free.stdout.trim(), 'Hello, CodePath!');
    assert.match(free.stderr, /предупреждение/);
    assert.equal(free.exitCode, 0);
    assert.equal(free.hint, null);

    // Типичная ошибка новичка: Console с большой буквы. Вместе со stderr возвращается подсказка.
    const typed = await service.runFree({ runtime: 'javascript', code: 'Console.log("hi");\n' });
    assert.equal(typed.status, 'runtime_error');
    assert.match(typed.stderr, /Console is not defined/);
    assert.equal(typed.hint.id, 'js-console-case');
    assert.ok(typed.hint.ru && typed.hint.uk);

    // Permission model Node.js не даёт прочитать файл за пределами рабочей папки.
    const escape = await service.runFree({ runtime: 'javascript', code: 'const fs = require("fs");\nconst path = require("path");\nconst outside = path.join(process.env.SystemRoot || "C:\\\\Windows", "win.ini");\nconsole.log(fs.readFileSync(outside, "utf8").slice(0, 10));\n' });
    assert.notEqual(escape.status, 'ok', 'чтение файла вне рабочей папки должно быть запрещено');
    assert.equal(escape.stdout.trim(), '');

    const lesson = LESSONS.get('js-b1');
    const wrong = await service.runPractice({ lessonId: 'js-b1', code: 'console.log("неверно");\n' });
    assert.equal(wrong.status, 'failed');
    assert.equal(wrong.passed, 0);
    assert.equal(wrong.results.length, lesson.practice.tests.length);
    assert.ok(wrong.results.every((r) => r.passed === false));
    assert.equal(env.progress.getOverview().lessonProgress['js-b1']?.practicePassed || false, false);

    const good = await service.runPractice({ lessonId: 'js-b1', code: lesson.practice.solution });
    assert.equal(good.status, 'passed', JSON.stringify(good.results));
    assert.equal(good.passed, lesson.practice.tests.length);
    assert.equal(good.progress.practice_passed, 1);
    assert.ok(good.submissionId > 0);

    const policy = await service.runPractice({ lessonId: 'js-b1', code: 'eval("console.log(1)")' });
    assert.equal(policy.status, 'policy_violation');
    // Нарушение политики фиксирует попытку, но уже полученный зачёт не сбрасывает.
    assert.equal(policy.progress.practice_passed, 1);

    // Бесконечный цикл в практике ограничен таймаутом (10 с) — проверяем на свободном запуске с малым таймаутом.
    const loop = await service.runFree({ runtime: 'javascript', code: 'while (true) {}\n', timeoutMs: 700 });
    assert.equal(loop.status, 'timeout');
    assert.equal(loop.stdout, '');
    assert.equal(fs.readdirSync(service.tempRoot).length, 0, 'после всех запусков временные папки должны быть удалены');
  } finally { env.cleanup(); }
});

test('реальный запуск Python: редактор, stdin и проверка практики py-b1', async (t) => {
  const env = createEnv();
  try {
    const { detector, res } = await realTools(env.progress);
    if (!res.runtimes.python.available) return t.skip('Python 3 не найден в среде тестирования');
    const service = new ExecutionService({ progress: env.progress, toolDetector: detector, content: env.content });

    const free = await service.runFree({ runtime: 'python', code: 'name = input().strip()\nprint(f"Привет, {name}!")\nprint(2 ** 10)\n', stdin: 'Мир' });
    assert.equal(free.status, 'ok', JSON.stringify(free));
    assert.equal(free.stdout.trim(), 'Привет, Мир!\n1024');
    assert.equal(free.exitCode, 0);

    const error = await service.runFree({ runtime: 'python', code: 'raise ValueError("бум")\n' });
    assert.equal(error.status, 'runtime_error');
    assert.notEqual(error.exitCode, 0);
    assert.match(error.stderr, /ValueError/);
    assert.equal(error.hint, null);

    // Типичная ошибка новичка: Print с большой буквы — возвращается подсказка о регистре.
    const typed = await service.runFree({ runtime: 'python', code: 'Print("hi")\n' });
    assert.equal(typed.status, 'runtime_error');
    assert.match(typed.stderr, /NameError/);
    assert.equal(typed.hint.id, 'py-print-case');
    assert.ok(typed.hint.ru && typed.hint.uk);

    const lesson = LESSONS.get('py-b1');
    const good = await service.runPractice({ lessonId: 'py-b1', code: lesson.practice.solution });
    assert.equal(good.status, 'passed', JSON.stringify(good.results));
    assert.equal(good.passed, lesson.practice.tests.length);
    assert.equal(good.progress.practice_passed, 1);
    // Каждый тест реально прогнан в отдельном процессе с ожидаемым выводом.
    for (const r of good.results) {
      assert.equal(r.passed, true);
      assert.equal(r.runStatus, 'ok');
      assert.equal(r.actual, normalizeOutput(r.expected));
    }

    // Второй запуск с неверным решением не сбрасывает зачёт, но фиксирует попытку.
    const bad = await service.runPractice({ lessonId: 'py-b1', code: 'print(0)\n' });
    assert.equal(bad.status, 'failed');
    assert.equal(bad.progress.practice_passed, 1);
    assert.equal(env.progress.touchLesson('py-b1').submissions.length, 2);
    assert.equal(fs.readdirSync(service.tempRoot).length, 0);
  } finally { env.cleanup(); }
});

test('реальный запуск: общие темы core-01 на Python и JavaScript дают одинаковый результат', async (t) => {
  const env = createEnv();
  try {
    const { detector, res } = await realTools(env.progress);
    const available = ['python', 'javascript'].filter((rt) => res.runtimes[rt].available);
    if (available.length === 0) return t.skip('Нет доступных сред Python/JavaScript');
    const service = new ExecutionService({ progress: env.progress, toolDetector: detector, content: env.content });
    const lesson = LESSONS.get('core-01');
    for (const lang of available) {
      const out = await service.runPractice({ lessonId: 'core-01', code: lesson.variants[lang].solution, language: lang });
      assert.equal(out.status, 'passed', `${lang}: ${JSON.stringify(out.results)}`);
      assert.equal(out.progress.practice_passed, 1);
    }
    assert.equal(env.progress.getOverview().lessonProgress['core-01'].practicePassed, true);
  } finally { env.cleanup(); }
});
