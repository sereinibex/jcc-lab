import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { checkForOtaUpdate, OTA_MANIFEST_URL } from '../src/engine/otaUpdater';

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: vi.fn(), getPlatform: vi.fn() },
  CapacitorHttp: { get: vi.fn() },
}));
vi.mock('@capgo/capacitor-updater', () => ({
  CapacitorUpdater: { download: vi.fn(), next: vi.fn(), set: vi.fn(), current: vi.fn() },
}));

const manifest = { version: '1.6.0-test', url: 'https://example.org/bundle.zip', sha256: 'ab'.repeat(32) };
beforeEach(() => {
  vi.stubGlobal('window', {});
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ version: '1.6.0-old' })));
  Capacitor.isNativePlatform.mockReturnValue(true);
  CapacitorHttp.get.mockResolvedValue({status:200, data:manifest});
  CapacitorUpdater.download.mockResolvedValue({id:'ready'});
});
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it.each(['ios','android'])('uses native download, checksum and deferred apply on %s', async platform => {
  Capacitor.getPlatform.mockReturnValue(platform);
  const check = checkForOtaUpdate();
  expect(checkForOtaUpdate()).toBe(check);
  const result = await check;
  expect(CapacitorHttp.get.mock.calls[0][0].url).toContain(OTA_MANIFEST_URL);
  expect(CapacitorUpdater.download).toHaveBeenCalledWith({
    url: manifest.url + '?v=' + manifest.version, version: manifest.version, checksum: manifest.sha256,
  });
  expect(CapacitorUpdater.next).toHaveBeenCalledWith({id:'ready'});
  expect(CapacitorUpdater.set).not.toHaveBeenCalled();
  await result.apply();
  expect(CapacitorUpdater.set).toHaveBeenCalledWith({id:'ready'});
});

it('skips unchanged versions and incomplete manifests', async () => {
  CapacitorHttp.get.mockResolvedValueOnce({status:200,data:{...manifest,version:'1.6.0-old'}})
    .mockResolvedValueOnce({status:200,data:{...manifest,sha256:''}});
  expect((await checkForOtaUpdate()).hasUpdate).toBe(false);
  expect((await checkForOtaUpdate()).hasUpdate).toBe(false);
  expect(CapacitorUpdater.download).not.toHaveBeenCalled();
});

it('routes Windows via its existing IPC bridge, without native calls', async () => {
  window.desktopAPI = {
    checkOtaUpdate: vi.fn(async () => ({status:'ready',version:'new'})),
    applyOtaUpdate: vi.fn(),
  };
  const result = await checkForOtaUpdate();
  await result.apply();
  expect(window.desktopAPI.applyOtaUpdate).toHaveBeenCalledOnce();
  expect(CapacitorHttp.get).not.toHaveBeenCalled();
});

it('reports real native shell version from CapacitorUpdater.current() instead of hardcoded bundle version', async () => {
  Capacitor.getPlatform.mockReturnValue('ios');
  CapacitorUpdater.current.mockResolvedValueOnce({ bundle: { id: 'b1', version: '1.7.0-abc' }, native: '1.6.0' });
  await checkForOtaUpdate();
  expect(CapacitorHttp.get.mock.calls[0][0].url).toContain('client=1.6.0');
});

it('skips OTA on web', async () => {
  Capacitor.isNativePlatform.mockReturnValue(false);
  expect((await checkForOtaUpdate()).hasUpdate).toBe(false);
  expect(CapacitorHttp.get).not.toHaveBeenCalled();
});
