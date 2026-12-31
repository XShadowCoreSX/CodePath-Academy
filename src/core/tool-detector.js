'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

// Обнаружение установленных инструментов разработки. Приложение ничего не
// устанавливает автоматически: оно только проверяет наличие программ и версии
// и показывает инструкции по установке.

const TOOLS = [
  {
    id: 'dotnet', name: '.NET SDK', runtime: 'csharp', required: true, downloadUrl: 'https://dotnet.microsoft.com/download',
    candidates: [{ exe: 'dotnet', args: ['--version'] }],
  },
  {
    id: 'gpp', name: 'GCC (g++)', runtime: 'cpp', required: true, downloadUrl: 'https://gcc.gnu.org/install/',
    candidates: [{ exe: 'g++', args: ['--version'] }],
  },
  {
    id: 'clangpp', name: 'Clang (clang++)', runtime: 'cpp', required: false, alternative: 'gpp', downloadUrl: 'https://clang.llvm.org/get_started.html',
    candidates: [{ exe: 'clang++', args: ['--version'] }],
  },
  {
    id: 'cmake', name: 'CMake', runtime: 'cpp', required: false, alternative: 'gpp', downloadUrl: 'https://cmake.org/download/',
    candidates: [{ exe: 'cmake', args: ['--version'] }],
  },
  {
    id: 'javac', name: 'JDK: javac', runtime: 'java', required: true, downloadUrl: 'https://dev.java/download/',
    candidates: [{ exe: 'javac', args: ['-version'] }],
  },
  {
    id: 'java', name: 'Java: java', runtime: 'java', required: true, downloadUrl: 'https://dev.java/download/',
    candidates: [{ exe: 'java', args: ['-version'] }],
  },
  {
    id: 'node', name: 'Node.js', runtime: 'javascript', required: true, downloadUrl: 'https://nodejs.org/en/download',
    candidates: [{ exe: 'node', args: ['--version'] }],
  },
  {
    id: 'python', name: 'Python 3', runtime: 'python', required: true, downloadUrl: 'https://www.python.org/downloads/',
    candidates: [{ exe: 'python', args: ['--version'] }, { exe: 'py', args: ['-3', '--version'] }, { exe: 'python3', args: ['--version'] }],
  },
  {
    id: 'godot', name: 'Godot 4', runtime: 'gdscript', required: false, downloadUrl: 'https://godotengine.org/download/windows/',
    candidates: [{ exe: 'godot', args: ['--version'] }, { exe: 'godot4', args: ['--version'] }],
  },
];

const RUNTIME_TOOLS = {
  csharp: { tools: ['dotnet'], anyOf: null },
  cpp: { tools: [], anyOf: ['gpp', 'clangpp'] },
  java: { tools: ['javac', 'java'], anyOf: null },
  javascript: { tools: ['node'], anyOf: null },
  python: { tools: ['python'], anyOf: null },
  gdscript: { tools: ['godot'], anyOf: null },
};

function runProcess(exe, args, { timeoutMs = 6000, env = process.env } = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(exe, args, { windowsHide: true, shell: false, env, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      resolve({ ok: false, error: error.message, output: '', notFound: error.code === 'ENOENT' });
      return;
    }
    let output = '';
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      try { child.kill(); } catch { /* ignore */ }
      finish({ ok: false, error: 'timeout', output, timedOut: true });
    }, timeoutMs);
    child.stdout.on('data', (d) => { if (output.length < 8000) output += d.toString('utf8'); });
    child.stderr.on('data', (d) => { if (output.length < 8000) output += d.toString('utf8'); });
    child.on('error', (error) => finish({ ok: false, error: error.message, output, notFound: error.code === 'ENOENT' }));
    child.on('close', (code) => finish({ ok: code === 0, exitCode: code, error: code === 0 ? null : `exit code ${code}`, output: output.trim() }));
  });
}

