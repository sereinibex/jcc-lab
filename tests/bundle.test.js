import { it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import fs from 'node:fs';

const { extractZipBuffer } = createRequire(import.meta.url)('../desktop/otaZip.cjs');

it('keeps live data out of OTA while shipping code changes and the desktop entry point', () => {
  const cwd = fs.mkdtempSync(join(tmpdir(), 'jcc-release-'));
  const dist = join(cwd, 'dist');
  const write = (path, text) => fs.writeFileSync(join(dist, path), text);
  const build = () => {
    execFileSync(process.execPath, [resolve('scripts/build-ota-bundle.mjs')], {cwd});
    const manifest = JSON.parse(fs.readFileSync(join(dist, 'ota/manifest.json')));
    const zip = fs.readFileSync(join(dist, 'ota/bundle.zip'));
    expect(createHash('sha256').update(zip).digest('hex')).toBe(manifest.sha256);
    expect(manifest.url).toBe('https://jcc.74759809.xyz/ota/bundle.zip');
    extractZipBuffer(zip, join(cwd, 'client'));
    expect(JSON.parse(fs.readFileSync(join(cwd, 'client/ota-version.json'))).version).toBe(manifest.version);
    return manifest;
  };
  try {
    fs.mkdirSync(join(dist, 'data'), {recursive:true});
    fs.copyFileSync('package.json', join(cwd,'package.json'));
    write('index.html','app');
    const original = build();
    write('data/s19-meta.json','{"updatedAt":"today"}');
    write('data/jcc-notices.json','{"updatedAt":"today"}');
    const refreshed = build();
    expect(refreshed.version).toBe(original.version);
    expect(refreshed.sha256).toBe(original.sha256);
    expect(fs.readFileSync(join(cwd, 'client/index.html'), 'utf8')).toBe('app');
    write('index.html','new app');
    expect(build().version).not.toBe(original.version);
  } finally {
    fs.rmSync(cwd,{recursive:true,force:true});
  }
});
