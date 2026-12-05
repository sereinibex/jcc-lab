import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Flame,
  FlaskConical,
  Lock,
  Music,
  Pin,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import type { S19Data, S19MetaData, S19Trait, S19Unit } from '../../types/s19';
import type {
  PersistedState,
  SandboxEntry,
  SmeechMode,
  SmeechSortBy,
} from '../../store/useAppStore';
import {
  buildSolverModel,
  countTraits,
  decodeTeamCode,
  deriveEnsemble,
  encodeTeamCode,
  type BoardUnitResult,
  type PivotCard,
  type RecommendationCard,
} from '../../engine/smeechSolver';
import { useSolverWorker } from '../../engine/useSolverWorker';
import { TraitIcon, UnitAvatar } from '../ui/Common';
import { UnitPicker } from '../ui/UnitPicker';
import { EmblemSheet } from '../ui/EmblemSheet';
import { EnsembleSheet } from '../ui/EnsembleSheet';
import { UnlockedSheet } from '../ui/UnlockedSheet';
import { ImportCodeSheet } from '../ui/ImportCodeSheet';

interface SmeechTabProps {
  data: S19Data;
  metaData: S19MetaData;
  state: PersistedState;
  setState: React.Dispatch<React.SetStateAction<PersistedState>>;
  isDesktop?: boolean;
  onPinCard?: (index: number) => void;
  onToggleUnlocked: (name: string) => void;
  onEnsureUnlocked: (name: string) => void;
  onResetUnlocked: () => void;
  onSelectEnsemble: (units: string[] | null) => void;
  onSendToSandbox: (entries: SandboxEntry[], emblems: Record<string, number>) => void;
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onToast: (msg: string) => void;
}

