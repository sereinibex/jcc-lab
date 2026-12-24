import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type { JccNoticesData } from '../types/s19';

export const DEFAULT_NOTICES_EDGE_URL = 'https://jcc.74759809.xyz/api/notices';
export const DEFAULT_NOTICES_RAW_URL =
  'https://raw.githubusercontent.com/sereinibex/jcc-lab/main/public/data/jcc-notices.json';
export const DEFAULT_NOTICES_CDN_URL =
  'https://cdn.jsdelivr.net/gh/sereinibex/jcc-lab@main/public/data/jcc-notices.json';

const NOTICES_CACHE_KEY = 'jcc_s19_notices_cache_v1';
const LAST_SEEN_NOTICE_KEY = 'jcc_s19_notices_last_seen_id_v1';

function isValidNoticesData(obj: unknown): obj is JccNoticesData {
  if (!obj || typeof obj !== 'object') return false;
  const candidate = obj as Partial<JccNoticesData>;
  return Boolean(
    candidate.meta &&
      typeof candidate.meta.updatedAt === 'string' &&
      Array.isArray(candidate.notices)
  );
}

function getLatestPublishTime(data: JccNoticesData): number {
  const topPub = data.notices[0]?.publishedAt;
  const pubTs = topPub ? Date.parse(topPub.replace(' ', 'T') + '+08:00') || 0 : 0;
  const metaTs = Date.parse(data.meta.updatedAt) || 0;
  return Math.max(pubTs, metaTs);
}

export function getInitialNoticesData(bundled: JccNoticesData): JccNoticesData {
  try {
    const raw = localStorage.getItem(NOTICES_CACHE_KEY);
    if (!raw) return bundled;
    const parsed = JSON.parse(raw);
    if (!isValidNoticesData(parsed) || parsed.notices.length === 0) return bundled;
    if (bundled.notices.length === 0) return parsed;
    return getLatestPublishTime(parsed) > getLatestPublishTime(bundled) ? parsed : bundled;
  } catch {
    return bundled;
  }
}

export function getLastSeenNoticeId(): string | null {
  try {
    return localStorage.getItem(LAST_SEEN_NOTICE_KEY);
  } catch {
    return null;
  }
}

export function markNoticeSeen(id: string): void {
  if (!id) return;
  try {
    localStorage.setItem(LAST_SEEN_NOTICE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

async function fetchJsonText(url: string): Promise<unknown> {
  if (window.desktopAPI?.fetchJson) {
    const res = await window.desktopAPI.fetchJson(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return JSON.parse(res.text);
  }

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url,
      connectTimeout: 8000,
      readTimeout: 10000,
      headers: { Accept: 'application/json' },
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

export async function fetchLatestNotices(
  currentNotices?: JccNoticesData,
  forceFresh = false
): Promise<{ ok: true; data: JccNoticesData; sourceUrl: string } | { ok: false; error: string }> {
  const bust = Date.now();
  const edgeUrl = forceFresh
    ? `${DEFAULT_NOTICES_EDGE_URL}?fresh=1&t=${bust}`
    : `${DEFAULT_NOTICES_EDGE_URL}?t=${bust}`;
  const candidates = [
    edgeUrl,
    `${DEFAULT_NOTICES_CDN_URL}?t=${bust}`,
    `${DEFAULT_NOTICES_RAW_URL}?t=${bust}`,
  ];

  const currentTs = currentNotices ? getLatestPublishTime(currentNotices) : 0;

  let lastError = '公告获取失败';
  for (const url of candidates) {
    try {
      const payload = await fetchJsonText(url);
      if (!isValidNoticesData(payload)) {
        lastError = '远端公告格式不合法';
        continue;
      }
      const remoteTs = getLatestPublishTime(payload);
      if (currentTs > 0 && remoteTs < currentTs) {
        lastError = '远端公告镜像较旧';
        continue;
      }
      try {
        localStorage.setItem(NOTICES_CACHE_KEY, JSON.stringify(payload));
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
