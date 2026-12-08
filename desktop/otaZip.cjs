const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

/**
 * Pure-Node ZIP archive extractor with strict Zip-Slip protection for Desktop OTA updates.
 */
function extractZipBuffer(buf, destDir) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) {
    throw new Error('Invalid ZIP buffer');
  }

  // Locate End of Central Directory (0x06054b50)
  const minOffset = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('ZIP End of Central Directory not found');
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const centralOffset = buf.readUInt32LE(eocdOffset + 16);
  const resolvedRoot = path.resolve(destDir);
  const rootPrefix = resolvedRoot + path.sep;

  fs.mkdirSync(resolvedRoot, { recursive: true });

  let pos = centralOffset;
  let extracted = 0;

  for (let idx = 0; idx < totalEntries; idx++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error(`Corrupt central directory header at index ${idx}`);
    }

    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);

    const rawName = buf.toString('utf-8', pos + 46, pos + 46 + nameLen);
    pos += 46 + nameLen + extraLen + commentLen;

    // Normalize POSIX separators & guard against Zip-Slip
    const safeRel = rawName.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!safeRel || safeRel.endsWith('/')) continue;

    const targetPath = path.resolve(resolvedRoot, safeRel);
    if (!targetPath.startsWith(rootPrefix)) {
      throw new Error(`Blocked unsafe ZIP path: ${rawName}`);
    }

    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error(`Corrupt local header for ${rawName}`);
    }

    const lNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const lExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > buf.length) {
      throw new Error(`Truncated ZIP entry data for ${rawName}`);
    }

    const compressedSlice = buf.subarray(dataStart, dataEnd);
    let outBuf;
    if (method === 0) {
      outBuf = compressedSlice;
    } else if (method === 8) {
      outBuf = zlib.inflateRawSync(compressedSlice);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for ${rawName}`);
    }

    if (outBuf.length !== uncompSize) {
      throw new Error(`Size mismatch extracting ${rawName}`);
    }

    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, outBuf);
    extracted++;
  }

  return extracted;
}

module.exports = { extractZipBuffer };
