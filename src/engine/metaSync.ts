import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type { S19MetaData } from '../types/s19';

export const DEFAULT_EDGE_URL = 'https://jcc.74759809.xyz/api/meta';
export const DEFAULT_RAW_URL =
  'https://raw.githubusercontent.com/sereinibex/jcc-lab/main/public/data/s19-meta.json';
export const DEFAULT_CDN_URL =
  'https://cdn.jsdelivr.net/gh/sereinibex/jcc-lab@main/public/data/s19-meta.json';

const META_CACHE_KEY = 'jcc_s19_meta_cache_v9';
const LAST_FETCH_TS_KEY = 'jcc_s19_meta_last_fetch_v9';
const AUTO_REFRESH_INTERVAL_MS = 30 * 60 * 1000;

export function countMetaEquips(meta: S19MetaData): number {
  let total = 0;
  for (const c of meta.comps) {
    for (const u of c.units) {
      total += u.equipIds?.length || 0;
    }
  }
  return total;
}

export function countUnitEquipProfiles(meta: S19MetaData): number {
  return meta.unitEquips ? Object.keys(meta.unitEquips).length : 0;
}

export function countMetaBoardPositions(meta: S19MetaData): number {
  let count = 0;
  for (const c of meta.comps) {
    if (c.strategy?.finalUnits?.some((u) => u.pos != null)) count++;
  }
  return count;
}

export function countUnitArtifacts(meta: S19MetaData): number {
  if (!meta.unitEquips) return 0;
  return Object.values(meta.unitEquips).filter((p) => (p.artifacts?.length || 0) > 0).length;
}

function isValidMetaData(obj: unknown): obj is S19MetaData {
  if (!obj || typeof obj !== 'object') return false;
  const candidate = obj as Partial<S19MetaData>;
  return Boolean(
    candidate.meta &&
      typeof candidate.meta.updatedAt === 'string' &&
      Array.isArray(candidate.comps) &&
      candidate.comps.length > 0 &&
      candidate.unitStrength &&
      typeof candidate.unitStrength === 'object'
  );
}

export function getInitialMetaData(bundled: S19MetaData): S19MetaData {
  try {
    const raw = localStorage.getItem(META_CACHE_KEY);
    if (!raw) return bundled;
    const parsed = JSON.parse(raw);
    if (!isValidMetaData(parsed)) return bundled;
    const cachedTs = Date.parse(parsed.meta.updatedAt) || 0;
    const bundledTs = Date.parse(bundled.meta.updatedAt) || 0;
    const bundledEquips = countMetaEquips(bundled);
    const cachedEquips = countMetaEquips(parsed);
    if (bundledEquips > 0 && cachedEquips === 0) return bundled;
    const bundledUnitEquips = countUnitEquipProfiles(bundled);
    const cachedUnitEquips = countUnitEquipProfiles(parsed);
    if (bundledUnitEquips > 0 && cachedUnitEquips === 0) return bundled;
    const bundledPos = countMetaBoardPositions(bundled);
    const cachedPos = countMetaBoardPositions(parsed);
    if (bundledPos >= 10 && cachedPos < 5) return bundled;
    const bundledArt = countUnitArtifacts(bundled);
    const cachedArt = countUnitArtifacts(parsed);
    if (bundledArt >= 10 && cachedArt === 0) return bundled;
    return cachedTs > bundledTs ? parsed : bundled;
  } catch {
    return bundled;
  }
}

export function shouldAutoRefresh(): boolean {
  try {
    const last = Number(localStorage.getItem(LAST_FETCH_TS_KEY) || '0');
    return Date.now() - last > AUTO_REFRESH_INTERVAL_MS;
  } catch {
    return true;
  }
}

async function fetchJsonText(url: string): Promise<unknown> {
  if (window.desktopAPI?.fetchJson) {
    const res = await window.desktopAPI.fetchJson(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return JSON.parse(res.text);
  }

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url,
      connectTimeout: 8000,
      readTimeout: 10000,
      headers: {
        Accept: 'application/json',
      },
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status}`);
    }
    return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchLatestMeta(
  customUrl?: string,
  currentMeta?: S19MetaData,
  forceFresh = false
): Promise<{ ok: true; data: S19MetaData; sourceUrl: string } | { ok: false; error: string }> {
  try {
    localStorage.setItem(LAST_FETCH_TS_KEY, String(Date.now()));
  } catch {
    // ignore
  }

  const bust = Date.now();
  const edgeUrl = forceFresh
    ? `${DEFAULT_EDGE_URL}?fresh=1&t=${bust}`
    : `${DEFAULT_EDGE_URL}?t=${bust}`;
  const candidates = [
    customUrl && customUrl.trim() ? customUrl.trim() : '',
    edgeUrl,
    `${DEFAULT_CDN_URL}?t=${bust}`,
    `${DEFAULT_RAW_URL}?t=${bust}`,
  ].filter(Boolean);

  const currentTs = currentMeta ? Date.parse(currentMeta.meta.updatedAt) || 0 : 0;
  const currentHasEquips = currentMeta ? countMetaEquips(currentMeta) > 0 : false;
  const currentHasUnitEquips = currentMeta ? countUnitEquipProfiles(currentMeta) > 0 : false;
  const currentPos = currentMeta ? countMetaBoardPositions(currentMeta) : 0;
  const currentArt = currentMeta ? countUnitArtifacts(currentMeta) : 0;

  let lastError = '网络请求失败';
  for (const url of candidates) {
    try {
      const payload = await fetchJsonText(url);
      if (!isValidMetaData(payload)) {
        lastError = '远端数据格式不合法';
        continue;
      }
      const remoteTs = Date.parse(payload.meta.updatedAt) || 0;
      const remoteHasEquips = countMetaEquips(payload) > 0;
      const remoteHasUnitEquips = countUnitEquipProfiles(payload) > 0;
      const remotePos = countMetaBoardPositions(payload);
      const remoteArt = countUnitArtifacts(payload);
      if (
        (currentTs > 0 && remoteTs < currentTs) ||
        (currentHasEquips && !remoteHasEquips) ||
        (currentHasUnitEquips && !remoteHasUnitEquips) ||
        (currentPos >= 10 && remotePos < 5) ||
        (currentArt >= 10 && remoteArt === 0)
      ) {
        lastError = '远端镜像数据不完整，已保留当前完整阵容与站位数据';
        continue;
      }
      try {
        localStorage.setItem(META_CACHE_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage quota errors
      }
      return { ok: true, data: payload, sourceUrl: url };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  return { ok: false, error: lastError };
}
