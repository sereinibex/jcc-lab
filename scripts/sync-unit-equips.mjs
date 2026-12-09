const TIER_ORDER = { 'S+': 0, S: 1, A: 2, B: 3, C: 4 };
const VALID_CATS = new Set(['common', 'aoen', 'guangming', 'emblem']);
// Mirror jcc.datatft.com EquipSuitOverviewView blacklist: never recommend Tactician's Crown/Pan/Cape
export const EXCLUDED_EQUIP_IDS = new Set([608, 31002, 31003]);
const ALLOWED_TIERS = new Set(['S+', 'S', 'A']);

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

export function ratingScoreToTier(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return 'C';
  if (n >= 9) return 'S+';
  if (n >= 7) return 'S';
  if (n >= 4.5) return 'A';
  if (n >= 2) return 'B';
  return 'C';
}

/**
 * Parse pure jcc.datatft.com `/team/list` (`includeMainHeroSuitEquips: true`)
 * using the exact rating & exclusion rules of jcc.datatft.com/comps/equip-suit:
 * - Blacklist Tactician's Crown/Pan/Cape (608, 31002, 31003)
 * - Keep only `required` OR (`delta < 0` and tier in `S+ / S / A`)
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
        if (EXCLUDED_EQUIP_IDS.has(eqMeta.id)) continue;

        const isThiefGloves = eqMeta.name === '秘法手套' || eqMeta.name === '窃贼手套';
        const required = !isThiefGloves && eq?.required === true;
        const delta = roundNum(eq?.delta, 2);
        const avgRank = roundNum(eq?.place, 2);
        const sampleCount = Number(eq?.count) || 0;
        const ratingScore = Number(eq?.ratingScore);
        if (!Number.isFinite(ratingScore)) continue;
        const tier = ratingScoreToTier(ratingScore);

        if (!required && (delta == null || delta >= 0)) continue;
        if (!required && !ALLOWED_TIERS.has(tier)) continue;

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
 * Build pure jcc.datatft.com per-unit equip profiles (only units with real
 * jcc.datatft.com/comps/equip-suit S+/S/A big-data entries).
 */
export function buildDatatftUnitEquipProfiles(s19Data, datatftMap = new Map()) {
  const { byId } = buildEquipLookups(s19Data);
  const profiles = {};

  const sortRecs = (a, b) => {
    if (Boolean(b.required) !== Boolean(a.required)) return b.required ? 1 : -1;
    const tDiff = (TIER_ORDER[a.tier] ?? 4) - (TIER_ORDER[b.tier] ?? 4);
    if (tDiff !== 0) return tDiff;
    if ((a.delta ?? 9) !== (b.delta ?? 9)) return (a.delta ?? 9) - (b.delta ?? 9);
    return (b.sampleCount || 0) - (a.sampleCount || 0);
  };

  for (const unit of s19Data.units || []) {
    const dtHero = datatftMap.get(unit.name);
    if (!dtHero || dtHero.size === 0) continue;

    const common = [];
    const artifacts = [];
    const radiants = [];
    const emblems = [];

    for (const dt of dtHero.values()) {
      if (EXCLUDED_EQUIP_IDS.has(dt.equipId)) continue;
      if (!dt.required && !ALLOWED_TIERS.has(dt.tier)) continue;
      const entry = {
        equipId: dt.equipId,
        category: dt.category,
        tier: dt.tier,
        ...(dt.required ? { required: true } : {}),
        delta: dt.delta ?? null,
        avgRank: dt.avgRank ?? null,
        sampleCount: dt.sampleCount || 0,
        source: 'datatft',
      };
      if (dt.category === 'common') common.push(entry);
      else if (dt.category === 'aoen') artifacts.push(entry);
      else if (dt.category === 'guangming') radiants.push(entry);
      else if (dt.category === 'emblem') emblems.push(entry);
    }

    // If jcc.datatft.com didn't explicitly flag `required`, highlight top S+/S core
    // buildable items with dominant sample share (excluding Thief's Gloves)
    if (common.length > 0 && !common.some((x) => x.required)) {
      const maxCount = Math.max(...common.map((x) => x.sampleCount || 0), 0);
      if (maxCount >= 100) {
        const candidates = common
          .filter((x) => {
            const eq = byId.get(x.equipId);
            const isTG = eq?.name === '秘法手套' || eq?.name === '窃贼手套';
            return !isTG && (x.tier === 'S+' || x.tier === 'S') && (x.sampleCount || 0) >= maxCount * 0.45;
          })
          .sort((a, b) => (b.sampleCount || 0) - (a.sampleCount || 0))
          .slice(0, 2);
        for (const c of candidates) c.required = true;
      }
    }

    common.sort(sortRecs);
    artifacts.sort(sortRecs);
    radiants.sort(sortRecs);
    emblems.sort(sortRecs);

    if (common.length || artifacts.length || radiants.length || emblems.length) {
      profiles[unit.name] = {
        common: common.slice(0, 6),
        artifacts: artifacts.slice(0, 5),
        radiants: radiants.slice(0, 5),
        emblems: emblems.slice(0, 4),
      };
    }
  }

  return profiles;
}
