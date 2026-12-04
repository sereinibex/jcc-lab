import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Copy,
  Eye,
  Maximize2,
  Minus,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { MetaComp, S19Data, S19MetaData, S19Unit } from '../../types/s19';
import type { PersistedState, PinnedCardType } from '../../store/useAppStore';
import {
  buildSolverModel,
  buildStrengthContext,
  encodeTeamCode,
  recommend,
  solvePivot,
  type BoardUnitResult,
  type PivotCard,
  type RecommendationCard,
} from '../../engine/smeechSolver';
import { getUnlockMetaList } from '../../engine/unlockEvaluator';
import { UnitAvatar } from '../ui/Common';

interface FloatingOverlayCardProps {
  data: S19Data;
  metaData: S19MetaData;
  state: PersistedState;
  setState: React.Dispatch<React.SetStateAction<PersistedState>>;
  onToggleTheme: () => void;
  onToggleUnlocked: (name: string) => void;
  onExitOverlay: () => void;
  onSendCompToPivot: (unitNames: string[]) => void;
  onToast: (msg: string) => void;
}

type OverlayCompFilter = 'all' | 'strong' | 'smeech' | 'custom';
type OverlayUnlockFilter = 'locked' | 'cost7' | 'all';

const OPACITY_STEPS = [1, 0.88, 0.74];

