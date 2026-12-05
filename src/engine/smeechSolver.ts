import type { S19Data, S19MetaData, S19Trait } from '../types/s19';

export const TARGET_TRAITS = 9;
export const SELF_NAME = '史密奇';
export const ENSEMBLE_NAME = '合奏';
export const STAR_TRAIT_NAME = 'K/DA';

export const SPATULA_TRAITS = [
  '摇滚恶魔',
  '心之钢',
  '大触打击乐',
  '离子火花',
  'K/DA',
  '海之歌',
  '五杀乐队',
  '古典乐',
] as const;

export const PAN_TRAITS = [
  '法师',
  '护卫',
  '主唱',
  '音乐制作人',
  '舞者',
  '天才',
  '非主流',
  '迅击鼓手',
] as const;

const EFFORT_BY_COST: Record<number, number> = {
  1: 3,
  2: 2,
  3: 1,
  4: 1,
  5: 1.5,
  7: 2,
};

export interface ModelUnit {
  id: string;
  name: string;
  cost: number;
  traits: string[];
  tidx: number[];
  gated: boolean;
  unlockDesc: string;
  slots: number;
  tftCode: string;
  icon: string;
}

export interface ModelTrait {
  name: string;
  min: number;
  icon: string;
  type: S19Trait['type'];
  isStarTrait: boolean;
}

export interface SolverModel {
  traits: Record<string, ModelTrait>;
  traitNames: string[];
  traitIndex: Record<string, number>;
  units: ModelUnit[];
  byName: Record<string, ModelUnit>;
  byCode: Record<string, ModelUnit>;
  self: ModelUnit | null;
  targetTraits: number;
  ensemble: {
    name: string;
    min: number;
    icon: string;
    pool: string[];
    lineups: { id: number; label: string; units: string[] }[];
  };
  ensembleDerived?: boolean;
  ensembleUnits?: string[];
  _ensCache?: Record<string, SolverModel>;
}

export type SortMode = 'strength' | 'effort';

export interface StrengthContext {
  unitStrength: Record<string, number>;
  metaComps: {
    name: string;
    tier: string;
    avgRank: number | null;
    unitNames: string[];
  }[];
}

export interface MatchedMetaInfo {
  name: string;
  tier: string;
  avgRank: number | null;
  overlap: number;
  total: number;
}

export interface OwnedInput {
  name: string;
  star?: number;
  core?: boolean;
}

export interface SolveQuery {
  owned?: OwnedInput[];
  keepOwned?: boolean;
  emblems?: string[];
  spatula?: number;
  pan?: number;
  maxSlots?: number;
  maxBoardSlots?: number;
  unlocked?: string[];
  exclude?: string[];
  maxCost?: number;
  extraDepth?: number;
  limit?: number;
  timeBudgetMs?: number;
  effortWindow?: number;
  targetTraits?: number;
  ensemble?: string[] | null;
  sortBy?: SortMode;
  strengthContext?: StrengthContext;
}

export interface BoardUnitResult {
  name: string;
  cost: number;
  star: number;
  owned: boolean;
  icon: string;
  tftCode: string;
  traits: string[];
  slots: number;
}

export interface EmblemAssignment {
  emblem: string;
  holder: string;
  via?: '金铲铲' | '金锅锅';
}

export interface ActiveTraitResult {
  name: string;
  count: number;
  min: number;
}

export interface SolverResultItem {
  board: BoardUnitResult[];
  buy: BoardUnitResult[];
  active: ActiveTraitResult[];
  emblems: EmblemAssignment[];
  wildcards: { emblem: string; via: '金铲铲' | '金锅锅' }[];
  slots: number;
  freeSlots: number;
  effort: number;
  buyCost: number;
  cheapBuys: number;
  near: ActiveTraitResult[];
  strengthScore: number;
  strengthGrade: 'S+' | 'S' | 'A' | 'B';
  matchedMeta?: MatchedMetaInfo;
}

export interface RecommendationCard extends SolverResultItem {
  label: string;
  why: string;
}

export interface SolveOutput {
  results: SolverResultItem[];
  minAdd: number;
  fixedSlots: number;
  maxSlots: number;
  timedOut: boolean;
}

export interface RecommendOutput {
  picks: RecommendationCard[];
  result: SolveOutput;
}

export interface PivotQuery extends SolveQuery {
  comp: OwnedInput[];
  locked?: string[];
  maxDepth?: number;
}

export interface PivotCard extends SolverResultItem {
  label: string;
  why: string;
  drop: string[];
  add: BoardUnitResult[];
}

export interface PivotOutput {
  targetTraits: number;
  alreadyOk: boolean;
  current: {
    active: ActiveTraitResult[];
    activeCount: number;
    slots: number;
    emblems: EmblemAssignment[];
    wildcards: { emblem: string; via: '金铲铲' | '金锅锅' }[];
    board: BoardUnitResult[];
  };
  picks: PivotCard[];
  minDrops: number;
  maxDepth: number;
  timedOut: boolean;
}

interface InternalEntry {
  unit: ModelUnit;
  star: number;
  core?: boolean;
  buy?: number;
  effort?: number;
  inc?: number[];
  incSum?: number;
}

