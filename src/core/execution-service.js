'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { analyze, normalizeRuntime } = require('./sandbox-policy');

// Запуск пользовательского кода в отдельном процессе с ограничениями:
//  • временная рабочая папка (удаляется после запуска);
//  • таймаут на компиляцию и на каждый тест;
//  • лимит объёма stdout/stderr;
//  • очищенное окружение, cwd = рабочая папка, shell:false, без повышения привилегий;
//  • статическая проверка опасных API (sandbox-policy);
//  • для Node.js — встроенная permission model (--permission, доступ к ФС только в рабочей папке).
// Это контролируемый учебный режим, а не полноценная ОС-песочница (см. docs/SECURITY.md).

const OUTPUT_LIMIT = 256 * 1024;
const MAX_INPUT_BYTES = 64 * 1024;
const COMPILE_OUTPUT_LIMIT = 128 * 1024;
const DEFAULT_TIMEOUTS = { csharp: 15000, cpp: 10000, java: 12000, javascript: 10000, python: 10000, gdscript: 10000 };
const COMPILE_TIMEOUTS = { csharp: 120000, cpp: 45000, java: 45000 };

const truncate = (text, limit = 20000) => {
  const s = String(text ?? '');
  return s.length > limit ? `${s.slice(0, limit)}\n… (обрезано, всего ${s.length} символов)` : s;
};

// Приводит вывод к каноническому виду для сравнения с ожидаемым: LF вместо CRLF,
// без хвостовых пробелов в строках и пустых строк в конце. Ведущие пробелы
// сохраняются — они могут быть частью форматированного вывода.
const normalizeOutput = (text) => String(text ?? '')
  .replace(/\r\n/g, '\n')
  .replace(/\r/g, '\n')
  .replace(/[ \t]+$/gm, '')
  .replace(/\n+$/, '');

// Понятные подсказки к типичным ошибкам новичков (например, Console is not defined).
// Возвращается { id, ru, uk } или null; язык выбирает интерфейс по настройке.
const ERROR_HINTS = [
  {
    id: 'js-console-case',
    runtime: 'javascript',
    re: /ReferenceError:\s*Console is not defined|TypeError:\s*console\.(?:Log|Warn|Error|Info) is not a function/,
    ru: 'JavaScript чувствителен к регистру: функция записывается console.log — с маленькой буквы, а не Console.log.',
    uk: 'JavaScript чутливий до регістру: функція записується console.log — з малої літери, а не Console.log.',
  },
  {
    id: 'js-print',
    runtime: 'javascript',
    re: /ReferenceError:\s*print is not defined/,
    ru: 'В Node.js нет функции print: для вывода используйте console.log(...).',
    uk: 'У Node.js немає функції print: для виводу використовуйте console.log(...).',
  },
  {
    id: 'py-print-case',
    runtime: 'python',
    re: /NameError:\s*name 'Print' is not defined/,
    ru: 'Python чувствителен к регистру: функция записывается print — с маленькой буквы, со скобками: print("текст").',
    uk: 'Python чутливий до регістру: функція записується print — з малої літери, із дужками: print("текст").',
  },
  {
    id: 'py-print-parens',
    runtime: 'python',
    re: /SyntaxError:\s*Missing parentheses in call to 'print'/,
    ru: 'В Python 3 print — функция: пишите print("текст") со скобками.',
    uk: 'У Python 3 print — функція: пишіть print("текст") із дужками.',
  },
  {
    id: 'py-indentation',
    runtime: 'python',
    re: /IndentationError:/,
    ru: 'Проверьте отступы: в Python они задают блоки кода (обычно 4 пробела) и должны совпадать внутри блока.',
    uk: 'Перевірте відступи: у Python вони задають блоки коду (зазвичай 4 пробіли) і мають збігатися всередині блоку.',
  },
  {
    id: 'cs-console-case',
    runtime: 'csharp',
    re: /error CS0103:[^\n]*'console' does not exist/,
    ru: 'C# чувствителен к регистру: класс Console пишется с большой буквы — Console.WriteLine(...).',
    uk: 'C# чутливий до регістру: клас Console пишеться з великої літери — Console.WriteLine(...).',
  },
  {
    id: 'cs-console-namespace',
    runtime: 'csharp',
    re: /error CS0103:[^\n]*'Console' does not exist/,
    ru: 'Класс Console находится в пространстве имён System: добавьте using System; в начало файла.',
    uk: 'Клас Console розташований у просторі імен System: додайте using System; на початок файлу.',
  },
  {
    id: 'cs-console-log',
    runtime: 'csharp',
    re: /'Console' does not contain a definition for 'log'/i,
    ru: 'В C# у класса Console нет метода log: для вывода используйте Console.WriteLine(...).',
    uk: 'У C# клас Console не має методу log: для виводу використовуйте Console.WriteLine(...).',
  },
  {
    id: 'java-console',
    runtime: 'java',
    re: /(?:cannot find symbol|не удается найти символ|не вдається знайти символ)[\s\S]{0,300}\b(?:Console|console)\b/,
    ru: 'В Java нет класса Console: для вывода используйте System.out.println(...).',
    uk: 'У Java немає класу Console: для виводу використовуйте System.out.println(...).',
  },
];

