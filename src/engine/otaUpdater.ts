import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { getOrCreateAnonDeviceId } from './analyticsPing';
import { count } from './operations';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const OTA_MANIFEST_URL = 'https://jcc.74759809.xyz/ota/manifest.json';

export interface OtaManifest {
  version: string;
  url: string;
  sha256: string;
  size?: number;
  builtAt?: string;
  notes?: string;
  policy?: string;
}

export interface OtaUpdateReady {
  hasUpdate: true;
  notes?: string;
  force?: boolean;
  version: string;
  apply: () => Promise<void>;
}

export type OtaCheckResult = OtaUpdateReady | { hasUpdate: false };

function trackBundle(event: string, version?: string) {
  if (!version) return;
  try {
    if (localStorage.getItem(event) === version) return;
    localStorage.setItem(event, version);
    count(event, version);
  } catch {
    /* Metrics are optional. */
  }
}
let otaReadyNotified = false;
let inFlightCheck: Promise<OtaCheckResult> | null = null;

/**
 * Confirm to the native/Electron OTA host that the active web bundle booted cleanly
 * so rollback timers are cleared. Safe to call once on mount across all platforms.
 */
export function notifyOtaAppReady(): void {
  if (otaReadyNotified) return;
  otaReadyNotified = true;

  if (window.desktopAPI?.confirmOtaReady) {
    void window.desktopAPI
      .confirmOtaReady()
      .then((result) => trackBundle('更新启用', result?.version))
      .catch(() => {});
    return;
  }

  if (Capacitor.isNativePlatform()) {
    void CapacitorUpdater.notifyAppReady()
      .then(getCurrentBundleVersion)
      .then((version) => trackBundle('更新启用', version))
      .catch(() => {});
  }
}

async function getCurrentBundleVersion(): Promise<string> {
  try {
    const res = await fetch('./ota-version.json', { cache: 'no-store' });
    if (res.ok) {
      const json = (await res.json()) as { version?: string };
      if (json?.version) return json.version;
    }
  } catch {
    // fallback to CapacitorUpdater.current()
  }
  try {
    const cur = await CapacitorUpdater.current();
    return cur.bundle.version || '';
  } catch {
    return '';
  }
}

async function getNativeClientVersion(): Promise<string> {
  try {
    const cur = await CapacitorUpdater.current();
    if (typeof cur?.native === 'string' && /^\d+\.\d+\.\d+/.test(cur.native)) {
      return cur.native.trim();
    }
  } catch {
    // fallback if native plugin doesn't return shell version
  }
  return '1.7.0';
}

export function checkForOtaUpdate(): Promise<OtaCheckResult> {
  if (inFlightCheck) return inFlightCheck;

  inFlightCheck = (async (): Promise<OtaCheckResult> => {
    try {
      if (window.desktopAPI?.checkOtaUpdate) {
        const res = await window.desktopAPI.checkOtaUpdate(getOrCreateAnonDeviceId());
        if (res.status === 'ready' && res.version) {
          trackBundle('更新下载', res.version);
          if (res.policy === 'silent') return { hasUpdate: false };
          return {
            notes: res.notes,
            force: res.policy === 'force',
            hasUpdate: true,
            version: res.version,
            apply: async () => {
              await window.desktopAPI?.applyOtaUpdate();
            },
          };
        }
        return { hasUpdate: false };
      }

      if (Capacitor.isNativePlatform()) {
        const [currentVersion, clientVersion] = await Promise.all([
          getCurrentBundleVersion(),
          getNativeClientVersion(),
        ]);
        const bust = Math.floor(Date.now() / 60000);
        const manifestRes = await CapacitorHttp.get({
          url: `${OTA_MANIFEST_URL}?t=${bust}&platform=${Capacitor.getPlatform()}&device=${encodeURIComponent(getOrCreateAnonDeviceId())}&client=${encodeURIComponent(clientVersion)}`,
          connectTimeout: 8000,
          readTimeout: 10000,
          headers: { Accept: 'application/json' },
        });
        if (manifestRes.status < 200 || manifestRes.status >= 300) {
          return { hasUpdate: false };
        }
        const remote = (
          typeof manifestRes.data === 'string' ? JSON.parse(manifestRes.data) : manifestRes.data
        ) as Partial<OtaManifest>;

        const version = typeof remote?.version === 'string' ? remote.version.trim() : '';
        const url = typeof remote?.url === 'string' ? remote.url.trim() : '';
        const sha256 = typeof remote?.sha256 === 'string' ? remote.sha256.trim().toLowerCase() : '';

        if (!version || !url || !sha256 || version === currentVersion) {
          return { hasUpdate: false };
        }

        const bundle = await CapacitorUpdater.download({
          url: `${url}?v=${encodeURIComponent(version)}`,
          version,
          checksum: sha256,
        });

        await CapacitorUpdater.next({ id: bundle.id });
        trackBundle('更新下载', version);
        if (remote.policy === 'silent') return { hasUpdate: false };

        return {
          hasUpdate: true,
          notes: remote.notes,
          force: remote.policy === 'force',
          version,
          apply: async () => {
            await CapacitorUpdater.set({ id: bundle.id });
          },
        };
      }

      return { hasUpdate: false };
    } catch {
      return { hasUpdate: false };
    }
  })().finally(() => {
    inFlightCheck = null;
  });

  return inFlightCheck;
}
