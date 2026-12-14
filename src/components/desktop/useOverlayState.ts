import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type PivotCard,
  type RecommendationCard
} from '../../engine/smeechSolver';
import { useSolverWorker } from '../../engine/useSolverWorker';
import type {
  EquipCategory,
  S19Augment,
  S19Equip,
  S19Trait,
  S19Unit
} from '../../types/s19';
import { matchesUnitSearch } from '../ui/Common';
import { COST_FILTERS, FloatingOverlayCardProps, OverlayCompFilter, OverlayUnlockFilter, OverlayWikiSection } from './OverlayTypes';

export function useOverlayState({
  data,
  solverMeta,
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
}: FloatingOverlayCardProps) {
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
      timeBudgetMs: 4000,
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

  const { solving, error: solverError, addResult, pivotResult } = useSolverWorker(
    data,
    solverMeta,
    state.smeechMode,
    solverQuery,
    state.pinnedCardType === 'smeech'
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

  return {
    activeEnsembleUnits, activeSmeechCard, adjustScale, boardOpen, boardStage, collapsed,
    compDrawerOpen, compFilter, compSearch, compSearchRef, costFilter, data, emblemOpen, ensembleOpen,
    ensembleSet, equipsById, handleCycleStar, handleToggleLock, handleToggleUnit, isTwoColWiki,
    isWideComps, isWideSmeech, metaData, onExitOverlay, onInspectEquip, onInspectTrait, onInspectUnit,
    onRefreshMeta, onSelectEnsemble, onSendCompToPivot, onToast, onToggleTheme, onToggleUnlocked,
    pickedParts, pickerExpanded, pickerUnits, refreshing, selectedSet, setBoardOpen, setBoardStage,
    setCollapsed, setCompDrawerOpen, setCompFilter, setCompSearch, setCostFilter, setEmblemOpen,
    setEnsembleOpen, setPickedParts, setPickerExpanded, setState, setTransitionOpen, setUnitSearch,
    setUnlockFilter, setUnlockSearch, setWikiAugRound, setWikiAugTier, setWikiCostFilter,
    setWikiEquipCat, setWikiRewardId, setWikiSearch, setWikiSection, setWikiTraitType, smeechPicks,
    solverError, solving, state, traitsByName, transitionOpen, unitSearch, unitsByName, unlockFilter,
    unlockSearch, unlockedSet, wikiAugRound, wikiAugTier, wikiCostFilter, wikiEquipCat, wikiRewardId,
    wikiSearch, wikiSearchRef, wikiSection, wikiTraitType,
  };
}