function errorHint(runtime, text) {
  const s = String(text ?? '');
  if (!s) return null;
  const rt = normalizeRuntime(runtime);
  for (const hint of ERROR_HINTS) {
    if (hint.runtime === rt && hint.re.test(s)) return { id: hint.id, ru: hint.ru, uk: hint.uk };
  }
  return null;
}

function makeEnv(workdir) {
  const keep = ['SystemRoot', 'windir', 'PATH', 'Path', 'PATHEXT', 'ComSpec', 'OS', 'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE', 'ProgramFiles', 'ProgramFiles(x86)', 'ProgramData', 'CommonProgramFiles'];
  const env = {};
  for (const key of keep) if (process.env[key] !== undefined) env[key] = process.env[key];
  // Приводим PATH к единому имени на Windows
  if (!env.PATH && env.Path) { env.PATH = env.Path; delete env.Path; }
  env.TEMP = workdir;
  env.TMP = workdir;
  env.TMPDIR = workdir;
  env.HOME = workdir;
  env.USERPROFILE = workdir;
  // .NET SDK (NuGet) и Godot ищут каталоги приложения в APPDATA/LOCALAPPDATA:
  // без них `dotnet build` падает с «Value cannot be null. (Parameter 'path1')»,
  // а Godot писал бы пользовательские данные в реальный профиль. Направляем их
  // во временную рабочую папку, которая удаляется после запуска.
  env.APPDATA = path.join(workdir, '.appdata');
  env.LOCALAPPDATA = path.join(workdir, '.localappdata');
  try {
    fs.mkdirSync(env.APPDATA, { recursive: true });
    fs.mkdirSync(env.LOCALAPPDATA, { recursive: true });
  } catch { /* ignore: каталоги создаст сам процесс, если ему это нужно */ }
  env.LANG = 'en_US.UTF-8';
  env.LC_ALL = 'en_US.UTF-8';
  env.PYTHONIOENCODING = 'utf-8';
  env.PYTHONUTF8 = '1';
  env.PYTHONDONTWRITEBYTECODE = '1';
  env.DOTNET_CLI_HOME = path.join(workdir, '.dotnet');
  env.DOTNET_NOLOGO = '1';
  env.DOTNET_CLI_TELEMETRY_OPTOUT = '1';
  env.DOTNET_SKIP_FIRST_TIME_EXPERIENCE = '1';
  env.MSBUILDDISABLENODEREUSE = '1';
  env.NUGET_PACKAGES = path.join(workdir, '.nuget');
  return env;
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  try {
    if (process.platform === 'win32' && child.pid) {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, shell: false, stdio: 'ignore' });
      killer.on('error', () => { try { child.kill(); } catch { /* ignore */ } });
    } else {
      child.kill('SIGKILL');
    }
  } catch { /* ignore */ }
}

