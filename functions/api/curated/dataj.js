import { corsPreflight, jsonResponse, verifyAdmin } from './_shared.js';

const DATAJ_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9',
};

function extractNextRscText(html) {
  const parts = [];
  const re = /self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    try {
      parts.push(JSON.parse(`"${m[1]}"`));
    } catch {
      parts.push(m[1]);
    }
  }
  return parts.join('');
}

function extractBalancedJson(text, startIdx, openChar, closeChar) {
  if (startIdx < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(startIdx, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

const EQUIP_CACHE_TTL = 21600; // 6 hours
const COMP_CACHE_TTL = 900; // 15 minutes

async function fetchCachedText(targetUrl, ttlSeconds, forceRefresh = false) {
  const cacheKey = new Request(`https://jcc-dataj-edge-cache.internal/${encodeURIComponent(targetUrl)}`, {
    method: 'GET',
  });
  let cache = null;
  try {
    cache = caches?.default || null;
  } catch {
    cache = null;
  }

  if (cache && !forceRefresh) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        return { ok: true, status: 200, text: await hit.text(), fromCache: true };
      }
    } catch {
      // ignore cache read errors
    }
  }

  const res = await fetch(targetUrl, { headers: DATAJ_HEADERS });
  if (!res.ok) {
    return { ok: false, status: res.status, text: '', fromCache: false };
  }
  const text = await res.text();
  if (cache && text) {
    try {
      await cache.put(
        cacheKey,
        new Response(text, {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': `public, max-age=${ttlSeconds}`,
          },
        })
      );
    } catch {
      // ignore cache write errors
    }
  }
  return { ok: true, status: 200, text, fromCache: false };
}

async function fetchDatajEquipNameMap(forceRefresh = false) {
  const res = await fetchCachedText('https://dataj.cc/equip', EQUIP_CACHE_TTL, forceRefresh);
  if (!res.ok) return new Map();
  const rsc = extractNextRscText(res.text);
  const start = rsc.indexOf('[{"equipId":');
  const list = extractBalancedJson(rsc, start, '[', ']');
  const map = new Map();
  if (Array.isArray(list)) {
    for (const eq of list) {
      if (eq?.equipId != null && eq?.name) {
        map.set(String(eq.equipId), String(eq.name).trim());
      }
    }
  }
  return map;
}

function mapCompEquipsByHero(equips, equipMap) {
  const eqByCompHero = new Map();
  const eqByHeroId = new Map();
  for (const eq of equips || []) {
    const name = equipMap.get(String(eq?.equipId));
    if (!name) continue;
    if (eq?.compHeroId != null) {
      const k = String(eq.compHeroId);
      const arr = eqByCompHero.get(k) || [];
      arr.push(name);
      eqByCompHero.set(k, arr);
    }
    if (eq?.heroId != null) {
      const k = String(eq.heroId);
      const arr = eqByHeroId.get(k) || [];
      arr.push(name);
      eqByHeroId.set(k, arr);
    }
  }
  return { eqByCompHero, eqByHeroId };
}

function parseDatajPosition(posStr) {
  const parts = String(posStr || '')
    .trim()
    .split(',')
    .map((x) => Number(x.trim()));
  if (parts.length !== 2) return undefined;
  const [row, col] = parts;
  // dataj.cc uses 1-based row (1=frontline..4=backline) and col (1=left..7=right)
  if (!Number.isInteger(row) || !Number.isInteger(col)) return undefined;
  if (row < 1 || row > 4 || col < 1 || col > 7) return undefined;
  return (row - 1) * 7 + (col - 1);
}

