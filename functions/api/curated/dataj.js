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

async function fetchDatajEquipNameMap() {
  const res = await fetch('https://dataj.cc/equip', { headers: DATAJ_HEADERS });
  if (!res.ok) return new Map();
  const html = await res.text();
  const rsc = extractNextRscText(html);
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

  try {
    if (!compId) {
      const res = await fetch('https://dataj.cc/comp', { headers: DATAJ_HEADERS });
      if (!res.ok) {
        return jsonResponse({ ok: false, error: `拉取 dataj.cc 失败 (HTTP ${res.status})` }, 502);
      }
      const html = await res.text();
      const rsc = extractNextRscText(html);
      const markerIdx = rsc.indexOf('"compId":');
      const start = markerIdx >= 0 ? rsc.lastIndexOf('[', markerIdx) : -1;
      const rawComps = extractBalancedJson(rsc, start, '[', ']');
      if (!Array.isArray(rawComps)) {
        return jsonResponse({ ok: false, error: '解析 dataj.cc 阵容列表失败' }, 502);
      }
      const comps = rawComps
        .filter((c) => c && c.compId && c.name)
        .map((c) => ({
          compId: String(c.compId),
          name: String(c.name).trim(),
          tier: String(c.tier || '').toUpperCase() || 'A',
          avgRank: Number.isFinite(Number(c.avgPlacement)) ? Number(c.avgPlacement) : null,
          top4Rate: Number.isFinite(Number(c.top4Rate)) ? Number((Number(c.top4Rate) / 100).toFixed(4)) : null,
          top1Rate: Number.isFinite(Number(c.topRate)) ? Number((Number(c.topRate) / 100).toFixed(4)) : null,
          sampleCount: Number(c.sampleCount) || 0,
          heroes: Array.isArray(c.heroes)
            ? c.heroes
                .map((h) => ({
                  name: normalizeDatajHeroName(h.heroName, h.heroId),
                  isCarry: Boolean(h.isCarry),
                  isThreeStar: Number(h.heroStarNum) === 3,
                }))
                .filter((h) => h.name && !/偶像|乐器|假人/.test(h.name))
            : [],
        }));
      return jsonResponse({ ok: true, comps });
    }

    // Fetch specific comp detail + equip ID-to-name map in parallel
    const [detailRes, equipMap] = await Promise.all([
      fetch(`https://dataj.cc/comp/${compId}`, { headers: DATAJ_HEADERS }),
      fetchDatajEquipNameMap(),
    ]);
    if (!detailRes.ok) {
      return jsonResponse(
        { ok: false, error: `拉取 dataj.cc 详情失败 (HTTP ${detailRes.status})` },
        502
      );
    }
    const html = await detailRes.text();
    const rsc = extractNextRscText(html);
    const idx = rsc.indexOf('"initialComp":');
    const start = idx >= 0 ? rsc.indexOf('{', idx) : -1;
    const comp = extractBalancedJson(rsc, start, '{', '}');
    if (!comp || !Array.isArray(comp.heroes)) {
      return jsonResponse({ ok: false, error: '解析 dataj.cc 阵容详情失败' }, 502);
    }

    const eqByCompHero = new Map();
    const eqByHeroId = new Map();
    for (const eq of comp.equips || []) {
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