export function buildSolverModel(data: S19Data): SolverModel {
  const traits: Record<string, ModelTrait> = {};
  for (const t of data.traits) {
    if (t.isExcludedFromSmeech || t.name === ENSEMBLE_NAME) continue;
    if (t.min > 0) {
      traits[t.name] = {
        name: t.name,
        min: t.min,
        icon: t.icon,
        type: t.type,
        isStarTrait: t.isStarTrait,
      };
    }
  }
  const traitNames = Object.keys(traits);
  const traitIndex: Record<string, number> = {};
  traitNames.forEach((n, i) => {
    traitIndex[n] = i;
  });

  const units: ModelUnit[] = [];
  const byName: Record<string, ModelUnit> = {};
  const byCode: Record<string, ModelUnit> = {};
  let self: ModelUnit | null = null;

  for (const u of data.units) {
    const validTraits = u.traits.filter((n) => Boolean(traits[n]));
    const mu: ModelUnit = {
      id: u.id,
      name: u.name,
      cost: u.cost,
      traits: validTraits,
      tidx: validTraits.map((n) => traitIndex[n]),
      gated: u.needUnlock,
      unlockDesc: u.unlockDesc,
      slots: u.slots || 1,
      tftCode: u.tftCode,
      icon: u.icon,
    };
    if (mu.tftCode) byCode[mu.tftCode.toLowerCase()] = mu;
    if (u.name === SELF_NAME) {
      self = mu;
      continue;
    }
    units.push(mu);
    byName[mu.name] = mu;
  }

  return {
    traits,
    traitNames,
    traitIndex,
    units,
    byName,
    byCode,
    self,
    targetTraits: data.meta.targetTraits || TARGET_TRAITS,
    ensemble: {
      name: data.ensemble.name,
      min: data.ensemble.min || 3,
      icon: data.ensemble.icon,
      pool: data.ensemble.pool.filter((n) => Boolean(byName[n])),
      lineups: data.ensemble.lineups.map((lu) => ({
        id: lu.id,
        label: lu.label,
        units: lu.units.filter((n) => Boolean(byName[n])),
      })),
    },
  };
}

export function deriveEnsemble(model: SolverModel, names?: string[] | null): SolverModel {
  if (!model || !model.ensemble || !names || !names.length) return model;
  if (model.ensembleDerived) return model;

  const key = names.slice().sort().join('|');
  model._ensCache = model._ensCache || {};
  if (model._ensCache[key]) return model._ensCache[key];

  const inSet: Record<string, boolean> = {};
  let valid = 0;
  for (const n of names) {
    if (model.byName[n]) {
      inSet[n] = true;
      valid++;
    }
  }
  if (!valid) return model;

  // 娑娜天生带有合奏
  inSet['娑娜'] = true;

  const ti = model.traitNames.length;
  const traitNames = model.traitNames.concat([ENSEMBLE_NAME]);
  const traitIndex = { ...model.traitIndex, [ENSEMBLE_NAME]: ti };
  const traits: Record<string, ModelTrait> = {
    ...model.traits,
    [ENSEMBLE_NAME]: {
      name: ENSEMBLE_NAME,
      min: model.ensemble.min,
      icon: model.ensemble.icon,
      type: '职业',
      isStarTrait: false,
    },
  };

  const units = model.units.map((u) => {
    if (!inSet[u.name] || u.traits.includes(ENSEMBLE_NAME)) return u;
    return {
      ...u,
      traits: u.traits.concat([ENSEMBLE_NAME]),
      tidx: u.tidx.concat([ti]),
    };
  });

  const byName: Record<string, ModelUnit> = {};
  const byCode: Record<string, ModelUnit> = { ...model.byCode };
  for (const u of units) {
    byName[u.name] = u;
    if (u.tftCode) byCode[u.tftCode.toLowerCase()] = u;
  }

  const derived: SolverModel = {
    ...model,
    traits,
    traitNames,
    traitIndex,
    units,
    byName,
    byCode,
    ensembleDerived: true,
    ensembleUnits: Object.keys(inSet).filter((n) => Boolean(byName[n])),
  };
  model._ensCache[key] = derived;
  return derived;
}

export function countTraits(
  model: SolverModel,
  board: { unit: ModelUnit; star: number }[],
  emblems?: string[],
  holders?: EmblemAssignment[]
): number[] {
  const c = new Array<number>(model.traitNames.length).fill(0);
  const starByName: Record<string, number> = {};
  for (const b of board) {
    const starVal = b.star || 1;
    if (!starByName[b.unit.name] || starVal > starByName[b.unit.name]) {
      starByName[b.unit.name] = starVal;
    }
    for (const ti of b.unit.tidx) {
      const tName = model.traitNames[ti];
      c[ti] += model.traits[tName]?.isStarTrait ? starVal : 1;
    }
  }
  if (emblems) {
    for (let idx = 0; idx < emblems.length; idx++) {
      const n = emblems[idx];
      const ti = model.traitIndex[n];
      if (ti == null) continue;
      if (model.traits[n]?.isStarTrait) {
        const assignedName = holders?.[idx]?.holder;
        if (assignedName && starByName[assignedName]) {
          c[ti] += starByName[assignedName];
        } else {
          let bestStar = 1;
          for (const b of board) {
            if (!b.unit.traits.includes(n) && (b.star || 1) > bestStar) {
              bestStar = b.star || 1;
            }
          }
          c[ti] += bestStar;
        }
      } else {
        c[ti] += 1;
      }
    }
  }
  return c;
}

export function assignEmblems(
  board: { unit: ModelUnit; star: number }[],
  emblems: string[]
): EmblemAssignment[] | null {
  const load = board.map(() => 0);
  const held: Record<string, boolean>[] = board.map(() => ({}));
  const out: EmblemAssignment[] = new Array(emblems.length);

  // Assign star-scaling emblems (K/DA) first so they get the highest-star eligible carriers
  const order = emblems
    .map((emb, idx) => ({ emb, idx }))
    .sort((a, b) => Number(b.emb === STAR_TRAIT_NAME) - Number(a.emb === STAR_TRAIT_NAME));

  for (const { emb, idx } of order) {
    const isStar = emb === STAR_TRAIT_NAME;
    let best = -1;
    for (let j = 0; j < board.length; j++) {
      if (load[j] >= 3 || held[j][emb] || board[j].unit.traits.includes(emb)) continue;
      if (best < 0) {
        best = j;
        continue;
      }
      if (isStar) {
        const sJ = board[j].star || 1;
        const sB = board[best].star || 1;
        if (
          sJ > sB ||
          (sJ === sB &&
            (load[j] < load[best] ||
              (load[j] === load[best] && board[j].unit.cost < board[best].unit.cost)))
        ) {
          best = j;
        }
      } else if (
        load[j] < load[best] ||
        (load[j] === load[best] && board[j].unit.cost < board[best].unit.cost)
      ) {
        best = j;
      }
    }
    if (best < 0) return null;
    load[best] += 1;
    held[best][emb] = true;
    out[idx] = { emblem: emb, holder: board[best].unit.name };
  }
  return out;
}

