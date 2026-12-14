import { useMemo, useState } from 'react';
import {
  buildSolverModel,
  countTraits,
  deriveEnsemble
} from '../../engine/smeechSolver';
import { useSolverWorker } from '../../engine/useSolverWorker';
import type { S19Trait, S19Unit } from '../../types/s19';
import { SmeechTabProps } from './SmeechTypes';

export function useSmeech({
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
}: SmeechTabProps) {
  const [emblemOpen, setEmblemOpen] = useState(false);
  const [ensembleOpen, setEnsembleOpen] = useState(false);
  const [unlockedOpen, setUnlockedOpen] = useState(false);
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

  const { solving, error: solverError, elapsedMs, addResult, pivotResult } = useSolverWorker(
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

  const resultCount =
    state.smeechMode === 'pivot'
      ? pivotResult?.alreadyOk
        ? 1
        : pivotResult?.picks.length ?? 0
      : addResult?.picks.length ?? 0;

  const totalEmblemItems =
    Object.values(state.emblems).reduce((s, n) => s + n, 0) + state.spatula + state.pan;

  return {
    activeEnsembleUnits, addResult, baseModel, currentBoardStats, data, elapsedMs, emblemOpen,
    ensembleLabel, ensembleOpen, ensembleSet, handleCycleStar, handleSelectUnit, handleToggleLock,
    isDesktop, maxSlots, onInspectTrait, onInspectUnit, onPinCard, onResetUnlocked, onSelectEnsemble,
    onSendToSandbox, onToggleUnlocked, pickerOpen, pivotResult, resultCount, selectedSet, setEmblemOpen,
    setEnsembleOpen, setPickerOpen, setState, setUnlockedOpen, solverError, solving, state,
    totalEmblemItems, traitsByName, unitsByName, unlockableUnits, unlockedOpen, unlockedSet,
  };
}

export type SmeechModel = ReturnType<typeof useSmeech>;