export const SmeechTab: React.FC<SmeechTabProps> = ({
  data,
  metaData,
  state,
  setState,
  isDesktop = false,
  onPinCard,
  onToggleUnlocked,
  onEnsureUnlocked,
  onResetUnlocked,
  onSelectEnsemble,
  onSendToSandbox,
  onInspectUnit,
  onInspectTrait,
  onToast,
}) => {
  const [emblemOpen, setEmblemOpen] = useState(false);
  const [ensembleOpen, setEnsembleOpen] = useState(false);
  const [unlockedOpen, setUnlockedOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(true);

  const baseModel = useMemo(() => buildSolverModel(data), [data]);
  const unitsByName = useMemo(() => {
    const map: Record<string, S19Unit> = {};
    for (const u of data.units) map[u.name] = u;
    return map;
  }, [data.units]);
  const traitsByName = useMemo(() => {
    const map: Record<string, S19Trait> = {};
    for (const t of data.traits) map[t.name] = t;
    return map;
  }, [data.traits]);

  const activeEnsembleUnits =
    state.ensemble && state.ensembleOn ? state.ensemble : null;
  const effectiveModel = useMemo(
    () => deriveEnsemble(baseModel, activeEnsembleUnits),
    [baseModel, activeEnsembleUnits]
  );

  const ensembleSet = useMemo(
    () => new Set(activeEnsembleUnits || []),
    [activeEnsembleUnits]
  );

  const ensembleLabel = useMemo(() => {
    if (!state.ensemble || !state.ensemble.length) return '未选';
    const key = state.ensemble.slice().sort().join('|');
    const found = data.ensemble.lineups.find(
      (lu) => lu.units.slice().sort().join('|') === key
    );
    return found ? found.label : '已选组合';
  }, [data.ensemble.lineups, state.ensemble]);

  const emblemsArray = useMemo(() => {
    const arr: string[] = [];
    for (const [trait, count] of Object.entries(state.emblems)) {
      for (let i = 0; i < count; i++) arr.push(trait);
    }
    return arr;
  }, [state.emblems]);

  const maxSlots = state.crown ? 10 : 9;

  const currentBoardStats = useMemo(() => {
    const entries = state.owned
      .map((name) => {
        const u = effectiveModel.byName[name];
        return u ? { unit: u, star: state.stars[name] || 1 } : null;
      })
      .filter((x): x is { unit: NonNullable<typeof x>['unit']; star: number } => Boolean(x));

    const slots = entries.reduce((s, e) => s + e.unit.slots, 0);
    const counts = countTraits(effectiveModel, entries, emblemsArray);
    let activeNonUnique = 0;
    for (let i = 0; i < counts.length; i++) {
      const tName = effectiveModel.traitNames[i];
      if (counts[i] >= effectiveModel.traits[tName].min) activeNonUnique++;
    }
    return { slots, activeNonUnique };
  }, [effectiveModel, state.owned, state.stars, emblemsArray]);

  const solverQuery = useMemo(() => {
    const ownedPayload = state.owned.map((name) => ({
      name,
      star: state.stars[name] || 1,
    }));
    const common = {
      emblems: emblemsArray,
      spatula: state.spatula,
      pan: state.pan,
      maxSlots,
      unlocked: state.unlocked,
      ensemble: activeEnsembleUnits,
      sortBy: state.smeechSortBy,
      timeBudgetMs: 4000,
    };
    if (state.smeechMode === 'pivot') {
      return {
        ...common,
        comp: ownedPayload,
        locked: state.locked,
      };
    }
    return {
      ...common,
      owned: ownedPayload,
    };
  }, [
    state.owned,
    state.stars,
    state.locked,
    state.smeechMode,
    state.smeechSortBy,
    state.unlocked,
    state.spatula,
    state.pan,
    emblemsArray,
    maxSlots,
    activeEnsembleUnits,
  ]);

  const { solving, elapsedMs, addResult, pivotResult } = useSolverWorker(
    data,
    metaData,
    state.smeechMode,
    solverQuery
  );

  const selectedSet = useMemo(() => new Set(state.owned), [state.owned]);
  const unlockedSet = useMemo(() => new Set(state.unlocked), [state.unlocked]);
  const unlockableUnits = useMemo(
    () => data.units.filter((u) => u.needUnlock),
    [data.units]
  );

  const handleSelectUnit = (u: S19Unit) => {
    if (u.name === '史密奇') return;
    if (selectedSet.has(u.name)) {
      setState((s) => ({
        ...s,
        owned: s.owned.filter((n) => n !== u.name),
        locked: s.locked.filter((n) => n !== u.name),
      }));
      return;
    }
    if (u.needUnlock && !unlockedSet.has(u.name)) {
      onEnsureUnlocked(u.name);
      onToast(`已自动点亮「${u.name}」为本局已解锁并加入`);
    }
    setState((s) => ({
      ...s,
      owned: [...s.owned, u.name],
    }));
  };

  const handleToggleLock = (name: string) => {
    setState((s) => {
      const exists = s.locked.includes(name);
      return {
        ...s,
        locked: exists ? s.locked.filter((n) => n !== name) : [...s.locked, name],
      };
    });
  };

  const handleCycleStar = (name: string) => {
    setState((s) => {
      const cur = s.stars[name] || 1;
      const next = cur >= 3 ? 1 : cur + 1;
      return { ...s, stars: { ...s.stars, [name]: next } };
    });
  };

  const handleImportCode = (raw: string) => {
    const decoded = decodeTeamCode(raw, baseModel);
    if (!decoded.length) {
      return { ok: false, message: '未识别到有效的 S19 阵容码（需 02...TFTSet19）' };
    }
    const filtered = decoded.filter((u) => u.name !== '史密奇');
    const unlockedAdds = filtered.filter((u) => u.gated).map((u) => u.name);
    setState((s) => ({
      ...s,
      owned: filtered.map((u) => u.name),
      locked:
        s.smeechMode === 'pivot'
          ? s.locked.filter((n) => filtered.some((u) => u.name === n))
          : s.locked,
      unlocked: Array.from(new Set([...s.unlocked, ...unlockedAdds])),
    }));
    onToast(`已导入 ${filtered.length} 个弈子`);
    return { ok: true, message: 'ok' };
  };

  const copyTeamCode = async (board: BoardUnitResult[], withSmeech: boolean) => {
    const code = encodeTeamCode(board, withSmeech, baseModel.self?.tftCode || '42a');
    if (!code) {
      onToast('生成阵容码失败');
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      onToast(withSmeech ? '已复制阵容码（含史密奇）' : '已复制阵容码');
    } catch {
      onToast(`阵容码：${code}`);
    }
  };

  const resultCount =
    state.smeechMode === 'pivot'
      ? pivotResult?.alreadyOk
        ? 1
        : pivotResult?.picks.length ?? 0
      : addResult?.picks.length ?? 0;

  const totalEmblemItems =
    Object.values(state.emblems).reduce((s, n) => s + n, 0) + state.spatula + state.pan;

  const renderCard = (
    card: RecommendationCard | PivotCard,
    idx: number,
    isPivotCard: boolean
  ) => {
    const pivotCard = isPivotCard ? (card as PivotCard) : null;
    const addCard = !isPivotCard ? (card as RecommendationCard) : null;
    const buySet = new Set(
      (pivotCard ? pivotCard.add : addCard?.buy || []).map((b) => b.name)
    );

    return (
      <article
        key={`${card.label}-${idx}`}
        className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)]"
      >
        <div className="mb-2.5 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${
                  idx === 0
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                }`}
              >
                {card.label}
              </span>
              <span
                className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                  card.strengthGrade === 'S+'
                    ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : card.strengthGrade === 'S'
                      ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                      : card.strengthGrade === 'A'
                        ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                战力 {card.strengthGrade} · {card.strengthScore}
              </span>
              <span className="text-xs font-medium text-[var(--accent-emerald)]">
                {card.active.length} 羁绊
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                {card.slots}/{maxSlots} 人口
              </span>
              {card.buyCost > 0 && (
                <span className="text-xs text-[var(--text-secondary)]">补 {card.buyCost} 金</span>
              )}
            </div>
            {card.why && (
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{card.why}</p>
            )}
            {card.matchedMeta && (
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[var(--accent-blue-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-blue)]">
                <span>
                  贴合 [{card.matchedMeta.tier}] {card.matchedMeta.name}（重合{' '}
                  {card.matchedMeta.overlap}/{card.matchedMeta.total}
                  {card.matchedMeta.avgRank != null
                    ? ` · 均名 ${card.matchedMeta.avgRank.toFixed(2)}`
                    : ''}
                  ）
                </span>
              </div>
            )}
          </div>
          {isDesktop && onPinCard && (
            <button
              type="button"
              onClick={() => onPinCard(idx)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Pin className="h-3 w-3" />
              置顶
            </button>
          )}
        </div>

        {/* Pivot Diff Strip */}
        {pivotCard && (pivotCard.drop.length > 0 || pivotCard.add.length > 0) && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1">
              <span className="rounded bg-[var(--accent-rose-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-rose)]">
                下掉
              </span>
              {pivotCard.drop.map((name) => {
                const u = unitsByName[name];
                return (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] line-through"
                  >
                    {u && <UnitAvatar unit={u} size="xs" />}
                    {name}
                  </span>
                );
              })}
            </div>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <div className="flex flex-wrap items-center gap-1">
              <span className="rounded bg-[var(--accent-emerald-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-emerald)]">
                换上
              </span>
              {pivotCard.add.map((u) => (
                <span
                  key={u.name}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
                >
                  <UnitAvatar unit={u} size="xs" />
                  {u.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Full Board Grid */}
        <div className="mb-3 grid grid-cols-5 gap-1.5 sm:grid-cols-9">
          {card.board.map((u) => {
            const isNew = buySet.has(u.name);
            return (
              <button
                key={u.name}
                type="button"
                onClick={() => onInspectUnit?.(u.name)}
                className={`relative flex flex-col items-center rounded-xl border p-1 transition hover:border-[var(--accent-blue)] ${
                  isNew
                    ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                }`}
              >
                {isNew && (
                  <span className="absolute -top-1.5 right-0.5 z-10 rounded bg-[var(--accent-emerald)] px-1 text-[8px] font-bold text-white">
                    补
                  </span>
                )}
                <UnitAvatar
                  unit={u}
                  size="sm"
                  isEnsemble={ensembleSet.has(u.name) || u.name === '娑娜'}
                />
                <span className="mt-1 w-full truncate text-center text-[10px] font-medium text-[var(--text-primary)]">
                  {u.name}
                </span>
                {u.star > 1 && (
                  <span className="text-[9px] font-bold text-[var(--accent-amber)]">★{u.star}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Traits */}
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {card.active.map((t) => {
            const tr = traitsByName[t.name];
            return (
              <button
                key={t.name}
                type="button"
                onClick={() => onInspectTrait?.(t.name)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
              >
                {tr && <TraitIcon trait={tr} className="h-3.5 w-3.5" />}
                <span>{t.name}</span>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {t.count}
                  {tr?.isStarTrait ? '★' : ''}/{t.min}
                  {tr?.isStarTrait ? '★' : ''}
                </span>
              </button>
            );
          })}
        </div>

        {card.emblems.length > 0 && (
          <div className="mb-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-amber-soft)] px-2.5 py-2 text-[11px] text-[var(--accent-amber)]">
            <span className="font-semibold">纹章分配：</span>
            {card.emblems
              .map(
                (e) =>
                  `${e.via ? `[${e.via}合成]` : ''}${e.emblem}纹章 → ${e.holder}`
              )
              .join('；')}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5">
          <button
            type="button"
            onClick={() => copyTeamCode(card.board, false)}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-95"
          >
            <Copy className="h-3.5 w-3.5" />
            复制阵容码
          </button>
          <button
            type="button"
            onClick={() => copyTeamCode(card.board, true)}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--accent-solid)] px-2.5 py-2 text-xs font-semibold text-[var(--accent-solid-fg)] active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            含史密奇复制
          </button>
          <button
            type="button"
            onClick={() => {
              const entries: SandboxEntry[] = card.board.map((b) => ({
                name: b.name,
                star: b.star || 1,
              }));
              const embMap: Record<string, number> = {};
              for (const e of card.emblems) {
                embMap[e.emblem] = (embMap[e.emblem] || 0) + 1;
              }
              onSendToSandbox(entries, embMap);
            }}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] active:scale-95"
            title="带入试算器"
          >
            <FlaskConical className="h-3.5 w-3.5" />
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(420px,1.08fr)_minmax(420px,1fr)] lg:gap-4 lg:items-start pb-6 space-y-3 lg:space-y-0">
      {/* Left Column: Controls, Selected Units & Picker */}
      <div className="space-y-3">
        {/* Compact Hero */}
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
          {baseModel.self && <UnitAvatar unit={baseModel.self} size="lg" />}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">史密奇 9 羁绊求解</h2>
              <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                S19
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              9级激活 9 个非独占羁绊（K/DA 按总星级 · 纳什占 2 格 · 独占不计）
            </p>
          </div>
        </div>

        {/* Mode + Priority Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
            {(
              [
                ['add', '补牌模式'],
                ['pivot', '改阵模式'],
              ] as [SmeechMode, string][]
            ).map(([m, title]) => {
              const on = state.smeechMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, smeechMode: m }))}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    on
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {title}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
            {(
              [
                ['strength', '强度优先', Flame],
                ['effort', '好凑优先', Zap],
              ] as [SmeechSortBy, string, typeof Flame][]
            ).map(([sortKey, label, Icon]) => {
              const on = state.smeechSortBy === sortKey;
              return (
                <button
                  key={sortKey}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, smeechSortBy: sortKey }))}
                  className={`flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    on
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-blue)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Sticky Status HUD */}
        <div className="lg:hidden sticky top-0 z-20 flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-glass)] px-3 py-2 backdrop-blur-md shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span>
              人口{' '}
              <b
                className={
                  currentBoardStats.slots > maxSlots
                    ? 'text-[var(--accent-rose)]'
                    : 'text-[var(--text-primary)]'
                }
              >
                {currentBoardStats.slots}/{maxSlots}
              </b>
            </span>
            <span className="text-[var(--border-strong)]">|</span>
            <span>
              非单人羁绊{' '}
              <b
                className={
                  currentBoardStats.activeNonUnique >= 9
                    ? 'text-[var(--accent-emerald)]'
                    : 'text-[var(--accent-blue)]'
                }
              >
                {currentBoardStats.activeNonUnique}/9
              </b>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              document
                .getElementById('smeech-results')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-solid-fg)] active:scale-95"
          >
            {solving ? '计算中...' : `方案 (${resultCount})`}
            <ArrowDown className="h-3 w-3" />
          </button>
        </div>

        {/* Quick Config Strip */}
        <div className="flex flex-wrap gap-2 pb-0.5">
          <button
            type="button"
            onClick={() => setState((s) => ({ ...s, crown: !s.crown }))}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
              state.crown
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            冠冕 {state.crown ? '10人口' : '+1'}
          </button>

          <button
            type="button"
            onClick={() => setEnsembleOpen(true)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
              activeEnsembleUnits
                ? 'border-[var(--accent-purple)] bg-[var(--accent-purple-soft)] text-[var(--accent-purple)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            合奏：{ensembleLabel}
          </button>

          <button
            type="button"
            onClick={() => setEmblemOpen(true)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
              totalEmblemItems > 0
                ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            纹章/铲锅 {totalEmblemItems > 0 ? `(${totalEmblemItems})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setUnlockedOpen(true)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
              state.unlocked.length > 0
                ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            已解锁 ({state.unlocked.length})
          </button>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] active:scale-95"
          >
            <Upload className="h-3.5 w-3.5" />
            导入码
          </button>
        </div>

        {/* Selected Units */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              {state.smeechMode === 'pivot' ? '当前最终阵容' : '已有 / 必留棋子'}
              {state.smeechMode === 'pivot' && state.owned.length > 0 && (
                <span className="ml-2 font-normal text-[11px] text-[var(--text-muted)]">
                  点「锁」保留核心不被下掉
                </span>
              )}
            </div>
            {state.owned.length > 0 && (
              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, owned: [], locked: [] }))}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
              >
                <Trash2 className="h-3 w-3" />
                清空
              </button>
            )}
          </div>

          {state.owned.length === 0 ? (
            <p className="py-2 text-xs text-[var(--text-muted)]">
              {state.smeechMode === 'pivot'
                ? '从下方点选最终阵容（或导入阵容码），自动计算最少换几张。'
                : '未选棋子时直接展示最优 9 羁绊方案；也可点选场上已有棋子定制补牌。'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {state.owned.map((name) => {
                const u = unitsByName[name];
                if (!u) return null;
                const hasKdaEmblem = (state.emblems['K/DA'] || 0) > 0 || state.spatula > 0;
                const showStar = u.traits.includes('K/DA') || hasKdaEmblem;
                const isLocked = state.smeechMode === 'pivot' && state.locked.includes(name);
                const star = state.stars[name] || 1;
                return (
                  <div
                    key={name}
                    className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 ${
                      isLocked
                        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <UnitAvatar
                      unit={u}
                      size="xs"
                      isEnsemble={ensembleSet.has(u.name) || u.name === '娑娜'}
                    />
                    <span className="text-xs font-medium text-[var(--text-primary)]">{name}</span>
                    {showStar && (
                      <button
                        type="button"
                        onClick={() => handleCycleStar(name)}
                        title="点击切换星级（用于 K/DA 星数计算）"
                        className="rounded bg-[var(--accent-purple-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-purple)]"
                      >
                        ★{star}
                      </button>
                    )}
                    {state.smeechMode === 'pivot' && (
                      <button
                        type="button"
                        onClick={() => handleToggleLock(name)}
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          isLocked
                            ? 'bg-[var(--accent-amber)] text-white'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                        }`}
                      >
                        {isLocked ? '已锁' : '锁'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSelectUnit(u)}
                      className="ml-0.5 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
                      aria-label={`移除${name}`}
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Collapsible Picker */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              点选弈子（93 张可选）
            </span>
            {pickerOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
            )}
          </button>
          {pickerOpen && (
            <div className="mt-3">
              <UnitPicker
                units={data.units}
                selectedNames={selectedSet}
                unlockedNames={unlockedSet}
                ensembleSet={ensembleSet}
                excludeSelf
                onSelectUnit={handleSelectUnit}
              />
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Live Results */}
      <section id="smeech-results" className="space-y-3 lg:sticky lg:top-0">
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {state.smeechMode === 'pivot' ? '改阵方案' : '补牌方案'}
            </h3>
            <span className="hidden lg:inline text-xs text-[var(--text-secondary)]">
              当前 {currentBoardStats.slots}/{maxSlots} 人口 · 非单人羁绊{' '}
              <b className="text-[var(--accent-blue)]">{currentBoardStats.activeNonUnique}/9</b>
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            {solving ? '计算中…' : `${elapsedMs}ms`}
          </span>
        </div>

        {state.smeechMode === 'add' && (
          <>
            {!solving && (!addResult || addResult.picks.length === 0) && (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--accent-rose-soft)] p-4 text-xs text-[var(--accent-rose)]">
                <div className="mb-1 flex items-center gap-1.5 font-semibold">
                  <ShieldAlert className="h-4 w-4" />
                  当前条件在 {maxSlots} 人口内找不到 9 羁绊解
                </div>
                <p>可尝试切换到「改阵模式」、开启「冠冕 +1」、选定本局「合奏」或添加纹章。</p>
              </div>
            )}
            {addResult?.picks.map((pick, i) => renderCard(pick, i, false))}
          </>
        )}

        {state.smeechMode === 'pivot' && (
          <>
            {state.owned.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-center text-xs text-[var(--text-muted)]">
                请先在上方点选或导入最终阵容。
              </div>
            ) : pivotResult?.alreadyOk ? (
              <div className="rounded-2xl border border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] p-4 text-xs text-[var(--text-primary)]">
                <div className="mb-1 text-sm font-bold text-[var(--accent-emerald)]">
                  无需改阵！当前已激活 {pivotResult.current.activeCount} 个非单人羁绊
                </div>
                <p className="mb-3 text-[var(--text-secondary)]">9 级直接上这套即可解锁史密奇。</p>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {pivotResult.current.active.map((t) => (
                    <span
                      key={t.name}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium"
                    >
                      {t.name} {t.count}/{t.min}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => copyTeamCode(pivotResult.current.board, true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-solid)] px-3 py-2 text-xs font-semibold text-[var(--accent-solid-fg)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  复制阵容码（含史密奇）
                </button>
              </div>
            ) : !solving && (!pivotResult || pivotResult.picks.length === 0) ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--accent-rose-soft)] p-4 text-xs text-[var(--accent-rose)]">
                <div className="mb-1 flex items-center gap-1.5 font-semibold">
                  <ShieldAlert className="h-4 w-4" />
                  在最多下掉 3 张且保留已锁定核心的条件下无解
                </div>
                <p>
                  当前激活 {pivotResult?.current.activeCount ?? 0} 个非单人羁绊，请尝试取消部分锁定或开启「冠冕 +1」。
                </p>
              </div>
            ) : (
              pivotResult?.picks.map((pick, i) => renderCard(pick, i, true))
            )}
          </>
        )}
      </section>

      <EmblemSheet
        open={emblemOpen}
        onClose={() => setEmblemOpen(false)}
        allEmblems={data.emblems}
        emblems={state.emblems}
        onChangeEmblem={(trait, delta) => {
          setState((s) => {
            const next = Math.max(0, (s.emblems[trait] || 0) + delta);
            const nextEmblems = { ...s.emblems };
            if (next === 0) delete nextEmblems[trait];
            else nextEmblems[trait] = next;
            return { ...s, emblems: nextEmblems };
          });
        }}
        spatula={state.spatula}
        pan={state.pan}
        onChangeSpatula={(delta) =>
          setState((s) => ({ ...s, spatula: Math.max(0, s.spatula + delta) }))
        }
        onChangePan={(delta) =>
          setState((s) => ({ ...s, pan: Math.max(0, s.pan + delta) }))
        }
        onClearAll={() =>
          setState((s) => ({ ...s, emblems: {}, spatula: 0, pan: 0 }))
        }
      />

      <EnsembleSheet
        open={ensembleOpen}
        onClose={() => setEnsembleOpen(false)}
        ensemble={data.ensemble}
        unitsByName={unitsByName}
        selectedUnits={activeEnsembleUnits}
        onSelect={onSelectEnsemble}
      />

      <UnlockedSheet
        open={unlockedOpen}
        onClose={() => setUnlockedOpen(false)}
        unlockableUnits={unlockableUnits}
        unlocked={state.unlocked}
        onToggleUnlocked={onToggleUnlocked}
        onResetUnlocked={onResetUnlocked}
      />

      <ImportCodeSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleImportCode}
      />
    </div>
  );
};