export function applyWildcards(
  model: SolverModel,
  counts: number[],
  spatula: number,
  pan: number,
  board?: { unit: ModelUnit; star: number }[]
): { emblem: string; via: '金铲铲' | '金锅锅' }[] {
  const picks: { emblem: string; via: '金铲铲' | '金锅锅' }[] = [];
  const configs: [readonly string[], number, '金铲铲' | '金锅锅'][] = [
    [SPATULA_TRAITS, spatula || 0, '金铲铲'],
    [PAN_TRAITS, pan || 0, '金锅锅'],
  ];
  for (const [list, countLeft, via] of configs) {
    let left = countLeft;
    for (const name of list) {
      const ti = model.traitIndex[name];
      if (left <= 0 || ti == null) continue;
      let addVal = 1;
      if (model.traits[name]?.isStarTrait && board && board.length > 0) {
        let maxStar = 0;
        for (const b of board) {
          if (!b.unit.traits.includes(name) && (b.star || 1) > maxStar) {
            maxStar = b.star || 1;
          }
        }
        addVal = maxStar || 1;
      }
      if (counts[ti] < model.traits[name].min && counts[ti] + addVal >= model.traits[name].min) {
        counts[ti] += addVal;
        left -= 1;
        picks.push({ emblem: name, via });
      }
    }
  }
  return picks;
}

export function activeList(model: SolverModel, counts: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] >= model.traits[model.traitNames[i]].min) out.push(i);
  }
  return out;
}

const COST_BASE_STRENGTH: Record<number, number> = {
  1: 42,
  2: 50,
  3: 58,
  4: 68,
  5: 78,
  7: 88,
};

export function buildStrengthContext(metaData: S19MetaData): StrengthContext {
  const unitStrength: Record<string, number> = {};
  for (const [name, info] of Object.entries(metaData.unitStrength || {})) {
    unitStrength[name] = info.score;
  }
  const metaComps = (metaData.comps || []).map((c) => ({
    name: c.name,
    tier: c.tier,
    avgRank: c.avgRank,
    unitNames: c.units.map((u) => u.name).filter((n) => n !== SELF_NAME),
  }));
  return { unitStrength, metaComps };
}

export function computeBoardStrength(
  board: { name: string; cost: number; star: number }[],
  activeCount: number,
  ctx?: StrengthContext
): {
  strengthScore: number;
  strengthGrade: 'S+' | 'S' | 'A' | 'B';
  matchedMeta?: MatchedMetaInfo;
} {
  if (!board.length) {
    return { strengthScore: 50, strengthGrade: 'B' };
  }

  let weightedSum = 0;
  let weightTotal = 0;
  const boardNames = new Set<string>();
  for (const b of board) {
    boardNames.add(b.name);
    const base = ctx?.unitStrength[b.name] ?? COST_BASE_STRENGTH[b.cost] ?? 55;
    const starBonus = Math.max(0, (b.star || 1) - 1) * 3;
    const w = b.cost >= 5 ? 1.4 : b.cost === 4 ? 1.25 : 1.0;
    weightedSum += (base + starBonus) * w;
    weightTotal += w;
  }
  const unitAvg = weightedSum / Math.max(1, weightTotal);

  let bestOverlap = 0;
  let bestMeta: MatchedMetaInfo | undefined;
  let overlapBonus = 0;

  if (ctx?.metaComps?.length) {
    for (const mc of ctx.metaComps) {
      if (!mc.unitNames.length) continue;
      let overlap = 0;
      for (const n of mc.unitNames) {
        if (boardNames.has(n)) overlap++;
      }
      if (
        overlap >= 4 &&
        (overlap > bestOverlap ||
          (overlap === bestOverlap &&
            (mc.avgRank ?? 9) < (bestMeta?.avgRank ?? 9)))
      ) {
        bestOverlap = overlap;
        bestMeta = {
          name: mc.name,
          tier: mc.tier,
          avgRank: mc.avgRank,
          overlap,
          total: mc.unitNames.length,
        };
      }
    }
    if (bestMeta) {
      const tierBonus = bestMeta.tier === 'S' ? 4 : bestMeta.tier === 'A' ? 2 : 0;
      const rankBonus =
        bestMeta.avgRank != null && bestMeta.avgRank < 3 ? 3 : 0;
      overlapBonus = Math.min(18, (bestMeta.overlap - 3) * 3 + tierBonus + rankBonus);
    }
  }

  const extraTraitsBonus = Math.min(6, Math.max(0, activeCount - TARGET_TRAITS) * 2);
  const strengthScore = Math.min(
    99,
    Math.max(40, Math.round(unitAvg * 0.88 + overlapBonus + extraTraitsBonus))
  );
  const strengthGrade: 'S+' | 'S' | 'A' | 'B' =
    strengthScore >= 86
      ? 'S+'
      : strengthScore >= 76
        ? 'S'
        : strengthScore >= 66
          ? 'A'
          : 'B';

  return {
    strengthScore,
    strengthGrade,
    ...(bestMeta ? { matchedMeta: bestMeta } : {}),
  };
}

