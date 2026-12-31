// Загрузчик украинских переводов теории для уроков конкретных языков и движков.
// Переводы лежат в scripts/content/theory-uk/*.md блоками:
//   === py-b1 ===
//   ## Заголовок
//   ...текст...
// Такой формат не требует экранирования обратных кавычек и ${} в Markdown.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'theory-uk');
const BLOCK = /^=== ([\w-]+) ===[ \t]*$/gm;

export function parseTheoryUk(source) {
  const text = String(source).replace(/\r\n/g, '\n');
  const matches = [...text.matchAll(BLOCK)];
  const map = {};
  for (let i = 0; i < matches.length; i += 1) {
    const id = matches[i][1];
    const start = matches[i].index + matches[i][0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const body = text.slice(start, end).trim();
    if (map[id]) throw new Error(`Повторяющийся блок теории: ${id}`);
    map[id] = body;
  }
  return map;
}

export function loadTheoryUk(dir = DIR) {
  const map = {};
  if (!fs.existsSync(dir)) return map;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const parsed = parseTheoryUk(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const [id, body] of Object.entries(parsed)) {
      if (map[id]) throw new Error(`Урок ${id} встречается в нескольких файлах переводов`);
      map[id] = body;
    }
  }
  return map;
}
