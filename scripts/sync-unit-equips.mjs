const TIER_ORDER = { 'S+': 0, S: 1, A: 2, B: 3, C: 4 };
const VALID_CATS = new Set(['common', 'aoen', 'guangming', 'emblem']);
// Exclude Thief's Gloves (607), Radiant Thief's Gloves (1607), and Tactician's Crown/Pan/Cape (608, 31002, 31003)
export const EXCLUDED_EQUIP_IDS = new Set([607, 1607, 608, 31002, 31003]);
const ALLOWED_TIERS = new Set(['S+', 'S', 'A']);
const COMP_TIER_WEIGHT = { S: 5, A: 3.5, B: 2, C: 1, D: 0.8 };
const HERO_AUG_COMP_RE = /强化|专属|爆梗|狂斧/;

const AP_ONLY_EQUIPS = new Set([
  '大天使之杖',
  '班克斯的魔法帽',
  '虚空之杖',
  '莫雷洛秘典',
  '纳什之牙',
  '珠光护手',
]);
const AD_ONLY_EQUIPS = new Set(['无尽之刃', '锐利之刃', '最后的轻语', '海妖之怒']);
// Fallback overrides for units whose official h5 recEquip table is role-mismatched
// (e.g. Baron Nashor is ADFighter but official recEquip lists 珠光护手/朔极之矛/强袭者的链枷)
const UNIT_REC_EQUIP_FALLBACKS = {
  纳什男爵: [529, 618, 613], // 汲取剑、斯特拉克的挑战护手、泰坦的坚决
};

function isRoleMismatchEquip(unitMeta, eqMeta) {
  if (!unitMeta?.role || !eqMeta?.name) return false;
  if (unitMeta.role.includes('魔法') && AD_ONLY_EQUIPS.has(eqMeta.name)) return true;
  if (unitMeta.role.includes('物理') && !unitMeta.role.includes('混') && AP_ONLY_EQUIPS.has(eqMeta.name)) {
    return true;
  }
  return false;
}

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
 * into per-hero map of `S+/S/A` & `required` items, excluding Thief's Gloves and Crowns.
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

        const required = eq?.required === true;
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
 * Build pure jcc.datatft.com per-unit equip profiles:
 * 1. Anchor each unit's core 3 BIS items directly from jcc.datatft.com/comps carry/tank builds
 *    (falling back to official jcc.datatft.com recEquips), so baseline must-build items like
 *    Ziggs's 羊刀 + 法爆 + 青龙刀 are NEVER dropped due to neutral delta.
 * 2. Append strong S+/S/A flex alternatives, Ornn Artifacts, Radiant items, and Emblems
 *    from jcc.datatft.com/comps/equip-suit.
 */
