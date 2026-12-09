const TIER_ORDER = { 'S+': 0, S: 1, A: 2, B: 3, C: 4 };
const VALID_CATS = new Set(['common', 'aoen', 'guangming', 'emblem']);

const DATAJ_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9',
};

function roundNum(v, digits = 2) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export function normalizeHeroName(raw, unitByName) {
  const clean = String(raw || '').trim();
  if (!clean) return null;
  if (unitByName.has(clean)) return clean;
  const aliasMap = {
    努努: '努努和威朗普',
    烈娜塔: '烈娜塔·戈拉斯克',
    塔莉娅: '塔莉垭',
    '阿卡丽(K/DA)': '阿卡丽 (K/DA)',
    '阿卡丽(真实伤害)': '阿卡丽 (真实伤害)',
    阿卡丽: '阿卡丽 (K/DA)',
  };
  if (aliasMap[clean] && unitByName.has(aliasMap[clean])) {
    return aliasMap[clean];
  }
  const compact = clean.replace(/\s+/g, '');
  for (const name of unitByName.keys()) {
    if (name.replace(/\s+/g, '') === compact) return name;
  }
  return null;
}

export function buildEquipLookups(s19Data) {
  const byId = new Map();
  const byName = new Map();
  const byTftKey = new Map();
  for (const eq of s19Data.equips || []) {
    byId.set(eq.id, eq);
    if (eq.name) byName.set(eq.name.trim(), eq);
    if (eq.tftName) byName.set(eq.tftName.trim(), eq);
    if (eq.name === '棱彩版冕卫') byName.set('光明版冕卫', eq);
    if (eq.tftKey) byTftKey.set(String(eq.tftKey), eq);
  }
  return { byId, byName, byTftKey };
}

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

function extractJsonArrayAfter(text, marker) {
  const idx = text.indexOf(marker);
  if (idx < 0) return null;
  const start = text.indexOf('[', idx);
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
    } else if (ch === '[') {
      depth++;
    } else if (ch === ']') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

async function fetchTextWithRetry(url, timeoutMs = 12000, retries = 1) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { headers: DATAJ_HEADERS, signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error(`Failed to fetch ${url}`);
}

export function ratingScoreToTier(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return 'B';
  if (n >= 9) return 'S+';
  if (n >= 7) return 'S';
  if (n >= 4.5) return 'A';
  if (n >= 2) return 'B';
  return 'C';
}

/**
 * Parse jcc.datatft.com `/team/list` (with `includeMainHeroSuitEquips: true`)
 * into per-hero map: Map<unitName, Map<equipId, rawEntry>>
 */
export function parseDatatftSuitEquips(apiTeamList, s19Data, chessIdMap, equipIdMap, equipKeyToIdMap) {
  const unitByName = new Map((s19Data.units || []).map((u) => [u.name, u]));
  const { byId, byTftKey } = buildEquipLookups(s19Data);
  const result = new Map();

  for (const team of apiTeamList || []) {
    for (const mh of team?.mainHeroSuitEquips || []) {
      const rawHid = String(mh?.heroId || '');
      const unitName =
        (chessIdMap && chessIdMap.get(rawHid)) || normalizeHeroName(mh?.heroName, unitByName);
      if (!unitName || !unitByName.has(unitName)) continue;

      let heroMap = result.get(unitName);
      if (!heroMap) {
        heroMap = new Map();
        result.set(unitName, heroMap);
      }

      for (const eq of mh?.equips || []) {
        const key = String(eq?.key || '').trim();
        const mappedId =
          (equipKeyToIdMap && equipKeyToIdMap.get(key)) ??
          (equipIdMap && equipIdMap.get(key)) ??
          byTftKey.get(key)?.id ??
          (Number.isFinite(Number(key)) ? Number(key) : null);
        const eqMeta = mappedId != null ? byId.get(mappedId) : null;
        if (!eqMeta || !VALID_CATS.has(eqMeta.category)) continue;

        const required = eq?.required === true;
        const delta = roundNum(eq?.delta, 2);
        const avgRank = roundNum(eq?.place, 2);
        const sampleCount = Number(eq?.count) || 0;
        const ratingScore = Number(eq?.ratingScore);
        if (!Number.isFinite(ratingScore)) continue;
        const tier = ratingScoreToTier(ratingScore);

        // Mirror jcc.datatft.com EquipSuitOverviewView quality filter
        if (!required && (delta == null || delta >= 0)) continue;
        if (!required && tier === 'C') continue;

        const prev = heroMap.get(eqMeta.id);
        if (
          !prev ||
          (required && !prev.required) ||
          ratingScore > prev.ratingScore ||
          (ratingScore === prev.ratingScore && (delta ?? 9) < (prev.delta ?? 9))
        ) {
          heroMap.set(eqMeta.id, {
            equipId: eqMeta.id,
            category: eqMeta.category,
            tier,
            required: required || Boolean(prev?.required),
            delta,
            avgRank,
            playRate: null,
            sampleCount: Math.max(sampleCount, prev?.sampleCount || 0),
            ratingScore,
            source: 'datatft',
          });
        }
      }
    }
  }
  return result;
}

