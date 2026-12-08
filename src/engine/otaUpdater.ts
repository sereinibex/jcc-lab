import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const OTA_MANIFEST_URL = 'https://jcc.74759809.xyz/ota/manifest.json';

export interface OtaManifest {
  version: string;
  url: string;
  sha256: string;
  size?: number;
  builtAt?: string;
}

export interface OtaUpdateReady {
  hasUpdate: true;
  version: string;
  apply: () => Promise<void>;
}

export type OtaCheckResult = OtaUpdateReady | { hasUpdate: false };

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
    void window.desktopAPI.confirmOtaReady().catch(() => {});
    return;
  }

  if (Capacitor.isNativePlatform()) {
    void CapacitorUpdater.notifyAppReady().catch(() => {});
  }
}

async function getCurrentIosBundleVersion(): Promise<string> {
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

export function checkForOtaUpdate(): Promise<OtaCheckResult> {
  if (inFlightCheck) return inFlightCheck;

  inFlightCheck = (async (): Promise<OtaCheckResult> => {
    try {
      if (window.desktopAPI?.checkOtaUpdate) {
        const res = await window.desktopAPI.checkOtaUpdate();
        if (res.status === 'ready' && res.version) {
          return {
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
        const currentVersion = await getCurrentIosBundleVersion();
        const bust = Math.floor(Date.now() / 60000);
        const manifestRes = await CapacitorHttp.get({
          url: `${OTA_MANIFEST_URL}?t=${bust}`,
          connectTimeout: 8000,
          readTimeout: 10000,
          headers: { Accept: 'application/json' },
        });
        if (manifestRes.status < 200 || manifestRes.status >= 300) {
          return { hasUpdate: false };
        }
        const remote = (
          typeof manifestRes.data === 'string'
            ? JSON.parse(manifestRes.data)
            : manifestRes.data
        ) as Partial<OtaManifest>;

        const version = typeof remote?.version === 'string' ? remote.version.trim() : '';
        const url = typeof remote?.url === 'string' ? remote.url.trim() : '';
        const sha256 =
          typeof remote?.sha256 === 'string' ? remote.sha256.trim().toLowerCase() : '';

        if (!version || !url || !sha256 || version === currentVersion) {
          return { hasUpdate: false };
        }

        const bundle = await CapacitorUpdater.download({
          url: `${url}?v=${encodeURIComponent(version)}`,
          version,
          checksum: sha256,
        });

        await CapacitorUpdater.next({ id: bundle.id });

        return {
          hasUpdate: true,
          version,
          apply: async () => {
            await CapacitorUpdater.set({ id: bundle.id });
          },
        };
      }

      return { hasUpdate: false };
    } catch {
      return { hasUpdate: false };
    } finally {
      inFlightCheck = null;
    }
  })();

  return inFlightCheck;
}