export function buildDatatftUnitEquipProfiles(s19Data, datatftMap = new Map(), comps = []) {
  const { byId } = buildEquipLookups(s19Data);

  // Aggregate core common items ONLY from curated jcc.datatft.com strategies (strategy.finalUnits)
  // — never from un-curated raw sample matches that can hold random leftover off-role items.
  // Also skip hero-augment-specific carry overrides on standard units (e.g. 莉莉娅强化, 安妮专属强化).
  const compEquipScores = new Map();
  for (const c of comps || []) {
    const curatedUnits = c.strategy?.finalUnits;
    if (!Array.isArray(curatedUnits) || !curatedUnits.length) continue;
    const isHeroAug = HERO_AUG_COMP_RE.test(String(c.name || ''));
    const tw = COMP_TIER_WEIGHT[String(c.tier || '').toUpperCase()] || 1;
    for (const u of curatedUnits) {
      if (!Array.isArray(u.equipIds) || !u.equipIds.length) continue;
      if (isHeroAug && u.isCarry && String(c.name || '').includes(u.name.replace(/\s*\(.*\)/, ''))) {
        continue;
      }
      let m = compEquipScores.get(u.name);
      if (!m) {
        m = new Map();
        compEquipScores.set(u.name, m);
      }
      const w = u.isCarry ? tw * 2 : tw;
      for (const eid of u.equipIds) {
        const eq = byId.get(eid);
        if (!eq || eq.category !== 'common' || EXCLUDED_EQUIP_IDS.has(eid)) continue;
        m.set(eid, (m.get(eid) || 0) + w);
      }
    }
    // Also give a mild secondary weight to matching carry items on curated strategy-backed comps
    // (e.g. 高能流行萨勒芬妮 吉格斯 朔极之矛) only when the unit already appears in curatedUnits
    const curatedNames = new Set(curatedUnits.map((x) => x.name));
    for (const u of c.units || []) {
      if (!curatedNames.has(u.name) || !u.isCarry || !Array.isArray(u.equipIds) || !u.equipIds.length) {
        continue;
      }
      if (isHeroAug && String(c.name || '').includes(u.name.replace(/\s*\(.*\)/, ''))) continue;
      const unitMeta = (s19Data.units || []).find((x) => x.name === u.name);
      let m = compEquipScores.get(u.name);
      if (!m) {
        m = new Map();
        compEquipScores.set(u.name, m);
      }
      for (const eid of u.equipIds) {
        const eq = byId.get(eid);
        if (!eq || eq.category !== 'common' || EXCLUDED_EQUIP_IDS.has(eid)) continue;
        // Guard against off-role stray items
        if (unitMeta?.role?.includes('魔法') && ['无尽之刃', '锐利之刃', '最后的轻语', '海妖之怒'].includes(eq.name)) {
          continue;
        }
        if (
          unitMeta?.role?.includes('物理') &&
          !unitMeta?.role?.includes('混') &&
          ['大天使之杖', '班克斯的魔法帽', '虚空之杖', '莫雷洛秘典', '纳什之牙', '珠光护手'].includes(eq.name)
        ) {
          continue;
        }
        m.set(eid, (m.get(eid) || 0) + tw * 0.6);
      }
    }
  }

  const sortSpecial = (a, b) => {
    const tDiff = (TIER_ORDER[a.tier] ?? 4) - (TIER_ORDER[b.tier] ?? 4);
    if (tDiff !== 0) return tDiff;
    if ((a.delta ?? 9) !== (b.delta ?? 9)) return (a.delta ?? 9) - (b.delta ?? 9);
    return (b.sampleCount || 0) - (a.sampleCount || 0);
  };

  const profiles = {};

  for (const unit of s19Data.units || []) {
    const dtHero = datatftMap.get(unit.name) || new Map();
    const compScoreMap = compEquipScores.get(unit.name) || new Map();

    const suitCommon = new Map();
    const artifacts = [];
    const radiants = [];
    const emblems = [];

    for (const dt of dtHero.values()) {
      if (EXCLUDED_EQUIP_IDS.has(dt.equipId)) continue;
      if (!dt.required && !ALLOWED_TIERS.has(dt.tier)) continue;
      if (dt.category === 'common' && isRoleMismatchEquip(unit, byId.get(dt.equipId))) continue;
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
      if (dt.category === 'common') suitCommon.set(dt.equipId, entry);
      else if (dt.category === 'aoen') artifacts.push(entry);
      else if (dt.category === 'guangming') radiants.push(entry);
      else if (dt.category === 'emblem') emblems.push(entry);
    }

    // 1. Core 3 BIS items (jcc.datatft.com/comps real builds -> official recEquips)
    const compRankedIds = [...compScoreMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id);
    const coreIds = [];
    for (const id of compRankedIds) {
      if (coreIds.length < 3 && !coreIds.includes(id)) coreIds.push(id);
    }
    const fallbackRecIds = UNIT_REC_EQUIP_FALLBACKS[unit.name] || unit.recEquips || [];
    for (const id of fallbackRecIds) {
      const eq = byId.get(id);
      if (
        coreIds.length < 3 &&
        !coreIds.includes(id) &&
        eq &&
        eq.category === 'common' &&
        !EXCLUDED_EQUIP_IDS.has(id) &&
        !isRoleMismatchEquip(unit, eq)
      ) {
        coreIds.push(id);
      }
    }

    const common = [];
    const seenCommon = new Set();

    // Put explicit datatft `required` items or core 3 BIS items first
    for (const id of coreIds) {
      seenCommon.add(id);
      const dt = suitCommon.get(id);
      common.push({
        equipId: id,
        category: 'common',
        isCore: true,
        ...(dt?.required ? { required: true } : {}),
        ...(dt?.tier ? { tier: dt.tier } : {}),
        delta: dt?.delta ?? null,
        avgRank: dt?.avgRank ?? null,
        sampleCount: dt?.sampleCount || 0,
        source: 'datatft',
      });
    }

    // Append secondary curated comp items (e.g. 4th meta build option like 吉格斯 朔极之矛, 梅尔 蓝霸符)
    for (const id of compRankedIds.slice(3, 5)) {
      if (common.length >= 4 || seenCommon.has(id)) continue;
      seenCommon.add(id);
      const dt = suitCommon.get(id);
      common.push({
        equipId: id,
        category: 'common',
        ...(dt?.required ? { required: true } : {}),
        ...(dt?.tier ? { tier: dt.tier } : {}),
        delta: dt?.delta ?? null,
        avgRank: dt?.avgRank ?? null,
        sampleCount: dt?.sampleCount || 0,
        source: 'datatft',
      });
    }

    // Append strong S+/S/A flex alternatives from jcc.datatft.com/comps/equip-suit
    const flexList = [...suitCommon.values()]
      .filter((r) => !seenCommon.has(r.equipId))
      .sort((a, b) => {
        if (Boolean(b.required) !== Boolean(a.required)) return b.required ? 1 : -1;
        return sortSpecial(a, b);
      });

    for (const flex of flexList) {
      if (common.length >= 6) break;
      common.push(flex);
    }

    artifacts.sort(sortSpecial);
    radiants.sort(sortSpecial);
    emblems.sort(sortSpecial);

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
