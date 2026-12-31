#!/usr/bin/env node
// Генерация иконки приложения build/icon.ico (и build/icon.png 256×256) без внешних зависимостей.
// Иконка рисуется процедурно (SDF-растеризация со сглаживанием): скруглённый квадрат
// с фиолетово-синим градиентом и белым знаком </>. Запуск: node scripts/make-icon.mjs

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(ROOT, 'build');
const SIZES = [16, 24, 32, 48, 64, 128, 256];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (edge0, edge1, x) => { const t = clamp((x - edge0) / (edge1 - edge0)); return t * t * (3 - 2 * t); };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Расстояние от точки до отрезка AB. */
function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const t = clamp((wx * vx + wy * vy) / (vx * vx + vy * vy));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

/** Расстояние до скруглённого прямоугольника (0 внутри, >0 снаружи). */
function roundRectDist(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// Геометрия знака </> в системе координат 256×256.
const STROKE = 19;
const SEGMENTS = [
  // <
  [92, 86, 58, 128], [58, 128, 92, 170],
  // /
  [147, 74, 109, 182],
  // >
  [164, 86, 198, 128], [198, 128, 164, 170],
];

/** Цвет и альфа иконки в точке (x, y) в координатах 256×256 (возвращает [r,g,b,a]). */
function shade(x, y) {
  // Фон: скруглённый квадрат со скруглением 56, градиент по диагонали.
  const boxD = roundRectDist(x, y, 128, 128, 124, 124, 56);
  const boxA = 1 - smooth(-0.6, 0.6, boxD);
  if (boxA <= 0) return [0, 0, 0, 0];

  const c1 = hex('#8b6cff'); // верх-лево
  const c2 = hex('#4a3bd6'); // низ-право
  const c3 = hex('#2f7df6'); // синий акцент справа-снизу
  const t = clamp((x + y) / 512);
  const t2 = clamp((x * 0.85 + y * 0.55 - 70) / 360);
  let r = lerp(c1[0], c2[0], t), g = lerp(c1[1], c2[1], t), b = lerp(c1[2], c2[2], t);
  r = lerp(r, c3[0], t2 * 0.42); g = lerp(g, c3[1], t2 * 0.42); b = lerp(b, c3[2], t2 * 0.42);
  // Мягкий блик в верхней части.
  const glow = Math.exp(-(((x - 92) ** 2 + (y - 70) ** 2) / (2 * 70 * 70)));
  r = lerp(r, 255, glow * 0.20); g = lerp(g, 255, glow * 0.20); b = lerp(b, 255, glow * 0.20);
  // Тонкая внутренняя рамка-подсветка по верхнему краю.
  const inner = smooth(-3.2, -1.2, boxD) * (1 - smooth(-0.6, 0.6, boxD));
  r = lerp(r, 255, inner * 0.22 * (1 - y / 256)); g = lerp(g, 255, inner * 0.22 * (1 - y / 256)); b = lerp(b, 255, inner * 0.22 * (1 - y / 256));

  // Знак </>: белые капсулы с лёгкой тенью.
  let d = Infinity;
  for (const [ax, ay, bx, by] of SEGMENTS) d = Math.min(d, segDist(x, y, ax, ay, bx, by));
  const glyphA = 1 - smooth(STROKE / 2 - 0.6, STROKE / 2 + 0.6, d);
  if (glyphA > 0) {
    // Тень под знаком (смещение вниз-вправо).
    r = lerp(r, 250, glyphA); g = lerp(g, 250, glyphA); b = lerp(b, 255, glyphA);
  }
  // Мягкая тень от знака на фоне.
  let dS = Infinity;
  for (const [ax, ay, bx, by] of SEGMENTS) dS = Math.min(dS, segDist(x - 3, y - 5, ax, ay, bx, by));
  const shA = (1 - smooth(STROKE / 2, STROKE / 2 + 16, dS)) * 0.22 * (1 - glyphA);
  r *= 1 - shA; g *= 1 - shA; b *= 1 - shA;

  return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), boxA * 255];
}

/** Рисует иконку размера size×size с суперсэмплингом ss×ss. */
function renderRGBA(size, ss = 3) {
  const out = Buffer.alloc(size * size * 4);
  const k = 256 / size;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy += 1) {
        for (let sx = 0; sx < ss; sx += 1) {
          const x = (px + (sx + 0.5) / ss) * k;
          const y = (py + (sy + 0.5) / ss) * k;
          const c = shade(x, y);
          r += c[0] * c[3]; g += c[1] * c[3]; b += c[2] * c[3]; a += c[3];
        }
      }
      const n = ss * ss;
      const i = (py * size + px) * 4;
      const alpha = a / n;
      if (alpha > 0.5) {
        out[i] = Math.round(r / a);
        out[i + 1] = Math.round(g / a);
        out[i + 2] = Math.round(b / a);
        out[i + 3] = Math.round(alpha);
      }
    }
  }
  return out;
}

// ─────────────── PNG ───────────────
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}
function encodePNG(rgba, size) {
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0; // фильтр None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0; // 8 бит, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ─────────────── ICO ───────────────
function buildIco(images) {
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(count, 4);
  const entries = [];
  let offset = 6 + count * 16;
  for (const { size, png } of images) {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e[2] = 0; e[3] = 0;
    e.writeUInt16LE(1, 4); // плоскости
    e.writeUInt16LE(32, 6); // бит на пиксель
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

fs.mkdirSync(BUILD, { recursive: true });
const images = SIZES.map((size) => ({ size, png: encodePNG(renderRGBA(size), size) }));
const ico = buildIco(images);
fs.writeFileSync(path.join(BUILD, 'icon.ico'), ico);
fs.writeFileSync(path.join(BUILD, 'icon.png'), images[images.length - 1].png);
console.log(`Иконка создана: build/icon.ico (${ico.length} байт, размеры ${SIZES.join('/')} px), build/icon.png (256×256).`);
