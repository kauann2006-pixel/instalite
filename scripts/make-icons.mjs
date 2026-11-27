#!/usr/bin/env node
// Gera os ícones (PNG) sem dependências: um sol nascendo sobre o horizonte, em
// laranja. Bem diferente dos ícones das redes e do WhatsApp (que é verde).
//   node scripts/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BG = [214, 96, 52];
const FG = [250, 247, 240];

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, alpha, pixel) {
  const ch = alpha ? 4 : 3;
  const raw = Buffer.alloc((size * ch + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * ch + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const p = pixel(x, y);
      const o = y * (size * ch + 1) + 1 + x * ch;
      raw[o] = p[0]; raw[o + 1] = p[1]; raw[o + 2] = p[2];
      if (alpha) raw[o + 3] = p[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Forma em coordenadas 0..1: meio sol acima do horizonte + duas linhas.
function isSymbol(u, v) {
  const cx = 0.5, horizon = 0.6, r = 0.23;
  const sun = v <= horizon - 0.035 && (u - cx) ** 2 + (v - horizon) ** 2 <= r * r;
  const line1 = Math.abs(v - horizon) <= 0.024 && u >= 0.2 && u <= 0.8;
  const line2 = Math.abs(v - (horizon + 0.11)) <= 0.024 && u >= 0.32 && u <= 0.68;
  return sun || line1 || line2;
}
function inRoundedSquare(u, v, radius) {
  const qx = Math.max(Math.abs(u - 0.5) - (0.5 - radius), 0);
  const qy = Math.max(Math.abs(v - 0.5) - (0.5 - radius), 0);
  return qx * qx + qy * qy <= radius * radius;
}

function render(size, { rounded }) {
  const S = 4;
  return png(size, rounded, (x, y) => {
    let fg = 0, inside = 0;
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
      const u = (x + (i + 0.5) / S) / size, v = (y + (j + 0.5) / S) / size;
      if (rounded && !inRoundedSquare(u, v, 0.22)) continue;
      inside++;
      if (isSymbol(u, v)) fg++;
    }
    const n = S * S, t = inside ? fg / inside : 0;
    const c = BG.map((b, k) => Math.round(b + (FG[k] - b) * t));
    return rounded ? [...c, Math.round((255 * inside) / n)] : c;
  });
}

const iosDir = join(root, 'ios', 'App', 'Assets.xcassets', 'AppIcon.appiconset');
mkdirSync(iosDir, { recursive: true });
writeFileSync(join(iosDir, 'icon-1024.png'), render(1024, { rounded: false })); // iOS: sem transparência

const extDir = join(root, 'chrome-extension', 'icons');
mkdirSync(extDir, { recursive: true });
for (const s of [16, 32, 48, 128]) writeFileSync(join(extDir, `icon${s}.png`), render(s, { rounded: true }));
console.log('Ícones gerados.');
