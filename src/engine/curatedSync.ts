import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type {
  CuratedCompRecord,
  CuratedCompsStore,
  MetaComp,
  S19Data,
} from '../types/s19';

export const CURATED_API_ORIGIN = 'https://jcc.74759809.xyz';
const CURATED_CACHE_KEY = 'jcc_s19_curated_cache_v1';
const ADMIN_TOKEN_STORAGE_KEY = 'jcc_s19_admin_token_v1';

const TIER_RANK_MAP: Record<string, number> = { S: 1, A: 2, B: 3, C: 4, D: 5 };

function getApiBase(): string {
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'jcc.74759809.xyz' ||
      window.location.hostname.endsWith('.pages.dev'))
  ) {
    return `${window.location.origin}/api/curated`;
  }
  return `${CURATED_API_ORIGIN}/api/curated`;
}

export function getSavedAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveAdminToken(token: string): void {
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage failures
  }
}

export function getInitialCuratedStore(): CuratedCompsStore {
  try {
    const raw = localStorage.getItem(CURATED_CACHE_KEY);
    if (!raw) return { updatedAt: '', comps: [] };
    const parsed = JSON.parse(raw) as Partial<CuratedCompsStore>;
    if (!Array.isArray(parsed.comps)) return { updatedAt: '', comps: [] };
    return {
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      comps: parsed.comps,
    };
  } catch {
    return { updatedAt: '', comps: [] };
  }
}

