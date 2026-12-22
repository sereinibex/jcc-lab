import type {
  MetaComp,
  MetaCompUnit,
  S19Augment,
  S19Equip,
  S19RewardTable,
  S19Trait,
  S19Unit,
} from '../types/s19';

export interface CompActiveTrait {
  trait: S19Trait;
  count: number;
  displayCount: string;
  isActive: boolean;
}

export type GearRoleTag = '主C' | '副C' | '主坦' | '主坦推荐' | '功能';

export interface ClassifiedCompGear {
  unit: S19Unit;
  roleTag: GearRoleTag;
  items: S19Equip[];
  fromLive: boolean;
}

/**
 * Resolve an emblem equipment item (category === 'emblem') to its corresponding S19 trait name.
 */
export function resolveEmblemTraitName(
  equip: S19Equip | undefined,
  traitsByName: Record<string, S19Trait>
): string | null {
  if (!equip || equip.category !== 'emblem') return null;
  const cleaned = equip.name.replace(/纹章$|转职$/, '').trim();
  return traitsByName[cleaned] ? cleaned : null;
}

/**
 * Compute active traits for an arbitrary MetaCompUnit list, counting K/DA by star sum
 * (2★ baseline for standard units unless explicit `star` or `isThreeStar` is present)
 * and honoring any emblem items equipped on units when `equipsById` is provided.
 */
export function computeUnitsActiveTraits(
  units: MetaCompUnit[],
  unitsByName: Record<string, S19Unit>,
  traitsByName: Record<string, S19Trait>,
  equipsById?: Map<number, S19Equip>
): CompActiveTrait[] {
  const counts: Record<string, number> = {};
  const seen = new Set<string>();

  for (const cu of units) {
    if (seen.has(cu.name)) continue;
    seen.add(cu.name);
    const u = unitsByName[cu.name];
    if (!u) continue;
    const starVal = cu.star ?? (cu.isThreeStar ? 3 : 2);
    const effectiveTraits = new Set<string>(u.traits);
    if (equipsById && cu.equipIds?.length) {
      for (const eid of cu.equipIds) {
        const embTrait = resolveEmblemTraitName(equipsById.get(eid), traitsByName);
        if (embTrait) effectiveTraits.add(embTrait);
      }
    }
    for (const trName of effectiveTraits) {
      const tr = traitsByName[trName];
      counts[trName] = (counts[trName] || 0) + (tr?.isStarTrait ? starVal : 1);
    }
  }

  return Object.entries(counts)
    .map(([tName, cnt]) => {
      const trait = traitsByName[tName];
      if (!trait || trait.min <= 0 || cnt < trait.min) return null;
      return {
        trait,
        count: cnt,
        displayCount: trait.isStarTrait ? `${cnt}★` : String(cnt),
        isActive: true,
      };
    })
    .filter((x): x is CompActiveTrait => Boolean(x))
    .sort(
      (a, b) =>
        Number(a.trait.isUnique) - Number(b.trait.isUnique) ||
        b.count - a.count ||
        a.trait.min - b.trait.min
    );
}

/**
 * Compute active traits for a comp, properly counting K/DA by star sum and equipped emblems.
 */
export function computeCompActiveTraits(
  comp: MetaComp,
  unitsByName: Record<string, S19Unit>,
  traitsByName: Record<string, S19Trait>,
  equipsById?: Map<number, S19Equip>
): CompActiveTrait[] {
  return computeUnitsActiveTraits(comp.units, unitsByName, traitsByName, equipsById);
}

export function hasOfficialStrategy(comp: MetaComp): boolean {
  const st = comp.strategy;
  if (!st) return false;
  return Boolean(
    st.finalUnits?.length ||
      st.earlyUnits?.length ||
      st.open ||
      st.core ||
      st.earlyDesc ||
      st.midDesc ||
      st.finalDesc
  );
}

function isTankUnit(u: S19Unit): boolean {
  return Boolean(u.role && u.role.includes('坦克'));
}

function isMainCarryByCompName(compName: string, u: S19Unit): boolean {
  const cleanName = u.name.replace(/\s*\(.*\)/, '');
  return compName.includes(cleanName);
}

/**
 * Classify ALL geared units into 主C / 副C / 主坦 / 功能 without truncating to 3 units.
 * If no tank has scraped equipIds, automatically picks the comp's primary tank and fills its recEquips.
 */
