import {
  BarChart3,
  Gift,
  Shield,
  Sparkles,
  Swords,
  Users
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type {
  AugmentTierRank,
  EquipCategory,
  S19Augment,
  S19Equip,
  S19RewardTable,
  UnitEquipRec
} from '../../types/s19';
import { matchesUnitSearch } from '../ui/Common';
import { AUGMENT_RANK_ORDER, AUGMENT_ROUNDS, COST_OPTIONS, EQUIP_FIT_ORDER, UnitEquipView, WikiSubTab, WikiTabProps } from './WikiTypes';

export function useWiki({
  data,
  metaData,
  unlocked = [],
  onInspectUnit,
  onInspectTrait,
  onInspectEquip,
}: WikiTabProps) {
  const [subTab, setSubTab] = useState<WikiSubTab>('units');
  const [search, setSearch] = useState('');

  // Units filter
  const [unitCost, setUnitCost] = useState<(typeof COST_OPTIONS)[number]>('all');
  const [unitTrait, setUnitTrait] = useState<string>('all');
  const [unitEquipView, setUnitEquipView] = useState<UnitEquipView>('all');

  // Traits filter
  const [traitType, setTraitType] = useState<'all' | '种族' | '职业' | '独占'>('all');

  // Equips filter + interactive 2-part combiner
  const [equipCat, setEquipCat] = useState<'all' | EquipCategory>('all');
  const [pickedParts, setPickedParts] = useState<number[]>([]);

  // Augments filter
  const [augTier, setAugTier] = useState<'all' | S19Augment['tier']>('all');
  const [augRound, setAugRound] = useState<(typeof AUGMENT_ROUNDS)[number]>('all');
  const [augRankFilter, setAugRankFilter] = useState<'all' | AugmentTierRank>('all');
  const [augSort, setAugSort] = useState<'tier' | 'rarity'>('tier');

  // Rewards filter
  const [rewardCat, setRewardCat] = useState<'all' | 'trait' | 'other'>('all');
  const [selectedRewardId, setSelectedRewardId] = useState<string>('');

  const equipsById = useMemo(() => {
    const m = new Map<number, S19Equip>();
    for (const eq of data.equips || []) m.set(eq.id, eq);
    return m;
  }, [data.equips]);

  const unitsByName = useMemo(() => {
    const m = new Map<string, (typeof data.units)[number]>();
    for (const u of data.units) m.set(u.name, u);
    return m;
  }, [data.units]);

  const baseParts = useMemo(
    () => (data.equips || []).filter((e) => e.category === 'part'),
    [data.equips]
  );

  const unitEquipsMap = metaData.unitEquips || {};

  const unitEquipViewCounts = useMemo(() => {
    let aoen = 0;
    let guangming = 0;
    let emblem = 0;
    for (const u of data.units) {
      if (unitCost !== 'all' && u.cost !== unitCost) continue;
      if (unitTrait !== 'all' && !u.traits.includes(unitTrait)) continue;
      const p = unitEquipsMap[u.name];
      if (!p) continue;
      if (p.artifacts.length > 0) aoen++;
      if (p.radiants.length > 0) guangming++;
      if (p.emblems.length > 0) emblem++;
    }
    return { aoen, guangming, emblem };
  }, [data.units, unitCost, unitTrait, unitEquipsMap]);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.units.filter((u) => {
      if (unitCost !== 'all' && u.cost !== unitCost) return false;
      if (unitTrait !== 'all' && !u.traits.includes(unitTrait)) return false;
      const profile = unitEquipsMap[u.name];
      if (unitEquipView === 'aoen' && !(profile?.artifacts.length > 0)) return false;
      if (unitEquipView === 'guangming' && !(profile?.radiants.length > 0)) return false;
      if (unitEquipView === 'emblem' && !(profile?.emblems.length > 0)) return false;
      if (!q) return true;
      if (matchesUnitSearch(u, q)) return true;
      const eqIds = new Set<number>(u.recEquips || []);
      if (profile) {
        for (const r of [
          ...profile.common,
          ...profile.artifacts,
          ...profile.radiants,
          ...profile.emblems,
        ]) {
          eqIds.add(r.equipId);
        }
      }
      for (const eid of eqIds) {
        const eq = equipsById.get(eid);
        if (!eq) continue;
        if (
          eq.name.toLowerCase().includes(q) ||
          eq.tftName.toLowerCase().includes(q) ||
          eq.nickname.toLowerCase().includes(q) ||
          eq.aliases.some((a) => a.toLowerCase().includes(q))
        ) {
          return true;
        }
      }
      return false;
    });

    if (unitEquipView !== 'all') {
      const pickBest = (uName: string): UnitEquipRec | undefined => {
        const p = unitEquipsMap[uName];
        if (!p) return undefined;
        const arr =
          unitEquipView === 'aoen'
            ? p.artifacts
            : unitEquipView === 'guangming'
              ? p.radiants
              : p.emblems;
        return arr[0];
      };
      return [...list].sort((a, b) => {
        const ba = pickBest(a.name);
        const bb = pickBest(b.name);
        const ta = ba?.tier ? (EQUIP_FIT_ORDER[ba.tier] ?? 4) : 9;
        const tb = bb?.tier ? (EQUIP_FIT_ORDER[bb.tier] ?? 4) : 9;
        if (ta !== tb) return ta - tb;
        const da = ba?.delta ?? 9;
        const db = bb?.delta ?? 9;
        if (da !== db) return da - db;
        return b.cost - a.cost || a.name.localeCompare(b.name, 'zh-CN');
      });
    }

    return list.sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));
  }, [data.units, unitCost, unitTrait, unitEquipView, unitEquipsMap, equipsById, search]);

  const filteredTraits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.traits.filter((t) => {
      if (traitType !== 'all' && t.type !== traitType) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.introduce || t.desc).toLowerCase().includes(q) ||
        (t.unitNames || []).some((u) => u.toLowerCase().includes(q))
      );
    });
  }, [data.traits, traitType, search]);

  const filteredEquips = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.equips || []).filter((e) => {
      if (pickedParts.length === 1) {
        if (!e.formula.includes(pickedParts[0])) return false;
      } else if (pickedParts.length === 2) {
        if (e.formula.length !== 2) return false;
        const sortedPick = [...pickedParts].sort((a, b) => a - b);
        const sortedFormula = [...e.formula].sort((a, b) => a - b);
        if (sortedPick[0] !== sortedFormula[0] || sortedPick[1] !== sortedFormula[1]) {
          return false;
        }
      } else if (equipCat !== 'all' && e.category !== equipCat) {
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
  }, [data.equips, equipCat, pickedParts, search]);

  const augmentTiersMap = metaData.augmentTiers || {};
  const hasAugmentTiers = Object.keys(augmentTiersMap).length > 0;

  const filteredAugments = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (data.augments || []).filter((a) => {
      if (augTier !== 'all' && a.tier !== augTier) return false;
      if (augRound !== 'all' && !a.rounds.includes(augRound)) return false;
      if (augRankFilter !== 'all' && augmentTiersMap[a.id]?.tier !== augRankFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.desc.toLowerCase().includes(q) ||
        a.aliases.some((al) => al.toLowerCase().includes(q))
      );
    });
    if (augSort === 'tier' && hasAugmentTiers) {
      return [...list].sort((a, b) => {
        const ra = augmentTiersMap[a.id];
        const rb = augmentTiersMap[b.id];
        const oa = ra ? AUGMENT_RANK_ORDER[ra.tier] : 99;
        const ob = rb ? AUGMENT_RANK_ORDER[rb.tier] : 99;
        if (oa !== ob) return oa - ob;
        if ((rb?.score ?? -1) !== (ra?.score ?? -1)) return (rb?.score ?? -1) - (ra?.score ?? -1);
        return a.name.localeCompare(b.name, 'zh-CN');
      });
    }
    return list;
  }, [data.augments, augTier, augRound, augRankFilter, augSort, augmentTiersMap, hasAugmentTiers, search]);

  const filteredRewards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.rewardTables || []).filter((rt: S19RewardTable) => {
      if (rewardCat === 'trait' && rt.category !== 'trait') return false;
      if (rewardCat === 'other' && rt.category === 'trait') return false;
      if (!q) return true;
      return (
        rt.name.toLowerCase().includes(q) ||
        rt.subtitle.toLowerCase().includes(q) ||
        (rt.traitName || '').toLowerCase().includes(q) ||
        (rt.heroName || '').toLowerCase().includes(q) ||
        rt.tiers.some(
          (t) =>
            t.label.toLowerCase().includes(q) ||
            t.options.some((o) =>
              o.rewards.some((r) => r.title.toLowerCase().includes(q))
            )
        )
      );
    });
  }, [data.rewardTables, rewardCat, search]);

  const activeRewardTable: S19RewardTable | null = useMemo(() => {
    if (!filteredRewards.length) return null;
    const hit = filteredRewards.find((rt) => rt.id === selectedRewardId);
    return hit || filteredRewards[0];
  }, [filteredRewards, selectedRewardId]);

  const rewardTraitSet = useMemo(() => {
    const s = new Set<string>();
    for (const rt of data.rewardTables || []) {
      if (rt.traitName) s.add(rt.traitName);
    }
    return s;
  }, [data.rewardTables]);

  const togglePart = (id: number) => {
    setPickedParts((prev) => {
      if (prev.length === 0) return [id];
      if (prev.length === 1) {
        // Clicking the same part a second time computes double-part recipe (e.g. 大剑+大剑=杀人剑)
        return [prev[0], id];
      }
      return [id];
    });
  };

  const subTabs: { id: WikiSubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'units', label: `单卡 (${data.units.length})`, icon: <Users className="h-3.5 w-3.5" /> },
    { id: 'traits', label: `羁绊 (${data.traits.length})`, icon: <Shield className="h-3.5 w-3.5" /> },
    {
      id: 'rewards',
      label: `奖励表 (${(data.rewardTables || []).length})`,
      icon: <Gift className="h-3.5 w-3.5" />,
    },
    { id: 'equips', label: `装备 (${(data.equips || []).length})`, icon: <Swords className="h-3.5 w-3.5" /> },
    { id: 'augments', label: `符文 (${(data.augments || []).length})`, icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: 'rules', label: '概率与机制', icon: <BarChart3 className="h-3.5 w-3.5" /> },
  ];

  return {
    activeRewardTable, augRankFilter, augRound, augSort, augTier, augmentTiersMap, baseParts, data,
    equipCat, equipsById, filteredAugments, filteredEquips, filteredRewards, filteredTraits,
    filteredUnits, hasAugmentTiers, metaData, onInspectEquip, onInspectTrait, onInspectUnit,
    pickedParts, rewardCat, rewardTraitSet, search, setAugRankFilter, setAugRound, setAugSort,
    setAugTier, setEquipCat, setPickedParts, setRewardCat, setSearch, setSelectedRewardId, setSubTab,
    setTraitType, setUnitCost, setUnitEquipView, setUnitTrait, subTab, subTabs, togglePart, traitType,
    unitCost, unitEquipView, unitEquipViewCounts, unitEquipsMap, unitTrait, unitsByName, unlocked,
  };
}

export type WikiModel = ReturnType<typeof useWiki>;
