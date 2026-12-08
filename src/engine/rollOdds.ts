import type { S19Data } from '../types/s19';

export type RollCost = 1 | 2 | 3 | 4 | 5;

export interface RollOddsInput {
  level: number;
  cost: RollCost;
  owned: number;
  contested: number;
  otherSameCostTaken: number;
  gold: number;
  unlockedSameCost?: number;
}

export interface RollOddsGoldPoint {
  gold: number;
  probTarget: number;
  probOne: number;
}

export interface RollOddsResult {
  level: number;
  cost: RollCost;
  shopCostProb: number;
  poolPerChamp: number;
  champCount: number;
  totalPool: number;
  remainingInPool: number;
  targetStar: 2 | 3;
  copiesNeededForTarget: number;
  copiesNeededFor3Star: number;
  probAtLeastOne: number;
  probReachTarget: number;
  probReach3Star: number;
  expectedGoldForOne: number | null;
  expectedGoldForTarget: number | null;
  expectedGoldFor3Star: number | null;
  goldCurve: RollOddsGoldPoint[];
}

function parsePercentValue(raw: string | undefined): number {
  if (!raw || raw === '-') return 0;
  const n = parseFloat(raw.replace('%', ''));
  return Number.isFinite(n) ? n / 100 : 0;
}

export function getShopCostProb(data: S19Data, level: number, cost: RollCost): number {
  const row = (data.reference?.shopRates || []).find((r) => r.level === level);
  if (!row) return 0;
  return parsePercentValue(row.probs[cost - 1]);
}

function runRollMarkov(
  rolls: number,
  maxNeeded: number,
  shopCostProb: number,
  poolPerChamp: number,
  totalPool: number,
  takenTarget: number,
  takenOthers: number
): Float64Array {
  // State vector dp[k] = probability of having found exactly k copies of target champion (capped at maxNeeded)
  const cap = Math.max(0, maxNeeded);
  let dp = new Float64Array(cap + 1);
  dp[0] = 1;

  if (cap === 0 || rolls <= 0 || shopCostProb <= 0) {
    return dp;
  }

  const totalRemainingBase = Math.max(0, totalPool - takenTarget - takenOthers);
  const targetRemainingBase = Math.max(0, poolPerChamp - takenTarget);
  if (targetRemainingBase <= 0 || totalRemainingBase <= 0) {
    return dp;
  }

  const slots = rolls * 5;
  for (let s = 0; s < slots; s++) {
    const next = new Float64Array(cap + 1);
    next[cap] = dp[cap];
    for (let k = 0; k < cap; k++) {
      const pStay = dp[k];
      if (pStay <= 0) continue;
      const remTarget = Math.max(0, targetRemainingBase - k);
      const remTotal = Math.max(remTarget, totalRemainingBase - k);
      const pHit =
        remTarget > 0 && remTotal > 0
          ? Math.min(1, shopCostProb * (remTarget / remTotal))
          : 0;
      next[k] += pStay * (1 - pHit);
      next[k + 1] += pStay * pHit;
    }
    dp = next;
  }
  return dp;
}

function calcExpectedGold(
  need: number,
  shopCostProb: number,
  poolPerChamp: number,
  totalPool: number,
  takenTarget: number,
  takenOthers: number
): number | null {
  if (need <= 0) return 0;
  if (shopCostProb <= 0) return null;
  const targetRemainingBase = Math.max(0, poolPerChamp - takenTarget);
  const totalRemainingBase = Math.max(targetRemainingBase, totalPool - takenTarget - takenOthers);
  if (targetRemainingBase < need) return null;

  let expectedSlots = 0;
  for (let k = 0; k < need; k++) {
    const remTarget = targetRemainingBase - k;
    const remTotal = Math.max(remTarget, totalRemainingBase - k);
    if (remTarget <= 0 || remTotal <= 0) return null;
    const pHit = shopCostProb * (remTarget / remTotal);
    if (pHit <= 0) return null;
    expectedSlots += 1 / pHit;
  }
  return Number(((expectedSlots / 5) * 2).toFixed(1));
}