function firstMeaningfulLine(text) {
  const line = String(text || '').split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
  return line.slice(0, 160);
}

class ToolDetector {
  constructor({ progress }) {
    this.progress = progress;
    this.cache = null;
    this.cacheTime = 0;
    this.cacheTtlMs = 20000;
  }

  invalidate() { this.cache = null; this.cacheTime = 0; }

  async locate(exe) {
    if (process.platform !== 'win32') return null;
    const res = await runProcess('where.exe', [exe], { timeoutMs: 3000 });
    if (!res.ok) return null;
    return (res.output.split(/\r?\n/).map((l) => l.trim()).find(Boolean)) || null;
  }

  async probeTool(def, customPath) {
    const attempts = [];
    let found = null;
    const candidates = [];
    if (customPath) candidates.push({ exe: customPath, args: def.candidates[0].args, custom: true });
    for (const c of def.candidates) candidates.push(c);
    for (const candidate of candidates) {
      if (candidate.custom && (!fs.existsSync(candidate.exe) || !fs.statSync(candidate.exe).isFile())) {
        attempts.push({ command: candidate.exe, ok: false, error: 'указанный путь не найден' });
        continue;
      }
      const res = await runProcess(candidate.exe, candidate.args);
      const version = firstMeaningfulLine(res.output);
      attempts.push({ command: `${candidate.exe} ${candidate.args.join(' ')}`, ok: res.ok, error: res.ok ? null : (res.notFound ? 'не найдено в PATH' : res.error) });
      if (res.ok) {
        const resolved = candidate.custom ? candidate.exe : ((await this.locate(candidate.exe)) || candidate.exe);
        found = { version: version || 'версия не определена', path: resolved, command: candidate.exe, args: candidate.args, custom: Boolean(candidate.custom) };
        break;
      }
    }
    return {
      id: def.id, name: def.name, runtime: def.runtime, required: Boolean(def.required), alternative: def.alternative || null,
      downloadUrl: def.downloadUrl, customPath: customPath || null,
      found: Boolean(found), version: found ? found.version : null, path: found ? found.path : null,
      command: found ? found.command : def.candidates[0].exe, args: found ? found.args : def.candidates[0].args,
      attempts,
    };
  }

  async detect({ force = false } = {}) {
    if (!force && this.cache && Date.now() - this.cacheTime < this.cacheTtlMs) return this.cache;
    const settings = this.progress.getSettings();
    const custom = settings.toolPaths || {};
    const tools = await Promise.all(TOOLS.map((def) => this.probeTool(def, custom[def.id] || null)));
    const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
    const runtimes = {};
    for (const [runtime, rule] of Object.entries(RUNTIME_TOOLS)) {
      const requiredOk = rule.tools.every((id) => byId[id] && byId[id].found);
      const anyOk = !rule.anyOf || rule.anyOf.some((id) => byId[id] && byId[id].found);
      const available = requiredOk && anyOk;
      const primary = rule.anyOf ? (rule.anyOf.find((id) => byId[id] && byId[id].found) || null) : (rule.tools[0] || null);
      const missing = [...rule.tools.filter((id) => !(byId[id] && byId[id].found)), ...(rule.anyOf && !anyOk ? rule.anyOf : [])];
      runtimes[runtime] = { available, primaryTool: primary, requiredTools: rule.tools, alternativeTools: rule.anyOf || [], missing };
    }
    this.cache = { checkedAt: new Date().toISOString(), tools, runtimes };
    this.cacheTime = Date.now();
    return this.cache;
  }

  async getTool(id) {
    const result = await this.detect();
    return result.tools.find((t) => t.id === id) || null;
  }

  async getRuntime(runtime) {
    const result = await this.detect();
    return result.runtimes[runtime] || { available: false, primaryTool: null, requiredTools: [], alternativeTools: [], missing: [] };
  }
}

module.exports = { ToolDetector, TOOLS, runProcess };
