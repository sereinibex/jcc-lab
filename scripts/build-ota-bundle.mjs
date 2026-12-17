import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const PKG_PATH = path.join(ROOT, 'package.json');
const OTA_BASE_URL = 'https://jcc.74759809.xyz/ota';

// Standard IEEE 802.3 CRC32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function walkFiles(dir, relPrefix = '') {
  const out = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  for (const ent of entries) {
    const abs = path.join(dir, ent.name);
    const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      if (rel === 'ota' || rel.startsWith('ota/')) continue;
      if (rel === 'guides' || rel.startsWith('guides/')) continue;
      out.push(...walkFiles(abs, rel));
    } else if (ent.isFile()) {
      // Live feeds are fetched independently. The offline snapshots live in src/data.
      if (rel === 'data/s19-meta.json' || rel === 'data/jcc-notices.json') continue;
      if (rel === 'ota-version.json') continue;
      out.push({ abs, rel });
    }
  }
  return out;
}

const ALREADY_COMPRESSED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.woff2', '.zip']);

function dosDateTime(date) {
  const year = Math.max(1980, date.getUTCFullYear());
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);
  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

function buildZipBuffer(entries, mtime = new Date()) {
  const { dosTime, dosDate } = dosDateTime(mtime);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.rel.replace(/\\/g, '/'), 'utf-8');
    const raw = entry.data;
    const crc = crc32(raw);
    const ext = path.extname(entry.rel).toLowerCase();
    const shouldCompress = !ALREADY_COMPRESSED_EXTS.has(ext) && raw.length > 64;
    const deflated = shouldCompress ? zlib.deflateRawSync(raw, { level: 6 }) : raw;
    const useDeflate = shouldCompress && deflated.length < raw.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? deflated : raw;
    const flags = 0x0800; // UTF-8 filename

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(flags, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length >>> 0, 18);
    localHeader.writeUInt32LE(raw.length >>> 0, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(flags, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length >>> 0, 20);
    centralHeader.writeUInt32LE(raw.length >>> 0, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk number
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset >>> 0, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length >>> 0, 12);
  eocd.writeUInt32LE(offset >>> 0, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('dist/ directory not found; run vite build first');
  }

  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf-8'));
  const files = walkFiles(DIST_DIR);
  const contentHash = crypto.createHash('sha256');
  const entries = [];

  for (const f of files) {
    const data = fs.readFileSync(f.abs);
    contentHash.update(f.rel);
    contentHash.update('\0');
    contentHash.update(data);
    entries.push({ rel: f.rel, data });
  }

  const shortHash = contentHash.digest('hex').slice(0, 8);
  const version = `${pkg.version}-${shortHash}`;
  const builtAt = new Date().toISOString();

  const versionJson = JSON.stringify({ version }, null, 2) + '\n';
  fs.writeFileSync(path.join(DIST_DIR, 'ota-version.json'), versionJson, 'utf-8');
  entries.push({ rel: 'ota-version.json', data: Buffer.from(versionJson, 'utf-8') });

  // Keep build time in the manifest only. Identical versions must produce
  // identical ZIP bytes even when a client has a cached manifest.
  const zipBuf = buildZipBuffer(entries, new Date('1980-01-01T00:00:00Z'));
  const zipSha256 = crypto.createHash('sha256').update(zipBuf).digest('hex');

  const otaDir = path.join(DIST_DIR, 'ota');
  fs.mkdirSync(otaDir, { recursive: true });
  fs.writeFileSync(path.join(otaDir, 'bundle.zip'), zipBuf);

  const manifest = {
    version,
    url: `${OTA_BASE_URL}/bundle.zip`,
    sha256: zipSha256,
    size: zipBuf.length,
    builtAt,
  };
  fs.writeFileSync(path.join(otaDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf-8');

  console.log(
    `Built OTA bundle v${version} (${entries.length} files, ${(zipBuf.length / (1024 * 1024)).toFixed(2)} MB, sha256=${zipSha256.slice(0, 12)}...)`
  );
}

main();
