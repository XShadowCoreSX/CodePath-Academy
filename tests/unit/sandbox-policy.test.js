'use strict';

// Статическая проверка опасных операций перед запуском кода.

const test = require('node:test');
const assert = require('node:assert/strict');
const { analyze, normalizeRuntime, RULES, MAX_CODE_LENGTH } = require('../../src/core/sandbox-policy');

const hasRule = (result, rule) => result.violations.some((v) => v.rule === rule);

test('normalizeRuntime: псевдонимы приводятся к каноническим именам', () => {
  assert.equal(normalizeRuntime('js'), 'javascript');
  assert.equal(normalizeRuntime('Node'), 'javascript');
  assert.equal(normalizeRuntime('py'), 'python');
  assert.equal(normalizeRuntime('python3'), 'python');
  assert.equal(normalizeRuntime('cs'), 'csharp');
  assert.equal(normalizeRuntime('C++'), 'cpp');
  assert.equal(normalizeRuntime('gd'), 'gdscript');
  assert.equal(normalizeRuntime('unknown-lang'), 'unknown-lang');
});

test('безопасный учебный код проходит проверку во всех средах', () => {
  const samples = {
    javascript: 'const nums = [1, 2, 3];\nconsole.log(nums.map((x) => x * 2).join(" "));\n',
    python: 'import math\nimport re\n\nnums = [1, 2, 3]\nprint(sum(nums))\npattern = re.compile(r"\\d+")\nprint(pattern.findall("a1b22"))\n',
    csharp: 'using System;\nusing System.Collections.Generic;\nclass Program {\n  static void Main() {\n    var list = new List<int> { 1, 2, 3 };\n    Console.WriteLine(string.Join(" ", list));\n  }\n}\n',
    cpp: '#include <iostream>\n#include <vector>\n#include <algorithm>\nint main() {\n  std::vector<int> v{3, 1, 2};\n  std::sort(v.begin(), v.end());\n  for (int x : v) std::cout << x << " ";\n  return 0;\n}\n',
    java: 'import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt();\n    System.out.println(n * n);\n  }\n}\n',
    gdscript: 'extends SceneTree\nfunc _init():\n\tprint("hello")\n\tquit()\n',
  };
  for (const [runtime, code] of Object.entries(samples)) {
    const res = analyze(runtime, code);
    assert.equal(res.ok, true, `${runtime}: ложное срабатывание ${JSON.stringify(res.violations)}`);
    assert.equal(res.violations.length, 0);
    assert.equal(res.runtime, runtime);
  }
});

test('JavaScript: eval, Function, child_process и опасные методы process/fs блокируются', () => {
  const evalRes = analyze('javascript', 'const x = 1;\neval("2 + 2");\n');
  assert.equal(evalRes.ok, false);
  assert.ok(hasRule(evalRes, 'js-eval'));
  assert.equal(evalRes.violations.find((v) => v.rule === 'js-eval').line, 2);

  assert.ok(hasRule(analyze('javascript', 'const { exec } = require("child_process");\nexec("dir");'), 'js-network-or-process'));
  assert.ok(hasRule(analyze('javascript', 'import fs from "node:fs";\nfs.rmSync("/", { recursive: true });'), 'js-fs-outside'));
  assert.ok(hasRule(analyze('javascript', 'process.kill(process.pid);'), 'js-process-internals'));
  assert.ok(hasRule(analyze('javascript', 'const m = require("node:module");'), 'js-module-internals'));
  assert.equal(analyze('javascript', 'function add(a, b) { return a + b; }\nconsole.log(add(2, 3));').ok, true);
});

test('Python: import os/subprocess/socket, eval/exec и абсолютные пути блокируются', () => {
  const osRes = analyze('python', 'import os\nprint(os.getcwd())\n');
  assert.equal(osRes.ok, false);
  assert.ok(hasRule(osRes, 'py-os-process'));
  assert.ok(hasRule(analyze('python', 'from subprocess import run\nrun(["whoami"])'), 'py-os-process'));
  assert.ok(hasRule(analyze('python', 'import socket\ns = socket.socket()'), 'py-network'));
  assert.ok(hasRule(analyze('python', 'eval("1+1")'), 'py-dynamic'));
  assert.ok(hasRule(analyze('python', 'exec("print(1)")'), 'py-dynamic'));
  assert.ok(hasRule(analyze('python', 'x = __import__("os")'), 'py-dynamic'));
  assert.ok(hasRule(analyze('python', 'import importlib\nimportlib.import_module("os")'), 'py-importlib'));
  assert.ok(hasRule(analyze('python', 'data = open("C:/Windows/win.ini").read()'), 'py-file-abs'));
  assert.ok(hasRule(analyze('python', 'import sys\nprint(sys.path)'), 'py-sys-path'));
  // re.compile — безопасный метод, не должен считаться динамическим выполнением кода.
  const reRes = analyze('python', 'import re\np = re.compile(r"\\d+")\nprint(p.findall("a1"))\n');
  assert.equal(reRes.ok, true, JSON.stringify(reRes.violations));
});