/**
 * Fetch real high-elo item stats for all 94 S19 units from dataj.cc/hero + dataj.cc/hero/:id.
 */
export async function fetchDatajUnitEquips(s19Data, options = {}) {
  const concurrency = options.concurrency || 8;
  const unitByName = new Map((s19Data.units || []).map((u) => [u.name, u]));
  const { byName } = buildEquipLookups(s19Data);

  const heroHtml = await fetchTextWithRetry('https://dataj.cc/hero', 15000, 1);
  const heroRsc = extractNextRscText(heroHtml);
  const rawHeroes = extractJsonArrayAfter(heroRsc, '[{"heroId":');
  if (!Array.isArray(rawHeroes) || rawHeroes.length < 30) {
    throw new Error('Failed to extract hero list from dataj.cc/hero');
  }

  // Deduplicate hero variants: prefer standard (heroType === 0) unless alt variant dominates sample count (>10x when std <100)
  const heroByName = new Map();
  for (const h of rawHeroes) {
    const canonical = normalizeHeroName(h?.name, unitByName);
    if (!canonical || !h?.heroId) continue;
    const prev = heroByName.get(canonical);
    const isStd = h.heroType === 0;
    const prevStd = prev ? prev.heroType === 0 : false;
    const curSamples = Number(h.sampleCount) || 0;
    const prevSamples = Number(prev?.sampleCount) || 0;

    let take = false;
    if (!prev) take = true;
    else if (isStd && !prevStd) {
      take = curSamples >= 100 || curSamples * 10 >= prevSamples;
    } else if (!isStd && prevStd) {
      take = prevSamples < 100 && curSamples > prevSamples * 10;
    } else {
      take = curSamples > prevSamples;
    }

    if (take) {
      heroByName.set(canonical, { ...h, canonicalName: canonical });
    }
  }

  const queue = Array.from(heroByName.values());
  const datajMap = new Map();
  let fetchedCount = 0;

  async function worker() {
    while (queue.length > 0) {
      const hero = queue.shift();
      if (!hero) break;
      try {
        const html = await fetchTextWithRetry(`https://dataj.cc/hero/${hero.heroId}`, 12000, 1);
        const rsc = extractNextRscText(html);
        const rawDetails = extractJsonArrayAfter(rsc, '"initialEquipDetails":') || [];
        const rawCombos = extractJsonArrayAfter(rsc, '"initialThreeEquipCombos":') || [];

        const items = [];
        for (const row of rawDetails) {
          const eq = byName.get(String(row?.name || '').trim());
          if (!eq || !VALID_CATS.has(eq.category)) continue;
          items.push({
            equipId: eq.id,
            category: eq.category,
            rawTier: row?.tier ? String(row.tier).toUpperCase() : null,
            playRate: roundNum(row?.playRate, 1),
            avgRank: roundNum(row?.avgPlacement, 2),
            delta: roundNum(row?.placementDelta, 2),
            sampleCount: Number(row?.sampleCount) || 0,
          });
        }

        const combos = [];
        for (const c of rawCombos) {
          const n = Number(c?.sampleCount) || 0;
          if (n < 15) continue;
          const eqIds = (c?.equips || [])
            .map((e) => byName.get(String(e?.name || '').trim())?.id)
            .filter((id) => Number.isFinite(id));
          if (eqIds.length === 3) {
            combos.push({
              equipIds: eqIds,
              avgRank: roundNum(c?.avgPlacement, 2),
              top4Rate: roundNum(Number(c?.top4Rate) / 100, 3),
              sampleCount: n,
            });
          }
        }
        combos.sort((a, b) => (a.avgRank ?? 9) - (b.avgRank ?? 9));

        datajMap.set(hero.canonicalName, {
          heroSamples: Number(hero.sampleCount) || 0,
          items,
          combos: combos.slice(0, 2),
        });
        fetchedCount++;
      } catch {
        // tolerate individual hero timeout
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length || 1) }, () => worker()));
  return { datajMap, fetchedCount, totalHeroes: heroByName.size };
}

