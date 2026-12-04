import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public/icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function drawIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.36;
  const rInner = size * 0.25;
  const ringR = size * 0.42;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = (x - cx) / size;
      const dy = (y - cy) / size;
      const dist = Math.hypot(x - cx, y - cy);

      // Deep obsidian radial background
      const bgGlow = clamp01(1 - Math.hypot(dx, dy + 0.08) * 1.6);
      let r = lerp(11, 24, bgGlow);
      let g = lerp(15, 34, bgGlow);
      let b = lerp(26, 56, bgGlow);

      // Subtle outer Hextech gold ring
      const ringDist = Math.abs(dist - ringR);
      const ringAlpha = clamp01(1 - (ringDist - size * 0.008) / (size * 0.012));
      if (ringAlpha > 0) {
        r = lerp(r, 200, ringAlpha * 0.65);
        g = lerp(g, 164, ringAlpha * 0.65);
        b = lerp(b, 92, ringAlpha * 0.65);
      }

      // Outer Hextech diamond (rotated square)
      const manhattan = Math.abs(x - cx) + Math.abs(y - cy);
      const dOuter = Math.abs(manhattan - rOuter);
      const outerStroke = clamp01(1 - (dOuter - size * 0.014) / (size * 0.014));
      if (outerStroke > 0) {
        const grad = clamp01((y - (cy - rOuter)) / (2 * rOuter));
        const gr = lerp(246, 184, grad);
        const gg = lerp(218, 134, grad);
        const gb = lerp(140, 58, grad);
        r = lerp(r, gr, outerStroke);
        g = lerp(g, gg, outerStroke);
        b = lerp(b, gb, outerStroke);
      }

      // Inner glowing diamond fill
      const innerFill = clamp01(1 - (manhattan - rInner) / (size * 0.015));
      if (innerFill > 0) {
        const grad = clamp01((y - (cy - rInner)) / (2 * rInner));
        const fr = lerp(245, 200, grad);
        const fg = lerp(208, 152, grad);
        const fb = lerp(120, 68, grad);
        r = lerp(r, fr, innerFill * 0.92);
        g = lerp(g, fg, innerFill * 0.92);
        b = lerp(b, fb, innerFill * 0.92);
      }

      // Center unlock keyhole/prism cutout (dark core + cyan accent)
      const coreDist = Math.hypot(x - cx, y - cy + size * 0.02);
      const coreMask = clamp01(1 - (coreDist - size * 0.065) / (size * 0.012));
      if (coreMask > 0) {
        r = lerp(r, 14, coreMask);
        g = lerp(g, 22, coreMask);
        b = lerp(b, 38, coreMask);
      }
      // Keyhole stem
      const inStemX = Math.abs(x - cx) < size * 0.032;
      const inStemY = y > cy - size * 0.01 && y < cy + size * 0.11;
      if (inStemX && inStemY) {
        r = 14;
        g = 22;
        b = 38;
      }
      // Prismatic cyan dot inside keyhole
      const dotMask = clamp01(1 - (coreDist - size * 0.025) / (size * 0.01));
      if (dotMask > 0) {
        r = lerp(r, 56, dotMask);
        g = lerp(g, 189, dotMask);
        b = lerp(b, 248, dotMask);
      }

      buf[idx] = Math.round(r);
      buf[idx + 1] = Math.round(g);
      buf[idx + 2] = Math.round(b);
      buf[idx + 3] = 255;
    }
  }
  return encodePng(size, size, buf);
}

fs.writeFileSync(path.join(outDir, 'icon-192.png'), drawIcon(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), drawIcon(512));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), drawIcon(180));
console.log('Generated PWA/iOS icons in public/icons/');
