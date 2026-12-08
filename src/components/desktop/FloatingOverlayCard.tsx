import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Copy,
  Crown,
  Eye,
  Flame,
  List,
  Maximize2,
  Minus,
  Moon,
  Music,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Sun,
  Swords,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  EquipCategory,
  MetaComp,
  S19Augment,
  S19Data,
  S19Equip,
  S19MetaData,
  S19RewardTable,
  S19Trait,
  S19Unit,
} from '../../types/s19';
import type {
  PersistedState,
  PinnedCardType,
  SmeechMode,
  SmeechSortBy,
} from '../../store/useAppStore';
import {
  classifyCompGear,
  computeCompActiveTraits,
  computeUnitsActiveTraits,
  hasOfficialStrategy,
} from '../../engine/compAnalyzer';
import {
  type BoardUnitResult,
  type PivotCard,
  type RecommendationCard,
} from '../../engine/smeechSolver';
import { useSolverWorker } from '../../engine/useSolverWorker';
import { getUnlockMetaList } from '../../engine/unlockEvaluator';
import { costBadgeClass, matchesUnitSearch, TraitIcon, UnitAvatar } from '../ui/Common';
import { EquipIcon } from '../ui/DetailModals';
import { HexBoardView } from '../ui/HexBoardView';
import { RewardTableView } from '../ui/RewardTableView';
import { EmblemSheet } from '../ui/EmblemSheet';
import { EnsembleSheet } from '../ui/EnsembleSheet';
import { gearRoleBadgeClass } from '../tabs/CompsTab';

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
  onSendCompToPivot: (unitNames: string[], threeStarUnits?: string[]) => void;
  onInspectUnit: (name: string) => void;
  onInspectTrait: (name: string) => void;
  onInspectEquip: (id: number) => void;
  onToast: (msg: string) => void;
}

type OverlayCompFilter = 'all' | 'strong' | 'smeech';
type OverlayUnlockFilter = 'locked' | 'cost7' | 'all';
type OverlayWikiSection = 'units' | 'traits' | 'rewards' | 'equips' | 'augments' | 'rates';

const OPACITY_STEPS = [1, 0.88, 0.74];
const COST_FILTERS = ['all', 1, 2, 3, 4, 5, 7] as const;

const WIKI_EQUIP_CATS: { id: 'all' | EquipCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'common', label: '成装' },
  { id: 'emblem', label: '纹章' },
  { id: 'aoen', label: '神器' },
  { id: 'guangming', label: '光明' },
  { id: 'part', label: '散件' },
];