export function solveAdd(baseModel: SolverModel, rawQuery?: SolveQuery): SolveOutput {
  const query = rawQuery || {};
  const model = deriveEnsemble(baseModel, query.ensemble);
  const sortBy: SortMode = query.sortBy || 'effort';
  const strengthCtx = query.strengthContext;

  const owned: InternalEntry[] = (query.owned || [])
    .map((o): InternalEntry | null => {
      const unit = model.byName[o.name];
      if (!unit) return null;
      return {
        unit,
        star: Number(o.star) || 1,
        core: Boolean(o.core),
      };
    })
    .filter((o): o is InternalEntry => o !== null);

  const ownedNames: Record<string, InternalEntry> = {};
  for (const o of owned) ownedNames[o.unit.name] = o;

  const keepOwned = query.keepOwned !== false;
  const emblems = (query.emblems || []).filter((n) => Boolean(model.traits[n]));
  const spatula = Number(query.spatula) || 0;
  const pan = Number(query.pan) || 0;
  const maxSlots = Number(query.maxSlots) || 9;
  const boardCap = Math.min(maxSlots, Number(query.maxBoardSlots) || maxSlots);

  const unlocked: Record<string, boolean> = {};
  for (const n of query.unlocked || []) unlocked[n] = true;
  const exclude: Record<string, boolean> = {};
  for (const n of query.exclude || []) exclude[n] = true;

  const maxCost = Number(query.maxCost) || 5;
  const limit = Number(query.limit) || (sortBy === 'strength' ? 600 : 400);
  const deadline = Date.now() + (Number(query.timeBudgetMs) || 4000);
  const targetTraits = Number(query.targetTraits) || model.targetTraits || TARGET_TRAITS;

  const fixed = owned.filter((o) => keepOwned || o.core);
  const fixedSlots = fixed.reduce((s, b) => s + b.unit.slots, 0);

  const pool: InternalEntry[] = [];
  for (const u of model.units) {
    if (!u.tidx.length || exclude[u.name]) continue;
    const mine = ownedNames[u.name];
    if (mine) {
      if (!keepOwned && !mine.core) {
        pool.push({ unit: u, star: mine.star, buy: 0 });
      }
      continue;
    }
    if (u.gated && !unlocked[u.name]) continue;
    if (u.cost > maxCost && !(u.gated && unlocked[u.name])) continue;
    pool.push({ unit: u, star: 1, buy: u.cost });
  }

  for (const p of pool) {
    p.effort = p.buy ? EFFORT_BY_COST[p.unit.cost] ?? 2 : 0;
  }
  if (sortBy === 'strength') {
    pool.sort((a, b) => {
      const sa =
        strengthCtx?.unitStrength[a.unit.name] ?? COST_BASE_STRENGTH[a.unit.cost] ?? 50;
      const sb =
        strengthCtx?.unitStrength[b.unit.name] ?? COST_BASE_STRENGTH[b.unit.cost] ?? 50;
      return (
        b.unit.tidx.length - a.unit.tidx.length ||
        sb - sa ||
        (a.effort ?? 0) - (b.effort ?? 0)
      );
    });
  } else {
    pool.sort(
      (a, b) =>
        b.unit.tidx.length - a.unit.tidx.length ||
        (a.effort ?? 0) - (b.effort ?? 0) ||
        b.unit.cost - a.unit.cost
    );
  }

  const mins = model.traitNames.map((n) => model.traits[n].min);
  const wild = spatula + pan;
  const results: SolverResultItem[] = [];
  let timedOut = false;

  function evaluate(chosen: InternalEntry[]): SolverResultItem | null {
    const board = fixed.concat(chosen);
    const baseHolders = emblems.length ? assignEmblems(board, emblems) : [];
    if (emblems.length && !baseHolders) return null;
    const preCounts = countTraits(model, board, emblems, baseHolders || undefined);
    const wildPicks = applyWildcards(model, preCounts, spatula, pan, board);
    const allEmblems = emblems.concat(wildPicks.map((w) => w.emblem));
    const holders = allEmblems.length ? assignEmblems(board, allEmblems) : [];
    if (!holders) return null;

    const counts = countTraits(model, board, allEmblems, holders);
    const act = activeList(model, counts);
    if (act.length < targetTraits) return null;

    const wildViaMap = new Map<string, '金铲铲' | '金锅锅'>();
    for (const wp of wildPicks) wildViaMap.set(wp.emblem, wp.via);
    const annotatedHolders: EmblemAssignment[] = holders.map((h, idx) => {
      const via = idx >= emblems.length ? wildViaMap.get(h.emblem) : undefined;
      return via ? { ...h, via } : h;
    });

    const slots = board.reduce((s, b) => s + b.unit.slots, 0);
    const toResultUnit = (b: InternalEntry): BoardUnitResult => ({
      name: b.unit.name,
      cost: b.unit.cost,
      star: b.star,
      owned: Boolean(ownedNames[b.unit.name]),
      icon: b.unit.icon,
      tftCode: b.unit.tftCode,
      traits: b.unit.traits,
      slots: b.unit.slots,
    });

    const boardUnits = board.map(toResultUnit);
    const strength = computeBoardStrength(boardUnits, act.length, strengthCtx);

    return {
      board: boardUnits,
      buy: chosen.filter((c) => (c.buy ?? 0) > 0).map(toResultUnit),
      active: act.map((ti) => ({
        name: model.traitNames[ti],
        count: counts[ti],
        min: mins[ti],
      })),
      emblems: annotatedHolders,
      wildcards: wildPicks,
      slots,
      freeSlots: maxSlots - slots,
      effort: chosen.reduce((s, c) => s + (c.effort ?? 0), 0),
      buyCost: chosen.reduce((s, c) => s + (c.buy ?? 0), 0),
      cheapBuys: chosen.filter((c) => (c.buy ?? 0) > 0 && c.unit.cost <= 2).length,
      near: model.traitNames
        .map((n, ti) => ({ name: n, count: counts[ti], min: mins[ti] }))
        .filter((t) => t.count > 0 && t.count < t.min),
      ...strength,
    };
  }

  for (const p of pool) {
    const inc = p.unit.tidx.map((ti) =>
      model.traits[model.traitNames[ti]]?.isStarTrait ? p.star : 1
    );
    p.inc = inc;
    p.incSum = inc.reduce((a, b) => a + b, 0);
  }

  const maxR = Math.max(0, maxSlots);
  const nT = mins.length;
  const suffixInc: number[][] = new Array(pool.length + 1);
  const suffixEffort: number[][] = new Array(pool.length + 1);
  const suffixMaxEffort: number[][] = new Array(pool.length + 1);
  const suffixTrait: Int16Array[] = new Array(pool.length + 1);

  suffixEffort[pool.length] = [0];
  suffixMaxEffort[pool.length] = [0];
  for (let er0 = 1; er0 <= maxR; er0++) {
    suffixEffort[pool.length].push(Infinity);
    suffixMaxEffort[pool.length].push(-Infinity);
  }
  suffixTrait[pool.length] = new Int16Array(nT);

  for (let si = pool.length; si >= 0; si--) {
    const arr = pool
      .slice(si)
      .map((p) => p.incSum ?? 0)
      .sort((a, b) => b - a);
    const row = [0];
    for (let rr = 1; rr <= maxR; rr++) row.push(row[rr - 1] + (arr[rr - 1] || 0));
    suffixInc[si] = row;

    if (si < pool.length) {
      const ep = pool[si];
      const effortRow = suffixEffort[si + 1].slice();
      const maxEffortRow = suffixMaxEffort[si + 1].slice();
      for (let er = ep.unit.slots; er <= maxR; er++) {
        const withUnit = suffixEffort[si + 1][er - ep.unit.slots] + (ep.effort ?? 0);
        if (withUnit < effortRow[er]) effortRow[er] = withUnit;
        const maxWithUnit = suffixMaxEffort[si + 1][er - ep.unit.slots] + (ep.effort ?? 0);
        if (maxWithUnit > maxEffortRow[er]) maxEffortRow[er] = maxWithUnit;
      }
      suffixEffort[si] = effortRow;
      suffixMaxEffort[si] = maxEffortRow;

      const traitRow = Int16Array.from(suffixTrait[si + 1]);
      for (let tj = 0; tj < ep.unit.tidx.length; tj++) {
        traitRow[ep.unit.tidx[tj]] += (ep.inc ?? [])[tj] ?? 0;
      }
      suffixTrait[si] = traitRow;
    }
  }

  const topBuf = new Array<number>(maxR + 1);
  const buckets = new Int16Array(32);

  function greedyFill(actStart: number, budgetStart: number): number {
    let act = actStart;
    let budget = budgetStart;
    for (let d = 1; d < 32 && act < targetTraits; d++) {
      let n = buckets[d];
      while (n > 0 && budget >= d) {
        budget -= d;
        n--;
        act++;
      }
      if (n > 0) break;
    }
    return act;
  }

  function bound(counts: Int16Array, remSlots: number, start: number): number {
    let act = 0;
    buckets.fill(0);
    for (let i = 0; i < nT; i++) {
      const d0 = mins[i] - counts[i];
      if (d0 <= 0) {
        act++;
        continue;
      }
      const traitName = model.traitNames[i];
      const maxReach = model.traits[traitName]?.isStarTrait ? 3 : 1;
      const wildcardCanFinish =
        d0 <= maxReach &&
        ((spatula > 0 && (SPATULA_TRAITS as readonly string[]).includes(traitName)) ||
          (pan > 0 && (PAN_TRAITS as readonly string[]).includes(traitName)) ||
          (model.traits[traitName]?.isStarTrait && emblems.includes(traitName)));
      if (counts[i] + suffixTrait[start][i] >= mins[i] || wildcardCanFinish) {
        buckets[Math.min(d0, 31)]++;
      }
    }
    if (act >= targetTraits) return act;
    const r = Math.min(remSlots, maxR);
    if (greedyFill(act, suffixInc[start][r] + wild) < targetTraits) return 0;

    let filled = 0;
    let budget = wild;
    for (let pi = start; pi < pool.length; pi++) {
      const p = pool[pi];
      let u = 0;
      const inc = p.inc ?? [];
      for (let j = 0; j < inc.length; j++) {
        const ti = p.unit.tidx[j];
        const d = mins[ti] - counts[ti];
        if (d > 0) u += d < inc[j] ? d : inc[j];
      }
      if (!u) continue;
      if (filled < r) {
        topBuf[filled++] = u;
      } else {
        let mi = 0;
        for (let q = 1; q < r; q++) if (topBuf[q] < topBuf[mi]) mi = q;
        if (u > topBuf[mi]) topBuf[mi] = u;
      }
    }
    for (let q = 0; q < filled; q++) budget += topBuf[q];
    return greedyFill(act, budget);
  }

  let steps = 0;

  function search(k: number, minEffort: number, maxEffort: number) {
    const chosen: InternalEntry[] = [];
    let chosenEffort = 0;
    const counts = Int16Array.from(countTraits(model, fixed, emblems));

    function dfs(start: number, slotsLeft: number) {
      if (results.length >= limit) return;
      if ((++steps & 1023) === 0 && Date.now() > deadline) timedOut = true;
      if (timedOut) return;

      if (slotsLeft === 0) {
        if (chosenEffort > minEffort && chosenEffort <= maxEffort) {
          const r = evaluate(chosen);
          if (r) results.push(r);
        }
        return;
      }
      if (chosenEffort + suffixEffort[start][Math.min(slotsLeft, maxR)] > maxEffort) return;
      if (start >= pool.length || bound(counts, slotsLeft, start) < targetTraits) return;

      for (let i = start; i < pool.length; i++) {
        const p = pool[i];
        const effort = p.effort ?? 0;
        if (p.unit.slots > slotsLeft || chosenEffort + effort > maxEffort) continue;
        let useful = false;
        for (let j = 0; j < p.unit.tidx.length; j++) {
          const ti = p.unit.tidx[j];
          if (counts[ti] < mins[ti]) {
            useful = true;
            break;
          }
        }
        if (!useful) continue;

        const inc = p.inc ?? [];
        for (let j = 0; j < inc.length; j++) counts[p.unit.tidx[j]] += inc[j];
        chosen.push(p);
        chosenEffort += effort;
        dfs(i + 1, slotsLeft - p.unit.slots);
        chosenEffort -= effort;
        chosen.pop();
        for (let j = 0; j < inc.length; j++) counts[p.unit.tidx[j]] -= inc[j];
        if (timedOut || results.length >= limit) return;
      }
    }

    dfs(0, k);
  }

  function searchByEffort(k: number) {
    const minPossible = suffixEffort[0][k];
    const maxPossible = suffixMaxEffort[0][k];
    if (!Number.isFinite(minPossible) || !Number.isFinite(maxPossible)) return;
    let windowSize = Number(query.effortWindow);
    if (!(windowSize > 0)) windowSize = 5;
    let low = -0.5;
    let high = Math.min(maxPossible, minPossible + windowSize);
    while (true) {
      search(k, low, high);
      if (results.length >= limit || timedOut || high >= maxPossible) break;
      low = high;
      high = Math.min(maxPossible, high + windowSize);
    }
  }

  let minAdd = -1;
  const extraDepth = Number(query.extraDepth) || 0;
  for (let k = 0; k + fixedSlots <= boardCap; k++) {
    const before = results.length;
    searchByEffort(k);
    if (results.length > before && minAdd < 0) minAdd = k;
    if (minAdd >= 0 && k >= minAdd + extraDepth) break;
    if (timedOut) break;
  }

  if (sortBy === 'strength') {
    results.sort(
      (a, b) =>
        b.strengthScore - a.strengthScore ||
        a.slots - b.slots ||
        a.effort - b.effort ||
        a.buyCost - b.buyCost
    );
  } else {
    results.sort((a, b) => a.effort - b.effort || a.slots - b.slots || a.buyCost - b.buyCost);
  }
  return { results, minAdd, fixedSlots, maxSlots, timedOut };
}