export function calculateRollOdds(input: RollOddsInput, data: S19Data): RollOddsResult {
  const level = Math.max(2, Math.min(10, Math.round(input.level)));
  const cost = input.cost;
  const poolSizes = data.reference?.poolSizes || [30, 25, 18, 10, 9];
  const poolPerChamp = poolSizes[cost - 1] ?? 10;

  const baseChampCount =
    data.units.filter((u) => u.cost === cost && !u.needUnlock).length ||
    (cost === 1 ? 14 : cost === 2 ? 13 : cost === 3 ? 14 : cost === 4 ? 13 : 8);
  const champCount = baseChampCount + Math.max(0, Math.round(input.unlockedSameCost || 0));
  const totalPool = champCount * poolPerChamp;

  const owned = Math.max(0, Math.min(9, Math.round(input.owned)));
  const contested = Math.max(0, Math.min(poolPerChamp, Math.round(input.contested)));
  const otherSameCostTaken = Math.max(0, Math.round(input.otherSameCostTaken));
  const gold = Math.max(0, Math.round(input.gold));
  const rolls = Math.floor(gold / 2);

  const takenTarget = Math.min(poolPerChamp, owned + contested);
  const remainingInPool = Math.max(0, poolPerChamp - takenTarget);
  const shopCostProb = getShopCostProb(data, level, cost);

  const targetStar: 2 | 3 = owned < 3 ? 2 : 3;
  const copiesNeededForTarget = targetStar === 2 ? 3 - owned : Math.max(0, 9 - owned);
  const copiesNeededFor3Star = Math.max(0, 9 - owned);

  const maxNeed = Math.max(1, copiesNeededFor3Star);
  const dp = runRollMarkov(
    rolls,
    maxNeed,
    shopCostProb,
    poolPerChamp,
    totalPool,
    takenTarget,
    otherSameCostTaken
  );

  const sumFrom = (dist: Float64Array, threshold: number): number => {
    if (threshold <= 0) return 1;
    let total = 0;
    for (let k = threshold; k < dist.length; k++) total += dist[k];
    return Math.min(1, Math.max(0, total));
  };

  const probAtLeastOne = sumFrom(dp, 1);
  const probReachTarget = sumFrom(dp, copiesNeededForTarget);
  const probReach3Star = sumFrom(dp, copiesNeededFor3Star);

  const curveCheckpoints = [10, 20, 30, 40, 50, 70];
  const goldCurve: RollOddsGoldPoint[] = curveCheckpoints.map((g) => {
    const dpG = runRollMarkov(
      Math.floor(g / 2),
      Math.max(1, copiesNeededForTarget),
      shopCostProb,
      poolPerChamp,
      totalPool,
      takenTarget,
      otherSameCostTaken
    );
    return {
      gold: g,
      probTarget: sumFrom(dpG, copiesNeededForTarget),
      probOne: sumFrom(dpG, 1),
    };
  });

  return {
    level,
    cost,
    shopCostProb,
    poolPerChamp,
    champCount,
    totalPool,
    remainingInPool,
    targetStar,
    copiesNeededForTarget,
    copiesNeededFor3Star,
    probAtLeastOne,
    probReachTarget,
    probReach3Star,
    expectedGoldForOne: calcExpectedGold(
      1,
      shopCostProb,
      poolPerChamp,
      totalPool,
      takenTarget,
      otherSameCostTaken
    ),
    expectedGoldForTarget: calcExpectedGold(
      copiesNeededForTarget,
      shopCostProb,
      poolPerChamp,
      totalPool,
      takenTarget,
      otherSameCostTaken
    ),
    expectedGoldFor3Star: calcExpectedGold(
      copiesNeededFor3Star,
      shopCostProb,
      poolPerChamp,
      totalPool,
      takenTarget,
      otherSameCostTaken
    ),
    goldCurve,
  };
}