test('C#: сеть, процессы, P/Invoke и рефлексия блокируются', () => {
  assert.ok(hasRule(analyze('csharp', 'using System.Net.Http;\nclass P { static void Main() {} }'), 'cs-network'));
  assert.ok(hasRule(analyze('csharp', 'using System.Diagnostics;\nclass P { static void Main() { Process.Start("cmd"); } }'), 'cs-process'));
  assert.ok(hasRule(analyze('csharp', 'using System.Runtime.InteropServices;\nclass P {}'), 'cs-interop'));
  assert.ok(hasRule(analyze('csharp', 'using Microsoft.Win32;\nclass P {}'), 'cs-registry'));
  assert.ok(hasRule(analyze('csharp', 'using Microsoft.CSharp;\nclass P {}'), 'cs-dynamic'));
  const clean = analyze('csharp', 'using System;\nclass P { static void Main() { Console.WriteLine(int.Parse(Console.ReadLine()) * 2); } }');
  assert.equal(clean.ok, true, JSON.stringify(clean.violations));
});

test('C++: system/popen, сетевые вызовы, asm и windows.h блокируются', () => {
  assert.ok(hasRule(analyze('cpp', '#include <cstdlib>\nint main() { system("calc"); }'), 'cpp-process'));
  assert.ok(hasRule(analyze('cpp', '#include <cstdio>\nint main() { FILE* f = popen("dir", "r"); }'), 'cpp-process'));
  assert.ok(hasRule(analyze('cpp', '#include <windows.h>\nint main() {}'), 'cpp-os-headers'));
  assert.ok(hasRule(analyze('cpp', '#include <sys/socket.h>\nint main() {}'), 'cpp-os-headers'));
  assert.ok(hasRule(analyze('cpp', 'int main() { int s = socket(2, 1, 0); }'), 'cpp-network'));
  assert.ok(hasRule(analyze('cpp', 'int main() { __asm__("nop"); }'), 'cpp-asm'));
  assert.ok(hasRule(analyze('cpp', '#include "../secret.h"\nint main() {}'), 'cpp-raw-include'));
  assert.ok(hasRule(analyze('cpp', 'const char* p = "C:\\\\Windows\\\\win.ini";'), 'cpp-abs-path'));
});

test('Java: сеть, ProcessBuilder/Runtime.exec, нативные вызовы и удаление файлов блокируются', () => {
  assert.ok(hasRule(analyze('java', 'import java.net.Socket;\nclass Main {}'), 'java-network'));
  assert.ok(hasRule(analyze('java', 'class Main { void f() throws Exception { new ProcessBuilder("cmd").start(); } }'), 'java-process'));
  assert.ok(hasRule(analyze('java', 'class Main { void f() throws Exception { Runtime.getRuntime().exec("cmd"); } }'), 'java-process'));
  assert.ok(hasRule(analyze('java', 'class Main { void f() { System.loadLibrary("x"); } }'), 'java-native'));
  assert.ok(hasRule(analyze('java', 'import java.nio.file.Files;\nclass Main { void f() throws Exception { Files.delete(null); } }'), 'java-delete'));
  assert.ok(hasRule(analyze('java', 'import java.lang.reflect.Method;\nclass Main {}'), 'java-native'));
});

test('GDScript: OS.execute и абсолютные пути блокируются', () => {
  assert.ok(hasRule(analyze('gdscript', 'extends SceneTree\nfunc _init():\n\tOS.execute("cmd", ["/c", "dir"])\n'), 'gd-os'));
  assert.ok(hasRule(analyze('gdscript', 'extends SceneTree\nfunc _init():\n\tvar e = Expression.new()\n'), 'gd-dynamic'));
  assert.ok(hasRule(analyze('gdscript', 'var p = "C:/Users/test.txt"'), 'gd-file-abs'));
  assert.equal(analyze('gdscript', 'extends SceneTree\nfunc _init():\n\tprint(2 + 2)\n\tquit()\n').ok, true);
});

test('граничные случаи: неизвестная среда, превышение размера, пустой код', () => {
  const unknown = analyze('brainfuck', '+++');
  assert.equal(unknown.ok, false);
  assert.ok(hasRule(unknown, 'runtime-unknown'));

  const huge = 'x = 1\n'.repeat(Math.ceil(MAX_CODE_LENGTH / 6) + 5);
  assert.ok(huge.length > MAX_CODE_LENGTH);
  const sizeRes = analyze('python', huge);
  assert.equal(sizeRes.ok, false);
  assert.ok(hasRule(sizeRes, 'size-limit'));

  // Пустой код не нарушает правил: его отклонит сама среда выполнения.
  assert.equal(analyze('python', '').ok, true);
  assert.equal(analyze('python', null).ok, true);

  for (const rt of Object.keys(RULES)) {
    assert.ok(Array.isArray(RULES[rt]) && RULES[rt].length >= 3, `${rt}: слишком мало правил`);
    for (const rule of RULES[rt]) {
      assert.ok(rule.rule && rule.regex instanceof RegExp, `${rt}: некорректное правило`);
    }
  }
});
