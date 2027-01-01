// Свободный редактор кода: запуск небольшого фрагмента на выбранном языке
// в изолированном процессе (без доступа к сети и файлам за пределами
// временной папки) с отображением stdout, stderr, ошибок компиляции и
// нарушений статической политики безопасности.

import { esc, icon, bi, toast, confirmDialog, debounce, openModal } from '../ui.js';
import { api, store, L, t, langLabel, fmtDate } from '../store.js';
import { CodeEditor } from '../editor.js';

const RUNTIMES = ['python', 'javascript', 'csharp', 'cpp', 'java'];
const FILE = { python: 'main.py', javascript: 'main.js', csharp: 'Program.cs', cpp: 'main.cpp', java: 'Main.java' };

const SAMPLES = {
  python: {
    ru: '# Python 3. Ввод — через input(), вывод — через print().\nname = input().strip() or "мир"\nprint(f"Привет, {name}!")\nprint("Сумма 1..10 =", sum(range(1, 11)))\n',
    uk: '# Python 3. Ввід — через input(), вивід — через print().\nname = input().strip() or "світ"\nprint(f"Привіт, {name}!")\nprint("Сума 1..10 =", sum(range(1, 11)))\n',
  },
  javascript: {
    ru: '// JavaScript (Node.js). Ввод — из stdin через fs.readFileSync(0).\nconst fs = require("node:fs");\nconst name = (fs.readFileSync(0, "utf8").trim() || "мир");\nconsole.log(`Привет, ${name}!`);\nconsole.log("Сумма 1..10 =", Array.from({ length: 10 }, (_, i) => i + 1).reduce((a, b) => a + b, 0));\n',
    uk: '// JavaScript (Node.js). Ввід — зі stdin через fs.readFileSync(0).\nconst fs = require("node:fs");\nconst name = (fs.readFileSync(0, "utf8").trim() || "світ");\nconsole.log(`Привіт, ${name}!`);\nconsole.log("Сума 1..10 =", Array.from({ length: 10 }, (_, i) => i + 1).reduce((a, b) => a + b, 0));\n',
  },
  csharp: {
    ru: '// C# (.NET). Ввод — Console.ReadLine(), вывод — Console.WriteLine().\nusing System;\n\nclass Program\n{\n    static void Main()\n    {\n        string name = Console.ReadLine()?.Trim();\n        if (string.IsNullOrEmpty(name)) name = "мир";\n        Console.WriteLine($"Привет, {name}!");\n        int sum = 0;\n        for (int i = 1; i <= 10; i++) sum += i;\n        Console.WriteLine($"Сумма 1..10 = {sum}");\n    }\n}\n',
    uk: '// C# (.NET). Ввід — Console.ReadLine(), вивід — Console.WriteLine().\nusing System;\n\nclass Program\n{\n    static void Main()\n    {\n        string name = Console.ReadLine()?.Trim();\n        if (string.IsNullOrEmpty(name)) name = "світ";\n        Console.WriteLine($"Привіт, {name}!");\n        int sum = 0;\n        for (int i = 1; i <= 10; i++) sum += i;\n        Console.WriteLine($"Сума 1..10 = {sum}");\n    }\n}\n',
  },
  cpp: {
    ru: '// C++17. Ввод — std::cin, вывод — std::cout.\n#include <iostream>\n#include <string>\n#include <numeric>\n\nint main() {\n    std::string name;\n    std::getline(std::cin, name);\n    if (name.empty()) name = "мир";\n    std::cout << "Привет, " << name << "!\\n";\n    int sum = 0;\n    for (int i = 1; i <= 10; ++i) sum += i;\n    std::cout << "Сумма 1..10 = " << sum << "\\n";\n    return 0;\n}\n',
    uk: '// C++17. Ввід — std::cin, вивід — std::cout.\n#include <iostream>\n#include <string>\n#include <numeric>\n\nint main() {\n    std::string name;\n    std::getline(std::cin, name);\n    if (name.empty()) name = "світ";\n    std::cout << "Привіт, " << name << "!\\n";\n    int sum = 0;\n    for (int i = 1; i <= 10; ++i) sum += i;\n    std::cout << "Сума 1..10 = " << sum << "\\n";\n    return 0;\n}\n',
  },
  java: {
    ru: '// Java. Класс должен называться Main, файл — Main.java.\nimport java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String name = sc.hasNextLine() ? sc.nextLine().trim() : "";\n        if (name.isEmpty()) name = "мир";\n        System.out.println("Привет, " + name + "!");\n        int sum = 0;\n        for (int i = 1; i <= 10; i++) sum += i;\n        System.out.println("Сумма 1..10 = " + sum);\n    }\n}\n',
    uk: '// Java. Клас має називатися Main, файл — Main.java.\nimport java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String name = sc.hasNextLine() ? sc.nextLine().trim() : "";\n        if (name.isEmpty()) name = "світ";\n        System.out.println("Привіт, " + name + "!");\n        int sum = 0;\n        for (int i = 1; i <= 10; i++) sum += i;\n        System.out.println("Сума 1..10 = " + sum);\n    }\n}\n',
  },
};