function boardKey(r: SolverResultItem): string {
  return r.board
    .map((b) => b.name)
    .sort()
    .join('|');
}

export function recommend(model: SolverModel, rawQuery?: SolveQuery): RecommendOutput {
  const query = rawQuery || {};
  const sortBy: SortMode = query.sortBy || 'effort';
  const res = solveAdd(model, {
    extraDepth: 1,
    ...query,
    keepOwned: true,
    owned: (query.owned || []).map((o) => ({ ...o, core: true })),
  });
  const list = res.results;
  const picks: RecommendationCard[] = [];
  const used: Record<string, boolean> = {};

  function add(r: SolverResultItem | undefined, label: string, why: string) {
    if (!r) return null;
    const key = boardKey(r);
    if (used[key]) return null;
    used[key] = true;
    const card: RecommendationCard = { ...r, label, why };
    picks.push(card);
    return card;
  }

  const useEns = Boolean(query.ensemble && query.ensemble.length);
  const hasEnsemble = (r: SolverResultItem) => r.active.some((t) => t.name === ENSEMBLE_NAME);

  let first: RecommendationCard | null = null;
  if (sortBy === 'strength') {
    const topMetaText = list[0]?.matchedMeta
      ? `贴合金铲铲「${list[0].matchedMeta.name}」，后期战力上限最高`
      : '高费核心与主流强卡最多，后期战力最强';
    first = add(list[0], '强度最高', topMetaText);
  } else {
    first = add(list[0], '推荐', '最好凑：优先使用 3~5 费牌，减少回头找 1、2 费');
  }
  if (!first) return { picks, result: res };
  if (useEns && hasEnsemble(first)) {
    first.why =
      sortBy === 'strength'
        ? '战力领先，且已激活本局合奏——合奏计入 9 羁绊之一'
        : '最好凑，且已激活本局合奏——合奏计入 9 羁绊之一';
  }

  if (sortBy === 'strength') {
    const easiest = list
      .filter((r) => !used[boardKey(r)])
      .sort((a, b) => a.effort - b.effort || a.slots - b.slots || a.buyCost - b.buyCost)[0];
    add(easiest, '最好凑', '优先使用 3~5 费牌，成型最快');
  } else {
    const strongest = list
      .filter((r) => !used[boardKey(r)] && r.strengthScore > first.strengthScore)
      .sort((a, b) => b.strengthScore - a.strengthScore || a.effort - b.effort)[0];
    add(strongest, '强度最高', '高费强卡与主流阵容重合度更高');
  }

  const tight = list
    .filter((r) => !used[boardKey(r)] && r.slots < first.slots)
    .sort((a, b) => a.slots - b.slots || b.strengthScore - a.strengthScore)[0];
  add(tight, '最省人口', tight ? `仅需 ${tight.slots} 人口即可解锁` : '');

  const cheap = list
    .filter(
      (r) =>
        !used[boardKey(r)] &&
        r.buyCost < first.buyCost &&
        r.cheapBuys <= first.cheapBuys + 1 &&
        r.slots <= first.slots + 1
    )
    .sort((a, b) => a.buyCost - b.buyCost || b.strengthScore - a.strengthScore)[0];
  add(cheap, '最省经济', cheap ? `比首推少花 ${first.buyCost - cheap.buyCost} 金币` : '');

  const baseTraits = new Set(first.active.map((t) => t.name));
  const alt = list
    .filter((r) => !used[boardKey(r)] && r.slots <= first.slots)
    .map((r) => {
      const diffTraits = r.active.filter((t) => !baseTraits.has(t.name)).length;
      const shared = r.board.filter(
        (b) => !b.owned && first.board.some((f) => f.name === b.name)
      ).length;
      return {
        r,
        score:
          diffTraits * 3 +
          (r.buy.length - shared) +
          (sortBy === 'strength' ? r.strengthScore * 0.2 : -r.effort),
      };
    })
    .sort((a, b) => b.score - a.score)[0];
  if (alt) add(alt.r, '换条路线', '换一组弈子与羁绊，推荐牌刷不到时备用');

  if (useEns && !hasEnsemble(first)) {
    const ens = list.find((r) => !used[boardKey(r)] && hasEnsemble(r));
    if (ens) add(ens, '合奏路线', '激活本局合奏凑 3 人，合奏计入解锁羁绊');
  }

  return { picks, result: res };
}

