import type { MetaComp, MetaCompUnit, S19Equip, S19Unit } from '../types/s19';

export interface ReconciledBoard {
  units: MetaCompUnit[];
  /**
   * - `official`: every unit in comp.units has an explicit official/manual hex position
   * - `patched`: preserved official/manual positions and auto-placed newly added/missing units
   * - `auto`: no official positions existed; full board auto-generated from unit roles & ranges
   */
  mode: 'official' | 'patched' | 'auto';
  autoFilledNames: string[];
}

const TANK_EQUIP_RE =
  /狂徒|棘刺|巨龙|石像鬼|坚定|日炎|救赎|振奋|冰甲|圣盾|适应性头盔|护手|薄暮|离子|冕卫|反甲|龙牙|板甲/;

const ALL_HEXES = Array.from({ length: 28 }, (_, i) => i);

const SLOT_PREFS = {
  mainTank: [3, 2, 4, 1, 5, 0, 6, 10, 9, 11, 8, 12, 7, 13, 17, 16, 18, 15, 19, 14, 20],
  tank: [3, 2, 4, 1, 5, 0, 6, 9, 10, 8, 11, 12, 7, 13, 16, 17, 18, 15, 19, 14, 20],
  meleeCarry: [0, 6, 1, 5, 7, 13, 8, 12, 2, 4, 9, 11, 10, 3, 14, 20, 15, 19],
  meleeFighter: [1, 5, 2, 4, 0, 6, 3, 8, 12, 9, 11, 10, 7, 13, 15, 19, 16, 18, 17, 14, 20],
  midRange: [9, 11, 10, 8, 12, 7, 13, 15, 19, 16, 18, 17, 14, 20, 2, 4, 1, 5, 0, 6, 3],
  rangedCarry: [21, 27, 22, 26, 23, 25, 24, 14, 20, 15, 19, 16, 18, 17],
  rangedSupport: [27, 21, 26, 22, 25, 23, 24, 20, 14, 19, 15, 18, 16, 17],
} as const;

type Bucket = keyof typeof SLOT_PREFS;

function hasTankGear(equipIds: number[] | undefined, equipsById?: Map<number, S19Equip>): boolean {
  if (!equipIds?.length || !equipsById) return false;
  let tankCount = 0;
  for (const id of equipIds) {
    const eq = equipsById.get(id);
    if (eq && TANK_EQUIP_RE.test(eq.name)) tankCount++;
  }
  return tankCount >= 2 || (tankCount === 1 && equipIds.length === 1);
}

function classifyUnit(
  cu: MetaCompUnit,
  unit: S19Unit | undefined,
  equipsById?: Map<number, S19Equip>
): { bucket: Bucket; priority: number } {
  const role = unit?.role || '';
  const range =
    unit?.stats?.range ??
    (role.includes('坦克') || role.includes('战士') || role.includes('刺客') ? 1 : 4);
  const cost = unit?.cost || 1;
  const equipCount = cu.equipIds?.length || 0;
  const starBonus = cu.isThreeStar ? 8 : (cu.star || 1) >= 3 ? 8 : 0;
  const tankGear = hasTankGear(cu.equipIds, equipsById);
  const isTankRole = role.includes('坦克');
  const isAssassin = role.includes('刺客');

  const powerScore = equipCount * 12 + starBonus + cost * 2 + (cu.isCarry ? 10 : 0);

  if (range <= 1) {
    if (isTankRole || tankGear) {
      const isMain = equipCount >= 2 || cu.isThreeStar || cu.isCarry;
      return {
        bucket: isMain ? 'mainTank' : 'tank',
        priority: (isMain ? 100 : 60) + powerScore,
      };
    }
    if (isAssassin || cu.isCarry || equipCount >= 2) {
      return { bucket: 'meleeCarry', priority: 80 + powerScore };
    }
    return { bucket: 'meleeFighter', priority: 50 + powerScore };
  }

  if (range === 2) {
    if (tankGear && isTankRole) {
      return { bucket: 'tank', priority: 58 + powerScore };
    }
    return { bucket: 'midRange', priority: 45 + powerScore };
  }

  if (cu.isCarry || equipCount >= 2) {
    return { bucket: 'rangedCarry', priority: 95 + powerScore };
  }
  return { bucket: 'rangedSupport', priority: 35 + powerScore };
}

