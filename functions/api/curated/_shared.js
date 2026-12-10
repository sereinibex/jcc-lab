export const CURATED_LIST_KEY = 'curated:list';
export const TIER_OVERRIDES_KEY = 'curated:tier_overrides';
export const PUBLIC_ORIGIN = 'https://jcc.74759809.xyz';

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token',
  'Access-Control-Max-Age': '86400',
};

export function corsPreflight() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

async function sha256Bytes(text) {
  const data = new TextEncoder().encode(String(text || ''));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return new Uint8Array(digest);
}

export async function verifyAdmin(request, env) {
  const expected = String(env?.ADMIN_PASSCODE || '').trim();
  if (!expected) {
    return { ok: false, status: 500, error: '服务端未配置管理口令' };
  }
  const provided = String(request.headers.get('X-Admin-Token') || '').trim();
  if (!provided) {
    return { ok: false, status: 401, error: '请输入版主管理口令' };
  }
  const [a, b] = await Promise.all([sha256Bytes(provided), sha256Bytes(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  if (diff !== 0) {
    return { ok: false, status: 401, error: '管理口令错误' };
  }
  return { ok: true };
}

export async function readCuratedStore(env) {
  if (!env?.JCC_CURATED_KV) {
    return { updatedAt: new Date(0).toISOString(), comps: [] };
  }
  const raw = await env.JCC_CURATED_KV.get(CURATED_LIST_KEY, { type: 'json' });
  if (!raw || !Array.isArray(raw.comps)) {
    return { updatedAt: new Date(0).toISOString(), comps: [] };
  }
  return {
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    comps: raw.comps,
  };
}

export async function writeCuratedStore(env, comps) {
  const payload = {
    updatedAt: new Date().toISOString(),
    comps,
  };
  await env.JCC_CURATED_KV.put(CURATED_LIST_KEY, JSON.stringify(payload));
  return payload;
}

export const VALID_TIERS = new Set(['S+', 'S', 'A', 'B', 'C', 'D']);

export async function readTierOverrides(env) {
  if (!env?.JCC_CURATED_KV) return {};
  const raw = await env.JCC_CURATED_KV.get(TIER_OVERRIDES_KEY, { type: 'json' });
  if (!raw || typeof raw !== 'object') return {};
  const map = raw.overrides && typeof raw.overrides === 'object' ? raw.overrides : raw;
  return sanitizeTierOverrideMap(map);
}

export async function writeTierOverrides(env, overrides) {
  const clean = sanitizeTierOverrideMap(overrides);
  const payload = {
    updatedAt: new Date().toISOString(),
    overrides: clean,
  };
  await env.JCC_CURATED_KV.put(TIER_OVERRIDES_KEY, JSON.stringify(payload));
  return { updatedAt: payload.updatedAt, tierOverrides: clean };
}

export function sanitizeTierOverrideEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rawTier = String(raw.tier || '').trim().toUpperCase();
  const tier = VALID_TIERS.has(rawTier) ? rawTier : undefined;
  const hidden = raw.hidden === true;
  if (!tier && !hidden) return null;
  const rosterSig = String(raw.rosterSig || '').trim().slice(0, 400);
  if (!rosterSig) return null;
  const compName = String(raw.compName || '').trim().slice(0, 60);
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt.trim().slice(0, 40)
      : new Date().toISOString();
  return {
    ...(tier ? { tier } : {}),
    ...(hidden ? { hidden: true } : {}),
    rosterSig,
    ...(compName ? { compName } : {}),
    updatedAt,
  };
}

export function sanitizeTierOverrideMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= 120) break;
    const key = String(k || '').trim().slice(0, 100);
    if (!key) continue;
    const entry = sanitizeTierOverrideEntry(v);
    if (!entry) continue;
    out[key] = entry;
    count++;
  }
  return out;
}

export function sanitizeCompInput(raw) {
  if (!raw || typeof raw !== 'object') {
    return { error: '无效的请求数据' };
  }
  const name = String(raw.name || '').trim().slice(0, 60);
  if (!name) {
    return { error: '请填写阵容名称' };
  }

  const rawTier = String(raw.tier || 'S').trim().toUpperCase();
  const tier = VALID_TIERS.has(rawTier) ? rawTier : 'S';
  const playstyle = String(raw.playstyle || '').trim().slice(0, 24);
  const jccCode = String(raw.jccCode || '').trim().slice(0, 400);
  const notes = String(raw.notes || '').trim().slice(0, 4000);
  const author = String(raw.author || '').trim().slice(0, 40) || '版主推荐';
  const imageId = String(raw.imageId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const imageUrl = imageId
    ? `${PUBLIC_ORIGIN}/api/curated/image/${imageId}`
    : String(raw.imageUrl || '').trim().startsWith('https://')
      ? String(raw.imageUrl).trim().slice(0, 500)
      : '';
  const pinned = raw.pinned !== false;

  const units = [];
  const seenUnits = new Set();
  if (Array.isArray(raw.units)) {
    for (const u of raw.units.slice(0, 14)) {
      const uName = typeof u === 'string' ? u.trim() : String(u?.name || '').trim();
      if (!uName || seenUnits.has(uName)) continue;
      seenUnits.add(uName);
      const equipIds = Array.isArray(u?.equipIds)
        ? u.equipIds.map(Number).filter((n) => Number.isFinite(n) && n > 0).slice(0, 3)
        : [];
      const pos =
        u?.pos != null && Number.isInteger(Number(u.pos)) && Number(u.pos) >= 0 && Number(u.pos) < 28
          ? Number(u.pos)
          : undefined;
      units.push({
        name: uName,
        ...(u?.isCarry ? { isCarry: true } : {}),
        ...(u?.isThreeStar ? { isThreeStar: true } : {}),
        ...(equipIds.length ? { equipIds } : {}),
        ...(pos != null ? { pos } : {}),
      });
    }
  }

  if (!imageUrl && !jccCode && !notes && units.length === 0) {
    return { error: '请至少上传一图流图片、填写阵容码、选择弈子或填写攻略说明中的一项' };
  }

  const rawId = String(raw.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const parseOptNum = (v) => {
    if (v === null || v === undefined || v === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? Number(n.toFixed(4)) : undefined;
  };
  const avgRank = parseOptNum(raw.avgRank);
  const top4Rate = parseOptNum(raw.top4Rate);
  const top1Rate = parseOptNum(raw.top1Rate);
  const sourceRef = String(raw.sourceRef || '').trim().replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, 60);

  return {
    value: {
      id: rawId || `curated_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      tier,
      playstyle,
      ...(jccCode ? { jccCode } : {}),
      ...(notes ? { notes } : {}),
      author,
      ...(imageId ? { imageId } : {}),
      ...(imageUrl ? { imageUrl } : {}),
      pinned,
      ...(avgRank !== undefined ? { avgRank } : {}),
      ...(top4Rate !== undefined ? { top4Rate } : {}),
      ...(top1Rate !== undefined ? { top1Rate } : {}),
      ...(sourceRef ? { sourceRef } : {}),
      units,
    },
  };
}