const WIKI_AUG_TIERS: { id: 'all' | S19Augment['tier']; label: string }[] = [
  { id: 'all', label: '全阶' },
  { id: 'silver', label: '白银' },
  { id: 'gold', label: '黄金' },
  { id: 'prismatic', label: '棱彩' },
];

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
  onInspectUnit,
  onInspectTrait,
  onInspectEquip,
  onToast,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [windowWidth, setWindowWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 660
  );

  // Comps state
  const [compFilter, setCompFilter] = useState<OverlayCompFilter>('all');
  const [compSearch, setCompSearch] = useState('');
  const [compDrawerOpen, setCompDrawerOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(true);
  const [boardStage, setBoardStage] = useState<'final' | 'early'>('final');
  const [transitionOpen, setTransitionOpen] = useState(true);
  const compSearchRef = useRef<HTMLInputElement>(null);

  // Unlock state
  const [unlockFilter, setUnlockFilter] = useState<OverlayUnlockFilter>('locked');
  const [unlockSearch, setUnlockSearch] = useState('');

  // Wiki sub-navigation inside overlay
  const [wikiSection, setWikiSection] = useState<OverlayWikiSection>('units');
  const [wikiSearch, setWikiSearch] = useState('');
  const [wikiCostFilter, setWikiCostFilter] = useState<(typeof COST_FILTERS)[number]>('all');
  const [wikiTraitType, setWikiTraitType] = useState<'all' | '种族' | '职业' | '独占'>('all');
  const [wikiEquipCat, setWikiEquipCat] = useState<'all' | EquipCategory>('all');
  const [wikiAugTier, setWikiAugTier] = useState<'all' | S19Augment['tier']>('all');
  const [wikiAugRound, setWikiAugRound] = useState<'all' | '2-1' | '3-2' | '4-2'>('all');
  const [wikiRewardId, setWikiRewardId] = useState<string>('');
  const [pickedParts, setPickedParts] = useState<number[]>([]);
  const wikiSearchRef = useRef<HTMLInputElement>(null);

  // Interactive Smeech controls inside overlay
  const [unitSearch, setUnitSearch] = useState('');
  const [costFilter, setCostFilter] = useState<(typeof COST_FILTERS)[number]>('all');
  const [pickerExpanded, setPickerExpanded] = useState(false);
  const [emblemOpen, setEmblemOpen] = useState(false);
  const [ensembleOpen, setEnsembleOpen] = useState(false);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const effectiveWidth = windowWidth / Math.max(0.85, state.overlayScale);
  const isWideComps = effectiveWidth >= 460;
  const isWideSmeech = effectiveWidth >= 560;
  const isTwoColWiki = effectiveWidth >= 480;

  const adjustScale = (delta: number) => {
    setState((s) => {
      const next = Math.max(0.85, Math.min(1.5, Math.round((s.overlayScale + delta) * 100) / 100));
      return { ...s, overlayScale: next };
    });
  };

  const unitsByName = useMemo(() => {
    const m: Record<string, S19Unit> = {};
    for (const u of data.units) m[u.name] = u;
    return m;
  }, [data.units]);
  const traitsByName = useMemo(() => {
    const m: Record<string, S19Trait> = {};
    for (const t of data.traits) m[t.name] = t;
    return m;
  }, [data.traits]);
  const equipsById = useMemo(() => {
    const m = new Map<number, S19Equip>();
    for (const eq of data.equips || []) m.set(eq.id, eq);
    return m;
  }, [data.equips]);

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

  const allComps = metaData.comps;

  const filteredComps = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return allComps.filter((c) => {
      if (compFilter === 'strong' && !['S', 'A'].includes(c.tier.toUpperCase())) return false;
      if (compFilter === 'smeech' && !c.hasSmeech) return false;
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

  const selectedCompIdx = selectedComp
    ? filteredComps.findIndex((c) => c.id === selectedComp.id)
    : -1;

  const stepComp = (dir: -1 | 1) => {
    if (!filteredComps.length) return;
    const base = selectedCompIdx >= 0 ? selectedCompIdx : 0;
    const nextIdx = (base + dir + filteredComps.length) % filteredComps.length;
    setState((s) => ({ ...s, pinnedCompId: filteredComps[nextIdx].id }));
  };

  // Global keyboard shortcuts inside floating overlay
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          adjustScale(0.1);
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          adjustScale(-0.1);
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          setState((s) => ({ ...s, overlayScale: 1.0 }));
          return;
        }
        if (e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (state.pinnedCardType === 'comps') compSearchRef.current?.focus();
          else if (state.pinnedCardType === 'wiki') wikiSearchRef.current?.focus();
          return;
        }
      }

      if (typing) return;
      if (e.key === '/') {
        if (state.pinnedCardType === 'comps') {
          e.preventDefault();
          compSearchRef.current?.focus();
        } else if (state.pinnedCardType === 'wiki') {
          e.preventDefault();
          wikiSearchRef.current?.focus();
        }
      } else if (e.key === '1') {
        setState((s) => ({ ...s, pinnedCardType: 'smeech' }));
      } else if (e.key === '2') {
        setState((s) => ({ ...s, pinnedCardType: 'comps' }));
      } else if (e.key === '3') {
        setState((s) => ({ ...s, pinnedCardType: 'wiki' }));
      } else if (e.key === '4') {
        setState((s) => ({ ...s, pinnedCardType: 'unlocks' }));
      } else if (state.pinnedCardType === 'comps' && filteredComps.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          stepComp(1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          stepComp(-1);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.pinnedCardType, filteredComps, selectedCompIdx, setState]);

  const selectedCompTraits = useMemo(() => {
    if (!selectedComp) return [];
    return computeCompActiveTraits(selectedComp, unitsByName, traitsByName);
  }, [selectedComp, unitsByName, traitsByName]);

  const selectedCompGeared = useMemo(() => {
    if (!selectedComp) return [];
    return classifyCompGear(selectedComp, unitsByName, equipsById);
  }, [selectedComp, unitsByName, equipsById]);

  const selectedCompGearMap = useMemo(
    () => new Map(selectedCompGeared.map((g) => [g.unit.name, g])),
    [selectedCompGeared]
  );

  const selectedCompStrategy = useMemo(() => {
    if (!selectedComp || !hasOfficialStrategy(selectedComp)) return null;
    return selectedComp.strategy!;
  }, [selectedComp]);

  const selectedCompEarlyTraits = useMemo(() => {
    if (!selectedCompStrategy?.earlyUnits?.length) return [];
    return computeUnitsActiveTraits(selectedCompStrategy.earlyUnits, unitsByName, traitsByName);
  }, [selectedCompStrategy, unitsByName, traitsByName]);

  const selectedCompBoardData = useMemo(() => {
    if (!selectedComp) return null;
    const finalPos = (selectedComp.strategy?.finalUnits || []).filter((u) => u.pos != null);
    const earlyPos = (selectedComp.strategy?.earlyUnits || []).filter((u) => u.pos != null);
    if (!finalPos.length && !earlyPos.length) return null;
    const fallbackEquips = new Map(
      selectedComp.units
        .filter((cu) => cu.equipIds && cu.equipIds.length > 0)
        .map((cu) => [cu.name, cu.equipIds!])
    );
    return { finalPos, earlyPos, fallbackEquips };
  }, [selectedComp]);

  const activeBoardStage: 'final' | 'early' =
    boardStage === 'early' && selectedCompBoardData?.earlyPos.length
      ? 'early'
      : selectedCompBoardData?.finalPos.length
        ? 'final'
        : 'early';

  const unlockList = useMemo(() => getUnlockMetaList(data), [data]);
  const filteredUnlocks = useMemo(() => {
    const q = unlockSearch.trim().toLowerCase();
    return unlockList.filter((item) => {
      if (unlockFilter === 'locked' && unlockedSet.has(item.unit.name)) return false;
      if (unlockFilter === 'cost7' && item.unit.cost !== 7) return false;
      if (!q) return true;
      return (
        matchesUnitSearch(item.unit, q) ||
        item.unit.unlockDesc.toLowerCase().includes(q)
      );
    });
  }, [unlockList, unlockFilter, unlockedSet, unlockSearch]);

  const baseParts = useMemo(
    () => (data.equips || []).filter((e) => e.category === 'part'),
    [data.equips]
  );

  const wikiItems = useMemo(() => {
    const q = wikiSearch.trim().toLowerCase();
    if (wikiSection === 'units') {
      return data.units
        .filter((u) => {
          if (wikiCostFilter !== 'all' && u.cost !== wikiCostFilter) return false;
          return matchesUnitSearch(u, q);
        })
        .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));
    }
    if (wikiSection === 'traits') {
      return data.traits.filter((t) => {
        if (wikiTraitType !== 'all' && t.type !== wikiTraitType) return false;
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          (t.introduce || t.desc).toLowerCase().includes(q) ||
          (t.unitNames || []).some((u) => u.toLowerCase().includes(q))
        );
      });
    }
    if (wikiSection === 'equips') {
      return (data.equips || []).filter((e) => {
        if (pickedParts.length === 1 && !e.formula.includes(pickedParts[0])) return false;
        else if (pickedParts.length === 2) {
          if (e.formula.length !== 2) return false;
          const sp = [...pickedParts].sort((a, b) => a - b);
          const sf = [...e.formula].sort((a, b) => a - b);
          if (sp[0] !== sf[0] || sp[1] !== sf[1]) return false;
        } else if (wikiEquipCat !== 'all' && e.category !== wikiEquipCat) {
          return false;
        }
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          e.tftName.toLowerCase().includes(q) ||
          e.nickname.toLowerCase().includes(q) ||
          e.effect.toLowerCase().includes(q) ||
          e.aliases.some((a) => a.toLowerCase().includes(q))
        );
      });
    }
    if (wikiSection === 'augments') {
      return (data.augments || []).filter((a) => {
        if (wikiAugTier !== 'all' && a.tier !== wikiAugTier) return false;
        if (wikiAugRound !== 'all' && !a.rounds.includes(wikiAugRound)) return false;
        if (!q) return true;
        return (
          a.name.toLowerCase().includes(q) ||
          a.desc.toLowerCase().includes(q) ||
          a.aliases.some((al) => al.toLowerCase().includes(q))
        );
      });
    }
    if (wikiSection === 'rewards') {
      return (data.rewardTables || []).filter((rt: S19RewardTable) => {
        if (!q) return true;
        return (
          rt.name.toLowerCase().includes(q) ||
          rt.subtitle.toLowerCase().includes(q) ||
          (rt.traitName || '').toLowerCase().includes(q) ||
          rt.tiers.some((t) =>
            t.label.toLowerCase().includes(q) ||
            t.options.some((o) => o.rewards.some((r) => r.title.toLowerCase().includes(q)))
          )
        );
      });
    }
    return [];
  }, [
    data,
    wikiSection,
    wikiSearch,
    wikiCostFilter,
    wikiTraitType,
    wikiEquipCat,
    wikiAugTier,
    wikiAugRound,
    pickedParts,
  ]);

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

  const copyCompJccCode = async (comp: MetaComp) => {
    const code = (comp.jccCode || '').trim();
    if (!code) {
      onToast('该阵容暂无官方阵容码');
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      onToast(`已复制「${comp.name}」金铲铲阵容码`);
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
                : state.pinnedCardType === 'wiki'
                  ? 'S19 资料图鉴'
                  : `S19 解锁 (${state.unlocked.length}/32)`}
          </span>
        </div>
        <div className="flex items-center gap-1 no-drag">
          <button
            type="button"
            onClick={toggleCollapse}
            className="rounded-lg bg-[var(--accent-solid)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-solid-fg)]"
          >
            展开
          </button>
          <button
            type="button"
            onClick={onExitOverlay}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
          >
            主界面
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden">
      {/* Draggable Title, Tabs & Controls */}
      <header className="shrink-0 flex items-center justify-between gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 drag-region">
        <div className="flex items-center gap-0.5 no-drag">
          {(
            [
              ['smeech', '史密奇'],
              ['comps', '阵容'],
              ['wiki', '图鉴'],
              ['unlocks', '解锁'],
            ] as [PinnedCardType, string][]
          ).map(([id, label], idx) => {
            const on = state.pinnedCardType === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setState((s) => ({ ...s, pinnedCardType: id }))}
                title={`快捷键 ${idx + 1}`}
                className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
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
          <div
            className="inline-flex h-6 items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-semibold text-[var(--text-secondary)]"
            title="调节悬浮窗字号大小 (Ctrl +/-)"
          >
            <button
              type="button"
              onClick={() => adjustScale(-0.1)}
              className="px-1.5 hover:text-[var(--text-primary)]"
              aria-label="减小字号"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setState((s) => ({ ...s, overlayScale: 1.0 }))}
              className="border-x border-[var(--border-hairline)] px-1 text-[10px] tabular-nums hover:text-[var(--text-primary)]"
              title="重置为 100%"
            >
              {Math.round(state.overlayScale * 100)}%
            </button>
            <button
              type="button"
              onClick={() => adjustScale(0.1)}
              className="px-1.5 hover:text-[var(--text-primary)]"
              aria-label="增大字号"
            >
              A+
            </button>
          </div>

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
            className="flex h-6 items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            title="回到完整桌面界面"
          >
            <Maximize2 className="h-3 w-3" />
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

      {/* Main Scalable Viewport */}
      <div
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
        style={{ zoom: state.overlayScale }}
      >
        {/* 1. SMEECH INTERACTIVE SOLVER */}
        {state.pinnedCardType === 'smeech' && (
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
                    {solving ? '正在求解 9 羁绊方案...' : '当前条件无解，可取消部分锁定或加纹章/冠冕'}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. COMPS MASTER-DETAIL (GitHub Desktop Style — Zero Horizontal Scroll Traps!) */}
        {state.pinnedCardType === 'comps' && (
          <div className="flex-1 min-h-0 flex flex-col">
            {!isWideComps && (
              <div className="shrink-0 flex items-center justify-between gap-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                <button
                  type="button"
                  onClick={() => setCompDrawerOpen((v) => !v)}
                  className="inline-flex flex-1 items-center justify-between gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <List className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {selectedComp ? `[${selectedComp.tier}] ${selectedComp.name}` : '选择阵容'}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                    {selectedCompIdx + 1}/{filteredComps.length}
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => stepComp(-1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]"
                    title="上一套 (↑)"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepComp(1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]"
                    title="下一套 (↓)"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 flex overflow-hidden">
              {/* Left Sidebar Comp List (Persistent on Wide Overlay, Toggleable Drawer on Narrow) */}
              {(isWideComps || compDrawerOpen) && (
                <aside
                  className={`${
                    isWideComps ? 'w-[205px] shrink-0' : 'w-full'
                  } flex flex-col min-h-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2`}
                >
                  <div className="shrink-0 space-y-1.5 pb-2 border-b border-[var(--border-hairline)]">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        ref={compSearchRef}
                        type="search"
                        value={compSearch}
                        onChange={(e) => setCompSearch(e.target.value)}
                        placeholder="搜阵容/棋子"
                        className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1 pl-7 pr-6 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
                      />
                      {compSearch && (
                        <button
                          type="button"
                          onClick={() => setCompSearch('')}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          ['all', `全部(${allComps.length})`],
                          ['strong', 'S/A'],
                          ['smeech', '史密奇'],
                        ] as [OverlayCompFilter, string][]
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setCompFilter(k)}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            compFilter === k
                              ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                              : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto pt-1.5 space-y-1 pr-0.5">
                    {filteredComps.map((c) => {
                      const active = selectedComp?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setState((s) => ({ ...s, pinnedCompId: c.id }));
                            setCompDrawerOpen(false);
                          }}
                          className={`w-full rounded-lg border p-1.5 text-left transition ${
                            active
                              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1 min-w-0">
                              <span
                                className={`shrink-0 rounded px-1 text-[10px] font-bold ${
                                  c.tier === 'S'
                                    ? 'bg-[var(--accent-rose)] text-white'
                                    : c.tier === 'A'
                                      ? 'bg-[var(--accent-amber)] text-white'
                                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {c.source === 'custom' ? '藏' : c.tier}
                              </span>
                              <span className="truncate text-[11px] font-semibold text-[var(--text-primary)]">
                                {c.name}
                              </span>
                            </div>
                            {c.avgRank != null && (
                              <span className="shrink-0 text-[10px] tabular-nums text-[var(--text-muted)]">
                                {c.avgRank.toFixed(1)}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                            {c.playstyle || '体系'}
                            {c.hasSmeech ? ' · 史密奇' : ''}
                          </div>
                        </button>
                      );
                    })}
                    {filteredComps.length === 0 && (
                      <div className="py-6 text-center text-xs text-[var(--text-muted)]">无匹配</div>
                    )}
                  </div>
                </aside>
              )}

              {/* Right Scrollable Detail Inspector */}
              {(isWideComps || !compDrawerOpen) && (
                <section className="flex-1 min-w-0 min-h-0 overflow-y-auto p-2.5 space-y-2.5">
                  {selectedComp ? (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2.5 shadow-[var(--shadow-card)]">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="rounded bg-[var(--accent-solid)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--accent-solid-fg)]">
                              {selectedComp.source === 'custom' ? '收藏' : selectedComp.tier}
                            </span>
                            <span className="truncate text-sm font-bold text-[var(--text-primary)]">
                              {selectedComp.name}
                            </span>
                          </div>
                          {selectedComp.playstyle && (
                            <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                              {selectedComp.playstyle}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                          {selectedComp.avgRank != null ? `均名 ${selectedComp.avgRank.toFixed(2)} · ` : ''}
                          {selectedComp.top4Rate != null ? `前四 ${(selectedComp.top4Rate * 100).toFixed(1)}% · ` : ''}
                          {selectedComp.top1Rate != null ? `登顶 ${(selectedComp.top1Rate * 100).toFixed(1)}%` : ''}
                        </div>
                      </div>

                      {selectedCompTraits.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {selectedCompTraits.map(({ trait, displayCount }) => (
                            <button
                              key={trait.id}
                              type="button"
                              onClick={() => onInspectTrait(trait.name)}
                              className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent-blue)]"
                            >
                              <TraitIcon trait={trait} className="h-3 w-3" />
                              <span>
                                {displayCount} {trait.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Board Units Grid */}
                      <div className="grid grid-cols-5 gap-1.5">
                        {selectedComp.units.map((cu) => {
                          const u = unitsByName[cu.name];
                          if (!u) return null;
                          const eqIds = cu.equipIds || [];
                          const gear = selectedCompGearMap.get(u.name);
                          const badge =
                            gear?.roleTag === '主C'
                              ? 'C'
                              : gear?.roleTag === '主坦' || gear?.roleTag === '主坦推荐'
                                ? '坦'
                                : null;
                          return (
                            <button
                              key={cu.name}
                              type="button"
                              onClick={() => onInspectUnit(u.name)}
                              className={`relative flex flex-col items-center rounded-lg border p-1 hover:border-[var(--accent-blue)] ${
                                gear?.roleTag === '主C' || cu.isCarry
                                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                                  : badge === '坦'
                                    ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                              }`}
                            >
                              {badge && (
                                <span
                                  className={`absolute -top-1 right-0.5 z-10 rounded px-1 text-[8px] font-bold text-white ${
                                    badge === '坦' ? 'bg-[var(--accent-blue)]' : 'bg-[var(--accent-amber)]'
                                  }`}
                                >
                                  {badge}
                                </span>
                              )}
                              {cu.isThreeStar && (
                                <span className="absolute -top-1 left-0.5 z-10 rounded bg-[var(--accent-amber)] px-1 text-[8px] font-bold text-white">
                                  ★★★
                                </span>
                              )}
                              <UnitAvatar unit={u} size="sm" />
                              {eqIds.length > 0 && (
                                <div className="-mt-1 z-10 flex gap-0.5">
                                  {eqIds.map((eid) => {
                                    const eq = equipsById.get(eid);
                                    return eq ? (
                                      <EquipIcon
                                        key={eid}
                                        equip={eq}
                                        size="xs"
                                        onClick={() => onInspectEquip(eq.id)}
                                      />
                                    ) : null;
                                  })}
                                </div>
                              )}
                              <span className="mt-0.5 w-full truncate text-center text-[11px] font-medium text-[var(--text-primary)]">
                                {cu.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* ALL Geared Units (主C / 主坦 / 副C / 功能) */}
                      {selectedCompGeared.length > 0 && (
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1.5">
                          <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--text-primary)]">
                            <Swords className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                            <span>全队装备推荐（主C / 主坦 / 副C / 功能）</span>
                          </div>
                          {selectedCompGeared.map((g) => (
                            <div key={g.unit.id} className="flex flex-wrap items-center gap-1">
                              <span
                                className={`rounded px-1 py-0.5 text-[9px] font-bold ${gearRoleBadgeClass(
                                  g.roleTag
                                )}`}
                              >
                                {g.roleTag}
                              </span>
                              <button
                                type="button"
                                onClick={() => onInspectUnit(g.unit.name)}
                                className="inline-flex items-center gap-1 rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] border border-[var(--border-hairline)] hover:border-[var(--accent-blue)]"
                              >
                                <UnitAvatar unit={g.unit} size="xs" />
                                <span>{g.unit.name}</span>
                              </button>
                              {g.items.map((eq) => (
                                <button
                                  key={eq.id}
                                  type="button"
                                  onClick={() => onInspectEquip(eq.id)}
                                  className="inline-flex items-center gap-1 rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[var(--text-primary)] border border-[var(--border-hairline)] hover:border-[var(--accent-blue)]"
                                >
                                  <EquipIcon equip={eq} size="xs" />
                                  <span>{eq.name}</span>
                                </button>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Official 4x7 Hex Board Positioning */}
                      {selectedCompBoardData && (
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setBoardOpen((v) => !v)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-primary)]"
                            >
                              <span>推荐站位</span>
                              {boardOpen ? (
                                <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                              )}
                            </button>
                            {boardOpen &&
                              selectedCompBoardData.finalPos.length > 0 &&
                              selectedCompBoardData.earlyPos.length > 0 && (
                                <div className="inline-flex rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[10px]">
                                  <button
                                    type="button"
                                    onClick={() => setBoardStage('final')}
                                    className={`rounded px-1.5 py-0.5 font-medium ${
                                      activeBoardStage === 'final'
                                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                                        : 'text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    成型
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setBoardStage('early')}
                                    className={`rounded px-1.5 py-0.5 font-medium ${
                                      activeBoardStage === 'early'
                                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                                        : 'text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    前期
                                  </button>
                                </div>
                              )}
                          </div>

                          {boardOpen && (
                            <HexBoardView
                              compact
                              units={
                                activeBoardStage === 'early'
                                  ? selectedCompBoardData.earlyPos
                                  : selectedCompBoardData.finalPos
                              }
                              unitsByName={unitsByName}
                              equipsById={equipsById}
                              fallbackEquipsByUnit={
                                activeBoardStage === 'final'
                                  ? selectedCompBoardData.fallbackEquips
                                  : undefined
                              }
                              onInspectUnit={onInspectUnit}
                              onInspectEquip={onInspectEquip}
                            />
                          )}
                        </div>
                      )}

                      {/* Official Early Transition & Strategy Notes */}
                      {selectedCompStrategy &&
                        (selectedCompStrategy.earlyUnits?.length ||
                          selectedCompStrategy.open ||
                          selectedCompStrategy.core ||
                          selectedCompStrategy.earlyDesc ||
                          selectedCompStrategy.midDesc ||
                          selectedCompStrategy.finalDesc) && (
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1.5">
                          <button
                            type="button"
                            onClick={() => setTransitionOpen((v) => !v)}
                            className="flex w-full items-center justify-between text-left text-[11px] font-semibold text-[var(--text-primary)]"
                          >
                            <span className="inline-flex items-center gap-1">
                              <Shield className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                              前期过渡与运营思路
                            </span>
                            {transitionOpen ? (
                              <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                            )}
                          </button>

                          {transitionOpen && (
                            <div className="space-y-1.5 pt-0.5">
                              {selectedCompStrategy.earlyUnits &&
                                selectedCompStrategy.earlyUnits.length > 0 && (
                                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 space-y-1">
                                    <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                                      前期过渡推荐（{selectedCompStrategy.earlyUnits.length} 弈子）
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                      {selectedCompStrategy.earlyUnits.map((eu) => {
                                        const u = unitsByName[eu.name];
                                        if (!u) return null;
                                        const eqList = (eu.equipIds || [])
                                          .map((id) => equipsById.get(id))
                                          .filter((x): x is S19Equip => Boolean(x));
                                        return (
                                          <div
                                            key={u.id}
                                            className="flex flex-col items-center rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1 py-0.5 text-[10px]"
                                          >
                                            <button
                                              type="button"
                                              onClick={() => onInspectUnit(u.name)}
                                              className="flex items-center gap-1 hover:text-[var(--accent-blue)]"
                                            >
                                              <UnitAvatar unit={u} size="xs" />
                                              <span>{u.name}</span>
                                            </button>
                                            {eqList.length > 0 && (
                                              <div className="mt-0.5 flex items-center gap-0.5">
                                                {eqList.map((eq) => (
                                                  <button
                                                    key={eq.id}
                                                    type="button"
                                                    onClick={() => onInspectEquip(eq.id)}
                                                    title={eq.name}
                                                  >
                                                    <EquipIcon equip={eq} size="xs" />
                                                  </button>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                    {selectedCompEarlyTraits.length > 0 && (
                                      <div className="flex flex-wrap gap-1 text-[10px] text-[var(--text-muted)]">
                                        {selectedCompEarlyTraits.map(({ trait, displayCount }) => (
                                          <span key={trait.id}>
                                            {displayCount} {trait.name}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}

                              {(selectedCompStrategy.open ||
                                selectedCompStrategy.core ||
                                selectedCompStrategy.earlyDesc ||
                                selectedCompStrategy.midDesc ||
                                selectedCompStrategy.finalDesc) && (
                                <div className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                                  {[
                                    ['开局', selectedCompStrategy.open],
                                    ['核心', selectedCompStrategy.core],
                                    ['前期', selectedCompStrategy.earlyDesc],
                                    ['中期', selectedCompStrategy.midDesc],
                                    ['后期', selectedCompStrategy.finalDesc],
                                  ]
                                    .filter(([, text]) => Boolean(text))
                                    .map(([label, text]) => (
                                      <div key={label} className="whitespace-pre-line">
                                        <b className="text-[var(--text-primary)]">{label}：</b>
                                        {text}
                                      </div>
                                    ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {selectedComp.unlockUnits.length > 0 && (
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1 text-[11px]">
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
                          onClick={() => copyCompJccCode(selectedComp)}
                          disabled={!selectedComp.jccCode}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 text-xs font-medium text-[var(--text-primary)] disabled:opacity-45"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          {selectedComp.jccCode ? '复制阵容码' : '暂无阵容码'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSendCompToPivot(
                              selectedComp.units.map((u) => u.name),
                              selectedComp.units.filter((u) => u.isThreeStar).map((u) => u.name)
                            )
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--accent-solid)] py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)]"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          改阵解锁史密奇
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-8 text-center text-xs text-[var(--text-muted)]">无匹配阵容</div>
                  )}
                </section>
              )}
            </div>
          </div>
        )}

        {/* 3. FULL UNCLIPPED DESKTOP WIKI */}
        {state.pinnedCardType === 'wiki' && (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Sticky Wiki Header & Filters */}
            <div className="shrink-0 space-y-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['units', `单卡(${data.units.length})`],
                      ['traits', `羁绊(${data.traits.length})`],
                      ['rewards', `奖励(${(data.rewardTables || []).length})`],
                      ['equips', `装备(${(data.equips || []).length})`],
                      ['augments', `符文(${(data.augments || []).length})`],
                      ['rates', '概率'],
                    ] as [OverlayWikiSection, string][]
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setWikiSection(k);
                        setWikiSearch('');
                      }}
                      className={`rounded-md px-2 py-1 text-xs font-medium ${
                        wikiSection === k
                          ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {wikiSection !== 'rates' && (
                  <span className="text-[11px] text-[var(--text-muted)]">
                    当前 {wikiItems.length} 项
                  </span>
                )}
              </div>

              {wikiSection !== 'rates' && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    ref={wikiSearchRef}
                    type="search"
                    value={wikiSearch}
                    onChange={(e) => setWikiSearch(e.target.value)}
                    placeholder="输入名称、俗称或效果速查 (Ctrl+K)..."
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
                  />
                  {wikiSearch && (
                    <button
                      type="button"
                      onClick={() => setWikiSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              {wikiSection === 'units' && (
                <div className="flex flex-wrap gap-1">
                  {COST_FILTERS.map((c) => (
                    <button
                      key={String(c)}
                      type="button"
                      onClick={() => setWikiCostFilter(c)}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                        wikiCostFilter === c
                          ? 'bg-[var(--accent-blue)] text-white'
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {c === 'all' ? '全部费用' : `${c}费`}
                    </button>
                  ))}
                </div>
              )}

              {wikiSection === 'traits' && (
                <div className="flex flex-wrap gap-1">
                  {(['all', '种族', '职业', '独占'] as const).map((tp) => (
                    <button
                      key={tp}
                      type="button"
                      onClick={() => setWikiTraitType(tp)}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                        wikiTraitType === tp
                          ? 'bg-[var(--accent-blue)] text-white'
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {tp === 'all' ? '全部类型' : tp}
                    </button>
                  ))}
                </div>
              )}

              {wikiSection === 'equips' && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1">
                    {baseParts.map((part) => {
                      const cnt = pickedParts.filter((id) => id === part.id).length;
                      return (
                        <button
                          key={part.id}
                          type="button"
                          onClick={() =>
                            setPickedParts((prev) =>
                              prev.length === 1 ? [prev[0], part.id] : [part.id]
                            )
                          }
                          className={`relative rounded border p-0.5 ${
                            cnt > 0
                              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                          }`}
                          title={part.name}
                        >
                          <EquipIcon equip={part} size="sm" />
                          {cnt === 2 && (
                            <span className="absolute -right-1 -top-1 rounded bg-[var(--accent-blue)] px-1 text-[8px] font-bold text-white">
                              2
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {pickedParts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPickedParts([])}
                        className="ml-auto text-[11px] text-[var(--accent-blue)] px-1"
                      >
                        重置散件
                      </button>
                    )}
                  </div>
                  {pickedParts.length === 0 && (
                    <div className="flex flex-wrap gap-1">
                      {WIKI_EQUIP_CATS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setWikiEquipCat(c.id)}
                          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                            wikiEquipCat === c.id
                              ? 'bg-[var(--accent-blue)] text-white'
                              : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {wikiSection === 'augments' && (
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="flex flex-wrap gap-1">
                    {WIKI_AUG_TIERS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setWikiAugTier(t.id)}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                          wikiAugTier === t.id
                            ? 'bg-[var(--accent-blue)] text-white'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(['all', '2-1', '3-2', '4-2'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setWikiAugRound(r)}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                          wikiAugRound === r
                            ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {r === 'all' ? '全阶段' : r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Scrollable Wiki Body (ALL items rendered!) */}
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
              {wikiSection === 'units' && (
                <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {(wikiItems as S19Unit[]).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onInspectUnit(u.name)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-left hover:border-[var(--accent-blue)]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UnitAvatar unit={u} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {u.name} · {u.cost}费
                          </div>
                          <div className="truncate text-[11px] text-[var(--text-muted)]">
                            {u.traits.join(' / ')}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        {(u.recEquips || []).map((eid) => {
                          const eq = equipsById.get(eid);
                          return eq ? <EquipIcon key={eid} equip={eq} size="xs" /> : null;
                        })}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {wikiSection === 'traits' && (
                <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {(wikiItems as S19Trait[]).map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => onInspectTrait(tr.name)}
                      className="flex w-full items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-left hover:border-[var(--accent-blue)]"
                    >
                      <TraitIcon trait={tr} className="mt-0.5 h-5 w-5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          {tr.name} ({tr.breakpointsRaw || tr.type})
                        </div>
                        <p className="line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                          {tr.introduce || tr.desc}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {wikiSection === 'rewards' && (() => {
                const list = wikiItems as S19RewardTable[];
                const active = list.find((r) => r.id === wikiRewardId) || list[0] || null;
                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {list.map((rt) => (
                        <button
                          key={rt.id}
                          type="button"
                          onClick={() => setWikiRewardId(rt.id)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                            active?.id === rt.id
                              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {rt.name}
                        </button>
                      ))}
                    </div>
                    {active && (
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 space-y-2">
                        <div className="text-xs font-bold text-[var(--text-primary)]">
                          {active.name}
                        </div>
                        <RewardTableView
                          table={active}
                          data={data}
                          compact
                          onOpenEquip={onInspectEquip}
                          onOpenUnit={onInspectUnit}
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {wikiSection === 'equips' && (
                <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {(wikiItems as S19Equip[]).map((eq) => (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => onInspectEquip(eq.id)}
                      className="flex w-full items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-left hover:border-[var(--accent-blue)]"
                    >
                      <EquipIcon equip={eq} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {eq.name}
                          </span>
                          {eq.formula.length > 0 && (
                            <span className="flex shrink-0 gap-0.5">
                              {eq.formula.map((pid, idx) => {
                                const p = equipsById.get(pid);
                                return p ? <EquipIcon key={`${pid}-${idx}`} equip={p} size="xs" /> : null;
                              })}
                            </span>
                          )}
                        </div>
                        <p className="line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                          {eq.effectAttr ? `${eq.effectAttr} · ` : ''}
                          {eq.effect}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {wikiSection === 'augments' && (
                <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {(wikiItems as S19Data['augments']).map((aug) => (
                    <div
                      key={aug.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">{aug.name}</span>
                        <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                          {aug.rounds.join('/')}{' '}
                          {aug.tier === 'silver' ? '白银' : aug.tier === 'gold' ? '黄金' : '棱彩'}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug text-[var(--text-secondary)]">{aug.desc}</p>
                    </div>
                  ))}
                </div>
              )}

              {wikiSection === 'rates' && (
                <div className="space-y-2">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
                    <table className="w-full text-center text-[11px] tabular-nums">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                          <th className="py-1">等级</th>
                          <th className="py-1">1费</th>
                          <th className="py-1">2费</th>
                          <th className="py-1">3费</th>
                          <th className="py-1">4费</th>
                          <th className="py-1">5费</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(data.reference?.shopRates || []).map((r) => (
                          <tr key={r.level} className="border-b border-[var(--border-hairline)] last:border-none">
                            <td className="py-1 font-semibold">Lv.{r.level}</td>
                            {r.probs.map((p, idx) => (
                              <td key={idx} className="py-1">
                                {p}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[11px] text-[var(--text-secondary)]">
                    卡池张数：
                    {(data.reference?.poolSizes || [])
                      .map((n, i) => `${i + 1}费${n}张`)
                      .join(' / ')}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. UNLOCKS CHECKLIST */}
        {state.pinnedCardType === 'unlocks' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="shrink-0 space-y-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={unlockSearch}
                  onChange={(e) => setUnlockSearch(e.target.value)}
                  placeholder="搜索解锁英雄或条件..."
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
                />
                {unlockSearch && (
                  <button
                    type="button"
                    onClick={() => setUnlockSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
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
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                      unlockFilter === k
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
              <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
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
                      <button type="button" onClick={() => onInspectUnit(item.unit.name)}>
                        <UnitAvatar unit={item.unit} size="xs" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onInspectUnit(item.unit.name)}
                          className="text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
                        >
                          {item.unit.name} · {item.unit.cost}费
                        </button>
                        <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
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
            </div>
          </div>
        )}
      </div>

      {/* Subtle Bottom Hint */}
      <footer className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-center text-[11px] text-[var(--text-muted)]">
        1-4 切页 · ↑↓ 切阵容 · A-/A+ 调字号 · Alt+Q 显隐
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
    </div>
  );
};
