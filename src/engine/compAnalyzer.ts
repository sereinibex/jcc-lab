import type {
  MetaComp,
  MetaCompUnit,
  S19Data,
  S19Equip,
  S19MetaData,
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

export interface CompTransitionStage {
  levelLabel: string;
  stageHint: string;
  units: S19Unit[];
  activeTraits: { trait: S19Trait; count: number }[];
}

export interface CompTransitionPlan {
  early: CompTransitionStage;
  mid: CompTransitionStage;
  carryHolder: { from: S19Unit; to: S19Unit } | null;
  tankHolder: { from: S19Unit; to: S19Unit } | null;
  tempoSteps: string[];
}

/**
 * Compute active traits for a comp, properly counting K/DA by star sum
 * (2★ baseline for standard units, 3★ for units marked isThreeStar).
 */
export function computeCompActiveTraits(
  comp: MetaComp,
  unitsByName: Record<string, S19Unit>,
  traitsByName: Record<string, S19Trait>
): CompActiveTrait[] {
  const counts: Record<string, number> = {};
  const seen = new Set<string>();

  for (const cu of comp.units) {
    if (seen.has(cu.name)) continue;
    seen.add(cu.name);
    const u = unitsByName[cu.name];
    if (!u) continue;
    const starVal = cu.isThreeStar ? 3 : 2;
    for (const trName of u.traits) {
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

function summarizeTraits(
  units: S19Unit[],
  traitsByName: Record<string, S19Trait>
): { trait: S19Trait; count: number }[] {
  const counts: Record<string, number> = {};
  for (const u of units) {
    for (const t of u.traits) {
      const tr = traitsByName[t];
      // Early boards default units to 2★ for K/DA estimation
      counts[t] = (counts[t] || 0) + (tr?.isStarTrait ? 2 : 1);
    }
  }
  return Object.entries(counts)
    .map(([name, count]) => ({ trait: traitsByName[name], count }))
    .filter((x): x is { trait: S19Trait; count: number } => Boolean(x.trait && x.trait.min > 0 && x.count >= x.trait.min))
    .sort((a, b) => b.count - a.count || a.trait.min - b.trait.min);
}

/**
 * Derive genuine trait-synergistic Early (Lv5) and Mid (Lv7) transition boards
 * plus early item holders and tempo instructions for a MetaComp.
 */
export function buildCompTransitions(
  comp: MetaComp,
  data: S19Data,
  metaData: S19MetaData
): CompTransitionPlan {
  const unitsByName: Record<string, S19Unit> = {};
  for (const u of data.units) unitsByName[u.name] = u;
  const traitsByName: Record<string, S19Trait> = {};
  for (const t of data.traits) traitsByName[t.name] = t;

  const finalUnits = comp.units
    .map((cu) => unitsByName[cu.name])
    .filter((x): x is S19Unit => Boolean(x));

  // Count trait weight across the final comp
  const compTraitWeight: Record<string, number> = {};
  for (const u of finalUnits) {
    for (const tr of u.traits) {
      const meta = traitsByName[tr];
      if (!meta || meta.isUnique) continue;
      compTraitWeight[tr] = (compTraitWeight[tr] || 0) + 1;
    }
  }

  // Main carry & main tank reference
  const mainCarry =
    finalUnits.find((u) => !isTankUnit(u) && isMainCarryByCompName(comp.name, u)) ||
    finalUnits.find((u) => comp.units.find((cu) => cu.name === u.name)?.isCarry && !isTankUnit(u)) ||
    finalUnits[finalUnits.length - 1] ||
    data.units[0];

  const mainTank =
    finalUnits
      .filter((u) => isTankUnit(u))
      .sort((a, b) => b.cost - a.cost)[0] ||
    finalUnits.find((u) => (u.stats?.range || 1) === 1) ||
    mainCarry;

  const wantAd = Boolean(mainCarry?.role?.includes('物理'));
  const earlyPool = data.units.filter(
    (u) => !u.needUnlock && u.cost <= 2 && u.name !== '史密奇'
  );
  const midPool = data.units.filter(
    (u) => !u.needUnlock && u.cost <= 3 && u.name !== '史密奇'
  );

  // Pick Early 5-unit board: start with non-unlockable 1-2 cost units already in final comp
  const earlyChosen: S19Unit[] = finalUnits
    .filter((u) => !u.needUnlock && u.cost <= 2)
    .slice(0, 3);

  const scoreEarlyCandidate = (cand: S19Unit, cur: S19Unit[]): number => {
    if (cur.some((x) => x.name === cand.name)) return -1e9;
    const traitCounts: Record<string, number> = {};
    for (const u of cur) {
      for (const t of u.traits) traitCounts[t] = (traitCounts[t] || 0) + 1;
    }
    let s = (metaData.unitStrength[cand.name]?.score || 50) * 0.25;
    // Strong bonus if shared with final comp core traits or directly in final comp
    if (finalUnits.some((fu) => fu.name === cand.name)) s += 14;
    for (const t of cand.traits) {
      const tr = traitsByName[t];
      if (!tr || tr.isUnique) continue;
      const curCnt = traitCounts[t] || 0;
      const w = compTraitWeight[t] || 0;
      s += w * 4;
      // Completing an active trait threshold gets a big synergy spike
      if (curCnt < tr.min && curCnt + (tr.isStarTrait ? 2 : 1) >= tr.min) {
        s += 28;
      } else if (curCnt > 0) {
        s += 6;
      }
      // Bonus for sharing traits with Main Carry or Main Tank
      if (mainCarry?.traits.includes(t)) s += 10;
      if (mainTank?.traits.includes(t)) s += 8;
    }
    // Balance frontline vs backline damage holder
    const hasTank = cur.some((u) => isTankUnit(u));
    const hasCarryHolder = cur.some(
      (u) => !isTankUnit(u) && (wantAd ? u.role?.includes('物理') : u.role?.includes('魔法'))
    );
    if (!hasTank && isTankUnit(cand)) s += 18;
    if (!hasCarryHolder && !isTankUnit(cand)) {
      if (wantAd && cand.role?.includes('物理')) s += 20;
      if (!wantAd && cand.role?.includes('魔法')) s += 20;
    }
    return s;
  };

  while (earlyChosen.length < 5) {
    // Allow at most 1 3-cost anchor if needed, prioritize 1-2 cost
    const candidates = earlyPool.length >= 5 ? earlyPool : midPool;
    let best: S19Unit | null = null;
    let bestScore = -1e9;
    for (const c of candidates) {
      const sc = scoreEarlyCandidate(c, earlyChosen);
      if (sc > bestScore) {
        bestScore = sc;
        best = c;
      }
    }
    if (!best) break;
    earlyChosen.push(best);
  }

  // Pick Early item holders
  const earlyCarryHolder =
    earlyChosen.find((u) => u.name === mainCarry?.name) ||
    earlyChosen
      .filter((u) => !isTankUnit(u))
      .sort((a, b) => {
        const aMatch = (wantAd ? a.role?.includes('物理') : a.role?.includes('魔法')) ? 1 : 0;
        const bMatch = (wantAd ? b.role?.includes('物理') : b.role?.includes('魔法')) ? 1 : 0;
        return bMatch - aMatch || b.cost - a.cost;
      })[0] ||
    null;

  const earlyTankHolder =
    earlyChosen.find((u) => u.name === mainTank?.name) ||
    earlyChosen
      .filter((u) => isTankUnit(u) || (u.stats?.range || 1) === 1)
      .sort((a, b) => Number(isTankUnit(b)) - Number(isTankUnit(a)) || b.cost - a.cost)[0] ||
    null;

  // Build Mid 7-unit transition: final comp core (<=4 cost, non-unlockable) + early bridge units
  const midChosen: S19Unit[] = [];
  const addMid = (u: S19Unit) => {
    if (midChosen.length < 7 && !midChosen.some((x) => x.name === u.name)) {
      midChosen.push(u);
    }
  };
  // Prioritize 1-3 cost units actually in the final comp, plus 1 key 4-cost if non-unlockable
  for (const u of finalUnits.filter((x) => !x.needUnlock && x.cost <= 3)) {
    addMid(u);
  }
  for (const u of earlyChosen) {
    addMid(u);
  }
  for (const u of finalUnits.filter((x) => !x.needUnlock && x.cost === 4).slice(0, 2)) {
    addMid(u);
  }
  while (midChosen.length < 7) {
    let best: S19Unit | null = null;
    let bestScore = -1e9;
    for (const c of midPool) {
      const sc = scoreEarlyCandidate(c, midChosen);
      if (sc > bestScore) {
        bestScore = sc;
        best = c;
      }
    }
    if (!best) break;
    midChosen.push(best);
  }

  // Generate tempo guide tailored to playstyle + unlocks
  const style = comp.playstyle || '';
  const tempoSteps: string[] = [];
  if (style.includes('4/5') || style.includes('追三星')) {
    if (style.includes('4/5')) {
      tempoSteps.push('2阶段不花钱D牌，只留目标低费卡走连败或稳血存50金币利息。');
      tempoSteps.push('3-1 大搜一波或 5级慢D核心三星，优先给打工/主C合成第一件核心输出装。');
    } else if (style.includes('6级')) {
      tempoSteps.push('2-1 拉4、3-2 升6级小搜稳血，保留核心对子并凑齐4~6个关键前排羁绊。');
      tempoSteps.push('6级卡50利息慢D核心2/3费卡到三星后再拉7/8人口补齐高费外援。');
    } else {
      tempoSteps.push('2~3阶段尽量走连胜保血，3-2 拉6、4-1 拉7级找核心3费两星锁血。');
      tempoSteps.push('7级或8级卡利息慢D核心卡三星，根据同行数量决定直接拉人口还是追三。');
    }
  } else {
    tempoSteps.push('2-1 升4级、2-5 升5级，优先用上述 2~3羁绊打工牌穿戴装备保血走连胜。');
    tempoSteps.push('3-2 升6级补强前排坦度，4-1/4-2 拉8级大D换下打工卡并成型两星主C与主坦。');
  }

  if (comp.unlockUnits.length > 0) {
    const firstUnlock = unitsByName[comp.unlockUnits[0]];
    if (firstUnlock?.unlockDesc) {
      tempoSteps.push(`解锁关键卡（${comp.unlockUnits.join('、')}）：${firstUnlock.unlockDesc}`);
    }
  }

  return {
    early: {
      levelLabel: '前期 5 人口过渡（2-5 ~ 3-1）',
      stageHint: '低费高性价比羁绊打工，稳血存经济',
      units: earlyChosen,
      activeTraits: summarizeTraits(earlyChosen, traitsByName),
    },
    mid: {
      levelLabel: '中期 7 人口过渡（3-5 ~ 4-1）',
      stageHint: '逐步替换成目标阵容低/中费体系卡',
      units: midChosen,
      activeTraits: summarizeTraits(midChosen, traitsByName),
    },
    carryHolder:
      earlyCarryHolder && mainCarry && earlyCarryHolder.name !== mainCarry.name
        ? { from: earlyCarryHolder, to: mainCarry }
        : earlyCarryHolder && mainCarry
          ? { from: earlyCarryHolder, to: mainCarry }
          : null,
    tankHolder:
      earlyTankHolder && mainTank
        ? { from: earlyTankHolder, to: mainTank }
        : null,
    tempoSteps,
  };
}
