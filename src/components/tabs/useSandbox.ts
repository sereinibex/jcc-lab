import { useMemo, useState } from 'react';
import { evaluateBoardUnlocks } from '../../engine/unlockEvaluator';
import type { S19Trait, S19Unit } from '../../types/s19';
import { SandboxTabProps } from './SandboxTypes';

export function useSandbox({
  data,
  state,
  setState,
  onSelectEnsemble,
  onSendToSmeech,
  onInspectUnit,
  onInspectTrait,
}: SandboxTabProps) {
  const [emblemOpen, setEmblemOpen] = useState(false);
  const [ensembleOpen, setEnsembleOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(true);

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

  const activeEnsembleUnits =
    state.ensemble && state.ensembleOn ? state.ensemble : null;
  const ensembleSet = useMemo(
    () => new Set(activeEnsembleUnits || []),
    [activeEnsembleUnits]
  );

  const boardAnalysis = useMemo(() => {
    const entries = state.sandboxBoard
      .map((item) => {
        const u = unitsByName[item.name];
        return u ? { unit: u, star: item.star } : null;
      })
      .filter((x): x is { unit: S19Unit; star: number } => Boolean(x));

    const slotsUsed = entries.reduce((s, e) => s + e.unit.slots, 0);

    const distinctMap = new Map<string, { unit: S19Unit; star: number }>();
    for (const e of entries) {
      const prev = distinctMap.get(e.unit.name);
      if (!prev || e.star > prev.star) distinctMap.set(e.unit.name, e);
    }

    const counts: Record<string, number> = {};
    for (const { unit, star } of distinctMap.values()) {
      const effectiveTraits = [...unit.traits];
      if (
        activeEnsembleUnits &&
        (ensembleSet.has(unit.name) || unit.name === '娑娜') &&
        !effectiveTraits.includes('合奏')
      ) {
        effectiveTraits.push('合奏');
      }
      for (const tName of effectiveTraits) {
        const tr = traitsByName[tName];
        if (!tr) continue;
        counts[tName] = (counts[tName] || 0) + (tr.isStarTrait ? star : 1);
      }
    }

    for (const [embTrait, embCount] of Object.entries(state.sandboxEmblems)) {
      if (embCount <= 0) continue;
      if (traitsByName[embTrait]?.isStarTrait) {
        // Each K/DA emblem adds the highest-star eligible carrier's stars
        const eligibleStars = Array.from(distinctMap.values())
          .filter((e) => !e.unit.traits.includes(embTrait))
          .map((e) => e.star || 1)
          .sort((a, b) => b - a);
        for (let idx = 0; idx < embCount; idx++) {
          counts[embTrait] = (counts[embTrait] || 0) + (eligibleStars[idx] ?? 1);
        }
      } else {
        counts[embTrait] = (counts[embTrait] || 0) + embCount;
      }
    }

    const activeNonUnique: { trait: S19Trait; count: number }[] = [];
    const activeUnique: { trait: S19Trait; count: number }[] = [];
    const nearTraits: { trait: S19Trait; count: number; gap: number }[] = [];

    for (const tr of data.traits) {
      const c = counts[tr.name] || 0;
      if (c <= 0 || tr.min <= 0) continue;
      if (c >= tr.min) {
        if (tr.isUnique || tr.name === '神秘乐器') {
          activeUnique.push({ trait: tr, count: c });
        } else {
          activeNonUnique.push({ trait: tr, count: c });
        }
      } else {
        nearTraits.push({ trait: tr, count: c, gap: tr.min - c });
      }
    }

    activeNonUnique.sort((a, b) => b.count - a.count || a.trait.min - b.trait.min);
    nearTraits.sort((a, b) => a.gap - b.gap || b.count - a.count);

    const unlocks = evaluateBoardUnlocks(
      entries,
      activeNonUnique.length,
      state.sandboxLevel
    );

    return {
      entries,
      slotsUsed,
      activeNonUnique,
      activeUnique,
      nearTraits,
      unlocks,
    };
  }, [
    state.sandboxBoard,
    state.sandboxEmblems,
    state.sandboxLevel,
    unitsByName,
    traitsByName,
    data.traits,
    activeEnsembleUnits,
    ensembleSet,
  ]);

  const selectedNames = useMemo(
    () => new Set(state.sandboxBoard.map((b) => b.name)),
    [state.sandboxBoard]
  );
  const unlockedNames = useMemo(() => new Set(state.unlocked), [state.unlocked]);

  const handleToggleBoardUnit = (u: S19Unit) => {
    setState((s) => {
      const exists = s.sandboxBoard.some((b) => b.name === u.name);
      if (exists) {
        return {
          ...s,
          sandboxBoard: s.sandboxBoard.filter((b) => b.name !== u.name),
        };
      }
      return {
        ...s,
        sandboxBoard: [...s.sandboxBoard, { name: u.name, star: 1 }],
      };
    });
  };

  const handleCycleStar = (name: string) => {
    setState((s) => ({
      ...s,
      sandboxBoard: s.sandboxBoard.map((b) =>
        b.name === name ? { ...b, star: b.star >= 3 ? 1 : b.star + 1 } : b
      ),
    }));
  };

  const totalSandboxEmblems = Object.values(state.sandboxEmblems).reduce(
    (s, n) => s + n,
    0
  );

  return {
    activeEnsembleUnits, boardAnalysis, data, emblemOpen, ensembleOpen, ensembleSet, handleCycleStar,
    handleToggleBoardUnit, onInspectTrait, onInspectUnit, onSelectEnsemble, onSendToSmeech,
    selectedNames, setEmblemOpen, setEnsembleOpen, setState, setTrackerOpen, state, totalSandboxEmblems,
    trackerOpen, unitsByName, unlockedNames,
  };
}

export type SandboxModel = ReturnType<typeof useSandbox>;