function pickHex(preferred: readonly number[], occupied: Set<number>): number {
  for (const pos of preferred) {
    if (!occupied.has(pos)) return pos;
  }
  for (const pos of ALL_HEXES) {
    if (!occupied.has(pos)) return pos;
  }
  return 0;
}

/**
 * Reconcile a comp's 4x7 hex board against its current `comp.units` roster:
 * 1. Preserves all valid official/manual positions for units still in `comp.units` (drops removed ghosts).
 * 2. Smartly places any newly added or unpositioned units (or generates the full board if none exist)
 *    based on each unit's range, role, cost, stars, and carry/tank gear.
 */
export function reconcileCompBoard(
  comp: MetaComp,
  unitsByName: Record<string, S19Unit>,
  equipsById?: Map<number, S19Equip>
): ReconciledBoard {
  const roster = comp.units || [];
  if (roster.length === 0) {
    return { units: [], mode: 'official', autoFilledNames: [] };
  }

  const rosterMap = new Map<string, MetaCompUnit>();
  for (const cu of roster) {
    if (!rosterMap.has(cu.name)) rosterMap.set(cu.name, cu);
  }

  const placed: MetaCompUnit[] = [];
  const placedNames = new Set<string>();
  const occupied = new Set<number>();

  // 1. Keep valid official strategy positions ONLY for units currently in comp.units
  for (const fu of comp.strategy?.finalUnits || []) {
    if (fu.pos == null || fu.pos < 0 || fu.pos >= 28) continue;
    const cu = rosterMap.get(fu.name);
    if (!cu || placedNames.has(fu.name) || occupied.has(fu.pos)) continue;
    placedNames.add(fu.name);
    occupied.add(fu.pos);
    placed.push({
      name: cu.name,
      pos: fu.pos,
      ...(cu.isCarry || fu.isCarry ? { isCarry: true } : {}),
      ...(cu.equipIds?.length
        ? { equipIds: cu.equipIds }
        : fu.equipIds?.length
          ? { equipIds: fu.equipIds }
          : {}),
      ...(cu.isThreeStar || fu.isThreeStar ? { isThreeStar: true } : {}),
      ...(cu.star != null ? { star: cu.star } : fu.star != null ? { star: fu.star } : {}),
    });
  }

  // 2. Also honor inline `.pos` on `comp.units` (e.g. curated / DataJ imported boards)
  for (const cu of roster) {
    if (placedNames.has(cu.name)) continue;
    if (cu.pos != null && cu.pos >= 0 && cu.pos < 28 && !occupied.has(cu.pos)) {
      placedNames.add(cu.name);
      occupied.add(cu.pos);
      placed.push({ ...cu });
    }
  }

  const officialCount = placed.length;
  const missing = roster.filter((cu) => !placedNames.has(cu.name));

  if (missing.length === 0) {
    return { units: placed, mode: 'official', autoFilledNames: [] };
  }

  // 3. Smart-place any missing units in priority order
  const ranked = missing
    .map((cu) => {
      const meta = classifyUnit(cu, unitsByName[cu.name], equipsById);
      return { cu, ...meta };
    })
    .sort((a, b) => b.priority - a.priority);

  const autoFilledNames: string[] = [];
  for (const item of ranked) {
    if (occupied.size >= 28) break;
    const pos = pickHex(SLOT_PREFS[item.bucket], occupied);
    occupied.add(pos);
    placedNames.add(item.cu.name);
    autoFilledNames.push(item.cu.name);
    placed.push({ ...item.cu, pos });
  }

  return {
    units: placed,
    mode: officialCount > 0 ? 'patched' : 'auto',
    autoFilledNames,
  };
}
