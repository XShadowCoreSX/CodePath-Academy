'use strict';

// Статическая проверка кода перед запуском.
// Это дополнительный барьер к ограничениям процесса (таймаут, лимит вывода,
// временная папка, для Node.js — permission model). Это НЕ ОС-песочница:
// она снижает риск случайного или учебного вредоносного кода, но не заменяет
// антивирус и запуск от непривилегированного пользователя.

const MAX_CODE_LENGTH = 200000;

const lineOf = (code, index) => code.slice(0, index).split('\n').length;

// Комментарии и строковые литералы не вырезаем полностью (это может исказить
// разметку строк), но для «жёстких» правил используем регулярные выражения,
// которые невозможно случайно получить в обычном учебном коде.

const RULES = {
  javascript: [
    { rule: 'js-network-or-process', regex: /\b(?:require|import)\s*\(?\s*['"](?:node:)?(?:child_process|net|http|https|http2|dgram|tls|dns|worker_threads|cluster|vm|inspector|repl|v8)['"]/ },
    { rule: 'js-module-internals', regex: /\b(?:require|import)\s*\(?\s*['"](?:node:)?module['"]/ },
    { rule: 'js-process-internals', regex: /\bprocess\s*\.\s*(?:binding|_linkedBinding|dlopen|mainModule|getBuiltinModule|kill)\b/ },
    { rule: 'js-eval', regex: /\b(?:eval|Function)\s*\(/ },
    { rule: 'js-fs-outside', regex: /\b(?:fs|fsp|fsPromises)\s*\.\s*(?:rm|rmdir|unlink|chmod|chown|symlink|link|truncate|mkdir|mkdtemp|rename|copyFile|cp)\w*\s*\(/ },
  ],
  python: [
    { rule: 'py-os-process', regex: /^\s*(?:import|from)\s+(?:os|subprocess|pty|popen2|commands|shlex|signal|resource|multiprocessing|concurrent|ctypes|cffi|mmap)\b/m },
    { rule: 'py-network', regex: /^\s*(?:import|from)\s+(?:socket|ssl|selectors|asyncio|http|urllib|urllib2|urllib3|requests|httpx|ftplib|poplib|imaplib|smtplib|telnetlib|xmlrpc|socketserver|webbrowser|aiohttp)\b/m },
    // Встроенные eval/exec/compile блокируем, но не методы вида re.compile(...)
    { rule: 'py-dynamic', regex: /(?<![.\w])(?:eval|exec|compile|__import__|globals|locals|vars|breakpoint)\s*\(/ },
    { rule: 'py-importlib', regex: /^\s*(?:import|from)\s+(?:importlib|runpy|pkgutil|builtins|gc|inspect|code|codeop|zipimport)\b/m },
    { rule: 'py-system', regex: /\b(?:os|sys)\s*\.\s*(?:system|popen|spawn\w*|exec\w*|fork|remove|unlink|rmdir|removedirs|rename|renames|replace|chmod|chown|kill|walk|listdir|scandir|environ\s*\[|path\s*\.\s*(?:expanduser|home|exists|isfile|isdir))\b/ },
    { rule: 'py-file-abs', regex: /\bopen\s*\(\s*(?:r|f|fr|rf)?['"](?:[A-Za-z]:[\\/]|\\\\|\/|~)/ },
    { rule: 'py-sys-path', regex: /\bsys\s*\.\s*(?:path|modules|meta_path)\b/ },
    { rule: 'py-sys-stdin-hack', regex: /\.\s*__(?:subclasses|globals|builtins|import__|loader|spec__)\b/ },
  ],
  csharp: [
    { rule: 'cs-network', regex: /\busing\s+(?:static\s+)?(?:System\.)?Net\b|\b(?:HttpClient|WebClient|WebRequest|TcpClient|UdpClient|Socket|Dns)\b/ },
    { rule: 'cs-process', regex: /\busing\s+(?:static\s+)?(?:System\.)?Diagnostics\b|\bProcess(?:StartInfo)?\s*\.\s*Start\b|\bnew\s+Process\b|\bEnvironment\s*\.\s*Exit\b/ },
    { rule: 'cs-interop', regex: /\busing\s+(?:static\s+)?System\.(?:Runtime\.InteropServices|Reflection|Management|Security\.Principal|Configuration\.Install)\b|\bDllImport\b|\bunsafe\b|\bMarshal\s*\./ },
    { rule: 'cs-registry', regex: /\busing\s+(?:static\s+)?Microsoft\.Win32\b|\bRegistryKey\b/ },
    { rule: 'cs-dynamic', regex: /\busing\s+Microsoft\.CSharp\b|\bCSharpScript\b|\bAssembly\s*\.\s*Load\b|\bActivator\s*\.\s*CreateInstance\b/ },
    { rule: 'cs-pinvoke', regex: /\bextern\s+\w+\s+\w+\s*\(/ },
  ],
  cpp: [
    { rule: 'cpp-os-headers', regex: /#\s*include\s*[<"](?:windows|winsock2?|ws2tcpip|process|unistd|sys\/socket|sys\/types|netinet\/in|arpa\/inet|afxwin|winbase|shellapi|tchar)\.h[>"]/i },
    { rule: 'cpp-process', regex: /\b(?:system|popen|_popen|_wsystem|fork|vfork|execv|execvp|execl|execlp|execve|CreateProcess\w*|ShellExecute\w*|WinExec|_spawn\w*)\s*\(/ },
    { rule: 'cpp-network', regex: /\b(?:socket|connect|WSAStartup|gethostbyname|getaddrinfo|inet_addr|sendto|recvfrom)\s*\(/ },
    { rule: 'cpp-asm', regex: /\b(?:__asm__?|asm)\s*(?:volatile\s*)?\(/ },
    { rule: 'cpp-raw-include', regex: /#\s*include\s*[<"]\.\.[\\/]/ },
    { rule: 'cpp-abs-path', regex: /"(?:[A-Za-z]:\\\\|\/etc\/|\/proc\/|\/home\/|~\/)/ },
  ],
  java: [
    { rule: 'java-network', regex: /\b(?:import\s+(?:static\s+)?(?:java|javax)\.net\b|\b(?:Socket|ServerSocket|DatagramSocket|URLConnection|HttpURLConnection|HttpClient|InetAddress|SocketChannel)\b)/ },
    { rule: 'java-process', regex: /\b(?:ProcessBuilder|Runtime\s*\.\s*getRuntime|\.exec\s*\()/ },
    { rule: 'java-native', regex: /\b(?:System\s*\.\s*(?:load|loadLibrary|setSecurityManager)|java\.lang\.reflect|sun\.misc\.Unsafe|jdk\.internal|javax\.script|java\.lang\.instrument)\b/ },
    { rule: 'java-classloader', regex: /\b(?:URLClassLoader|ClassLoader\s*\.\s*getSystemClassLoader|defineClass)\b/ },
    { rule: 'java-delete', regex: /\bFiles\s*\.\s*(?:delete|deleteIfExists|move|copy|setPosixFilePermissions)\s*\(/ },
  ],
  gdscript: [
    { rule: 'gd-os', regex: /\bOS\s*\.\s*(?:execute|create_process|shell_open|kill|get_process_id|execute_with_pipe)\b/ },
    { rule: 'gd-dynamic', regex: /\b(?:Expression|GDScript)\s*\.\s*new\s*\(|\bClassDB\s*\.\s*instantiate\b/ },
    { rule: 'gd-file-abs', regex: /['"](?:[A-Za-z]:[\\/]|\/etc\/|\/home\/|~\/)/ },
  ],
};

const RUNTIME_ALIASES = {
  csharp: 'csharp', cs: 'csharp', dotnet: 'csharp',
  cpp: 'cpp', 'c++': 'cpp',
  java: 'java',
  javascript: 'javascript', js: 'javascript', node: 'javascript',
  python: 'python', py: 'python', python3: 'python',
  gdscript: 'gdscript', gd: 'gdscript',
};

function normalizeRuntime(runtime) {
  return RUNTIME_ALIASES[String(runtime || '').toLowerCase()] || String(runtime || '').toLowerCase();
}

/**
 * @param {string} runtime
 * @param {string} code
 * @returns {{ok: boolean, runtime: string, violations: Array<{rule: string, line: number, snippet: string}>}}
 */
function analyze(runtime, code) {
  const rt = normalizeRuntime(runtime);
  const violations = [];
  const source = typeof code === 'string' ? code : '';
  if (source.length > MAX_CODE_LENGTH) {
    violations.push({ rule: 'size-limit', line: 1, snippet: `${source.length} > ${MAX_CODE_LENGTH}` });
    return { ok: false, runtime: rt, violations };
  }
  const rules = RULES[rt];
  if (!rules) {
    violations.push({ rule: 'runtime-unknown', line: 1, snippet: rt });
    return { ok: false, runtime: rt, violations };
  }
  for (const { rule, regex } of rules) {
    const re = new RegExp(regex.source, regex.flags.includes('m') ? regex.flags : regex.flags + 'm');
    const match = re.exec(source);
    if (match) {
      const line = lineOf(source, match.index);
      violations.push({ rule, line, snippet: match[0].trim().slice(0, 80) });
    }
  }
  return { ok: violations.length === 0, runtime: rt, violations };
}

module.exports = { analyze, normalizeRuntime, RULES, MAX_CODE_LENGTH };