function forEachCombo<T>(arr: T[], k: number, fn: (combo: T[]) => void) {
  const n = arr.length;
  if (k === 0) {
    fn([]);
    return;
  }
  if (k > n) return;
  const idx: number[] = [];
  for (let i = 0; i < k; i++) idx.push(i);
  for (;;) {
    fn(idx.map((x) => arr[x]));
    let p = k - 1;
    while (p >= 0 && idx[p] === n - k + p) p--;
    if (p < 0) break;
    idx[p]++;
    for (let q = p + 1; q < k; q++) idx[q] = idx[q - 1] + 1;
  }
}

export function solvePivot(baseModel: SolverModel, rawQuery?: PivotQuery): PivotOutput {
  const query = rawQuery || { comp: [] };
  const model = deriveEnsemble(baseModel, query.ensemble);
  const sortBy: SortMode = query.sortBy || 'effort';

  const compMap: Record<string, { unit: ModelUnit; star: number }> = {};
  for (const o of query.comp || []) {
    const u = model.byName[o?.name];
    if (u && !compMap[u.name]) compMap[u.name] = { unit: u, star: Number(o.star) || 1 };
  }

  const compNames = Object.keys(compMap);
  const targetTraits = Number(query.targetTraits) || model.targetTraits || TARGET_TRAITS;
  const emblems = (query.emblems || []).filter((n) => Boolean(model.traits[n]));
  const spatula = Number(query.spatula) || 0;
  const pan = Number(query.pan) || 0;
  const maxSlots = Number(query.maxSlots) || 9;
  const locked: Record<string, boolean> = {};
  for (const n of query.locked || []) {
    if (compMap[n]) locked[n] = true;
  }

  const deadline = Date.now() + (Number(query.timeBudgetMs) || 4000);
  const maxDepth = query.maxDepth == null ? 3 : Number(query.maxDepth);
  const mins = model.traitNames.map((n) => model.traits[n].min);

  const compEntries = compNames.map((n) => compMap[n]);
  const baseHolders =
    compEntries.length && emblems.length ? assignEmblems(compEntries, emblems) : [];
  const preCounts = countTraits(model, compEntries, emblems, baseHolders || undefined);
  const wildPicks = applyWildcards(model, preCounts, spatula, pan, compEntries);
  const allEmblems = emblems.concat(wildPicks.map((w) => w.emblem));
  const holders = compEntries.length ? assignEmblems(compEntries, allEmblems) : [];
  const counts = countTraits(model, compEntries, allEmblems, holders || undefined);
  const act = activeList(model, counts);
  const wildViaMap = new Map<string, '金铲铲' | '金锅锅'>();
  for (const wp of wildPicks) wildViaMap.set(wp.emblem, wp.via);
  const annotatedHolders: EmblemAssignment[] = (holders || []).map((h, idx) => {
    const via = idx >= emblems.length ? wildViaMap.get(h.emblem) : undefined;
    return via ? { ...h, via } : h;
  });

  const curSlots = compEntries.reduce((s, b) => s + b.unit.slots, 0);
  const curActive = act.map((ti) => ({
    name: model.traitNames[ti],
    count: counts[ti],
    min: mins[ti],
  }));

  const currentBoard: BoardUnitResult[] = compEntries.map((b) => ({
    name: b.unit.name,
    cost: b.unit.cost,
    star: b.star,
    owned: true,
    icon: b.unit.icon,
    tftCode: b.unit.tftCode,
    traits: b.unit.traits,
    slots: b.unit.slots,
  }));

  const current = {
    active: curActive,
    activeCount: act.length,
    slots: curSlots,
    emblems: annotatedHolders,
    wildcards: wildPicks,
    board: currentBoard,
  };

  if (act.length >= targetTraits && curSlots <= maxSlots && holders !== null) {
    return {
      targetTraits,
      alreadyOk: true,
      current,
      picks: [],
      minDrops: 0,
      maxDepth,
      timedOut: false,
    };
  }

  const droppable = compNames.filter((n) => !locked[n]);
  const unlockedSet = new Set(query.unlocked || []);
  const allSolutions: (SolverResultItem & { drop: string[]; add: BoardUnitResult[] })[] = [];
  let minDrops = -1;
  let timedOut = false;

  // 若当前人口已超标，至少要下掉超出的格子
  const startDepth = Math.max(0, Math.min(maxDepth, droppable.length));

  for (let d = startDepth; d <= Math.min(maxDepth, droppable.length); d++) {
    if (Date.now() > deadline) {
      timedOut = true;
      break;
    }
    const foundBefore = allSolutions.length;
    forEachCombo(droppable, d, (dropNames) => {
      if (Date.now() > deadline) {
        timedOut = true;
        return;
      }
      const dropSet = new Set(dropNames);
      const kept = compEntries
        .filter((e) => !dropSet.has(e.unit.name))
        .map((e) => ({ name: e.unit.name, star: e.star, core: true }));

      const keptSlots = kept.reduce((s, k) => s + (model.byName[k.name]?.slots || 1), 0);
      if (keptSlots > maxSlots) return;

      const sub = solveAdd(model, {
        ...query,
        owned: kept,
        keepOwned: true,
        exclude: Array.from(new Set([...(query.exclude || []), ...dropNames])),
        unlocked: Array.from(unlockedSet),
        extraDepth: 0,
        limit: 40,
        timeBudgetMs: Math.max(150, deadline - Date.now()),
      });
      if (sub.timedOut) timedOut = true;

      for (const r of sub.results) {
        const keptNames = new Set(kept.map((k) => k.name));
        const addUnits = r.board.filter((b) => !keptNames.has(b.name));
        allSolutions.push({
          ...r,
          drop: dropNames,
          add: addUnits,
        });
      }
    });

    if (allSolutions.length > foundBefore && minDrops < 0) {
      minDrops = d;
    }
    // 找到最少下牌数后，最多再往深搜 1 层以便找更优换阵，避免耗时过长
    if (minDrops >= 0 && d >= minDrops + 1) break;
  }

  if (sortBy === 'strength') {
    allSolutions.sort(
      (a, b) =>
        a.drop.length - b.drop.length ||
        b.strengthScore - a.strengthScore ||
        a.add.length - b.add.length ||
        a.effort - b.effort
    );
  } else {
    allSolutions.sort(
      (a, b) =>
        a.drop.length - b.drop.length ||
        a.add.length - b.add.length ||
        a.effort - b.effort ||
        a.buyCost - b.buyCost
    );
  }

  const picks: PivotCard[] = [];
  const usedKeys = new Set<string>();
  const addPick = (
    item: (SolverResultItem & { drop: string[]; add: BoardUnitResult[] }) | undefined,
    label: string,
    why: string
  ) => {
    if (!item) return null;
    const key = `${item.drop.slice().sort().join(',')}->${boardKey(item)}`;
    if (usedKeys.has(key)) return null;
    usedKeys.add(key);
    const card: PivotCard = { ...item, label, why };
    picks.push(card);
    return card;
  };

  const first = addPick(
    allSolutions[0],
    sortBy === 'strength' ? '最强改阵' : '推荐改阵',
    allSolutions[0]
      ? sortBy === 'strength'
        ? `下 ${allSolutions[0].drop.length} 张换 ${allSolutions[0].add.length} 张，保留最高阵容战力`
        : `下 ${allSolutions[0].drop.length} 张换 ${allSolutions[0].add.length} 张，最稳妥开启 9 羁绊`
      : ''
  );

  if (first) {
    if (sortBy === 'strength') {
      const easiest = allSolutions
        .filter((s) => !usedKeys.has(`${s.drop.slice().sort().join(',')}->${boardKey(s)}`))
        .sort((a, b) => a.drop.length - b.drop.length || a.effort - b.effort)[0];
      if (easiest) addPick(easiest, '最好凑', '换入的牌更容易搜到');
    }

    const cheap = allSolutions
      .filter((s) => !usedKeys.has(`${s.drop.slice().sort().join(',')}->${boardKey(s)}`) && s.buyCost < first.buyCost)
      .sort((a, b) => a.buyCost - b.buyCost || a.drop.length - b.drop.length)[0];
    if (cheap) addPick(cheap, '少花金币', `比首推少花 ${first.buyCost - cheap.buyCost} 金币`);

    const baseDropKey = first.drop.slice().sort().join(',');
    const alt = allSolutions.find(
      (s) =>
        !usedKeys.has(`${s.drop.slice().sort().join(',')}->${boardKey(s)}`) &&
        s.drop.slice().sort().join(',') !== baseDropKey
    );
    if (alt) addPick(alt, '换条路线', '下掉不同的弈子，保留你更想留的牌');

    const useEns = Boolean(query.ensemble && query.ensemble.length);
    const hasEns = (r: SolverResultItem) => r.active.some((t) => t.name === ENSEMBLE_NAME);
    if (useEns && !hasEns(first)) {
      const ens = allSolutions.find(
        (s) => !usedKeys.has(`${s.drop.slice().sort().join(',')}->${boardKey(s)}`) && hasEns(s)
      );
      if (ens) addPick(ens, '合奏路线', '利用本局合奏凑 3 人激活第 9 个羁绊');
    }
  }

  return {
    targetTraits,
    alreadyOk: false,
    current,
    picks,
    minDrops,
    maxDepth,
    timedOut,
  };
}

