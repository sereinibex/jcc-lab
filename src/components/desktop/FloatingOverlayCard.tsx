import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  Crown,
  Eye,
  Flame,
  Maximize2,
  Minus,
  Moon,
  Music,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type { MetaComp, S19Data, S19MetaData, S19Unit } from '../../types/s19';
import type {
  PersistedState,
  PinnedCardType,
  SmeechMode,
  SmeechSortBy,
} from '../../store/useAppStore';
import {
  buildSolverModel,
  decodeTeamCode,
  encodeTeamCode,
  type BoardUnitResult,
  type PivotCard,
  type RecommendationCard,
} from '../../engine/smeechSolver';
import { useSolverWorker } from '../../engine/useSolverWorker';
import { getUnlockMetaList } from '../../engine/unlockEvaluator';
import { costBadgeClass, matchesUnitSearch, UnitAvatar } from '../ui/Common';
import { EmblemSheet } from '../ui/EmblemSheet';
import { EnsembleSheet } from '../ui/EnsembleSheet';
import { ImportCodeSheet } from '../ui/ImportCodeSheet';

interface FloatingOverlayCardProps {
  data: S19Data;
  metaData: S19MetaData;
  state: PersistedState;
  setState: React.Dispatch<React.SetStateAction<PersistedState>>;
  refreshing: boolean;
  onRefreshMeta: () => void;
  onToggleTheme: () => void;
  onToggleUnlocked: (name: string) => void;
  onEnsureUnlocked: (name: string) => void;
  onResetUnlocked: () => void;
  onSelectEnsemble: (units: string[] | null) => void;
  onExitOverlay: () => void;
  onSendCompToPivot: (unitNames: string[]) => void;
  onToast: (msg: string) => void;
}

type OverlayCompFilter = 'all' | 'strong' | 'smeech' | 'custom';
type OverlayUnlockFilter = 'locked' | 'cost7' | 'all';

const OPACITY_STEPS = [1, 0.88, 0.74];
const COST_FILTERS = ['all', 1, 2, 3, 4, 5, 7] as const;

