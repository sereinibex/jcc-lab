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
  ihdr[8] = 8;
  ihdr[9] = 6;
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

// Minimalist Antigravity-style graphite/white geometric emblem
function drawIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.44;
  const corner = size * 0.14;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Rounded square mask
      const qx = Math.abs(x - cx) - (radius - corner);
      const qy = Math.abs(y - cy) - (radius - corner);
      const sdfBox = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - corner;
      const boxAlpha = clamp01(1 - sdfBox / (size * 0.015));

      if (boxAlpha <= 0) {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
        continue;
      }

      // Clean dark graphite gradient background
      const gradT = clamp01(y / size);
      let r = lerp(28, 15, gradT);
      let g = lerp(31, 17, gradT);
      let b = lerp(38, 21, gradT);

      // Subtle top-left sheen
      const sheen = clamp01(1 - Math.hypot((x - size * 0.25) / size, (y - size * 0.22) / size) * 1.4);
      r = lerp(r, 48, sheen * 0.5);
      g = lerp(g, 54, sheen * 0.5);
      b = lerp(b, 68, sheen * 0.5);

      // Crisp Antigravity-inspired "A" / prism chevron mark in white + electric blue tip
      const nx = (x - cx) / size;
      const ny = (y - cy) / size;
      // Left leg & right leg of clean A-prism
      const dLeft = Math.abs(ny + 0.22 - (-2.1 * nx)) / Math.hypot(2.1, 1);
      const dRight = Math.abs(ny + 0.22 - (2.1 * nx)) / Math.hypot(2.1, 1);
      const inVert = ny > -0.22 && ny < 0.22;
      const strokeW = 0.036;
      const legMask = inVert
        ? Math.max(
            clamp01(1 - (dLeft - strokeW) / 0.012),
            clamp01(1 - (dRight - strokeW) / 0.012)
          )
        : 0;

      // Cross arc / bar
      const inBarX = Math.abs(nx) < 0.13;
      const barMask = inBarX ? clamp01(1 - (Math.abs(ny - 0.07) - 0.028) / 0.012) : 0;

      const glyphMask = Math.max(legMask, barMask);
      if (glyphMask > 0) {
        const tipGlow = clamp01(1 - (ny + 0.22) / 0.22);
        const gr = lerp(245, 96, tipGlow * 0.45);
        const gg = lerp(247, 165, tipGlow * 0.45);
        const gb = lerp(250, 250, tipGlow * 0.45);
        r = lerp(r, gr, glyphMask);
        g = lerp(g, gg, glyphMask);
        b = lerp(b, gb, glyphMask);
      }

      buf[idx] = Math.round(r);
      buf[idx + 1] = Math.round(g);
      buf[idx + 2] = Math.round(b);
      buf[idx + 3] = Math.round(boxAlpha * 255);
    }
  }
  return encodePng(size, size, buf);
}

// Wrap a 256x256 PNG into a valid Windows .ico container
function wrapPngAsIco(pngBuf) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(1, 4); // 1 image

  const entry = Buffer.alloc(16);
  entry[0] = 0; // 256px width (0 means 256)
  entry[1] = 0; // 256px height
  entry[2] = 0; // color palette
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(6 + 16, 12); // offset

  return Buffer.concat([header, entry, pngBuf]);
}

fs.writeFileSync(path.join(outDir, 'icon-192.png'), drawIcon(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), drawIcon(512));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), drawIcon(180));
fs.writeFileSync(path.join(outDir, 'app.ico'), wrapPngAsIco(drawIcon(256)));
console.log('Generated minimalist icons + Windows app.ico in public/icons/');