/** Запуск процесса с таймаутом и лимитом вывода. Никогда не отклоняет промис. */
function runChild(exe, args, { cwd, input = '', timeoutMs = 10000, outputLimit = OUTPUT_LIMIT, env }) {
  return new Promise((resolve) => {
    const started = Date.now();
    let stdout = '';
    let stderr = '';
    let outBytes = 0;
    let errBytes = 0;
    let timedOut = false;
    let outputExceeded = false;
    let settled = false;
    let spawnError = null;

    let child;
    try {
      child = spawn(exe, args, { cwd, env: env || makeEnv(cwd), windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (error) {
      resolve({ status: 'spawn_error', error: error.message, exitCode: null, stdout: '', stderr: '', durationMs: Date.now() - started });
      return;
    }

    const finish = (extra = {}) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(graceTimer);
      let status = extra.status || 'ok';
      if (spawnError) status = 'spawn_error';
      else if (outputExceeded) status = 'output_limit';
      else if (timedOut) status = 'timeout';
      resolve({
        status,
        // При ошибке запуска процесса кода возврата нет (на Windows Node может
        // подставить отрицательное число вроде -4058 — для spawn_error это не код выхода).
        exitCode: spawnError ? null : (typeof extra.exitCode === 'number' ? extra.exitCode : child.exitCode),
        stdout: truncate(stdout, 20000),
        stderr: truncate(stderr, 20000),
        durationMs: Date.now() - started,
        timedOut,
        outputExceeded,
        error: spawnError ? spawnError.message : null,
      });
    };

    let graceTimer = null;
    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
      graceTimer = setTimeout(() => finish({ status: 'timeout' }), 1500);
    }, timeoutMs);

    const collect = (chunk, isErr) => {
      const text = chunk.toString('utf8');
      const bytes = chunk.length;
      if (isErr) {
        errBytes += bytes;
        if (errBytes <= outputLimit) stderr += text;
        else { outputExceeded = true; killTree(child); if (!graceTimer) graceTimer = setTimeout(() => finish({ status: 'output_limit' }), 1500); }
      } else {
        outBytes += bytes;
        if (outBytes <= outputLimit) stdout += text;
        else { outputExceeded = true; killTree(child); if (!graceTimer) graceTimer = setTimeout(() => finish({ status: 'output_limit' }), 1500); }
      }
    };
    child.stdout.on('data', (chunk) => collect(chunk, false));
    child.stderr.on('data', (chunk) => collect(chunk, true));
    child.on('error', (error) => { spawnError = error; finish({ status: 'spawn_error' }); });
    child.on('close', (code, signal) => finish({ exitCode: code === null ? -1 : code, signal }));
    child.stdin.on('error', () => { /* EPIPE, если программа не читает stdin */ });
    try {
      const payload = String(input ?? '').slice(0, MAX_INPUT_BYTES);
      if (payload.length) child.stdin.write(payload);
      child.stdin.end();
    } catch { /* ignore */ }
  });
}

function baseArgs(tool) {
  return (tool.args || []).filter((a) => !/version/i.test(String(a)));
}

class ExecutionService {
  constructor({ progress, toolDetector, content }) {
    this.progress = progress;
    this.toolDetector = toolDetector;
    this.content = content;
    this.tempRoot = path.join(fs.realpathSync.native(os.tmpdir()), 'codepath-academy-runs');
    fs.mkdirSync(this.tempRoot, { recursive: true });
    this.queue = Promise.resolve();
  }