export function encodeTeamCode(
  units: { name: string; tftCode?: string }[],
  withSmeech = false,
  smeechTftCode = '42a'
): string {
  const seen = new Set<string>();
  const body: string[] = [];
  for (const u of units) {
    const code = (u.tftCode || '').toLowerCase();
    if (!code || seen.has(code) || body.length >= 10) continue;
    seen.add(code);
    body.push(code.padStart(3, '0'));
  }
  if (withSmeech && smeechTftCode && body.length < 10 && !seen.has(smeechTftCode.toLowerCase())) {
    body.push(smeechTftCode.toLowerCase().padStart(3, '0'));
  }
  if (!body.length) return '';
  return `02${body.join('').padEnd(30, '0')}TFTSet19`;
}

const TEAM_CODE_RE = /^02([0-9a-f]{30})(?:TFTSet19|None)$/i;

export function decodeTeamCode(code: string, model: SolverModel): ModelUnit[] {
  const m = TEAM_CODE_RE.exec(String(code || '').trim());
  if (!m) return [];
  const hex = m[1].toLowerCase();
  const out: ModelUnit[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 30; i += 3) {
    const chunk = hex.slice(i, i + 3);
    if (chunk === '000') continue;
    const u = model.byCode[chunk] || (model.self?.tftCode.toLowerCase() === chunk ? model.self : null);
    if (u && !seen.has(u.name)) {
      seen.add(u.name);
      out.push(u);
    }
  }
  return out;
}