function normalizeDatajHeroName(rawName, heroId) {
  const name = String(rawName || '').trim();
  const idStr = String(heroId || '').trim();
  if (name === '阿卡丽') {
    if (idStr === '5551') return '阿卡丽 (真实伤害)';
    if (idStr === '5550') return '阿卡丽 (K/DA)';
  }
  return name;
}

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestGet({ request, env }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }

  const url = new URL(request.url);
  const compId = (url.searchParams.get('compId') || '').trim().replace(/[^0-9]/g, '');
  const forceRefresh = url.searchParams.get('force') === '1';

  try {
    if (!compId) {
      const [compRes, equipMap] = await Promise.all([
        fetchCachedText('https://dataj.cc/comp', COMP_CACHE_TTL, forceRefresh),
        fetchDatajEquipNameMap(false),
      ]);
      if (!compRes.ok) {
        return jsonResponse({ ok: false, error: `拉取 dataj.cc 失败 (HTTP ${compRes.status})` }, 502);
      }
      const rsc = extractNextRscText(compRes.text);
      const markerIdx = rsc.indexOf('"compId":');
      const start = markerIdx >= 0 ? rsc.lastIndexOf('[', markerIdx) : -1;
      const rawComps = extractBalancedJson(rsc, start, '[', ']');
      if (!Array.isArray(rawComps)) {
        return jsonResponse({ ok: false, error: '解析 dataj.cc 阵容列表失败' }, 502);
      }
      const comps = rawComps
        .filter((c) => c && c.compId && c.name)
        .map((c) => {
          const { eqByCompHero, eqByHeroId } = mapCompEquipsByHero(c.equips, equipMap);
          return {
            compId: String(c.compId),
            name: String(c.name).trim(),
            tier: String(c.tier || '').toUpperCase() || 'A',
            avgRank: Number.isFinite(Number(c.avgPlacement)) ? Number(c.avgPlacement) : null,
            top4Rate: Number.isFinite(Number(c.top4Rate))
              ? Number((Number(c.top4Rate) / 100).toFixed(4))
              : null,
            top1Rate: Number.isFinite(Number(c.topRate))
              ? Number((Number(c.topRate) / 100).toFixed(4))
              : null,
            sampleCount: Number(c.sampleCount) || 0,
            traits: Array.isArray(c.traits)
              ? c.traits.map((t) => String(t?.name || '').trim()).filter(Boolean)
              : [],
            heroes: Array.isArray(c.heroes)
              ? c.heroes
                  .map((h) => {
                    const equipNames = (
                      eqByCompHero.get(String(h.id)) ||
                      eqByHeroId.get(String(h.heroId)) ||
                      []
                    ).slice(0, 3);
                    return {
                      name: normalizeDatajHeroName(h.heroName, h.heroId),
                      ...(h.heroId != null ? { heroId: String(h.heroId) } : {}),
                      isCarry: Boolean(h.isCarry || h.isSubCarry),
                      isThreeStar: Number(h.heroStarNum) === 3,
                      ...(equipNames.length ? { equipNames } : {}),
                    };
                  })
                  .filter((h) => h.name && !/偶像|乐器|假人/.test(h.name))
              : [],
          };
        });
      return jsonResponse({ ok: true, fromCache: compRes.fromCache, comps });
    }

    // Fetch specific comp detail + cached equip ID-to-name map in parallel
    const [detailRes, equipMap] = await Promise.all([
      fetchCachedText(`https://dataj.cc/comp/${compId}`, COMP_CACHE_TTL, forceRefresh),
      fetchDatajEquipNameMap(false),
    ]);
    if (!detailRes.ok) {
      return jsonResponse(
        { ok: false, error: `拉取 dataj.cc 详情失败 (HTTP ${detailRes.status})` },
        502
      );
    }
    const rsc = extractNextRscText(detailRes.text);
    const idx = rsc.indexOf('"initialComp":');
    const start = idx >= 0 ? rsc.indexOf('{', idx) : -1;
    const comp = extractBalancedJson(rsc, start, '{', '}');
    if (!comp || !Array.isArray(comp.heroes)) {
      return jsonResponse({ ok: false, error: '解析 dataj.cc 阵容详情失败' }, 502);
    }

    const { eqByCompHero, eqByHeroId } = mapCompEquipsByHero(comp.equips, equipMap);

    const units = comp.heroes
      .filter((h) => h && h.heroName)
      .map((h) => {
        const pos = parseDatajPosition(h.position);
        const equipNames = (
          eqByCompHero.get(String(h.id)) ||
          eqByHeroId.get(String(h.heroId)) ||
          []
        ).slice(0, 3);
        return {
          name: normalizeDatajHeroName(h.heroName, h.heroId),
          ...(h.heroId != null ? { heroId: String(h.heroId) } : {}),
          isCarry: Boolean(h.isCarry || h.isSubCarry),
          isThreeStar: Number(h.heroStarNum) === 3,
          ...(pos != null ? { pos } : {}),
          ...(equipNames.length ? { equipNames } : {}),
        };
      });

    return jsonResponse({
      ok: true,
      fromCache: detailRes.fromCache,
      comp: {
        compId: String(comp.compId || compId),
        name: String(comp.name || '').trim(),
        tier: ['S+', 'S', 'A', 'B', 'C', 'D'].includes(String(comp.tier || '').toUpperCase())
          ? String(comp.tier).toUpperCase()
          : 'A',
        jccCode: String(comp.gameCode || '').trim(),
        notes: String(comp.desc || '').trim(),
        avgRank: Number.isFinite(Number(comp.avgPlacement)) ? Number(comp.avgPlacement) : null,
        top4Rate: Number.isFinite(Number(comp.top4Rate))
          ? Number((Number(comp.top4Rate) / 100).toFixed(4))
          : null,
        top1Rate: Number.isFinite(Number(comp.topRate))
          ? Number((Number(comp.topRate) / 100).toFixed(4))
          : null,
        sampleCount: Number(comp.sampleCount) || 0,
        units,
      },
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : '拉取 dataj.cc 失败' },
      500
    );
  }
}