export function classifyCompGear(
  comp: MetaComp,
  unitsByName: Record<string, S19Unit>,
  equipsById: Map<number, S19Equip>
): ClassifiedCompGear[] {
  const entries: {
    unit: S19Unit;
    cu: MetaCompUnit;
    equipIds: number[];
    fromLive: boolean;
  }[] = [];

  for (const cu of comp.units) {
    const u = unitsByName[cu.name];
    if (!u) continue;
    const hasLive = Boolean(cu.equipIds && cu.equipIds.length > 0);
    const fallbackRec = !hasLive && cu.isCarry && u.recEquips?.length ? u.recEquips : [];
    const equipIds = hasLive ? cu.equipIds! : fallbackRec;
    if (!equipIds.length) continue;
    entries.push({ unit: u, cu, equipIds, fromLive: hasLive });
  }

  // Ensure a tank entry exists if the comp has frontliners but none had live equipIds
  const hasAnyTankWithGear = entries.some((e) => isTankUnit(e.unit));
  if (!hasAnyTankWithGear) {
    const compUnits = comp.units
      .map((cu) => unitsByName[cu.name])
      .filter((x): x is S19Unit => Boolean(x));
    const tankCandidate =
      compUnits
        .filter((u) => isTankUnit(u) && (u.recEquips?.length || 0) > 0)
        .sort((a, b) => b.cost - a.cost || (b.stats?.armor || 0) - (a.stats?.armor || 0))[0] ||
      compUnits
        .filter((u) => (u.stats?.range || 1) === 1 && (u.recEquips?.length || 0) > 0)
        .sort((a, b) => b.cost - a.cost)[0];

    if (tankCandidate && tankCandidate.recEquips?.length) {
      const existingIdx = entries.findIndex((e) => e.unit.name === tankCandidate.name);
      if (existingIdx < 0) {
        entries.push({
          unit: tankCandidate,
          cu: { name: tankCandidate.name },
          equipIds: tankCandidate.recEquips,
          fromLive: false,
        });
      }
    }
  }

  // Determine Main Carry (prefer non-tank carry whose name is in comp title or has 3 items & highest cost)
  const damageCandidates = entries
    .filter((e) => !isTankUnit(e.unit) && (e.equipIds.length >= 2 || e.cu.isCarry))
    .sort((a, b) => {
      const aTitle = isMainCarryByCompName(comp.name, a.unit) ? 1 : 0;
      const bTitle = isMainCarryByCompName(comp.name, b.unit) ? 1 : 0;
      return (
        bTitle - aTitle ||
        b.equipIds.length - a.equipIds.length ||
        b.unit.cost - a.unit.cost
      );
    });
  const mainCarryName =
    damageCandidates[0]?.unit.name ||
    entries
      .slice()
      .sort((a, b) => {
        const aTitle = isMainCarryByCompName(comp.name, a.unit) ? 1 : 0;
        const bTitle = isMainCarryByCompName(comp.name, b.unit) ? 1 : 0;
        return bTitle - aTitle || b.equipIds.length - a.equipIds.length || b.unit.cost - a.unit.cost;
      })[0]?.unit.name;

  // Determine Primary Tank
  const tankCandidates = entries
    .filter((e) => isTankUnit(e.unit))
    .sort(
      (a, b) =>
        b.equipIds.length - a.equipIds.length ||
        b.unit.cost - a.unit.cost
    );
  const mainTankName = tankCandidates[0]?.unit.name;

  const ROLE_PRIORITY: Record<GearRoleTag, number> = {
    主C: 0,
    主坦: 1,
    主坦推荐: 2,
    副C: 3,
    功能: 4,
  };

  const result: ClassifiedCompGear[] = [];
  for (const e of entries) {
    const items = e.equipIds
      .map((id) => equipsById.get(id))
      .filter((x): x is S19Equip => Boolean(x));
    if (!items.length) continue;

    let roleTag: GearRoleTag = '功能';
    if (e.unit.name === mainCarryName) {
      roleTag = '主C';
    } else if (e.unit.name === mainTankName) {
      roleTag = e.fromLive ? '主坦' : '主坦推荐';
    } else if (!isTankUnit(e.unit) && e.equipIds.length >= 2) {
      roleTag = '副C';
    } else if (isTankUnit(e.unit) && e.equipIds.length >= 2) {
      roleTag = '主坦';
    }

    result.push({
      unit: e.unit,
      roleTag,
      items,
      fromLive: e.fromLive,
    });
  }

  result.sort(
    (a, b) =>
      ROLE_PRIORITY[a.roleTag] - ROLE_PRIORITY[b.roleTag] ||
      b.items.length - a.items.length ||
      b.unit.cost - a.unit.cost
  );
  return result;
}

/**
 * Find S19 stacked/tiered reward tables relevant to a specific comp:
 * - trait tables whose trait is actively triggered by the comp
 * - hero tables whose hero is in the comp
 * - augment tables matching any recommended augment on the comp
 */
export function getCompRewardTables(
  comp: MetaComp,
  activeTraits: CompActiveTrait[],
  rewardTables?: S19RewardTable[],
  augmentsById?: Map<string, S19Augment>
): S19RewardTable[] {
  if (!rewardTables?.length) return [];
  const activeTraitNames = new Set(activeTraits.map((ct) => ct.trait.name));
  const unitNames = new Set((comp.units || []).map((u) => u.name));
  const compAugNames = new Set<string>();
  const compAugIds = comp.strategy?.recommendedAugments || [];
  if (compAugIds.length && augmentsById) {
    for (const id of compAugIds) {
      const aug = augmentsById.get(id);
      if (aug?.name) compAugNames.add(aug.name);
    }
  }

  return rewardTables.filter((rt) => {
    if (rt.traitName) return activeTraitNames.has(rt.traitName);
    if (rt.heroName) return unitNames.has(rt.heroName);
    if (rt.category === 'augment' && compAugNames.size > 0) {
      const baseName = rt.name.replace(/[（(].*$/, '').trim();
      for (const augName of compAugNames) {
        if (augName === rt.name || (baseName && augName.includes(baseName))) return true;
      }
    }
    return false;
  });
}