function classifyDatajTier(row, category) {
  const delta = row.delta;
  const n = row.sampleCount || 0;
  const raw = row.rawTier;

  if (category === 'aoen' || category === 'guangming' || category === 'emblem') {
    if (delta != null && delta <= -0.85 && n >= 25) return 'S+';
    if (raw === 'S' || (delta != null && delta <= -0.5 && n >= 12)) return 'S';
    if (raw === 'A' || (delta != null && delta <= -0.22 && n >= 8)) return 'A';
    if (raw === 'B' || (delta != null && delta < 0)) return 'B';
    return 'C';
  }

  // common item
  if (raw === 'S' && delta != null && delta <= -0.55 && n >= 80) return 'S+';
  if (raw === 'S') return 'S';
  if (raw === 'A') return 'A';
  if (raw === 'B') return 'B';
  return 'C';
}

function bestTier(t1, t2) {
  if (!t1) return t2 || 'B';
  if (!t2) return t1;
  return (TIER_ORDER[t1] ?? 4) <= (TIER_ORDER[t2] ?? 4) ? t1 : t2;
}

/**
 * Merge jcc.datatft.com suitEquips + dataj.cc high-elo stats into clean per-unit profiles.
 */
export function mergeUnitEquipProfiles(s19Data, datatftMap = new Map(), datajMap = new Map()) {
  const { byId } = buildEquipLookups(s19Data);
  const profiles = {};

  for (const unit of s19Data.units || []) {
    const dtHero = datatftMap.get(unit.name) || new Map();
    const djHero = datajMap.get(unit.name) || null;
    const djByEquip = new Map();
    for (const item of djHero?.items || []) {
      if (!djByEquip.has(item.equipId)) djByEquip.set(item.equipId, item);
    }

    const commonMap = new Map();
    const artifactMap = new Map();
    const radiantMap = new Map();
    const emblemMap = new Map();

    const targetMapFor = (cat) => {
      if (cat === 'common') return commonMap;
      if (cat === 'aoen') return artifactMap;
      if (cat === 'guangming') return radiantMap;
      if (cat === 'emblem') return emblemMap;
      return null;
    };

    // 1. Seed from jcc.datatft.com perfect equips (authoritative required + rating)
    for (const [eqId, dt] of dtHero.entries()) {
      const target = targetMapFor(dt.category);
      if (!target) continue;
      const dj = djByEquip.get(eqId);
      target.set(eqId, {
        equipId: eqId,
        category: dt.category,
        tier: dt.tier,
        ...(dt.required ? { required: true } : {}),
        delta: dt.delta ?? dj?.delta ?? null,
        avgRank: dt.avgRank ?? dj?.avgRank ?? null,
        playRate: dj?.playRate ?? null,
        sampleCount: Math.max(dt.sampleCount || 0, dj?.sampleCount || 0),
        source: dj ? 'both' : 'datatft',
      });
    }

    // 2. Enrich / fill from dataj.cc high-elo stats (covers all 94 units)
    if (djHero) {
      const commonRows = djHero.items.filter((x) => x.category === 'common');
      const highSampleUnit = (djHero.heroSamples || 0) >= 300;

      for (const row of commonRows) {
        const eqMeta = byId.get(row.equipId);
        const isThiefGloves = eqMeta?.name === '秘法手套' || eqMeta?.name === '窃贼手套';
        const inferredRequired =
          !isThiefGloves &&
          (((row.playRate ?? 0) >= 15 && row.sampleCount >= 100 && (row.delta == null || row.delta <= 0.2)) ||
            ((row.playRate ?? 0) >= 24 && row.sampleCount >= 60));

        const existing = commonMap.get(row.equipId);
        if (existing) {
          if (inferredRequired && !existing.required) {
            existing.required = true;
          }
          continue;
        }
        const minN = highSampleUnit ? 15 : 5;
        if (row.sampleCount < minN) continue;
        // Skip clearly bad items unless very high pickrate core
        if (row.rawTier === 'D' && (row.playRate ?? 0) < 12) continue;
        if (row.delta != null && row.delta > 0.45 && (row.playRate ?? 0) < 15) continue;

        const tier = classifyDatajTier(row, 'common');

        commonMap.set(row.equipId, {
          equipId: row.equipId,
          category: 'common',
          tier,
          ...(inferredRequired ? { required: true } : {}),
          delta: row.delta,
          avgRank: row.avgRank,
          playRate: row.playRate,
          sampleCount: row.sampleCount,
          source: 'dataj',
        });
      }

      // Artifacts (aoen): strictly positive-value high-elo recommendations
      for (const row of djHero.items.filter((x) => x.category === 'aoen')) {
        const existing = artifactMap.get(row.equipId);
        const good =
          (row.sampleCount >= 10 && row.delta != null && row.delta <= -0.05 && row.rawTier !== 'D') ||
          (row.sampleCount >= 6 && row.delta != null && row.delta <= -0.35 && row.rawTier !== 'D');
        if (!good) continue;
        const djTier = classifyDatajTier(row, 'aoen');
        if (existing) {
          existing.tier = bestTier(existing.tier, djTier);
          existing.source = 'both';
        } else {
          artifactMap.set(row.equipId, {
            equipId: row.equipId,
            category: 'aoen',
            tier: djTier,
            delta: row.delta,
            avgRank: row.avgRank,
            playRate: row.playRate,
            sampleCount: row.sampleCount,
            source: 'dataj',
          });
        }
      }

      // Radiants (guangming): strictly positive-value high-elo recommendations
      for (const row of djHero.items.filter((x) => x.category === 'guangming')) {
        const existing = radiantMap.get(row.equipId);
        const good =
          (row.sampleCount >= 8 && row.delta != null && row.delta <= -0.05 && row.rawTier !== 'D') ||
          (row.sampleCount >= 5 && row.delta != null && row.delta <= -0.35 && row.rawTier !== 'D');
        if (!good) continue;
        const djTier = classifyDatajTier(row, 'guangming');
        if (existing) {
          existing.tier = bestTier(existing.tier, djTier);
          existing.source = 'both';
        } else {
          radiantMap.set(row.equipId, {
            equipId: row.equipId,
            category: 'guangming',
            tier: djTier,
            delta: row.delta,
            avgRank: row.avgRank,
            playRate: row.playRate,
            sampleCount: row.sampleCount,
            source: 'dataj',
          });
        }
      }

      // Emblems (emblem): strictly positive-value emblems
      for (const row of djHero.items.filter((x) => x.category === 'emblem')) {
        const existing = emblemMap.get(row.equipId);
        const good =
          (row.sampleCount >= 12 && row.delta != null && row.delta <= -0.15 && row.rawTier !== 'D') ||
          (row.sampleCount >= 8 && row.delta != null && row.delta <= -0.5 && row.rawTier !== 'D');
        if (!good) continue;
        const djTier = classifyDatajTier(row, 'emblem');
        if (existing) {
          existing.tier = bestTier(existing.tier, djTier);
          existing.source = 'both';
        } else {
          emblemMap.set(row.equipId, {
            equipId: row.equipId,
            category: 'emblem',
            tier: djTier,
            delta: row.delta,
            avgRank: row.avgRank,
            playRate: row.playRate,
            sampleCount: row.sampleCount,
            source: 'dataj',
          });
        }
      }
    }

    // 3. Fallback baseline recEquips only if a unit has < 3 common items
    if (commonMap.size < 3 && Array.isArray(unit.recEquips)) {
      for (const eqId of unit.recEquips) {
        if (commonMap.has(eqId)) continue;
        const eq = byId.get(eqId);
        if (!eq || eq.category !== 'common') continue;
        commonMap.set(eqId, {
          equipId: eqId,
          category: 'common',
          tier: 'B',
          delta: null,
          avgRank: null,
          playRate: null,
          sampleCount: 0,
        });
      }
    }

    // 4. Sort and cap each category cleanly
    const common = Array.from(commonMap.values()).sort((a, b) => {
      if (Boolean(b.required) !== Boolean(a.required)) return b.required ? 1 : -1;
      const prDiff = (b.playRate ?? -1) - (a.playRate ?? -1);
      if (a.required && b.required && prDiff !== 0) return prDiff;
      const tDiff = (TIER_ORDER[a.tier] ?? 4) - (TIER_ORDER[b.tier] ?? 4);
      if (tDiff !== 0) return tDiff;
      if ((a.delta ?? 9) !== (b.delta ?? 9)) return (a.delta ?? 9) - (b.delta ?? 9);
      return prDiff || (b.sampleCount || 0) - (a.sampleCount || 0);
    });

    // Cap required badge to at most 3 items so it remains genuinely meaningful
    let reqSeen = 0;
    for (const item of common) {
      if (item.required) {
        reqSeen++;
        if (reqSeen > 3) delete item.required;
      }
    }

    const sortSpecial = (a, b) => {
      const tDiff = (TIER_ORDER[a.tier] ?? 4) - (TIER_ORDER[b.tier] ?? 4);
      if (tDiff !== 0) return tDiff;
      if ((a.delta ?? 9) !== (b.delta ?? 9)) return (a.delta ?? 9) - (b.delta ?? 9);
      return (b.sampleCount || 0) - (a.sampleCount || 0);
    };

    const artifacts = Array.from(artifactMap.values()).sort(sortSpecial).slice(0, 5);
    const radiants = Array.from(radiantMap.values()).sort(sortSpecial).slice(0, 5);
    const emblems = Array.from(emblemMap.values()).sort(sortSpecial).slice(0, 4);
    const combos = djHero?.combos?.length ? djHero.combos.slice(0, 2) : undefined;

    profiles[unit.name] = {
      common: common.slice(0, 6),
      artifacts,
      radiants,
      emblems,
      ...(combos ? { combos } : {}),
    };
  }

  return profiles;
}
