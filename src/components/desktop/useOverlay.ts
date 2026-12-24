import { useEffect, useMemo } from 'react';
import {
  classifyCompGear,
  computeCompActiveTraits,
  computeUnitsActiveTraits,
  hasOfficialStrategy,
} from '../../engine/compAnalyzer';
import { reconcileCompBoard } from '../../engine/boardPositioner';
import { copyTextToClipboard } from '../../engine/clipboard';
import { getUnlockMetaList } from '../../engine/unlockEvaluator';
import type {
  MetaComp,
  S19RewardTable
} from '../../types/s19';
import { matchesUnitSearch } from '../ui/Common';
import { FloatingOverlayCardProps, OPACITY_STEPS } from './OverlayTypes';
import { useOverlayState } from './useOverlayState';

export function useOverlay(props: FloatingOverlayCardProps) {
  const stateModel = useOverlayState(props);
  const {
    adjustScale, boardStage, collapsed, compFilter, compSearch, compSearchRef, data, equipsById,
    metaData, onToast, pickedParts, setCollapsed, setState, state, traitsByName, unitsByName,
    unlockFilter, unlockSearch, unlockedSet, wikiAugRound, wikiAugTier, wikiCostFilter, wikiEquipCat,
    wikiSearch, wikiSearchRef, wikiSection, wikiTraitType,
  } = stateModel;
  const allComps = metaData.comps;

  const filteredComps = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return allComps.filter((c) => {
      if (compFilter === 'mine' && c.source !== 'custom') return false;
      if ((compFilter === 'S+' || compFilter === 'S' || compFilter === 'A') && c.tier.toUpperCase() !== compFilter) return false;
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
    return computeCompActiveTraits(selectedComp, unitsByName, traitsByName, equipsById);
  }, [selectedComp, unitsByName, traitsByName, equipsById]);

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
    return computeUnitsActiveTraits(selectedCompStrategy.earlyUnits, unitsByName, traitsByName, equipsById);
  }, [selectedCompStrategy, unitsByName, traitsByName, equipsById]);

  const selectedCompBoardData = useMemo(() => {
    if (!selectedComp) return null;
    const reconciled = reconcileCompBoard(selectedComp, unitsByName, equipsById);
    const finalPos = reconciled.units;
    const earlyPos = (selectedComp.strategy?.earlyUnits || []).filter((u) => u.pos != null);
    if (!finalPos.length && !earlyPos.length) return null;
    const fallbackEquips = new Map(
      selectedComp.units
        .filter((cu) => cu.equipIds && cu.equipIds.length > 0)
        .map((cu) => [cu.name, cu.equipIds!])
    );
    return { finalPos, earlyPos, fallbackEquips, boardMode: reconciled.mode };
  }, [selectedComp, unitsByName, equipsById]);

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
    const ok = await copyTextToClipboard(code);
    if (ok) {
      onToast(`已复制「${comp.name}」金铲铲阵容码`);
    } else {
      onToast(`阵容码：${code}`);
    }
  };

  const totalEmblems =
    Object.values(state.emblems).reduce((s, n) => s + n, 0) + state.spatula + state.pan;

  return {
    ...stateModel,
    activeBoardStage, allComps, baseParts, copyCompJccCode, cycleOpacity, filteredComps,
    filteredUnlocks, selectedComp, selectedCompBoardData, selectedCompEarlyTraits, selectedCompGearMap,
    selectedCompIdx, selectedCompStrategy, selectedCompTraits, stepComp, toggleCollapse, totalEmblems,
    wikiItems,
  };
}

export type OverlayModel = ReturnType<typeof useOverlay>;
