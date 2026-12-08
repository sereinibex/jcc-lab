import React, { useMemo, useState } from 'react';
import { Calculator, Dices, Minus, Plus } from 'lucide-react';
import type { S19Data } from '../../types/s19';
import { calculateRollOdds, type RollCost } from '../../engine/rollOdds';

interface RollOddsCalculatorProps {
  data: S19Data;
  unlockedNames?: string[];
}

const DEFAULT_LEVEL_FOR_COST: Record<RollCost, number> = {
  1: 4,
  2: 6,
  3: 7,
  4: 8,
  5: 9,
};

const COSTS: RollCost[] = [1, 2, 3, 4, 5];
const LEVELS = [3, 4, 5, 6, 7, 8, 9, 10];
const GOLD_PRESETS = [10, 20, 30, 50, 70];

function formatPct(p: number): string {
  return `${(p * 100).toFixed(1)}%`;
}

function probToneClass(p: number): string {
  if (p >= 0.75) return 'text-[var(--accent-emerald)]';
  if (p >= 0.45) return 'text-[var(--accent-blue)]';
  if (p >= 0.2) return 'text-[var(--accent-amber)]';
  return 'text-[var(--accent-rose)]';
}

function barFillClass(p: number): string {
  if (p >= 0.75) return 'bg-[var(--accent-emerald)]';
  if (p >= 0.45) return 'bg-[var(--accent-blue)]';
  if (p >= 0.2) return 'bg-[var(--accent-amber)]';
  return 'bg-[var(--accent-rose)]';
}