export const FloatingOverlayCard: React.FC<FloatingOverlayCardProps> = ({
  data,
  metaData,
  state,
  setState,
  refreshing,
  onRefreshMeta,
  onToggleTheme,
  onToggleUnlocked,
  onEnsureUnlocked,
  onSelectEnsemble,
  onExitOverlay,
  onSendCompToPivot,
  onToast,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [compFilter, setCompFilter] = useState<OverlayCompFilter>('all');
  const [compSearch, setCompSearch] = useState('');
  const [unlockFilter, setUnlockFilter] = useState<OverlayUnlockFilter>('locked');

  // Interactive Smeech controls inside overlay
  const [unitSearch, setUnitSearch] = useState('');
  const [costFilter, setCostFilter] = useState<(typeof COST_FILTERS)[number]>('all');
  const [pickerExpanded, setPickerExpanded] = useState(false);
  const [emblemOpen, setEmblemOpen] = useState(false);
  const [ensembleOpen, setEnsembleOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const model = useMemo(() => buildSolverModel(data), [data]);
  const unitsByName = useMemo(() => {
    const m: Record<string, S19Unit> = {};
    for (const u of data.units) m[u.name] = u;
    return m;
  }, [data.units]);

  const activeEnsembleUnits =
    state.ensemble && state.ensembleOn ? state.ensemble : null;
  const ensembleSet = useMemo(
    () => new Set(activeEnsembleUnits || []),
    [activeEnsembleUnits]
  );

  const emblemsArray = useMemo(() => {
    const arr: string[] = [];
    for (const [trait, count] of Object.entries(state.emblems)) {
      for (let i = 0; i < count; i++) arr.push(trait);
    }
    return arr;
  }, [state.emblems]);

  const solverQuery = useMemo(() => {
    const ownedPayload = state.owned.map((name) => ({
      name,
      star: state.stars[name] || 1,
    }));
    const common = {
      emblems: emblemsArray,
      spatula: state.spatula,
      pan: state.pan,
      maxSlots: state.crown ? 10 : 9,
      unlocked: state.unlocked,
      ensemble: activeEnsembleUnits,
      sortBy: state.smeechSortBy,
      timeBudgetMs: 3000,
    };
    if (state.smeechMode === 'pivot') {
      return { ...common, comp: ownedPayload, locked: state.locked };
    }
    return { ...common, owned: ownedPayload };
  }, [
    state.owned,
    state.stars,
    state.locked,
    state.smeechMode,
    state.smeechSortBy,
    state.unlocked,
    state.spatula,
    state.pan,
    state.crown,
    emblemsArray,
    activeEnsembleUnits,
  ]);

  const { solving, addResult, pivotResult } = useSolverWorker(
    data,
    metaData,
    state.smeechMode,
    solverQuery
  );

  const smeechPicks: (RecommendationCard | PivotCard)[] = useMemo(() => {
    if (state.smeechMode === 'pivot') return pivotResult?.picks || [];
    return addResult?.picks || [];
  }, [state.smeechMode, pivotResult, addResult]);

  const activeSmeechCard =
    smeechPicks[state.pinnedSmeechIndex] || smeechPicks[0] || null;

  const selectedSet = useMemo(() => new Set(state.owned), [state.owned]);
  const unlockedSet = useMemo(() => new Set(state.unlocked), [state.unlocked]);

  const pickerUnits = useMemo(() => {
    const q = unitSearch.trim();
    return data.units
      .filter((u) => {
        if (u.name === '史密奇') return false;
        if (!q && !pickerExpanded) return false;
        if (!q && costFilter !== 'all' && u.cost !== costFilter) return false;
        return matchesUnitSearch(u, q);
      })
      .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));
  }, [data.units, unitSearch, pickerExpanded, costFilter]);

  const handleToggleUnit = (u: S19Unit) => {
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
      onToast(`已自动点亮「${u.name}」并加入`);
    }
    setState((s) => ({ ...s, owned: [...s.owned, u.name] }));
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
    const decoded = decodeTeamCode(raw, model);
    if (!decoded.length) {
      return { ok: false, message: '未识别到有效 S19 阵容码' };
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

  const unlockList = useMemo(() => getUnlockMetaList(data), [data]);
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

  const totalEmblems =
    Object.values(state.emblems).reduce((s, n) => s + n, 0) + state.spatula + state.pan;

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
            主界面
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden">
      {/* Draggable Title & Tab Strip */}
      <header className="flex items-center justify-between gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 drag-region">
        <div className="flex items-center gap-1 no-drag">
          {(
            [
              ['smeech', '史密奇'],
              ['comps', '阵容'],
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
            onClick={onRefreshMeta}
            disabled={refreshing}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
            title="同步最新阵容"
          >
            <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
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
            title="切换主题"
          >
            {state.theme === 'light' ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={toggleCollapse}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="收起成小条"
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onExitOverlay}
            className="flex h-6 items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 text-[10px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            title="回到完整桌面界面"
          >
            <Maximize2 className="h-2.5 w-2.5" />
            主界面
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

      {/* Resizable Overlay Content */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {state.pinnedCardType === 'smeech' && (
          <>
            {/* Mode + Sort + Config Row */}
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
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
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
                    className={`inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      state.smeechSortBy === k
                        ? 'bg-[var(--bg-surface)] text-[var(--accent-blue)] shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, crown: !s.crown }))}
                className={`inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-medium ${
                  state.crown
                    ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                <Crown className="h-3 w-3" />
                {state.crown ? '10' : '+1'}
              </button>

              <button
                type="button"
                onClick={() => setEnsembleOpen(true)}
                className={`inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-medium ${
                  activeEnsembleUnits
                    ? 'border-[var(--accent-purple)] bg-[var(--accent-purple-soft)] text-[var(--accent-purple)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                <Music className="h-3 w-3" />
                合奏
              </button>

              <button
                type="button"
                onClick={() => setEmblemOpen(true)}
                className={`rounded-lg border px-1.5 py-1 text-[10px] font-medium ${
                  totalEmblems > 0
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                纹章{totalEmblems > 0 ? `(${totalEmblems})` : ''}
              </button>

              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-1 text-[10px] text-[var(--text-secondary)]"
              >
                <Upload className="h-3 w-3" />
                码
              </button>
            </div>

            {/* Selected Units Strip */}
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--text-primary)]">
                  {state.smeechMode === 'pivot' ? '当前阵容' : '必留棋子'} ({state.owned.length})
                </span>
                <div className="flex items-center gap-2">
                  {state.owned.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setState((s) => ({ ...s, owned: [], locked: [] }))}
                      className="inline-flex items-center gap-0.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
                    >
                      <Trash2 className="h-3 w-3" />
                      清空
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPickerExpanded((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--accent-blue)]"
                  >
                    {pickerExpanded ? '收起棋子表' : '展开选牌'}
                    {pickerExpanded ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>

              {state.owned.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {state.owned.map((name) => {
                    const u = unitsByName[name];
                    if (!u) return null;
                    const isKda = u.traits.includes('K/DA');
                    const isLocked = state.smeechMode === 'pivot' && state.locked.includes(name);
                    const star = state.stars[name] || 1;
                    return (
                      <span
                        key={name}
                        className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] ${
                          isLocked
                            ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <span className="font-medium">{name}</span>
                        {isKda && (
                          <button
                            type="button"
                            onClick={() => handleCycleStar(name)}
                            className="font-bold text-[var(--accent-purple)]"
                          >
                            ★{star}
                          </button>
                        )}
                        {state.smeechMode === 'pivot' && (
                          <button
                            type="button"
                            onClick={() => handleToggleLock(name)}
                            className={`rounded px-1 text-[9px] font-semibold ${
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

              {/* Quick Search-to-Add inside Overlay */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={unitSearch}
                  onChange={(e) => setUnitSearch(e.target.value)}
                  placeholder="搜弈子 / 羁绊 / 拼音直接添加..."
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1 pl-7 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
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
                    <div className="flex gap-1 overflow-x-auto no-scrollbar">
                      {COST_FILTERS.map((c) => (
                        <button
                          key={String(c)}
                          type="button"
                          onClick={() => setCostFilter(c)}
                          className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-medium ${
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
                  <div className="grid max-h-40 grid-cols-5 gap-1 overflow-y-auto">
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
                            className={`absolute left-0.5 top-0.5 z-10 rounded px-1 text-[8px] font-bold ${costBadgeClass(
                              u.cost
                            )}`}
                          >
                            {u.cost}
                          </span>
                          <UnitAvatar unit={u} size="xs" />
                          <span className="mt-0.5 w-full truncate text-center text-[9px] font-medium">
                            {u.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Solver Solution Tabs & Card */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1 overflow-x-auto no-scrollbar">
                {smeechPicks.map((p, idx) => (
                  <button
                    key={`${p.label}-${idx}`}
                    type="button"
                    onClick={() => setState((s) => ({ ...s, pinnedSmeechIndex: idx }))}
                    className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-medium ${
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
                <span className="shrink-0 text-[10px] text-[var(--text-muted)]">计算中…</span>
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
                  <div className="rounded-lg bg-[var(--accent-blue-soft)] px-2 py-1 text-[10px] font-medium text-[var(--accent-blue)]">
                    贴合 [{activeSmeechCard.matchedMeta.tier}] {activeSmeechCard.matchedMeta.name}
                  </div>
                )}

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
                      <UnitAvatar
                        unit={u}
                        size="sm"
                        isEnsemble={ensembleSet.has(u.name) || u.name === '娑娜'}
                      />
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

                {activeSmeechCard.emblems.length > 0 && (
                  <div className="rounded-lg bg-[var(--accent-amber-soft)] px-2 py-1 text-[10px] text-[var(--accent-amber)]">
                    纹章：
                    {activeSmeechCard.emblems
                      .map((e) => `${e.via ? `[${e.via}]` : ''}${e.emblem}→${e.holder}`)
                      .join('；')}
                  </div>
                )}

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
                {solving ? '正在求解 9 羁绊方案...' : '当前条件无解，可取消部分锁定或加纹章/冠冕'}
              </div>
            )}
          </>
        )}

        {state.pinnedCardType === 'comps' && (
          <>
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
                    ['all', `全部 (${allComps.length})`],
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
                <div>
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
                    onClick={() => onSendCompToPivot(selectedComp.units.map((u) => u.name))}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--accent-solid)] py-1.5 text-[11px] font-semibold text-[var(--accent-solid-fg)]"
                  >
                    <Sparkles className="h-3 w-3" />
                    改阵解锁史密奇
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">无匹配阵容</div>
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
        拖动窗边可自由调大小 · 拖动顶栏移动 · Alt+Q 显隐
      </footer>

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

      <ImportCodeSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleImportCode}
      />
    </div>
  );
};