export const FloatingOverlayCard: React.FC<FloatingOverlayCardProps> = ({
  data,
  metaData,
  state,
  setState,
  onToggleTheme,
  onToggleUnlocked,
  onExitOverlay,
  onSendCompToPivot,
  onToast,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [compFilter, setCompFilter] = useState<OverlayCompFilter>('all');
  const [compSearch, setCompSearch] = useState('');
  const [unlockFilter, setUnlockFilter] = useState<OverlayUnlockFilter>('locked');

  const model = useMemo(() => buildSolverModel(data), [data]);
  const strengthContext = useMemo(() => buildStrengthContext(metaData), [metaData]);
  const unitsByName = useMemo(() => {
    const m: Record<string, S19Unit> = {};
    for (const u of data.units) m[u.name] = u;
    return m;
  }, [data.units]);

  const allComps = useMemo(
    () => [...state.customComps, ...metaData.comps],
    [state.customComps, metaData.comps]
  );

  const filteredComps = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return allComps.filter((c) => {
      if (compFilter === 'strong' && !['S', 'A'].includes(c.tier.toUpperCase())) return false;
      if (compFilter === 'smeech' && !c.hasSmeech) return false;
      if (compFilter === 'custom' && c.source !== 'custom') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.units.some((u) => u.name.toLowerCase().includes(q))
      );
    });
  }, [allComps, compFilter, compSearch]);

  const selectedComp: MetaComp | null = useMemo(() => {
    if (!filteredComps.length) return null;
    if (state.pinnedCompId) {
      const hit = filteredComps.find((c) => c.id === state.pinnedCompId);
      if (hit) return hit;
    }
    return filteredComps[0];
  }, [filteredComps, state.pinnedCompId]);

  const smeechPicks: (RecommendationCard | PivotCard)[] = useMemo(() => {
    if (state.pinnedCardType !== 'smeech') return [];
    const emblemsArr: string[] = [];
    for (const [trait, count] of Object.entries(state.emblems)) {
      for (let i = 0; i < count; i++) emblemsArr.push(trait);
    }
    const ownedPayload = state.owned.map((name) => ({
      name,
      star: state.stars[name] || 1,
    }));
    const common = {
      emblems: emblemsArr,
      spatula: state.spatula,
      pan: state.pan,
      maxSlots: state.crown ? 10 : 9,
      unlocked: state.unlocked,
      ensemble: state.ensemble && state.ensembleOn ? state.ensemble : null,
      sortBy: state.smeechSortBy,
      strengthContext,
      timeBudgetMs: 2500,
    };
    if (state.smeechMode === 'pivot') {
      return solvePivot(model, { ...common, comp: ownedPayload, locked: state.locked }).picks;
    }
    return recommend(model, { ...common, owned: ownedPayload }).picks;
  }, [
    state.pinnedCardType,
    state.emblems,
    state.owned,
    state.stars,
    state.spatula,
    state.pan,
    state.crown,
    state.unlocked,
    state.ensemble,
    state.ensembleOn,
    state.smeechSortBy,
    state.smeechMode,
    state.locked,
    model,
    strengthContext,
  ]);

  const activeSmeechCard =
    smeechPicks[state.pinnedSmeechIndex] || smeechPicks[0] || null;

  const unlockList = useMemo(() => getUnlockMetaList(data), [data]);
  const unlockedSet = useMemo(() => new Set(state.unlocked), [state.unlocked]);
  const filteredUnlocks = useMemo(() => {
    return unlockList.filter((item) => {
      if (unlockFilter === 'locked' && unlockedSet.has(item.unit.name)) return false;
      if (unlockFilter === 'cost7' && item.unit.cost !== 7) return false;
      return true;
    });
  }, [unlockList, unlockFilter, unlockedSet]);

  const toggleCollapse = async () => {
    const next = !collapsed;
    setCollapsed(next);
    await window.desktopAPI?.setCollapsed(next);
  };

  const cycleOpacity = async () => {
    const idx = OPACITY_STEPS.findIndex((v) => Math.abs(v - state.overlayOpacity) < 0.04);
    const next = OPACITY_STEPS[(idx + 1) % OPACITY_STEPS.length];
    setState((s) => ({ ...s, overlayOpacity: next }));
    await window.desktopAPI?.setOpacity(next);
  };

  const copyCode = async (units: { name: string; tftCode?: string }[], withSmeech: boolean) => {
    const code = encodeTeamCode(units, withSmeech, model.self?.tftCode || '42a');
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      onToast(withSmeech ? '已复制（含史密奇）' : '已复制阵容码');
    } catch {
      onToast(`阵容码：${code}`);
    }
  };

  if (collapsed) {
    return (
      <div className="h-screen w-screen flex items-center justify-between px-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] drag-region">
        <div className="flex items-center gap-2 min-w-0">
          <img src="./icons/icon-192.png" alt="S19" className="h-5 w-5 rounded" />
          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
            {state.pinnedCardType === 'comps' && selectedComp
              ? `[${selectedComp.tier}] ${selectedComp.name}`
              : state.pinnedCardType === 'smeech' && activeSmeechCard
                ? `${activeSmeechCard.label} · ${activeSmeechCard.strengthGrade}`
                : `S19 解锁 (${state.unlocked.length}/32)`}
          </span>
        </div>
        <div className="flex items-center gap-1 no-drag">
          <button
            type="button"
            onClick={toggleCollapse}
            className="rounded-lg bg-[var(--accent-solid)] px-2 py-1 text-[11px] font-semibold text-[var(--accent-solid-fg)]"
          >
            展开
          </button>
          <button
            type="button"
            onClick={onExitOverlay}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] text-[var(--text-secondary)]"
          >
            选配
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden">
      {/* Draggable Title & Tab Strip */}
      <header className="flex items-center justify-between gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 drag-region">
        <div className="flex items-center gap-1 no-drag">
          {(
            [
              ['comps', '阵容'],
              ['smeech', '史密奇'],
              ['unlocks', '解锁'],
            ] as [PinnedCardType, string][]
          ).map(([id, label]) => {
            const on = state.pinnedCardType === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setState((s) => ({ ...s, pinnedCardType: id }))}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                  on
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 no-drag">
          <button
            type="button"
            onClick={cycleOpacity}
            className="flex h-6 items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 text-[10px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="切换透明度"
          >
            <Eye className="h-3 w-3" />
            {Math.round(state.overlayOpacity * 100)}%
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="切换浅色/深色"
          >
            {state.theme === 'light' ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={toggleCollapse}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="收起成小胶囊"
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onExitOverlay}
            className="flex h-6 items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 text-[10px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            title="回到完整选配界面"
          >
            <Maximize2 className="h-2.5 w-2.5" />
            选配
          </button>
          <button
            type="button"
            onClick={() => void window.desktopAPI?.close()}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--accent-rose-soft)] hover:text-[var(--accent-rose)]"
            title="关闭"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Overlay Body */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {state.pinnedCardType === 'comps' && (
          <>
            {/* Compact Filter + Search */}
            <div className="space-y-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={compSearch}
                  onChange={(e) => setCompSearch(e.target.value)}
                  placeholder="快速筛阵容 / 棋子"
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
                />
              </div>
              <div className="flex gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    ['all', '全部'],
                    ['strong', 'S/A'],
                    ['smeech', '史密奇'],
                    ['custom', '收藏'],
                  ] as [OverlayCompFilter, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCompFilter(k)}
                    className={`shrink-0 rounded-md px-2 py-1 text-[11px] font-medium ${
                      compFilter === k
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Comp Selector Strip */}
            <div className="flex gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {filteredComps.map((c) => {
                const active = selectedComp?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setState((s) => ({ ...s, pinnedCompId: c.id }))}
                    className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    [{c.source === 'custom' ? '藏' : c.tier}] {c.name}
                  </button>
                );
              })}
            </div>

            {selectedComp ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2.5 shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-[var(--accent-solid)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-solid-fg)]">
                        {selectedComp.source === 'custom' ? '收藏' : selectedComp.tier}
                      </span>
                      <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                        {selectedComp.name}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[var(--text-muted)] tabular-nums">
                      {selectedComp.avgRank != null ? `均名 ${selectedComp.avgRank.toFixed(2)} · ` : ''}
                      {selectedComp.top4Rate != null ? `前四 ${(selectedComp.top4Rate * 100).toFixed(1)}% · ` : ''}
                      {selectedComp.top1Rate != null ? `登顶 ${(selectedComp.top1Rate * 100).toFixed(1)}%` : ''}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {selectedComp.units.map((cu) => {
                    const u = unitsByName[cu.name];
                    if (!u) return null;
                    return (
                      <div
                        key={cu.name}
                        className={`relative flex flex-col items-center rounded-lg border p-1 ${
                          cu.isCarry
                            ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <UnitAvatar unit={u} size="sm" />
                        <span className="mt-0.5 w-full truncate text-center text-[9px] font-medium text-[var(--text-primary)]">
                          {cu.name}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {selectedComp.unlockUnits.length > 0 && (
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1 text-[10px]">
                    {selectedComp.unlockUnits.map((uName) => (
                      <div key={uName} className="text-[var(--text-secondary)]">
                        <b className="text-[var(--accent-blue)]">{uName}：</b>
                        {unitsByName[uName]?.unlockDesc}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      copyCode(
                        selectedComp.units
                          .map((u) => unitsByName[u.name])
                          .filter((x): x is S19Unit => Boolean(x)),
                        false
                      )
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 text-[11px] font-medium text-[var(--text-primary)]"
                  >
                    <Copy className="h-3 w-3" />
                    复制阵容码
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSendCompToPivot(selectedComp.units.map((u) => u.name));
                      onExitOverlay();
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--accent-solid)] py-1.5 text-[11px] font-semibold text-[var(--accent-solid-fg)]"
                  >
                    <Sparkles className="h-3 w-3" />
                    改阵解锁
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">无匹配阵容</div>
            )}
          </>
        )}

        {state.pinnedCardType === 'smeech' && (
          <>
            <div className="flex gap-1 overflow-x-auto no-scrollbar">
              {smeechPicks.map((p, idx) => (
                <button
                  key={`${p.label}-${idx}`}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, pinnedSmeechIndex: idx }))}
                  className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                    (activeSmeechCard && smeechPicks.indexOf(activeSmeechCard) === idx)
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {p.label} · {p.strengthGrade}
                </button>
              ))}
            </div>

            {activeSmeechCard ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2.5 shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--text-primary)]">
                    {activeSmeechCard.label}（{activeSmeechCard.active.length} 羁绊 · {activeSmeechCard.slots}人口）
                  </span>
                  <span className="font-semibold text-[var(--accent-blue)]">
                    战力 {activeSmeechCard.strengthGrade} · {activeSmeechCard.strengthScore}
                  </span>
                </div>

                {'drop' in activeSmeechCard && (activeSmeechCard as PivotCard).drop.length > 0 && (
                  <div className="rounded-lg bg-[var(--bg-subtle)] p-1.5 text-[11px] text-[var(--text-secondary)]">
                    <span className="text-[var(--accent-rose)] font-semibold">下：</span>
                    {(activeSmeechCard as PivotCard).drop.join('、')}
                    <span className="mx-1.5">→</span>
                    <span className="text-[var(--accent-emerald)] font-semibold">上：</span>
                    {(activeSmeechCard as PivotCard).add.map((u) => u.name).join('、')}
                  </div>
                )}

                <div className="grid grid-cols-5 gap-1.5">
                  {activeSmeechCard.board.map((u: BoardUnitResult) => (
                    <div
                      key={u.name}
                      className="flex flex-col items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
                    >
                      <UnitAvatar unit={u} size="sm" />
                      <span className="mt-0.5 w-full truncate text-center text-[9px] font-medium text-[var(--text-primary)]">
                        {u.name}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1">
                  {activeSmeechCard.active.map((t) => (
                    <span
                      key={t.name}
                      className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-primary)]"
                    >
                      {t.name} {t.count}/{t.min}
                    </span>
                  ))}
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyCode(activeSmeechCard.board, false)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 text-[11px] font-medium"
                  >
                    <Copy className="h-3 w-3" />
                    复制阵容码
                  </button>
                  <button
                    type="button"
                    onClick={() => copyCode(activeSmeechCard.board, true)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--accent-solid)] py-1.5 text-[11px] font-semibold text-[var(--accent-solid-fg)]"
                  >
                    <Sparkles className="h-3 w-3" />
                    含史密奇复制
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-center text-xs text-[var(--text-muted)]">
                暂无求解结果，请点右上角「选配」调整条件。
              </div>
            )}
          </>
        )}

        {state.pinnedCardType === 'unlocks' && (
          <>
            <div className="flex gap-1">
              {(
                [
                  ['locked', '未解锁'],
                  ['cost7', '7费'],
                  ['all', '全部32张'],
                ] as [OverlayUnlockFilter, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setUnlockFilter(k)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    unlockFilter === k
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              {filteredUnlocks.map((item) => {
                const done = unlockedSet.has(item.unit.name);
                return (
                  <div
                    key={item.unit.id}
                    className={`flex items-start gap-2 rounded-xl border p-2 ${
                      done
                        ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                    }`}
                  >
                    <UnitAvatar unit={item.unit} size="xs" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                        {item.unit.name} · {item.unit.cost}费
                      </div>
                      <p className="text-[10px] leading-snug text-[var(--text-secondary)]">
                        {item.unit.unlockDesc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleUnlocked(item.unit.name)}
                      className="shrink-0 p-1 text-[var(--text-muted)]"
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)]" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Subtle Bottom Hint */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-center text-[10px] text-[var(--text-muted)]">
        Alt+Q 快速显隐 · 拖动顶栏移动（游戏内建议使用无边框全屏）
      </footer>
    </div>
  );
};