export function cacheCuratedStore(store: CuratedCompsStore): void {
  try {
    localStorage.setItem(CURATED_CACHE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota issues
  }
}

async function apiRequestJson<T = unknown>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'DELETE';
    token?: string;
    body?: unknown;
    timeoutMs?: number;
  } = {}
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.token) headers['X-Admin-Token'] = options.token;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  if (method === 'GET' && window.desktopAPI?.fetchJson) {
    const res = await window.desktopAPI.fetchJson(url);
    if (!res.ok) {
      return { ok: false, status: res.status || 0, error: `HTTP ${res.status || 0}` };
    }
    try {
      return { ok: true, status: res.status, data: JSON.parse(res.text) as T };
    } catch {
      return { ok: false, status: res.status, error: '返回数据解析失败' };
    }
  }

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await CapacitorHttp.request({
        url,
        method,
        headers,
        data: options.body,
        connectTimeout: 8000,
        readTimeout: options.timeoutMs || 15000,
      });
      const parsed = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
      if (res.status < 200 || res.status >= 300) {
        return {
          ok: false,
          status: res.status,
          data: parsed as T,
          error: (parsed && parsed.error) || `HTTP ${res.status}`,
        };
      }
      return { ok: true, status: res.status, data: parsed as T };
    } catch (err) {
      return { ok: false, status: 0, error: String(err) };
    }
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), options.timeoutMs || 15000);
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: Record<string, unknown> | undefined;
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : undefined;
    } catch {
      parsed = undefined;
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: parsed as T,
        error: (parsed && typeof parsed.error === 'string' ? parsed.error : '') || `HTTP ${res.status}`,
      };
    }
    return { ok: true, status: res.status, data: parsed as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : '网络请求失败',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchLatestCuratedComps(): Promise<
  { ok: true; store: CuratedCompsStore } | { ok: false; error: string }
> {
  const bust = Date.now();
  const res = await apiRequestJson<{ ok?: boolean; updatedAt?: string; comps?: CuratedCompRecord[] }>(
    `${getApiBase()}?t=${bust}`,
    { method: 'GET', timeoutMs: 10000 }
  );
  if (!res.ok || !res.data || !Array.isArray(res.data.comps)) {
    return { ok: false, error: res.error || '拉取版主推荐失败' };
  }
  const store: CuratedCompsStore = {
    updatedAt: typeof res.data.updatedAt === 'string' ? res.data.updatedAt : new Date().toISOString(),
    comps: res.data.comps,
  };
  cacheCuratedStore(store);
  return { ok: true, store };
}

export async function verifyAdminPasscode(
  token: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await apiRequestJson<{ ok?: boolean; error?: string }>(`${getApiBase()}/auth`, {
    method: 'POST',
    token: token.trim(),
    body: {},
  });
  return res.ok ? { ok: true } : { ok: false, error: res.error || '验证失败' };
}

export async function uploadCuratedImage(
  token: string,
  dataUrl: string
): Promise<{ ok: true; imageId: string; imageUrl: string } | { ok: false; error: string }> {
  const res = await apiRequestJson<{
    ok?: boolean;
    imageId?: string;
    imageUrl?: string;
    error?: string;
  }>(`${getApiBase()}/upload`, {
    method: 'POST',
    token: token.trim(),
    body: { dataUrl },
    timeoutMs: 30000,
  });
  if (!res.ok || !res.data?.imageId || !res.data?.imageUrl) {
    return { ok: false, error: res.error || '图片上传失败' };
  }
  return { ok: true, imageId: res.data.imageId, imageUrl: res.data.imageUrl };
}

export async function saveCuratedComp(
  token: string,
  draft: Partial<CuratedCompRecord>
): Promise<{ ok: true; store: CuratedCompsStore } | { ok: false; error: string }> {
  const res = await apiRequestJson<{
    ok?: boolean;
    updatedAt?: string;
    comps?: CuratedCompRecord[];
    error?: string;
  }>(getApiBase(), {
    method: 'POST',
    token: token.trim(),
    body: draft,
  });
  if (!res.ok || !res.data || !Array.isArray(res.data.comps)) {
    return { ok: false, error: res.error || '保存失败' };
  }
  const store: CuratedCompsStore = {
    updatedAt: res.data.updatedAt || new Date().toISOString(),
    comps: res.data.comps,
  };
  cacheCuratedStore(store);
  return { ok: true, store };
}

export async function deleteCuratedComp(
  token: string,
  id: string
): Promise<{ ok: true; store: CuratedCompsStore } | { ok: false; error: string }> {
  const res = await apiRequestJson<{
    ok?: boolean;
    updatedAt?: string;
    comps?: CuratedCompRecord[];
    error?: string;
  }>(`${getApiBase()}?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token: token.trim(),
  });
  if (!res.ok || !res.data || !Array.isArray(res.data.comps)) {
    return { ok: false, error: res.error || '删除失败' };
  }
  const store: CuratedCompsStore = {
    updatedAt: res.data.updatedAt || new Date().toISOString(),
    comps: res.data.comps,
  };
  cacheCuratedStore(store);
  return { ok: true, store };
}

export function curatedRecordsToMetaComps(
  records: CuratedCompRecord[],
  data: S19Data
): MetaComp[] {
  const unitByName = new Map(data.units.map((u) => [u.name, u]));
  return records.map((rec) => {
    const validUnits = (rec.units || []).filter((u) => unitByName.has(u.name));
    const unlockUnits = validUnits
      .map((u) => u.name)
      .filter((name) => Boolean(unitByName.get(name)?.needUnlock));
    const tier = (rec.tier || 'S').toUpperCase();

    return {
      id: rec.id,
      name: rec.name,
      source: 'curated',
      curated: true,
      pinned: rec.pinned !== false,
      ...(rec.imageId ? { imageId: rec.imageId } : {}),
      ...(rec.imageUrl ? { imageUrl: rec.imageUrl } : {}),
      ...(rec.notes ? { notes: rec.notes } : {}),
      author: rec.author || '版主推荐',
      ...(rec.updatedAt ? { updatedAt: rec.updatedAt } : {}),
      tier,
      tierRank: TIER_RANK_MAP[tier] || 1,
      avgRank: null,
      top4Rate: null,
      top1Rate: null,
      playRate: null,
      playstyle: rec.playstyle || '版主推荐',
      difficulty: '',
      ...(rec.jccCode ? { jccCode: rec.jccCode } : {}),
      units: validUnits,
      hasSmeech: validUnits.some((u) => u.name === '史密奇'),
      unlockUnits,
    };
  });
}

/**
 * Compress a user-selected infographic / screenshot to a crisp WebP or JPEG dataUrl (max 1600px wide)
 * so phone uploads finish in < 1s and stay well under KV limits.
 */
export async function compressImageToDataUrl(
  file: Blob,
  maxWidth = 1600,
  maxHeight = 3200
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法读取该图片文件'));
      el.src = objectUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    const scale = Math.min(1, maxWidth / width, maxHeight / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('浏览器不支持图片处理');
    ctx.drawImage(img, 0, 0, width, height);

    const webp = canvas.toDataURL('image/webp', 0.86);
    if (webp.startsWith('data:image/webp;base64,')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
