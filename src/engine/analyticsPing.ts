import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { CURATED_API_ORIGIN } from './curatedSync';

const DEVICE_ID_KEY = 'jcc_s19_anon_device_v1';
const LAST_PING_KEY = 'jcc_s19_last_ping_v1';
const PING_INTERVAL_MS = 30 * 60 * 1000; // 30 min throttle within same Beijing day
const APP_VERSION = '1.7.2';

export type AnalyticsPlatform = 'web' | 'pwa' | 'ios' | 'android' | 'windows';

function getBeijingDay(now = new Date()): string {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  return bj.toISOString().slice(0, 10);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches
    ) {
      return true;
    }
  }
  return false;
}

export function detectAnalyticsPlatform(): AnalyticsPlatform {
  if (typeof window !== 'undefined' && window.desktopAPI?.isDesktop) {
    return 'windows';
  }
  if (Capacitor.isNativePlatform()) {
    const p = Capacitor.getPlatform();
    if (p === 'ios') return 'ios';
    if (p === 'android') return 'android';
  }
  if (isStandalonePwa()) {
    return 'pwa';
  }
  return 'web';
}

export function getOrCreateAnonDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    let nextId = '';
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      nextId = crypto.randomUUID().replace(/-/g, '');
    } else {
      nextId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
    }
    localStorage.setItem(DEVICE_ID_KEY, nextId);
    return nextId;
  } catch {
    return '';
  }
}

function getPingUrl(): string {
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'jcc.74759809.xyz' ||
      window.location.hostname.endsWith('.pages.dev'))
  ) {
    return `${window.location.origin}/api/analytics/ping`;
  }
  return `${CURATED_API_ORIGIN}/api/analytics/ping`;
}

/**
 * Silently reports an anonymous daily active ping to Cloudflare D1.
 * Throttled to once per 30 minutes within the same Beijing day; never throws or blocks UI.
 */
export async function reportAppVisit(): Promise<void> {
  if (typeof window === 'undefined') return;
  // Skip local dev servers to keep production analytics clean
  if (
    !Capacitor.isNativePlatform() &&
    !window.desktopAPI?.isDesktop &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return;
  }

  const deviceId = getOrCreateAnonDeviceId();
  if (!deviceId) return;

  const today = getBeijingDay();
  const nowMs = Date.now();
  const currentPlatform = detectAnalyticsPlatform();
  try {
    const raw = localStorage.getItem(LAST_PING_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        day?: string;
        ts?: number;
        version?: string;
        platform?: string;
      };
      if (
        parsed.day === today &&
        parsed.version === APP_VERSION &&
        parsed.platform === currentPlatform &&
        typeof parsed.ts === 'number' &&
        nowMs - parsed.ts < PING_INTERVAL_MS
      ) {
        return;
      }
    }
  } catch {
    // ignore storage read error
  }

  const payload = {
    deviceId,
    platform: currentPlatform,
    version: APP_VERSION,
  };
  const url = getPingUrl();

  try {
    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.post({
        url,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        data: payload,
        connectTimeout: 5000,
        readTimeout: 5000,
      });
      if (res.status >= 200 && res.status < 300) {
        localStorage.setItem(
          LAST_PING_KEY,
          JSON.stringify({ day: today, ts: nowMs, version: APP_VERSION, platform: currentPlatform })
        );
      }
      return;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    if (res.ok) {
      localStorage.setItem(
        LAST_PING_KEY,
        JSON.stringify({ day: today, ts: nowMs, version: APP_VERSION, platform: currentPlatform })
      );
    }
  } catch {
    // offline or blocked: silently ignore
  }
}
