// Вспомогательные конструкторы учебного контента.
// Все тексты создаются сразу на двух языках; программный код хранится один раз
// и не зависит от выбранного языка интерфейса.

export const t = (ru, uk) => ({ ru, uk });
export const tt = ([ru, uk]) => ({ ru, uk });

export function q(id, question, options, correct, explanation) {
  return { id, question: tt(question), options: options.map(tt), correct, explanation: tt(explanation) };
}

export function term(name, ru, uk) {
  return { term: name, definition: t(ru, uk) };
}

export function note(line, ru, uk) {
  return { line, text: t(ru, uk) };
}

export function example(id, title, code, notes) {
  return { id, title: tt(title), code, lineNotes: notes };
}

export function hintPair(...pairs) {
  return pairs.map(([ru, uk]) => ({ ru, uk }));
}

export function tests(...rows) {
  return rows.map(([name, input, expected], index) => ({
    id: `t${index + 1}`,
    name: name || `Тест ${index + 1}`,
    input: input ?? '',
    expected,
  }));
}

export function mistakes(...pairs) {
  return pairs.map(([ru, uk]) => ({ ru, uk }));
}

const LANG_TITLE = {
  ru: { csharp: 'Пример на C#', cpp: 'Пример на C++', java: 'Пример на Java', javascript: 'Пример на JavaScript', python: 'Пример на Python' },
  uk: { csharp: 'Приклад на C#', cpp: 'Приклад на C++', java: 'Приклад на Java', javascript: 'Приклад на JavaScript', python: 'Приклад на Python' },
};

/**
 * Общая вводная тема. Один и тот же смысл объясняется один раз,
 * а вариант для каждого языка показывает синтаксис и решение задачи.
 */
export function coreLesson({ id, order, title, goal, minutes = 30, theory, terms, prompt, hints, explanation, tests: testRows, quiz, mistakes: mistakeRows, summary, sources, variants }) {
  const [titleRu, titleUk] = title;
  const [goalRu, goalUk] = goal;
  const builtVariants = {};
  for (const lang of ['csharp', 'cpp', 'java', 'javascript', 'python']) {
    const v = variants[lang];
    if (!v) throw new Error(`${id}: отсутствует вариант ${lang}`);
    builtVariants[lang] = {
      language: lang,
      note: tt(v.note),
      examples: v.examples.map(([exId, exTitle, code, notes]) => ({
        id: exId,
        title: t(`${exTitle[0]} — ${LANG_TITLE.ru[lang]}`, `${exTitle[1]} — ${LANG_TITLE.uk[lang]}`),
        code,
        lineNotes: notes.map(([line, ru, uk]) => note(line, ru, uk)),
      })),
      starter: v.starter || STANDARD_STARTER[lang],
      solution: v.solution,
    };
  }
  return {
    id, courseId: 'core', shared: true, language: 'multi', level: order <= 10 ? 'beginner' : order <= 14 ? 'beginner' : 'intermediate',
    category: t('Общие основы программирования', 'Загальні основи програмування'),
    order, minutes,
    title: t(titleRu, titleUk),
    goal: t(goalRu, goalUk),
    // Для общих тем теория в исходнике — массив абзацев на русском;
    // украинский перевод подключается из scripts/content/theory-uk/core-*.md на этапе сборки.
    // Парный формат [ru, uk] (два элемента) поддерживается как есть.
    theory: theory.length > 2 ? { ru: theory.join('\n\n'), uk: '' } : tt(theory),
    terminology: terms.map(([name, ru, uk]) => term(name, ru, uk)),
    variants: builtVariants,
    practice: {
      prompt: tt(prompt),
      tests: tests(...testRows),
      hints: hintPair(...hints),
      explanation: tt(explanation),
    },
    quiz: quiz.map((q) => (q.question ? q : q)),
    mistakes: mistakes(...mistakeRows),
    summary: tt(summary),
    sources,
  };
}

/** Урок конкретного языка, специализации или игрового движка. */
export function lesson({ id, courseId, language, level, order, minutes = 40, title, goal, theory, terms, examples, prompt, hints, explanation, tests: testRows, starter, solution, quiz, mistakes: mistakeRows, summary, sources, tags = [], engine = null, syntax = null, runtime = null }) {
  return {
    id, courseId, language, level, order, minutes,
    title: tt(title),
    goal: tt(goal),
    category: null, // заполняется из курса при сборке
    // Для уроков конкретных языков/движков теория в исходнике записана по-русски
    // одной строкой; украинский перевод подключается из scripts/content/theory-uk/*.md
    // на этапе сборки (build-content.mjs). Для парного формата [ru, uk] берётся как есть.
    theory: Array.isArray(theory) ? tt(theory) : { ru: String(theory), uk: '' },
    terminology: terms.map(([name, ru, uk]) => term(name, ru, uk)),
    examples: examples.map(([exId, exTitle, code, notes]) => example(
      exId, exTitle, code,
      (notes || []).map((n) => (Array.isArray(n) ? note(n[0], n[1], n[2]) : n)),
    )),
    practice: {
      prompt: tt(prompt),
      starter: starter ?? STANDARD_STARTER[language],
      solution,
      tests: tests(...testRows),
      hints: hintPair(...hints),
      explanation: tt(explanation),
    },
    quiz: quiz.map((q) => q),
    mistakes: mistakes(...mistakeRows),
    summary: tt(summary),
    sources,
    tags,
    engine,
    syntax: syntax || language,
    runtime: runtime || language,
  };
}

export const STANDARD_STARTER = {
  csharp: 'using System;\nusing System.Collections.Generic;\nusing System.Linq;\n\nclass Program\n{\n    static void Main()\n    {\n        // TODO: write your solution here\n    }\n}\n',
  cpp: '#include <iostream>\n#include <vector>\n#include <string>\n#include <algorithm>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // TODO: write your solution here\n    return 0;\n}\n',
  java: 'import java.util.*;\nimport java.io.*;\n\npublic class Main {\n    public static void main(String[] args) throws Exception {\n        // TODO: write your solution here\n    }\n}\n',
  javascript: '// TODO: write your solution here\n',
  python: '# TODO: write your solution here\n',
  gdscript: '# TODO: write your solution here\nextends SceneTree\n\nfunc _init() -> void:\n\tpass\n',
};