const DRAFT_PREFIX = 'cp.editor.';

function draftKey(runtime) { return `${DRAFT_PREFIX}${runtime}`; }
function readDraft(runtime) { try { return localStorage.getItem(draftKey(runtime)); } catch { return null; } }
function writeDraft(runtime, code) { try { localStorage.setItem(draftKey(runtime), code); } catch { /* ignore */ } }

const STATUS = {
  ok: bi('выполнено успешно', 'виконано успішно'),
  compile_error: bi('ошибка компиляции', 'помилка компіляції'),
  runtime_error: bi('ошибка выполнения (ненулевой код возврата)', 'помилка виконання (ненульовий код повернення)'),
  timeout: bi('превышен лимит времени', 'перевищено ліміт часу'),
  output_limit: bi('превышен лимит объёма вывода', 'перевищено ліміт обсягу виводу'),
  policy_violation: bi('код отклонён проверкой безопасности', 'код відхилено перевіркою безпеки'),
  runtime_missing: bi('инструмент не установлен', 'інструмент не встановлено'),
  spawn_error: bi('не удалось запустить процесс', 'не вдалося запустити процес'),
  error: bi('внутренняя ошибка', 'внутрішня помилка'),
};

export default {
  title() { return L(bi('Редактор кода', 'Редактор коду')); },
  subtitle() { return L(bi('Свободный запуск фрагментов кода', 'Вільний запуск фрагментів коду')); },

  render(root, ctx) {
    const state = {
      runtime: RUNTIMES.includes(store.settings.editorRuntime) ? store.settings.editorRuntime : 'python',
      running: false,
      lastResult: null,
      editor: null,
      history: [],
      saveTimer: null,
      disposed: false,
      stdinOpen: true,
    };

    const initialCode = () => {
      const draft = readDraft(state.runtime);
      if (draft !== null) return draft;
      const sample = SAMPLES[state.runtime];
      return store.locale === 'uk' ? sample.uk : sample.ru;
    };

    root.innerHTML = `
      <div class="page editor-page">
        <div class="page-head">
          <div><h2>${esc(L(bi('Редактор кода', 'Редактор коду')))}</h2>
          <p>${esc(L(bi('Пишите и запускайте код на Python, JavaScript, C#, C++ или Java. Каждый запуск выполняется в отдельном процессе с временной папкой, ограничением времени и объёма вывода; перед запуском код проверяется на опасные операции. Ввод программы передаётся через поле stdin.', 'Пишіть і запускайте код Python, JavaScript, C#, C++ або Java. Кожен запуск виконується в окремому процесі з тимчасовою текою, обмеженням часу й обсягу виводу; перед запуском код перевіряється на небезпечні операції. Ввід програми передається через поле stdin.')))}</p></div>
        </div>

        <div class="editor-layout">
          <div class="col gap-12" style="min-width:0">
            <div class="card pad-sm">
              <div class="editor-toolbar">
                <div class="segmented" id="ed-runtimes" role="group" aria-label="${esc(L(bi('Язык', 'Мова')))}">
                  ${RUNTIMES.map((r) => `<button type="button" data-runtime="${r}" class="${state.runtime === r ? 'active' : ''}">${esc(langLabel(r))}</button>`).join('')}
                </div>
                <div class="row wrap gap-8" style="margin-left:auto">
                  <button type="button" class="btn primary" id="ed-run">${icon('play', 15)}<span>${esc(L(bi('Запустить', 'Запустити')))}</span></button>
                  <button type="button" class="btn" id="ed-sample" title="${esc(L(bi('Вставить пример для выбранного языка (текущий код будет заменён)', 'Вставити приклад для обраної мови (поточний код буде замінено)'))) }">${icon('file', 15)}${esc(L(bi('Пример', 'Приклад')))}</button>
                  <button type="button" class="btn ghost" id="ed-clear">${icon('trash', 15)}${esc(L(bi('Очистить', 'Очистити')))}</button>
                </div>
              </div>
            </div>
            <div id="ed-host"></div>
            <div class="card pad-sm">
              <div class="row between wrap gap-8 mb-8">
                <div class="card-title" style="margin-bottom:0">${icon('terminal', 16)}${esc(L(bi('Входные данные (stdin)', 'Вхідні дані (stdin)')))}</div>
                <span class="tiny faint">${esc(L(bi('Передаются программе как стандартный ввод. Оставьте пустым, если ввод не нужен.', 'Передаються програмі як стандартний ввід. Залиште порожнім, якщо ввід не потрібен.')))}</span>
              </div>
              <textarea class="textarea mono" id="ed-stdin" rows="2" spellcheck="false" placeholder="${esc(L(bi('Например: Иван', 'Наприклад: Іван')))}"></textarea>
            </div>
          </div>

          <div class="col gap-12" style="min-width:0">
            <div class="card pad-sm">
              <div class="row between gap-8 mb-8">
                <div class="card-title" style="margin-bottom:0">${icon('terminal', 16)}${esc(L(bi('Результат запуска', 'Результат запуску')))}</div>
                <span class="tiny faint" id="ed-saved"></span>
              </div>
              <div id="ed-output"></div>
            </div>
            <div class="card pad-sm">
              <div class="card-title" style="margin-bottom:8px">${icon('clock', 16)}${esc(L(bi('История запусков', 'Історія запусків')))}</div>
              <div class="col gap-6" id="ed-history"></div>
            </div>
            <div class="card soft">
              <div class="card-title">${icon('info', 16)}${esc(L(bi('Что можно и нельзя запускать', 'Що можна й не можна запускати')))}</div>
              <ul class="plain-list small muted">
                <li>${esc(L(bi('Работают алгоритмы, строки, коллекции, математика, чтение stdin и вывод в stdout.', 'Працюють алгоритми, рядки, колекції, математика, читання stdin і вивід у stdout.')))}</li>
                <li>${esc(L(bi('Запрещены сеть, запуск других процессов, доступ к файлам вне временной папки, динамическое исполнение кода (eval/exec), рефлексия и системные вызовы.', 'Заборонено мережу, запуск інших процесів, доступ до файлів поза тимчасовою текою, динамічне виконання коду (eval/exec), рефлексію й системні виклики.')))}</li>
                <li>${esc(L(bi('Лимит времени — 15 секунд, объёма вывода — 256 КБ. Программа с бесконечным циклом будет остановлена.', 'Ліміт часу — 15 секунд, обсягу виводу — 256 КБ. Програму з нескінченним циклом буде зупинено.')))}</li>
                <li>${esc(L(bi('Это учебный контролируемый режим, а не полноценная ОС-песочница: подробности в docs/SECURITY.md.', 'Це навчальний контрольований режим, а не повноцінна ОС-пісочниця: подробиці в docs/SECURITY.md.')))}</li>
              </ul>
              <a class="btn sm ghost mt-8" href="#/tools">${icon('tools', 14)}${esc(L(bi('Проверить установленные инструменты', 'Перевірити встановлені інструменти')))} →</a>
            </div>
          </div>
        </div>
      </div>`;

    const q = (sel) => root.querySelector(sel);
    const host = q('#ed-host');
    const outEl = q('#ed-output');

    function drawEditor() {
      state.editor = new CodeEditor(host, {
        language: state.runtime,
        value: initialCode(),
        label: `${langLabel(state.runtime)} · ${FILE[state.runtime] || 'main'}`,
        fontSize: Number(store.settings.editorFontSize) || 15,
        onChange: () => {
          if (state.saveTimer) clearTimeout(state.saveTimer);
          state.saveTimer = setTimeout(saveDraft, 600);
        },
        onRun: () => runCode(),
        onSave: () => { saveDraft(true); },
      });
    }

    function saveDraft(manual = false) {
      if (!state.editor) return;
      writeDraft(state.runtime, state.editor.getValue());
      const el = q('#ed-saved');
      if (el) el.textContent = `${L(bi('Черновик сохранён', 'Чернетку збережено'))} · ${new Date().toLocaleTimeString(store.locale === 'uk' ? 'uk-UA' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
      if (manual) toast({ title: L(bi('Черновик сохранён', 'Чернетку збережено')), message: L(bi('Код сохраняется отдельно для каждого языка и восстанавливается при следующем открытии редактора.', 'Код зберігається окремо для кожної мови й відновлюється під час наступного відкриття редактора.')), type: 'success', timeout: 1800 });
    }

    function drawHistory() {
      const el = q('#ed-history');
      if (!el) return;
      if (!state.history.length) {
        el.innerHTML = `<div class="tiny faint">${esc(L(bi('Запусков ещё не было.', 'Запусків ще не було.')))}</div>`;
        return;
      }
      el.innerHTML = state.history.map((h) => `<div class="hist-row">
        <span class="chip info">${esc(langLabel(h.runtime))}</span>
        <span class="chip ${h.status === 'ok' ? 'good' : h.status === 'runtime_missing' ? 'warn' : 'bad'}">${esc(L(STATUS[h.status] || bi(h.status, h.status)))}</span>
        <span class="tiny faint" style="margin-left:auto">${Number(h.durationMs || 0)} ${esc(L(bi('мс', 'мс')))}</span>
      </div>`).join('');
    }

    function policyBlock(policy) {
      const list = (policy?.violations || []).map((v) => `<li><code>${esc(v.rule)}</code>${v.line ? ` (${esc(L(bi('строка', 'рядок')))} ${esc(String(v.line))})` : ''}: <code>${esc(v.snippet || '')}</code></li>`).join('');
      return `<div class="result-box bad">
        <div class="result-head"><span class="result-ic">${icon('shield', 19)}</span><div class="grow"><div class="bold">${esc(L(bi('Код отклонён статической проверкой', 'Код відхилено статичною перевіркою')))}</div><div class="small muted">${esc(L(bi('Запуск не выполнялся. Удалите или перепишите опасные операции и попробуйте снова.', 'Запуск не виконувався. Видаліть або перепишіть небезпечні операції й спробуйте знову.')))}</div></div></div>
        ${list ? `<ul class="small selectable mt-8">${list}</ul>` : ''}
      </div>`;
    }

    function missingBlock(res) {
      return `<div class="result-box warn">
        <div class="result-head"><span class="result-ic">${icon('tools', 19)}</span><div class="grow"><div class="bold">${esc(L(bi('Среда выполнения не найдена', 'Середовище виконання не знайдено')))}: ${esc(langLabel(res.runtime))}</div>
        <div class="small muted">${esc(L(bi(`Не найдены инструменты: ${(res.missingTools || []).join(', ') || L(bi('неизвестно', 'невідомо'))}. Приложение не устанавливает инструменты автоматически.`, `Не знайдено інструментів: ${(res.missingTools || []).join(', ') || L(bi('невідомо', 'невідомо'))}. Застосунок не встановлює інструменти автоматично.`)))}</div></div></div>
        <a class="btn sm primary mt-10" href="#/tools">${icon('tools', 14)}${esc(L(bi('Открыть проверку инструментов и инструкции', 'Відкрити перевірку інструментів та інструкції')))}</a>
      </div>`;
    }

    function drawResult() {
      const res = state.lastResult;
      if (!res) {
        outEl.innerHTML = `<div class="out-placeholder">${icon('play', 24)}<div class="small muted">${esc(L(bi('Нажмите «Запустить» (или Ctrl+Enter в редакторе), чтобы выполнить код. Здесь появятся вывод программы и сообщения об ошибках.', 'Натисніть «Запустити» (або Ctrl+Enter у редакторі), щоб виконати код. Тут з’являться вивід програми й повідомлення про помилки.')))}</div></div>`;
        return;
      }
      if (res.status === 'policy_violation') { outEl.innerHTML = policyBlock(res.policy); return; }
      if (res.status === 'runtime_missing') { outEl.innerHTML = missingBlock(res); return; }
      const ok = res.status === 'ok';
      const statusCls = ok ? 'good' : ['compile_error', 'runtime_error'].includes(res.status) ? 'bad' : 'warn';
      outEl.innerHTML = `
        <div class="result-box ${statusCls}">
          <div class="result-head">
            <span class="result-ic">${icon(ok ? 'check' : 'alert', 19)}</span>
            <div class="grow"><div class="bold">${esc(L(STATUS[res.status] || bi(res.status, res.status)))}</div>
            <div class="small muted">${esc(langLabel(res.runtime))}${res.exitCode !== null && res.exitCode !== undefined ? ` · exit ${res.exitCode}` : ''} · ${Number(res.durationMs || 0)} ${esc(L(bi('мс', 'мс')))}${res.compile?.durationMs ? ` · ${esc(L(bi('компиляция', 'компіляція')))} ${Number(res.compile.durationMs)} ${esc(L(bi('мс', 'мс')))}` : ''}</div></div>
            <span class="chip ${statusCls}">${esc(res.status)}</span>
          </div>
          ${res.compile?.ok === false && res.compile?.output ? `<div class="out-section"><div class="out-label">${esc(L(bi('Вывод компилятора', 'Вивід компілятора')))}</div><pre class="out-pre err selectable">${esc(res.compile.output)}</pre></div>` : ''}
          <div class="out-section"><div class="out-label">stdout</div><pre class="out-pre selectable">${esc(res.stdout || L(bi('(пусто)', '(порожньо)')))}</pre></div>
          ${res.stderr ? `<div class="out-section"><div class="out-label">stderr</div><pre class="out-pre err selectable">${esc(res.stderr)}</pre></div>` : ''}
          ${res.hint ? `<div class="alert info mt-8">${icon('info', 16)}<div class="selectable">${esc(L(bi(res.hint.ru, res.hint.uk)))}</div></div>` : ''}
          ${res.status === 'timeout' ? `<div class="alert warn mt-8">${icon('clock', 16)}<div>${esc(L(bi('Программа не завершилась за 15 секунд и была принудительно остановлена. Проверьте циклы на наличие условия выхода.', 'Програма не завершилася за 15 секунд і була примусово зупинена. Перевірте цикли на наявність умови виходу.')))}</div></div>` : ''}
          ${res.status === 'output_limit' ? `<div class="alert warn mt-8">${icon('alert', 16)}<div>${esc(L(bi('Программа вывела слишком много текста (более 256 КБ) и была остановлена.', 'Програма вивела забагато тексту (понад 256 КБ) і була зупинена.')))}</div></div>` : ''}
        </div>`;
    }

    async function runCode() {
      if (state.running || !state.editor) return;
      const code = state.editor.getValue();
      const stdin = q('#ed-stdin')?.value || '';
      saveDraft();
      state.running = true;
      const btn = q('#ed-run');
      if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spinner" style="width:14px;height:14px;border-width:2px"></span><span>${esc(L(bi('Выполняется…', 'Виконується…')))}</span>`; }
      outEl.innerHTML = `<div class="card soft row gap-10"><span class="spinner"></span><span class="small muted">${esc(L(bi('Компиляция и запуск…', 'Компіляція й запуск…')))}</span></div>`;
      try {
        const res = await api.execution.run({ runtime: state.runtime, code, stdin });
        if (state.disposed) return;
        state.lastResult = res;
        state.history.unshift({ runtime: res.runtime || state.runtime, status: res.status, durationMs: res.durationMs });
        state.history = state.history.slice(0, 10);
        drawResult();
        drawHistory();
      } catch (error) {
        if (state.disposed) return;
        outEl.innerHTML = `<div class="alert bad">${icon('alert', 18)}<div class="selectable">${esc(error.message || String(error))}</div></div>`;
      } finally {
        state.running = false;
        if (!state.disposed) {
          const b = q('#ed-run');
          if (b) { b.disabled = false; b.innerHTML = `${icon('play', 15)}<span>${esc(L(bi('Запустить', 'Запустити')))}</span>`; }
        }
      }
    }

    function switchRuntime(runtime) {
      if (!RUNTIMES.includes(runtime) || runtime === state.runtime) return;
      saveDraft();
      if (state.editor) { try { state.editor.destroy(); } catch { /* ignore */ } }
      state.runtime = runtime;
      state.lastResult = null;
      root.querySelectorAll('[data-runtime]').forEach((b) => b.classList.toggle('active', b.dataset.runtime === runtime));
      store.settings.editorRuntime = runtime;
      api.settings.update({ editorRuntime: runtime }).catch(() => {});
      drawEditor();
      drawResult();
    }

    root.querySelectorAll('[data-runtime]').forEach((btn) => btn.addEventListener('click', () => switchRuntime(btn.dataset.runtime)));
    q('#ed-run').addEventListener('click', () => runCode());
    q('#ed-clear').addEventListener('click', async () => {
      if (!state.editor) return;
      const ok = await confirmDialog({ title: L(bi('Очистить редактор?', 'Очистити редактор?')), message: L(bi('Текущий код будет удалён. Черновик для этого языка также очистится.', 'Поточний код буде видалено. Чернетку для цієї мови також буде очищено.')), confirmText: L(bi('Очистить', 'Очистити')), cancelText: t('common.cancel'), danger: true });
      if (!ok) return;
      state.editor.setValue('');
      try { localStorage.removeItem(draftKey(state.runtime)); } catch { /* ignore */ }
      state.lastResult = null; drawResult();
      toast({ title: L(bi('Редактор очищен', 'Редактор очищено')), type: 'success', timeout: 1600 });
    });
    q('#ed-sample').addEventListener('click', async () => {
      if (!state.editor) return;
      const current = state.editor.getValue().trim();
      if (current) {
        const ok = await confirmDialog({ title: L(bi('Заменить код примером?', 'Замінити код прикладом?')), message: L(bi('Текущий код будет заменён демонстрационным примером для выбранного языка.', 'Поточний код буде замінено демонстраційним прикладом для обраної мови.')), confirmText: L(bi('Заменить', 'Замінити')), cancelText: t('common.cancel') });
        if (!ok) return;
      }
      const sample = SAMPLES[state.runtime];
      state.editor.setValue(store.locale === 'uk' ? sample.uk : sample.ru);
      saveDraft();
    });

    drawEditor();
    drawResult();
    drawHistory();
    void ctx; void openModal; void debounce; void fmtDate;
  },
};
