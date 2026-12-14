import {
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
  Music,
  Search,
  Trash2,
  X,
  Zap
} from 'lucide-react';
import {
  type BoardUnitResult,
  type PivotCard
} from '../../engine/smeechSolver';
import type {
  SmeechMode,
  SmeechSortBy
} from '../../store/useAppStore';
import { costBadgeClass, UnitAvatar } from '../ui/Common';
import { COST_FILTERS } from './OverlayTypes';
import { type OverlayModel } from './useOverlay';

export function OverlaySolver({ model }: { model: OverlayModel }) {
  const {
    activeEnsembleUnits, activeSmeechCard, costFilter, ensembleSet, handleCycleStar, handleToggleLock,
    handleToggleUnit, isWideSmeech, onInspectTrait, onInspectUnit, pickerExpanded, pickerUnits,
    selectedSet, setCostFilter, setEmblemOpen, setEnsembleOpen, setPickerExpanded, setState,
    setUnitSearch, smeechPicks, solverError, solving, state, totalEmblems, traitsByName, unitSearch,
    unitsByName,
  } = model;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3">
      <div className={isWideSmeech ? 'grid grid-cols-[1.05fr_0.95fr] gap-3 items-start' : 'space-y-2.5'}>
        {/* Left: Controls & Picker */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5">
              {(
                [
                  ['add', '补牌'],
                  ['pivot', '改阵'],
                ] as [SmeechMode, string][]
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, smeechMode: m }))}
                  className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                    state.smeechMode === m
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5">
              {(
                [
                  ['strength', '强度', Flame],
                  ['effort', '好凑', Zap],
                ] as [SmeechSortBy, string, typeof Flame][]
              ).map(([k, label, Icon]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, smeechSortBy: k }))}
                  className={`inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 text-xs font-semibold ${
                    state.smeechSortBy === k
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-blue)] shadow-xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setState((s) => ({ ...s, crown: !s.crown }))}
              className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                state.crown
                  ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              {state.crown ? '10' : '+1'}
            </button>

            <button
              type="button"
              onClick={() => setEnsembleOpen(true)}
              className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                activeEnsembleUnits
                  ? 'border-[var(--accent-purple)] bg-[var(--accent-purple-soft)] text-[var(--accent-purple)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
              合奏
            </button>

            <button
              type="button"
              onClick={() => setEmblemOpen(true)}
              className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                totalEmblems > 0
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              纹章{totalEmblems > 0 ? `(${totalEmblems})` : ''}
            </button>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                {state.smeechMode === 'pivot' ? '当前阵容' : '必留棋子'} ({state.owned.length})
              </span>
              <div className="flex items-center gap-2">
                {state.owned.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setState((s) => ({ ...s, owned: [], locked: [] }))}
                    className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    清空
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPickerExpanded((v) => !v)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--accent-blue)]"
                >
                  {pickerExpanded ? '收起棋子表' : '展开选牌'}
                  {pickerExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {state.owned.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {state.owned.map((name) => {
                  const u = unitsByName[name];
                  if (!u) return null;
                  const hasKdaEmblem = (state.emblems['K/DA'] || 0) > 0 || state.spatula > 0;
                  const showStar = u.traits.includes('K/DA') || hasKdaEmblem;
                  const isLocked = state.smeechMode === 'pivot' && state.locked.includes(name);
                  const star = state.stars[name] || 1;
                  return (
                    <span
                      key={name}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] ${
                        isLocked
                          ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <span className="font-medium">{name}</span>
                      {showStar && (
                        <button
                          type="button"
                          onClick={() => handleCycleStar(name)}
                          className="font-bold text-[var(--accent-purple)]"
                          title="切换星级（K/DA 按星级计数）"
                        >
                          ★{star}
                        </button>
                      )}
                      {state.smeechMode === 'pivot' && (
                        <button
                          type="button"
                          onClick={() => handleToggleLock(name)}
                          className={`rounded px-1 text-[10px] font-semibold ${
                            isLocked
                              ? 'bg-[var(--accent-amber)] text-white'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                          }`}
                        >
                          {isLocked ? '锁' : '○'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleUnit(u)}
                        className="text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
                      >
                        ✕
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={unitSearch}
                onChange={(e) => setUnitSearch(e.target.value)}
                placeholder="搜弈子 / 羁绊 / 拼音直接添加..."
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
              />
              {unitSearch && (
                <button
                  type="button"
                  onClick={() => setUnitSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {(pickerExpanded || unitSearch.trim().length > 0) && (
              <div className="space-y-1.5 pt-1">
                {!unitSearch.trim() && (
                  <div className="flex flex-wrap gap-1">
                    {COST_FILTERS.map((c) => (
                      <button
                        key={String(c)}
                        type="button"
                        onClick={() => setCostFilter(c)}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                          costFilter === c
                            ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {c === 'all' ? '全部' : `${c}费`}
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid max-h-56 grid-cols-5 gap-1 overflow-y-auto pr-0.5">
                  {pickerUnits.map((u) => {
                    const on = selectedSet.has(u.name);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleToggleUnit(u)}
                        className={`relative flex flex-col items-center rounded-lg border p-1 ${
                          on
                            ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <span
                          className={`absolute left-0.5 top-0.5 z-10 rounded px-1 text-[9px] font-bold ${costBadgeClass(
                            u.cost
                          )}`}
                        >
                          {u.cost}
                        </span>
                        <UnitAvatar unit={u} size="xs" />
                        <span className="mt-0.5 w-full truncate text-center text-[11px] font-medium">
                          {u.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Solution Cards */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap gap-1">
              {smeechPicks.map((p, idx) => (
                <button
                  key={`${p.label}-${idx}`}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, pinnedSmeechIndex: idx }))}
                  className={`rounded-lg border px-2 py-1 text-xs font-medium ${
                    activeSmeechCard && smeechPicks.indexOf(activeSmeechCard) === idx
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {p.label} · {p.strengthGrade}
                </button>
              ))}
            </div>
            {solving && (
              <span className="text-[11px] text-[var(--text-muted)]">计算中…</span>
            )}
          </div>

          {activeSmeechCard ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--text-primary)]">
                  {activeSmeechCard.label}（{activeSmeechCard.active.length} 羁绊 · {activeSmeechCard.slots}人口）
                </span>
                <span className="font-semibold text-[var(--accent-blue)]">
                  战力 {activeSmeechCard.strengthGrade} · {activeSmeechCard.strengthScore}
                </span>
              </div>

              {activeSmeechCard.matchedMeta && (
                <div className="rounded-lg bg-[var(--accent-blue-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent-blue)]">
                  贴合 [{activeSmeechCard.matchedMeta.tier}] {activeSmeechCard.matchedMeta.name}
                </div>
              )}

              {'drop' in activeSmeechCard && (activeSmeechCard as PivotCard).drop.length > 0 && (
                <div className="rounded-lg bg-[var(--bg-subtle)] p-2 text-xs text-[var(--text-secondary)]">
                  <span className="text-[var(--accent-rose)] font-semibold">下：</span>
                  {(activeSmeechCard as PivotCard).drop.join('、')}
                  <span className="mx-1.5">→</span>
                  <span className="text-[var(--accent-emerald)] font-semibold">上：</span>
                  {(activeSmeechCard as PivotCard).add.map((u) => u.name).join('、')}
                </div>
              )}

              <div className="grid grid-cols-5 gap-1.5">
                {activeSmeechCard.board.map((u: BoardUnitResult) => (
                  <button
                    key={u.name}
                    type="button"
                    onClick={() => onInspectUnit(u.name)}
                    className="flex flex-col items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 hover:border-[var(--accent-blue)]"
                  >
                    <UnitAvatar
                      unit={u}
                      size="sm"
                      isEnsemble={ensembleSet.has(u.name) || u.name === '娑娜'}
                    />
                    <span className="mt-0.5 w-full truncate text-center text-[11px] font-medium text-[var(--text-primary)]">
                      {u.name}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1">
                {activeSmeechCard.active.map((t) => {
                  const tr = traitsByName[t.name];
                  return (
                    <button
                      key={t.name}
                      type="button"
                      onClick={() => onInspectTrait(t.name)}
                      className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                    >
                      {t.name} {t.count}
                      {tr?.isStarTrait ? '★' : ''}/{t.min}
                      {tr?.isStarTrait ? '★' : ''}
                    </button>
                  );
                })}
              </div>

              {activeSmeechCard.emblems.length > 0 && (
                <div className="rounded-lg bg-[var(--accent-amber-soft)] px-2 py-1.5 text-[11px] text-[var(--accent-amber)]">
                  纹章：
                  {activeSmeechCard.emblems
                    .map((e) => `${e.via ? `[${e.via}]` : ''}${e.emblem}→${e.holder}`)
                    .join('；')}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-center text-xs text-[var(--text-muted)]">
              {solving ? '正在求解 9 羁绊方案...' : solverError || '当前条件无解，可取消部分锁定或加纹章/冠冕'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
