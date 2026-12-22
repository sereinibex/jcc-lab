import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type {
  CompTier,
  CompTierOverride,
  CuratedCompRecord,
  CuratedCompsStore,
  MetaComp,
  MetaCompUnit,
  S19Data,
} from '../types/s19';

export const CURATED_API_ORIGIN = 'https://jcc.74759809.xyz';
const CURATED_CACHE_KEY = 'jcc_s19_curated_cache_v1';
const ADMIN_TOKEN_STORAGE_KEY = 'jcc_s19_admin_token_v1';

export const COMP_TIERS: CompTier[] = ['S+', 'S', 'A', 'B', 'C', 'D'];
export const TIER_RANK_MAP: Record<string, number> = {
  'S+': 0,
  S: 1,
  A: 2,
  B: 3,
  C: 4,
  D: 5,
};

export function getCompOverrideKey(comp: Pick<MetaComp, 'strategyId' | 'name'>): string {
  if (comp.strategyId && Number.isFinite(Number(comp.strategyId)) && Number(comp.strategyId) > 0) {
    return `strategy:${Number(comp.strategyId)}`;
  }
  return `name:${String(comp.name || '').trim()}`;
}

export function getCompRosterSignature(comp: Pick<MetaComp, 'units'>): string {
  const names = Array.from(
    new Set((comp.units || []).map((u) => String(u.name || '').trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  return names.join('|');
}

export function isCompHiddenByOverride(
  comp: Pick<MetaComp, 'strategyId' | 'name' | 'units'>,
  tierOverrides?: Record<string, CompTierOverride>
): boolean {
  if (!tierOverrides || typeof tierOverrides !== 'object') return false;
  const ov = tierOverrides[getCompOverrideKey(comp)];
  if (!ov || ov.hidden !== true) return false;
  return ov.rosterSig === getCompRosterSignature(comp);
}

export function getHiddenOfficialComps(
  comps: MetaComp[],
  tierOverrides?: Record<string, CompTierOverride>
): MetaComp[] {
  return comps.filter((c) => isCompHiddenByOverride(c, tierOverrides));
}

export function applyCompTierOverrides(
  comps: MetaComp[],
  tierOverrides?: Record<string, CompTierOverride>
): MetaComp[] {
  const map = tierOverrides && typeof tierOverrides === 'object' ? tierOverrides : {};
  const mapped: MetaComp[] = [];
  for (const c of comps) {
    const key = getCompOverrideKey(c);
    const ov = map[key];
    const sig = getCompRosterSignature(c);
    if (ov && ov.hidden === true && ov.rosterSig === sig) {
      continue;
    }
    const origTier = c.originalTier || c.tier;
    const isRecommended = Boolean(ov && ov.recommended === true && ov.rosterSig === sig);
    if (ov && ov.rosterSig === sig && ov.tier && TIER_RANK_MAP[ov.tier] !== undefined) {
      mapped.push({
        ...c,
        originalTier: origTier,
        tier: ov.tier,
        tierRank: TIER_RANK_MAP[ov.tier],
        tierOverridden: ov.tier.toUpperCase() !== origTier.toUpperCase(),
        ...(isRecommended ? { curated: true, pinned: true } : {}),
      });
    } else {
      mapped.push({
        ...c,
        originalTier: origTier,
        tier: origTier,
        tierRank: TIER_RANK_MAP[origTier.toUpperCase()] ?? c.tierRank ?? 4,
        tierOverridden: false,
        ...(isRecommended ? { curated: true, pinned: true } : {}),
      });
    }
  }

  return mapped.sort(
    (a, b) =>
      a.tierRank - b.tierRank ||
      (a.avgRank ?? 9.9) - (b.avgRank ?? 9.9) ||
      (b.top4Rate ?? 0) - (a.top4Rate ?? 0)
  );
}

export function pruneStaleTierOverrides(
  comps: MetaComp[],
  tierOverrides?: Record<string, CompTierOverride>
): Record<string, CompTierOverride> {
  const map = tierOverrides && typeof tierOverrides === 'object' ? tierOverrides : {};
  const sigByKey = new Map<string, string>();
  for (const c of comps) {
    sigByKey.set(getCompOverrideKey(c), getCompRosterSignature(c));
  }
  const clean: Record<string, CompTierOverride> = {};
  for (const [k, v] of Object.entries(map)) {
    const liveSig = sigByKey.get(k);
    if (liveSig && v && v.rosterSig === liveSig) {
      clean[k] = v;
    }
  }
  return clean;
}

export function getApiBase(): string {
  if (
    typeof window !== 'undefined' &&
    (((window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') && !Capacitor.isNativePlatform()) || window.location.hostname === 'jcc.74759809.xyz' ||
      window.location.hostname.endsWith('.pages.dev'))
  ) {
    return `${window.location.origin}/api/curated`;
  }
  return `${CURATED_API_ORIGIN}/api/curated`;
}

export function getSavedAdminToken(): string {
  try {
    const persisted = localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    if (persisted) return persisted;
    const legacy = sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '';
    if (legacy) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, legacy);
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
    return legacy;
  } catch {
    return '';
  }
}

export function saveAdminToken(token: string) {
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    /* memory-only session */
  }
}

export function getInitialCuratedStore(): CuratedCompsStore {
  try {
    const raw = localStorage.getItem(CURATED_CACHE_KEY);
    if (!raw) return { updatedAt: '', comps: [], tierOverrides: {} };
    const parsed = JSON.parse(raw) as Partial<CuratedCompsStore>;
    if (!Array.isArray(parsed.comps)) return { updatedAt: '', comps: [], tierOverrides: {} };
    return {
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      comps: parsed.comps,
      tierOverrides:
        parsed.tierOverrides && typeof parsed.tierOverrides === 'object'
          ? parsed.tierOverrides
          : {},
    };
  } catch {
    return { updatedAt: '', comps: [], tierOverrides: {} };
  }
}

export function cacheCuratedStore(store: CuratedCompsStore): void {
  try {
    localStorage.setItem(CURATED_CACHE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota issues
  }
}

export async function apiRequestJson<T = unknown>(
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

  if (method === 'GET' && !options.token && window.desktopAPI?.fetchJson) {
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
  const res = await apiRequestJson<{
    ok?: boolean;
    updatedAt?: string;
    comps?: CuratedCompRecord[];
    tierOverrides?: Record<string, CompTierOverride>;
  }>(`${getApiBase()}?t=${bust}`, { method: 'GET', timeoutMs: 10000 });
  if (!res.ok || !res.data || !Array.isArray(res.data.comps)) {
    return { ok: false, error: res.error || '拉取版主推荐失败' };
  }
  const store: CuratedCompsStore = {
    updatedAt: typeof res.data.updatedAt === 'string' ? res.data.updatedAt : new Date().toISOString(),
    comps: res.data.comps,
    tierOverrides:
      res.data.tierOverrides && typeof res.data.tierOverrides === 'object'
        ? res.data.tierOverrides
        : {},
  };
  cacheCuratedStore(store);
  return { ok: true, store };
}

export async function verifyAdminPasscode(
  token: string
): Promise<{ ok: boolean; token?:string; error?: string }> {
  const res = await apiRequestJson<{ ok?: boolean; token?:string; error?: string }>(`${getApiBase()}/auth`, {
    method: 'POST',
    token: token.trim(),
    body: {},
  });
  return res.ok && res.data?.token ? { ok: true, token:res.data.token } : { ok: false, error: res.error || '验证失败或服务端尚未升级' };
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
    tierOverrides?: Record<string, CompTierOverride>;
    error?: string;
  }>(getApiBase(), {
    method: 'POST',
    token: token.trim(),
    body: draft,
  });
  if (!res.ok || !res.data || !Array.isArray(res.data.comps)) {
    return { ok: false, error: res.error || '保存失败' };
  }
  const prev = getInitialCuratedStore();
  const store: CuratedCompsStore = {
    updatedAt: res.data.updatedAt || new Date().toISOString(),
    comps: res.data.comps,
    tierOverrides:
      res.data.tierOverrides && typeof res.data.tierOverrides === 'object'
        ? res.data.tierOverrides
        : prev.tierOverrides || {},
  };
  cacheCuratedStore(store);
  return { ok: true, store };
}

export async function deleteCuratedComp(
  token: string,
  id: string,
  revision?: string
): Promise<{ ok: true; store: CuratedCompsStore } | { ok: false; error: string }> {
  const res = await apiRequestJson<{
    ok?: boolean;
    updatedAt?: string;
    comps?: CuratedCompRecord[];
    tierOverrides?: Record<string, CompTierOverride>;
    error?: string;
  }>(`${getApiBase()}?id=${encodeURIComponent(id)}&revision=${encodeURIComponent(revision || '')}`, {
    method: 'DELETE',
    token: token.trim(),
  });
  if (!res.ok || !res.data || !Array.isArray(res.data.comps)) {
    return { ok: false, error: res.error || '删除失败' };
  }
  const prev = getInitialCuratedStore();
  const store: CuratedCompsStore = {
    updatedAt: res.data.updatedAt || new Date().toISOString(),
    comps: res.data.comps,
    tierOverrides:
      res.data.tierOverrides && typeof res.data.tierOverrides === 'object'
        ? res.data.tierOverrides
        : prev.tierOverrides || {},
  };
  cacheCuratedStore(store);
  return { ok: true, store };
}

export async function saveCompTierOverride(
  token: string,
  comp: Pick<MetaComp, 'strategyId' | 'name' | 'units'>,
  tier: CompTier | null,
  current: Record<string, CompTierOverride>
): Promise<{ ok: true; tierOverrides: Record<string, CompTierOverride> } | { ok: false; error: string }> {
  const key = getCompOverrideKey(comp);
  const body = tier
    ? {
        action: 'set',
        key,
        tier,
        rosterSig: getCompRosterSignature(comp),
        compName: comp.name,
      }
    : {
        action: 'reset',
        key,
      };
  const res = await apiRequestJson<{
    ok?: boolean;
    tierOverrides?: Record<string, CompTierOverride>;
    error?: string;
  }>(`${getApiBase()}/tiers`, {
    method: 'POST',
    token: token.trim(),
    body: { ...body, revision: current[key]?.revision ?? null },
  });
  if (!res.ok || !res.data?.tierOverrides) {
    return { ok: false, error: res.error || '保存定级失败' };
  }
  const prev = getInitialCuratedStore();
  cacheCuratedStore({ ...prev, tierOverrides: res.data.tierOverrides });
  return { ok: true, tierOverrides: res.data.tierOverrides };
}

export async function saveCompRecommendedState(
  token: string,
  comp: Pick<MetaComp, 'strategyId' | 'name' | 'units'>,
  recommended: boolean,
  current: Record<string, CompTierOverride>
): Promise<{ ok: true; tierOverrides: Record<string, CompTierOverride> } | { ok: false; error: string }> {
  const key = getCompOverrideKey(comp);
  const body = recommended
    ? {
        action: 'recommend',
        key,
        rosterSig: getCompRosterSignature(comp),
        compName: comp.name,
      }
    : {
        action: 'unrecommend',
        key,
      };
  const res = await apiRequestJson<{
    ok?: boolean;
    tierOverrides?: Record<string, CompTierOverride>;
    error?: string;
  }>(`${getApiBase()}/tiers`, {
    method: 'POST',
    token: token.trim(),
    body: { ...body, revision: current[key]?.revision ?? null },
  });
  if (!res.ok || !res.data?.tierOverrides) {
    return {
      ok: false,
      error: res.error || (recommended ? '设为版主推荐失败' : '取消版主推荐失败'),
    };
  }
  const prev = getInitialCuratedStore();
  cacheCuratedStore({ ...prev, tierOverrides: res.data.tierOverrides });
  return { ok: true, tierOverrides: res.data.tierOverrides };
}

export async function saveCompHiddenState(
  token: string,
  comp: Pick<MetaComp, 'strategyId' | 'name' | 'units'>,
  hidden: boolean,
  current: Record<string, CompTierOverride>
): Promise<{ ok: true; tierOverrides: Record<string, CompTierOverride> } | { ok: false; error: string }> {
  const key = getCompOverrideKey(comp);
  const body = hidden
    ? {
        action: 'hide',
        key,
        rosterSig: getCompRosterSignature(comp),
        compName: comp.name,
      }
    : {
        action: 'unhide',
        key,
      };
  const res = await apiRequestJson<{
    ok?: boolean;
    tierOverrides?: Record<string, CompTierOverride>;
    error?: string;
  }>(`${getApiBase()}/tiers`, {
    method: 'POST',
    token: token.trim(),
    body: { ...body, revision: current[key]?.revision ?? null },
  });
  if (!res.ok || !res.data?.tierOverrides) {
    return { ok: false, error: res.error || (hidden ? '下架阵容失败' : '恢复阵容失败') };
  }
  const prev = getInitialCuratedStore();
  cacheCuratedStore({ ...prev, tierOverrides: res.data.tierOverrides });
  return { ok: true, tierOverrides: res.data.tierOverrides };
}

export async function replaceCompTierOverrides(
  token: string,
  overrides: Record<string, CompTierOverride>,
  current: Record<string, CompTierOverride>
): Promise<{ ok: true; tierOverrides: Record<string, CompTierOverride> } | { ok: false; error: string }> {
  const res = await apiRequestJson<{
    ok?: boolean;
    tierOverrides?: Record<string, CompTierOverride>;
    error?: string;
  }>(`${getApiBase()}/tiers`, {
    method: 'POST',
    token: token.trim(),
    body: {
      action: 'replace', overrides,
      expected: Object.fromEntries(Object.entries(current).map(([key, item]) => [key, item.revision || ''])),
    },
  });
  if (!res.ok || !res.data?.tierOverrides) {
    return { ok: false, error: res.error || '同步定级失败' };
  }
  const prev = getInitialCuratedStore();
  cacheCuratedStore({ ...prev, tierOverrides: res.data.tierOverrides });
  return { ok: true, tierOverrides: res.data.tierOverrides };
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

    const hasPos = validUnits.some((u) => u.pos != null);

    return {
      id: rec.id, tags:rec.tags, order:rec.order,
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
      tierRank: TIER_RANK_MAP[tier] ?? 1,
      avgRank: rec.avgRank ?? null,
      top4Rate: rec.top4Rate ?? null,
      top1Rate: rec.top1Rate ?? null,
      playRate: null,
      playstyle: rec.playstyle || '版主推荐',
      difficulty: '',
      ...(rec.jccCode ? { jccCode: rec.jccCode } : {}),
      ...(hasPos ? { strategy: { finalUnits: validUnits } } : {}),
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
  maxHeight = 3200,
  quality = 0.86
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

    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp;base64,')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressFeedbackImage(file: Blob, maxChars = 1400000): Promise<string> {
  const steps: Array<[number, number, number]> = [
    [1440, 3200, 0.86],
    [1200, 2600, 0.80],
    [960, 2000, 0.72],
    [720, 1500, 0.62],
    [520, 1100, 0.52],
  ];
  let last = '';
  for (const [w, h, q] of steps) {
    last = await compressImageToDataUrl(file, w, h, q);
    if (last.length <= maxChars) return last;
  }
  return last;
}

export interface AiParsedCompDraft {
  name: string;
  tier: CompTier;
  playstyle: string;
  author: string;
  jccCode: string;
  notes: string;
  units: MetaCompUnit[];
  model?: string;
}

const EQUIP_SLANG: Record<string, string> = {
  青龙刀: '朔极之矛',
  羊刀: '鬼索的狂暴之刃',
  大天使: '大天使之杖',
  科技枪: '海克斯科技枪刃',
  泰坦: '泰坦的坚决',
  狂徒: '狂徒铠甲',
  板甲: '石像鬼石板甲',
  反甲: '棘刺背心',
  龙牙: '巨龙之爪',
  日炎: '日炎斗篷',
  离子: '离子火花',
  鬼书: '莫雷洛秘典',
  红霸符: '红霸符',
  蓝霸符: '蓝霸符',
  无尽: '无尽之刃',
  轻语: '最后的轻语',
  巨杀: '巨人杀手',
  法爆: '珠光护手',
  帽子: '灭世者的死亡之帽',
  大帽: '灭世者的死亡之帽',
  饮血: '汲取剑',
  饮血剑: '汲取剑',
  血手: '斯特拉克的挑战护手',
  夜刃: '夜之锋刃',
  夜锋: '夜之锋刃',
  水银: '水银',
  正义: '正义之手',
  纳什: '纳什之牙',
  头盔: '适应性头盔',
  冕卫: '冕卫',
  坚定: '坚定之心',
  破防者: '强袭者的链枷',
  链枷: '强袭者的链枷',
  强袭者的链枷: '强袭者的链枷',
  振奋: '振奋盔甲',
  冰甲: '薄暮法袍',
  薄暮: '薄暮法袍',
  救赎: '振奋盔甲',
  杀人剑: '锐利之刃',
  死亡之刃: '锐利之刃',
  电刀: '斯塔缇克电刃',
  虚空杖: '虚空之杖',
  虚空之杖: '虚空之杖',
  海妖: '海妖之怒',
  五杀转: '五杀乐队纹章',
  光明版冕卫: '棱彩版冕卫',
  纳沃利烁刃: '烁刃',
};

const UNIT_SLANG: Record<string, string> = {
  狗头: '内瑟斯',
  男枪: '格雷福斯',
  天使: '凯尔',
  琴女: '娑娜',
  蚂蚱: '玛尔扎哈',
  月男: '厄斐琉斯',
  武器: '贾克斯',
  蜘蛛: '伊莉丝',
  伊利丝: '伊莉丝',
  鳄鱼: '雷克顿',
  猫咪: '悠米',
  寒冰: '艾希',
  龙女: '希瓦娜',
  铁男: '莫德凯撒',
  塞纳: '赛娜',
  vn: '薇恩',
  ez: '伊泽瑞尔',
  阿罗拉: '阿萝拉',
  烈娜塔: '烈娜塔·戈拉斯克',
  烈娜塔戈拉斯克: '烈娜塔·戈拉斯克',
  塔莉娅: '塔莉垭',
  '阿卡丽(K/DA)': '阿卡丽 (K/DA)',
  '阿卡丽(真实伤害)': '阿卡丽 (真实伤害)',
  女枪: '厄运小姐',
  卡牌: '崔斯特',
  露露: '璐璐',
  猴子: '孙悟空',
  牛头: '阿利斯塔',
  蒙多: '蒙多医生',
  瞎子: '李青',
  盲僧: '李青',
  死歌: '卡尔萨斯',
  掘墓: '约里克',
  船长: '普朗克',
  大头: '黑默丁格',
  炸弹人: '吉格斯',
  发条: '奥莉安娜',
  努努: '努努和威朗普',
  豹女: '奈德丽',
};

export function extractNameFromJccCode(code: string): string {
  const m = String(code || '').match(/【阵容码】#([^#]{1,40})#/);
  if (!m) return '';
  return m[1].trim();
}

export function resolveAiParsedUnits(
  rawUnits: Array<{
    name?: string;
    isCarry?: boolean;
    isThreeStar?: boolean;
    equipNames?: string[];
    pos?: number;
  }>,
  data: S19Data
): MetaCompUnit[] {
  const unitLookup = new Map<string, string>();
  for (const u of data.units) {
    unitLookup.set(u.name.toLowerCase(), u.name);
    const base = u.name.split('·')[0].split(' (')[0].trim().toLowerCase();
    if (base && !unitLookup.has(base)) unitLookup.set(base, u.name);
    for (const a of u.aliases || []) {
      const k = String(a || '').trim().toLowerCase();
      if (k && !unitLookup.has(k)) unitLookup.set(k, u.name);
    }
  }
  for (const [slang, canonical] of Object.entries(UNIT_SLANG)) {
    const resolved = unitLookup.get(canonical.toLowerCase());
    if (resolved) unitLookup.set(slang.toLowerCase(), resolved);
  }

  const equipLookup = new Map<string, number>();
  for (const eq of data.equips || []) {
    const add = (k?: string) => {
      const key = String(k || '').trim().toLowerCase();
      if (key && !equipLookup.has(key)) equipLookup.set(key, eq.id);
    };
    add(eq.name);
    add(eq.tftName);
    add(eq.nickname);
    for (const a of eq.aliases || []) add(a);
  }
  for (const [slang, canonical] of Object.entries(EQUIP_SLANG)) {
    const hit = equipLookup.get(canonical.toLowerCase());
    if (hit) equipLookup.set(slang.toLowerCase(), hit);
  }

  const resolveEquipId = (rawName: string): number | null => {
    const key = rawName.trim().toLowerCase();
    if (!key) return null;
    if (equipLookup.has(key)) return equipLookup.get(key)!;
    // Substring match against canonical equip names (min length 2)
    if (key.length >= 2) {
      for (const eq of data.equips || []) {
        if (eq.name.toLowerCase().includes(key) || key.includes(eq.name.toLowerCase())) {
          return eq.id;
        }
      }
    }
    return null;
  };

  const out: MetaCompUnit[] = [];
  const seen = new Set<string>();
  for (const ru of rawUnits || []) {
    const rawKey = String(ru?.name || '').trim().toLowerCase();
    if (!rawKey) continue;
    const canonicalName =
      unitLookup.get(rawKey) ||
      unitLookup.get(rawKey.split('·')[0].split('(')[0].trim());
    if (!canonicalName || seen.has(canonicalName)) continue;
    seen.add(canonicalName);

    const equipIds: number[] = [];
    for (const en of ru.equipNames || []) {
      const eid = resolveEquipId(en);
      if (eid && equipIds.length < 3) equipIds.push(eid);
    }

    const pos =
      ru.pos != null && Number.isInteger(ru.pos) && ru.pos >= 0 && ru.pos < 28
        ? ru.pos
        : undefined;

    out.push({
      name: canonicalName,
      ...(ru.isCarry ? { isCarry: true } : {}),
      ...(ru.isThreeStar ? { isThreeStar: true } : {}),
      ...(equipIds.length ? { equipIds } : {}),
      ...(pos != null ? { pos } : {}),
    });
  }
  return out;
}

export async function parseCuratedImageWithAI(
  token: string,
  input: { imageId?: string; dataUrl?: string },
  data: S19Data
): Promise<{ ok: true; draft: AiParsedCompDraft } | { ok: false; error: string }> {
  const res = await apiRequestJson<{
    ok?: boolean;
    model?: string;
    error?: string;
    result?: {
      name?: string;
      tier?: string;
      playstyle?: string;
      author?: string;
      jccCode?: string;
      notes?: string;
      units?: Array<{
        name?: string;
        isCarry?: boolean;
        isThreeStar?: boolean;
        equipNames?: string[];
        pos?: number;
      }>;
    };
  }>(`${getApiBase()}/parse-image`, {
    method: 'POST',
    token: token.trim(),
    body: {
      ...(input.imageId ? { imageId: input.imageId } : {}),
      ...(input.dataUrl ? { dataUrl: input.dataUrl } : {}),
      validUnits: data.units.map((u) => u.name),
      validEquips: (data.equips || [])
        .filter((e) => e.category === 'common' || e.category === 'emblem' || e.category === 'aoen')
        .map((e) => e.name),
    },
    timeoutMs: 60000,
  });

  if (!res.ok || !res.data?.result) {
    return { ok: false, error: res.error || 'AI 识图失败，请重试' };
  }

  const r = res.data.result;
  const rawTier = String(r.tier || 'S').toUpperCase();
  const tier = (['S+', 'S', 'A', 'B', 'C'].includes(rawTier) ? rawTier : 'S') as CompTier;
  const units = resolveAiParsedUnits(r.units || [], data);

  return {
    ok: true,
    draft: {
      name: String(r.name || '').trim(),
      tier,
      playstyle: String(r.playstyle || '').trim(),
      author: String(r.author || '').trim() || '版主推荐',
      jccCode: String(r.jccCode || '').trim(),
      notes: String(r.notes || '').trim(),
      units,
      model: res.data.model,
    },
  };
}

export interface DatajCompSummary {
  compId: string;
  name: string;
  tier: string;
  avgRank: number | null;
  top4Rate: number | null;
  top1Rate: number | null;
  sampleCount: number;
  traits?: string[];
  heroes: Array<{
    name: string;
    heroId?: string;
    isCarry?: boolean;
    isThreeStar?: boolean;
    equipNames?: string[];
  }>;
}

export interface DatajCompDetail {
  compId: string;
  name: string;
  tier: CompTier;
  jccCode: string;
  notes: string;
  avgRank: number | null;
  top4Rate: number | null;
  top1Rate: number | null;
  sampleCount: number;
  units: Array<{
    name: string;
    heroId?: string;
    isCarry?: boolean;
    isThreeStar?: boolean;
    pos?: number;
    equipNames?: string[];
  }>;
}

export async function fetchDatajCompList(
  token: string,
  force = false
): Promise<{ ok: true; comps: DatajCompSummary[]; fromCache?: boolean } | { ok: false; error: string }> {
  const res = await apiRequestJson<{
    ok?: boolean;
    comps?: DatajCompSummary[];
    fromCache?: boolean;
    error?: string;
  }>(`${getApiBase()}/dataj?t=${Date.now()}${force ? '&force=1' : ''}`, {
    method: 'GET',
    token: token.trim(),
    timeoutMs: 20000,
  });
  if (!res.ok || !Array.isArray(res.data?.comps)) {
    return { ok: false, error: res.error || '拉取 DataJ 阵容列表失败' };
  }
  return { ok: true, comps: res.data.comps, fromCache: res.data.fromCache };
}

export async function fetchDatajCompDetail(
  token: string,
  compId: string,
  force = false
): Promise<{ ok: true; comp: DatajCompDetail; fromCache?: boolean } | { ok: false; error: string }> {
  const res = await apiRequestJson<{
    ok?: boolean;
    comp?: DatajCompDetail;
    fromCache?: boolean;
    error?: string;
  }>(`${getApiBase()}/dataj?compId=${encodeURIComponent(compId)}&t=${Date.now()}${force ? '&force=1' : ''}`, {
    method: 'GET',
    token: token.trim(),
    timeoutMs: 20000,
  });
  if (!res.ok || !res.data?.comp) {
    return { ok: false, error: res.error || '拉取 DataJ 阵容详情与站位失败' };
  }
  return { ok: true, comp: res.data.comp, fromCache: res.data.fromCache };
}

export function resolveDatajUnitsToS19(
  rawUnits: Array<{
    name?: string;
    heroId?: string;
    isCarry?: boolean;
    isThreeStar?: boolean;
    equipNames?: string[];
    pos?: number;
  }>,
  data: S19Data
): MetaCompUnit[] {
  const normalized = (rawUnits || []).map((u) => {
    let name = String(u?.name || '').trim();
    if (name === '阿卡丽') {
      if (String(u?.heroId || '') === '5551') name = '阿卡丽 (真实伤害)';
      else if (String(u?.heroId || '') === '5550') name = '阿卡丽 (K/DA)';
    }
    return { ...u, name };
  });
  return resolveAiParsedUnits(normalized, data);
}

export interface PlatformCounts {
  web: number;
  pwa?: number;
  ios: number;
  android: number;
  windows: number;
}

export interface AnalyticsTrendPoint {
  day: string;
  dau: number;
  newUsers: number;
  hits: number;
  byPlatform: PlatformCounts;
}

export interface AnalyticsStatsPayload {
  retention?: {days:number;day:string;cohort:number;returned:number}[];
  versions?: {version:string;total:number}[];
  generatedAt: string;
  today: string;
  summary: {
    todayDau: number;
    todayHits: number;
    todayNew: number;
    yesterdayDau: number;
    wau7d: number;
    mau30d: number;
    totalDevices: number;
  };
  todayByPlatform: PlatformCounts;
  totalByPlatform: PlatformCounts;
  trend: AnalyticsTrendPoint[];
  releases: {
    tag: string;
    totalDownloads: number;
    fetchedAt?: string;
    stale?: boolean;
    assets: Array<{
      name: string;
      downloadCount: number;
      size: number;
      updatedAt: string;
    }>;
  } | null;
}

const ADMIN_STATS_CACHE_KEY = 'jcc_s19_admin_stats_cache_v1';
const ADMIN_DATAJ_CACHE_KEY = 'jcc_s19_admin_dataj_cache_v1';

export function getCachedAnalyticsStats(): AnalyticsStatsPayload | null {
  try {
    const raw = localStorage.getItem(ADMIN_STATS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AnalyticsStatsPayload>;
    if (!parsed?.summary || !Array.isArray(parsed?.trend)) return null;
    return parsed as AnalyticsStatsPayload;
  } catch {
    return null;
  }
}

export function cacheAnalyticsStats(stats: AnalyticsStatsPayload): void {
  try {
    localStorage.setItem(ADMIN_STATS_CACHE_KEY, JSON.stringify(stats));
  } catch {
    // ignore quota errors
  }
}

export function getCachedDatajCompList(): DatajCompSummary[] {
  try {
    const raw = localStorage.getItem(ADMIN_DATAJ_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DatajCompSummary[]) : [];
  } catch {
    return [];
  }
}

export function cacheDatajCompList(comps: DatajCompSummary[]): void {
  try {
    localStorage.setItem(ADMIN_DATAJ_CACHE_KEY, JSON.stringify(comps));
  } catch {
    // ignore quota errors
  }
}

export async function fetchGithubReleaseStatsClientFallback(): Promise<AnalyticsStatsPayload['releases']> {
  const res = await apiRequestJson<{
    tag_name?: string;
    assets?: Array<{
      name?: string;
      download_count?: number;
      size?: number;
      updated_at?: string;
    }>;
  }>('https://api.github.com/repos/sereinibex/jcc-lab/releases/latest', {
    method: 'GET',
    timeoutMs: 4500,
  });
  if (!res.ok || !res.data || !Array.isArray(res.data.assets)) return null;
  const assets = res.data.assets
    .map((a) => ({
      name: String(a.name || ''),
      downloadCount: Number(a.download_count) || 0,
      size: Number(a.size) || 0,
      updatedAt: String(a.updated_at || ''),
    }))
    .filter((a) => /\.(apk|ipa|exe|zip)$/i.test(a.name));
  return {
    tag: String(res.data.tag_name || ''),
    totalDownloads: assets.reduce((sum, a) => sum + a.downloadCount, 0),
    assets,
  };
}

export async function fetchAnalyticsStats(
  token: string,
  force = false
): Promise<{ ok: true; stats: AnalyticsStatsPayload } | { ok: false; error: string }> {
  const res = await apiRequestJson<{
    ok?: boolean;
    error?: string;
  } & Partial<AnalyticsStatsPayload>>(
    `${getApiBase()}/stats?t=${Date.now()}${force ? '&force=1' : ''}`,
    {
      method: 'GET',
      token: token.trim(),
      timeoutMs: 8000,
    }
  );
  if (!res.ok || !res.data?.summary || !Array.isArray(res.data?.trend)) {
    return { ok: false, error: res.error || '拉取统计数据失败' };
  }
  const prevCached = getCachedAnalyticsStats();
  const stats: AnalyticsStatsPayload = {
    generatedAt: res.data.generatedAt || new Date().toISOString(),
    today: res.data.today || '',
    retention: res.data.retention,
    versions: res.data.versions,
    summary: res.data.summary,
    todayByPlatform: res.data.todayByPlatform || { web: 0, pwa: 0, ios: 0, android: 0, windows: 0 },
    totalByPlatform: res.data.totalByPlatform || { web: 0, pwa: 0, ios: 0, android: 0, windows: 0 },
    trend: res.data.trend,
    releases: res.data.releases ?? prevCached?.releases ?? null,
  };
  cacheAnalyticsStats(stats);
  return { ok: true, stats };
}