export const RollOddsCalculator: React.FC<RollOddsCalculatorProps> = ({
  data,
  unlockedNames = [],
}) => {
  const [cost, setCost] = useState<RollCost>(4);
  const [level, setLevel] = useState<number>(8);
  const [owned, setOwned] = useState<number>(1);
  const [contested, setContested] = useState<number>(0);
  const [otherSameCostTaken, setOtherSameCostTaken] = useState<number>(10);
  const [gold, setGold] = useState<number>(30);

  const unlockedSameCost = useMemo(() => {
    const unlockedSet = new Set(unlockedNames);
    return data.units.filter(
      (u) => u.cost === cost && u.needUnlock && unlockedSet.has(u.name)
    ).length;
  }, [data.units, cost, unlockedNames]);

  const result = useMemo(
    () =>
      calculateRollOdds(
        {
          level,
          cost,
          owned,
          contested,
          otherSameCostTaken,
          gold,
          unlockedSameCost,
        },
        data
      ),
    [level, cost, owned, contested, otherSameCostTaken, gold, unlockedSameCost, data]
  );

  const handleSelectCost = (nextCost: RollCost) => {
    setCost(nextCost);
    setLevel(DEFAULT_LEVEL_FOR_COST[nextCost]);
    const nextPool = (data.reference?.poolSizes || [30, 25, 18, 10, 9])[nextCost - 1] ?? 10;
    setContested((c) => Math.min(c, Math.max(0, nextPool - owned)));
  };

  const poolInsufficient = result.remainingInPool < result.copiesNeededForTarget;

  return (
    <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:p-4 shadow-[var(--shadow-card)] space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
            <Dices className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              S19 D 牌概率计算器
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              按 S19 卡池张数（共 {result.champCount} 种 {cost} 费卡，单卡池 {result.poolPerChamp} 张）精确计算
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {[
            { label: '差1张2★', ownedVal: 2 },
            { label: '差2张3★', ownedVal: 7 },
            { label: '差1张3★', ownedVal: 8 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setOwned(preset.ownedVal)}
              className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                owned === preset.ownedVal
                  ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Left Controls */}
        <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
          {/* Cost + Level */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">目标弈子费用</div>
            <div className="grid grid-cols-5 gap-1.5">
              {COSTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleSelectCost(c)}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    cost === c
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {c} 费
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[var(--text-secondary)]">当前人口等级</span>
              <span className="tabular-nums font-semibold text-[var(--accent-blue)]">
                单格概率 {(result.shopCostProb * 100).toFixed(0)}%
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1 sm:grid-cols-8">
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setLevel(lv)}
                  className={`rounded-lg py-1 text-xs font-semibold tabular-nums transition ${
                    level === lv
                      ? 'bg-[var(--accent-blue)] text-white'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  Lv.{lv}
                </button>
              ))}
            </div>
          </div>

          {/* Steppers */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
              <div className="text-[10px] text-[var(--text-muted)]">手里已有</div>
              <div className="mt-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setOwned((v) => Math.max(0, v - 1))}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  aria-label="减少已有张数"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {owned}
                </span>
                <button
                  type="button"
                  onClick={() => setOwned((v) => Math.min(8, v + 1))}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  aria-label="增加已有张数"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
              <div className="text-[10px] text-[var(--text-muted)]">同行已拿</div>
              <div className="mt-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setContested((v) => Math.max(0, v - 1))}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  aria-label="减少同行张数"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {contested}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setContested((v) => Math.min(result.poolPerChamp, v + 1))
                  }
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  aria-label="增加同行张数"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
              <div className="text-[10px] text-[var(--text-muted)]">同费已被拿</div>
              <div className="mt-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setOtherSameCostTaken((v) => Math.max(0, v - 5))}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  aria-label="减少同费已被拿"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {otherSameCostTaken}
                </span>
                <button
                  type="button"
                  onClick={() => setOtherSameCostTaken((v) => Math.min(80, v + 5))}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  aria-label="增加同费已被拿"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Gold Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-secondary)]">预算金币（{Math.floor(gold / 2)} 次刷新）</span>
              <span className="font-bold tabular-nums text-[var(--accent-amber)]">{gold} 金币</span>
            </div>
            <input
              type="range"
              min={2}
              max={100}
              step={2}
              value={gold}
              onChange={(e) => setGold(Number(e.target.value))}
              className="w-full accent-[var(--accent-blue)]"
            />
            <div className="flex flex-wrap gap-1">
              {GOLD_PRESETS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGold(g)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums transition ${
                    gold === g
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {g}G
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Output Panel */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
          {result.shopCostProb <= 0 ? (
            <div className="rounded-xl border border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] p-3 text-xs text-[var(--accent-amber)]">
              Lv.{level} 商店刷不出 {cost} 费弈子（概率 0%），请提高人口等级。
            </div>
          ) : poolInsufficient ? (
            <div className="rounded-xl border border-[var(--accent-rose)]/40 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose)]">
              卡池仅剩 <b>{result.remainingInPool}</b> 张，不足以凑齐 {result.targetStar}★（还需{' '}
              <b>{result.copiesNeededForTarget}</b> 张）。
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2 tabular-nums">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
              <div className="text-[11px] text-[var(--text-muted)]">
                追出 {result.targetStar}★ 概率（还差 {result.copiesNeededForTarget} 张）
              </div>
              <div className={`mt-0.5 text-xl font-bold ${probToneClass(result.probReachTarget)}`}>
                {formatPct(result.probReachTarget)}
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                期望花费：
                {result.expectedGoldForTarget != null ? `约 ${result.expectedGoldForTarget}G` : '不可达'}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
              <div className="text-[11px] text-[var(--text-muted)]">至少 D 到 1 张概率</div>
              <div className={`mt-0.5 text-xl font-bold ${probToneClass(result.probAtLeastOne)}`}>
                {formatPct(result.probAtLeastOne)}
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                池内剩余：{result.remainingInPool} / {result.poolPerChamp} 张
              </div>
            </div>
          </div>

          {result.targetStar === 2 && result.copiesNeededFor3Star > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Calculator className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                直接追 3★ 概率（差 {result.copiesNeededFor3Star} 张）
              </span>
              <span className="font-bold text-[var(--text-primary)]">
                {formatPct(result.probReach3Star)}
                {result.expectedGoldFor3Star != null && (
                  <span className="ml-1.5 font-normal text-[var(--text-muted)]">
                    （约 {result.expectedGoldFor3Star}G）
                  </span>
                )}
              </span>
            </div>
          )}

          {/* Multi-gold comparison curve */}
          <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              各金币预算达成 {result.targetStar}★ 概率对比
            </div>
            <div className="space-y-1.5">
              {result.goldCurve.map((pt) => (
                <div key={pt.gold} className="flex items-center gap-2 text-[11px] tabular-nums">
                  <span
                    className={`w-8 shrink-0 font-semibold ${
                      pt.gold === gold ? 'text-[var(--accent-blue)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {pt.gold}G
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className={`h-full rounded-full transition-all ${barFillClass(pt.probTarget)}`}
                      style={{ width: `${Math.max(2, Math.round(pt.probTarget * 100))}%` }}
                    />
                  </div>
                  <span className="w-12 shrink-0 text-right font-semibold text-[var(--text-primary)]">
                    {formatPct(pt.probTarget)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