  makeWorkdir() {
    const dir = path.join(this.tempRoot, `run-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);
    fs.mkdirSync(dir, { recursive: true });
    return fs.realpathSync.native(dir);
  }

  cleanup(dir) {
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 }); } catch { /* ignore */ }
  }

  /** Последовательная очередь: одновременно выполняется только один пользовательский запуск. */
  enqueue(task) {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => {});
    return next;
  }

  async prepare(runtime, code, workdir) {
    const res = await this.toolDetector.detect();
    const rt = normalizeRuntime(runtime);
    const status = res.runtimes[rt];
    if (!status || !status.available) {
      return { ok: false, missing: true, runtime: rt, missingTools: status ? status.missing : [], requiredTools: status ? status.requiredTools : [], alternativeTools: status ? status.alternativeTools : [] };
    }
    const tool = (id) => res.tools.find((t) => t.id === id);
    const write = (name, content) => fs.writeFileSync(path.join(workdir, name), content, 'utf8');

    if (rt === 'javascript') {
      const node = tool('node');
      write('solution.js', code);
      const exe = node.path || node.command;
      return { ok: true, runtime: rt, build: null, run: { exe, args: [...baseArgs(node), '--permission', `--allow-fs-read=${workdir}`, `--allow-fs-write=${workdir}`, 'solution.js'] } };
    }
    if (rt === 'python') {
      const py = tool('python');
      write('solution.py', code);
      const exe = py.path || py.command;
      // -I — изолированный режим; -X utf8 — принудительный UTF-8 для stdout/stderr,
      // иначе в Windows вывод на кириллице зависел бы от кодовой страницы консоли.
      return { ok: true, runtime: rt, build: null, run: { exe, args: [...baseArgs(py), '-I', '-X', 'utf8', 'solution.py'] } };
    }
    if (rt === 'cpp') {
      const compiler = tool('gpp').found ? tool('gpp') : tool('clangpp');
      write('main.cpp', code);
      const exe = compiler.path || compiler.command;
      const outName = process.platform === 'win32' ? 'app.exe' : 'app';
      const build = { exe, args: ['-std=c++17', '-O2', '-pthread', '-o', outName, 'main.cpp'], timeoutMs: COMPILE_TIMEOUTS.cpp };
      return { ok: true, runtime: rt, build, run: { exe: path.join(workdir, outName), args: [] } };
    }
    if (rt === 'java') {
      const javac = tool('javac');
      const java = tool('java');
      write('Main.java', code);
      const build = { exe: javac.path || javac.command, args: [...baseArgs(javac), '-encoding', 'UTF-8', 'Main.java'], timeoutMs: COMPILE_TIMEOUTS.java };
      // user.language/user.country задают локаль по умолчанию: иначе на Windows с
      // русской/украинской локалью Scanner.nextDouble() и String.format ждут запятую
      // вместо точки, и учебные примеры с «2.5» падают с InputMismatchException.
      const run = { exe: java.path || java.command, args: [...baseArgs(java), '-Dfile.encoding=UTF-8', '-Duser.language=en', '-Duser.country=US', '-Dsun.stdout.encoding=UTF-8', '-Dsun.stderr.encoding=UTF-8', '-cp', workdir, 'Main'] };
      return { ok: true, runtime: rt, build, run };
    }
    if (rt === 'csharp') {
      const dotnet = tool('dotnet');
      const major = parseInt(String(dotnet.version || '8').split('.')[0], 10) || 8;
      const tfm = `net${Math.max(6, major)}.0`;
      const csproj = `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>${tfm}</TargetFramework>
    <ImplicitUsings>disable</ImplicitUsings>
    <Nullable>disable</Nullable>
    <AssemblyName>App</AssemblyName>
    <RootNamespace>App</RootNamespace>
    <InvariantGlobalization>true</InvariantGlobalization>
    <SatelliteResourceLanguages>en</SatelliteResourceLanguages>
    <GenerateDocumentationFile>false</GenerateDocumentationFile>
    <UseSharedCompilation>false</UseSharedCompilation>
  </PropertyGroup>
</Project>
`;
      write('App.csproj', csproj);
      write('Program.cs', code);
      // При перенаправленном вводе/выводе .NET на Windows использует кодовую
      // страницу консоли (OEM), а не UTF-8: кириллица в Console.ReadLine/WriteLine
      // превращалась бы в «кракозябры». Module initializer выполняется до Main
      // и переключает потоки на UTF-8, не меняя пользовательский код.
      write('EncodingInit.cs', `using System;
using System.Text;
using System.Runtime.CompilerServices;

internal static class __CpaEncodingInit
{
    [ModuleInitializer]
    internal static void Init()
    {
        try
        {
            Console.InputEncoding = new UTF8Encoding(false);
            Console.OutputEncoding = new UTF8Encoding(false);
        }
        catch
        {
            // Если перенаправление недоступно, оставляем кодировку по умолчанию.
        }
    }
}
`);
      const exe = dotnet.path || dotnet.command;
      const build = { exe, args: [...baseArgs(dotnet), 'build', 'App.csproj', '-c', 'Release', '-o', 'out', '--nologo', '-v', 'q', '/p:UseSharedCompilation=false', '/p:RestoreIgnoreFailedSources=true'], timeoutMs: COMPILE_TIMEOUTS.csharp };
      const run = { exe, args: [...baseArgs(dotnet), path.join(workdir, 'out', 'App.dll')] };
      return { ok: true, runtime: rt, build, run };
    }
    if (rt === 'gdscript') {
      const godot = tool('godot');
      write('project.godot', '[application]\nconfig/name="CodePathRun"\n');
      write('solution.gd', code);
      const exe = godot.path || godot.command;
      // --no-header убирает баннер версии Godot из stdout, иначе он попадал бы
      // в вывод программы и ломал сравнение с ожидаемым результатом тестов.
      const run = { exe, args: [...baseArgs(godot), '--headless', '--no-header', '--path', workdir, '--script', 'solution.gd'] };
      return { ok: true, runtime: rt, build: null, run, note: null };
    }
    return { ok: false, missing: true, runtime: rt, missingTools: [], requiredTools: [], alternativeTools: [] };
  }

  mapRunStatus(run) {
    if (run.status !== 'ok') return run.status; // timeout | output_limit | spawn_error
    if (run.exitCode !== 0) return 'runtime_error';
    return 'ok';
  }

  /** Свободный запуск кода из редактора (без автотестов). */
  runFree({ runtime, code, stdin = '', timeoutMs }) {
    return this.enqueue(async () => {
      const rt = normalizeRuntime(runtime);
      const started = Date.now();
      const policy = analyze(rt, code);
      if (!policy.ok) return { status: 'policy_violation', runtime: rt, policy, stdout: '', stderr: '', exitCode: null, durationMs: 0 };
      let workdir = null;
      try {
        workdir = this.makeWorkdir();
        const prep = await this.prepare(rt, code, workdir);
        if (!prep.ok) return { status: 'runtime_missing', runtime: rt, missingTools: prep.missingTools, requiredTools: prep.requiredTools, alternativeTools: prep.alternativeTools, stdout: '', stderr: '', exitCode: null, durationMs: Date.now() - started };
        let compile = null;
        if (prep.build) {
          const c = await runChild(prep.build.exe, prep.build.args, { cwd: workdir, timeoutMs: prep.build.timeoutMs, outputLimit: COMPILE_OUTPUT_LIMIT });
          compile = { ...c, output: normalizeOutput(`${c.stdout}${c.stderr ? `\n${c.stderr}` : ''}`) };
          if (c.status !== 'ok' || c.exitCode !== 0) {
            return { status: 'compile_error', runtime: rt, stdout: '', stderr: compile.output, compile, exitCode: c.exitCode, durationMs: Date.now() - started, hint: errorHint(rt, compile.output) };
          }
        }
        const limit = Math.min(30000, Math.max(1000, Number(timeoutMs) || DEFAULT_TIMEOUTS[rt] || 10000));
        const run = await runChild(prep.run.exe, prep.run.args, { cwd: workdir, input: String(stdin ?? ''), timeoutMs: limit });
        const status = this.mapRunStatus(run);
        return {
          status, runtime: rt, stdout: normalizeOutput(run.stdout), stderr: normalizeOutput(run.stderr), exitCode: run.exitCode, durationMs: Date.now() - started,
          compile: compile ? { ok: true, durationMs: compile.durationMs } : null, note: prep.note || null,
          hint: errorHint(rt, run.stderr),
        };
      } catch (error) {
        return { status: 'error', runtime: rt, stdout: '', stderr: String(error && error.message ? error.message : error), exitCode: null, durationMs: Date.now() - started };
      } finally {
        if (workdir) this.cleanup(workdir);
      }
    });
  }

  /** Проверка практического задания: тот же код запускается на каждом тесте урока. */
  runPractice({ lessonId, code, language }) {
    return this.enqueue(async () => {
      const started = Date.now();
      const lesson = this.content.getLesson(lessonId);
      if (!lesson) return { status: 'error', error: 'lesson_not_found', message: `Урок не найден: ${lessonId}` };
      const isCore = lesson.courseId === 'core';
      const runtime = normalizeRuntime(isCore ? (language || 'python') : lesson.runtime);
      const tests = lesson.practice?.tests || [];
      const base = { lessonId, runtime, total: tests.length, passed: 0, results: [] };
      if (isCore && !(lesson.variants && lesson.variants[runtime])) {
        return { ...base, status: 'error', error: 'variant_not_found', message: `Для общего урока нет варианта ${language}` };
      }
      const policy = analyze(runtime, code);
      if (!policy.ok) {
        const rec = this.progress.recordSubmission({ lessonId, language: runtime, code, status: 'policy_violation', passed: 0, total: tests.length, durationMs: Date.now() - started });
        return { ...base, status: 'policy_violation', policy, exitCode: null, stderr: '', compile: null, durationMs: Date.now() - started, progress: rec.progress, newlyUnlocked: rec.newlyUnlocked };
      }
      let workdir = null;
      try {
        workdir = this.makeWorkdir();
        const prep = await this.prepare(runtime, code, workdir);
        if (!prep.ok) {
          return { ...base, status: 'runtime_missing', missingTools: prep.missingTools, requiredTools: prep.requiredTools, alternativeTools: prep.alternativeTools, durationMs: Date.now() - started };
        }
        let compile = null;
        if (prep.build) {
          const c = await runChild(prep.build.exe, prep.build.args, { cwd: workdir, timeoutMs: prep.build.timeoutMs, outputLimit: COMPILE_OUTPUT_LIMIT });
          compile = { ok: c.status === 'ok' && c.exitCode === 0, output: truncate(`${c.stdout}${c.stderr ? `\n${c.stderr}` : ''}`.trim(), 8000), durationMs: c.durationMs, status: c.status, exitCode: c.exitCode };
          if (!compile.ok) {
            const rec = this.progress.recordSubmission({ lessonId, language: runtime, code, status: 'compile_error', passed: 0, total: tests.length, durationMs: Date.now() - started });
            return { ...base, status: 'compile_error', compile, stderr: compile.output, exitCode: c.exitCode, durationMs: Date.now() - started, progress: rec.progress, newlyUnlocked: rec.newlyUnlocked, hint: errorHint(runtime, compile.output) };
          }
        }
        const limit = DEFAULT_TIMEOUTS[runtime] || 10000;
        const results = [];
        for (const test of tests) {
          const run = await runChild(prep.run.exe, prep.run.args, { cwd: workdir, input: test.input ?? '', timeoutMs: limit });
          const runStatus = this.mapRunStatus(run);
          const expected = normalizeOutput(test.expected);
          const actualRaw = normalizeOutput(run.stdout);
          const passed = runStatus === 'ok' && actualRaw === expected;
          results.push({
            testId: test.id, name: test.name,
            passed, runStatus, exitCode: run.exitCode,
            expected: truncate(expected, 2000), actual: truncate(actualRaw, 2000), stderr: truncate(run.stderr, 1500),
            timedOut: run.timedOut, outputExceeded: run.outputExceeded, durationMs: run.durationMs,
            hint: errorHint(runtime, run.stderr),
          });
        }
        const passedCount = results.filter((r) => r.passed).length;
        const status = passedCount === tests.length && tests.length > 0 ? 'passed' : 'failed';
        const rec = this.progress.recordSubmission({ lessonId, language: runtime, code, status, passed: passedCount, total: tests.length, durationMs: Date.now() - started });
        return {
          ...base, status, passed: passedCount, results, compile, policy,
          durationMs: Date.now() - started, progress: rec.progress, newlyUnlocked: rec.newlyUnlocked, submissionId: rec.submissionId, note: prep.note || null,
        };
      } catch (error) {
        return { ...base, status: 'error', stderr: String(error && error.message ? error.message : error), durationMs: Date.now() - started };
      } finally {
        if (workdir) this.cleanup(workdir);
      }
    });
  }
}

module.exports = { ExecutionService, runChild, normalizeOutput, errorHint, DEFAULT_TIMEOUTS };
