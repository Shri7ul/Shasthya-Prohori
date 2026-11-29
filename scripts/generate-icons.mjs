import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

const OUTPUT_DIR = resolve(process.cwd(), "public", "icons");

function inTopRoundedRect(x, y, x0, y0, x1, y1, radius) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  if (y >= y0 + radius) return true;
  if (x >= x0 + radius && x <= x1 - radius) return true;
  const cx = x < x0 + radius ? x0 + radius : x1 - radius;
  const cy = y0 + radius;
  return Math.hypot(x - cx, y - cy) <= radius;
}

function inRoundedRect(x, y, x0, y0, x1, y1, radius) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + radius), x1 - radius);
  const cy = Math.min(Math.max(y, y0 + radius), y1 - radius);
  return Math.hypot(x - cx, y - cy) <= radius;
}

function inPolygon(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

const SHIELD_POINTS = [
  [132, 248],
  [380, 248],
  [372, 308],
  [344, 360],
  [304, 399],
  [256, 438],
  [208, 399],
  [168, 360],
  [140, 308],
];

function inShield(x, y) {
  if (x < 132 || x > 380 || y < 116 || y > 438) return false;
  if (inTopRoundedRect(x, y, 132, 116, 380, 262, 52)) return true;
  return inPolygon(SHIELD_POINTS, x, y);
}

function inCross(x, y) {
  return (
    inRoundedRect(x, y, 232, 194, 280, 372, 24) ||
    inRoundedRect(x, y, 182, 259, 330, 307, 24)
  );
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function sample(x, y) {
  const t = y / 512;
  let r = mix(15, 17, t);
  let g = mix(118, 78, t);
  let b = mix(110, 72, t);

  const glow = Math.max(0, 1 - Math.hypot(x - 150, y - 70) / 330);
  r = mix(r, 34, glow * 0.16);
  g = mix(g, 211, glow * 0.16);
  b = mix(b, 238, glow * 0.16);

  const shield = inShield(x, y);
  const shadow = !shield && inShield(x - 5, y - 13);
  if (shadow) {
    r = mix(r, 2, 0.24);
    g = mix(g, 44, 0.24);
    b = mix(b, 40, 0.24);
  }

  if (shield) {
    r = 255;
    g = 253;
    b = 247;
  }

  if (shield && inCross(x, y)) {
    r = 13;
    g = 118;
    b = 110;
  }

  return [r, g, b];
}

function render(size) {
  const supersample = 4;
  const pixels = Buffer.alloc(size * size * 3);
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < supersample; sy += 1) {
        for (let sx = 0; sx < supersample; sx += 1) {
          const x = ((px * supersample + sx + 0.5) / (size * supersample)) * 512;
          const y = ((py * supersample + sy + 0.5) / (size * supersample)) * 512;
          const [sr, sg, sb] = sample(x, y);
          r += sr;
          g += sg;
          b += sb;
        }
      }
      const total = supersample * supersample;
      const offset = (py * size + px) * 3;
      pixels[offset] = Math.round(r / total);
      pixels[offset + 1] = Math.round(g / total);
      pixels[offset + 2] = Math.round(b / total);
    }
  }
  return pixels;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const body = Buffer.concat([typeBuffer, data]);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 8 + data.length);
  return out;
}

function png(size, pixels) {
  const stride = size * 3;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync(OUTPUT_DIR, { recursive: true });

for (const [name, size] of [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["icon-maskable-512.png", 512],
  ["apple-touch-icon.png", 180],
]) {
  const file = resolve(OUTPUT_DIR, name);
  writeFileSync(file, png(size, render(size)));
  console.log(`wrote ${file}`);
}
