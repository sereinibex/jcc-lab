import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Gift,
  Lock,
  Search,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import type {
  AugmentTierRank,
  EquipCategory,
  EquipFitTier,
  S19Augment,
  S19Data,
  S19Equip,
  S19MetaData,
  S19RewardTable,
  S19Trait,
  UnitEquipRec,
} from '../../types/s19';
import { costBadgeClass, matchesUnitSearch, TraitIcon, UnitAvatar } from '../ui/Common';
import { EquipIcon, equipCategoryLabel, RatedEquipBadge } from '../ui/DetailModals';
import { RewardTableView } from '../ui/RewardTableView';
import { RollOddsCalculator } from '../ui/RollOddsCalculator';

interface WikiTabProps {
  data: S19Data;
  metaData: S19MetaData;
  unlocked?: string[];
  onInspectUnit: (name: string) => void;
  onInspectTrait: (name: string) => void;
  onInspectEquip: (id: number) => void;
}

export type WikiSubTab = 'units' | 'traits' | 'rewards' | 'equips' | 'augments' | 'rules';

const COST_OPTIONS = ['all', 1, 2, 3, 4, 5, 7] as const;

type UnitEquipView = 'all' | 'aoen' | 'guangming' | 'emblem';

const EQUIP_FIT_ORDER: Record<EquipFitTier, number> = { 'S+': 0, S: 1, A: 2, B: 3, C: 4 };

const EQUIP_CATS: { id: 'all' | EquipCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'common', label: '常规成装' },
  { id: 'emblem', label: '纹章' },
  { id: 'aoen', label: '奥恩神器' },
  { id: 'guangming', label: '光明武器' },
  { id: 'part', label: '基础散件' },
  { id: 'other', label: '特殊' },
];

const AUGMENT_TIERS: { id: 'all' | S19Augment['tier']; label: string }[] = [
  { id: 'all', label: '全部阶数' },
  { id: 'silver', label: '白银' },
  { id: 'gold', label: '黄金' },
  { id: 'prismatic', label: '棱彩' },
];

const AUGMENT_ROUNDS = ['all', '2-1', '3-2', '4-2'] as const;
const AUGMENT_RANKS: ('all' | AugmentTierRank)[] = ['all', 'S', 'A', 'B', 'C', 'D'];
const AUGMENT_RANK_ORDER: Record<AugmentTierRank, number> = {
  S: 0,
  A: 1,
  B: 2,
  C: 3,
  D: 4,
};

export function augmentRankBadgeClass(rank: AugmentTierRank): string {
  switch (rank) {
    case 'S':
      return 'bg-[var(--accent-rose)] text-white font-bold';
    case 'A':
      return 'bg-[var(--accent-amber)] text-white font-bold';
    case 'B':
      return 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold';
    case 'C':
      return 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-semibold';
    default:
      return 'bg-[var(--bg-subtle)] text-[var(--text-muted)] font-medium';
  }
}

function augmentTierStyle(tier: S19Augment['tier']): { label: string; cls: string } {
  switch (tier) {
    case 'silver':
      return {
        label: '白银',
        cls: 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
      };
    case 'gold':
      return {
        label: '黄金',
        cls: 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
      };
    case 'prismatic':
      return {
        label: '棱彩',
        cls: 'border-[var(--accent-purple)] bg-[var(--accent-purple-soft)] text-[var(--accent-purple)]',
      };
  }
}

function oddsCellTone(raw: string): string {
  const num = parseInt(raw, 10);
  if (!Number.isFinite(num) || num <= 0) return 'text-[var(--text-muted)]';
  if (num >= 35) return 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-bold';
  if (num >= 20) return 'text-[var(--text-primary)] font-semibold';
  return 'text-[var(--text-secondary)]';
}

export const WikiTab: React.FC<WikiTabProps> = ({
  data,
  metaData,
  unlocked = [],
  onInspectUnit,
  onInspectTrait,
  onInspectEquip,
}) => {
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

  return (
    <div className="space-y-3 pb-6">
      {/* Sub-navigation + Search Bar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {subTabs.map((t) => {
            const on = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSubTab(t.id);
                  setSearch('');
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  on
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] shadow-xs'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {subTab !== 'rules' && (
          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                  subTab === 'units'
                  ? '搜棋子 / 羁绊 / 装备 (如 收集者、羊刀)'
                  : subTab === 'traits'
                    ? '搜羁绊名 / 效果 / 棋子'
                    : subTab === 'rewards'
                      ? '搜羁绊 / 符文 / 具体奖励物 (如 高能流行、金铲铲)'
                      : subTab === 'equips'
                        ? '搜装备名 / 俗称 (如 羊刀、青龙刀)'
                        : '搜强化符文名称或效果'
              }
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pl-9 pr-8 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)]"
                aria-label="清除搜索"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 1. UNITS WIKI */}
      {subTab === 'units' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1">
              {COST_OPTIONS.map((c) => (
                <button
                  key={String(c)}
                  type="button"
                  onClick={() => setUnitCost(c)}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                    unitCost === c
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {c === 'all' ? '全部费用' : `${c}费`}
                </button>
              ))}
            </div>

            <select
              value={unitTrait}
              onChange={(e) => setUnitTrait(e.target.value)}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
            >
              <option value="all">全部羁绊</option>
              {data.traits.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name} ({t.type})
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'all', label: '全部出装' },
                  { id: 'aoen', label: `奥恩神器 (${unitEquipViewCounts.aoen})` },
                  { id: 'guangming', label: `光明装备 (${unitEquipViewCounts.guangming})` },
                  { id: 'emblem', label: `转职纹章 (${unitEquipViewCounts.emblem})` },
                ] as { id: UnitEquipView; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setUnitEquipView(opt.id)}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    unitEquipView === opt.id
                      ? 'bg-[var(--accent-blue)] text-white shadow-xs'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredUnits.map((u) => {
              const strength = metaData.unitStrength[u.name];
              const profile = unitEquipsMap[u.name];
              const fallbackList = (u.recEquips || [])
                .map((id) => equipsById.get(id))
                .filter((x): x is S19Equip => Boolean(x));
              const commonItems = (profile?.common || [])
                .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
                .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
              const artifactItems = (profile?.artifacts || [])
                .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
                .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
              const radiantItems = (profile?.radiants || [])
                .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
                .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
              const emblemItems = (profile?.emblems || [])
                .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
                .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
              const requiredOnly = commonItems.filter((x) => x.rec.required);

              return (
                <article
                  key={u.id}
                  onClick={() => onInspectUnit(u.name)}
                  className="cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] transition hover:border-[var(--border-strong)] space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="relative">
                      <UnitAvatar unit={u} size="md" />
                      <span
                        className={`absolute -bottom-1 -right-1 rounded px-1 text-[9px] font-bold ${costBadgeClass(
                          u.cost
                        )}`}
                      >
                        {u.cost}费
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {u.name}
                          </h3>
                          {u.needUnlock && (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />
                          )}
                        </div>
                        {strength && (
                          <span className="shrink-0 rounded-md bg-[var(--accent-blue-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-blue)]">
                            {strength.tier} · {strength.score}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {u.role || '弈子'}
                        {u.stats ? ` · 法力 ${u.stats.startMana}/${u.stats.maxMana}` : ''}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {u.traits.map((tr) => (
                          <button
                            key={tr}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectTrait(tr);
                            }}
                            className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                          >
                            {tr}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    <b className="text-[var(--text-primary)]">{u.abilityName}：</b>
                    {(u.abilityDesc || '').replace(/&nbsp;/gi, ' ')}
                  </p>

                  {/* Multi-category Big-Data Equipment Recommendations */}
                  <div className="space-y-2 border-t border-[var(--border-hairline)] pt-2">
                    {unitEquipView === 'all' ? (
                      <>
                        {commonItems.length > 0 ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                              常规出装
                            </span>
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {commonItems.slice(0, 5).map(({ rec, eq }) => (
                                <RatedEquipBadge
                                  key={eq.id}
                                  equip={eq}
                                  rec={rec}
                                  size="sm"
                                  onClick={() => onInspectEquip(eq.id)}
                                />
                              ))}
                            </div>
                          </div>
                        ) : fallbackList.length > 0 ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                              推荐神装
                            </span>
                            <div className="flex items-center gap-1.5">
                              {fallbackList.map((eq) => (
                                <EquipIcon
                                  key={eq.id}
                                  equip={eq}
                                  size="sm"
                                  onClick={() => onInspectEquip(eq.id)}
                                />
                              ))}
                            </div>
                          </div>
                        ) : null}

                        {artifactItems.length > 0 && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="shrink-0 text-[11px] font-medium text-[var(--accent-amber)]">
                              奥恩神器
                            </span>
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {artifactItems.slice(0, 4).map(({ rec, eq }) => (
                                <RatedEquipBadge
                                  key={eq.id}
                                  equip={eq}
                                  rec={rec}
                                  size="sm"
                                  onClick={() => onInspectEquip(eq.id)}
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {radiantItems.length > 0 && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="shrink-0 text-[11px] font-medium text-[var(--accent-purple)]">
                              光明装备
                            </span>
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {radiantItems.slice(0, 4).map(({ rec, eq }) => (
                                <RatedEquipBadge
                                  key={eq.id}
                                  equip={eq}
                                  rec={rec}
                                  size="sm"
                                  onClick={() => onInspectEquip(eq.id)}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`shrink-0 text-[11px] font-semibold ${
                              unitEquipView === 'aoen'
                                ? 'text-[var(--accent-amber)]'
                                : unitEquipView === 'guangming'
                                  ? 'text-[var(--accent-purple)]'
                                  : 'text-[var(--accent-blue)]'
                            }`}
                          >
                            {unitEquipView === 'aoen'
                              ? '奥恩神器'
                              : unitEquipView === 'guangming'
                                ? '光明装备'
                                : '转职纹章'}
                          </span>
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {(unitEquipView === 'aoen'
                              ? artifactItems
                              : unitEquipView === 'guangming'
                                ? radiantItems
                                : emblemItems
                            ).map(({ rec, eq }) => (
                              <RatedEquipBadge
                                key={eq.id}
                                equip={eq}
                                rec={rec}
                                size="md"
                                onClick={() => onInspectEquip(eq.id)}
                              />
                            ))}
                          </div>
                        </div>
                        {requiredOnly.length > 0 && (
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                              常规必备
                            </span>
                            <div className="flex items-center gap-1.5">
                              {requiredOnly.map(({ rec, eq }) => (
                                <RatedEquipBadge
                                  key={eq.id}
                                  equip={eq}
                                  rec={rec}
                                  size="sm"
                                  onClick={() => onInspectEquip(eq.id)}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. TRAITS WIKI */}
      {subTab === 'traits' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(['all', '种族', '职业', '独占'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTraitType(tp)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  traitType === tp
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {tp === 'all' ? `全部 (${data.traits.length})` : tp}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredTraits.map((tr: S19Trait) => {
              const emblem = data.emblems.find((e) => e.trait === tr.name);
              const members = (tr.unitNames || [])
                .map((n) => unitsByName.get(n))
                .filter((x): x is NonNullable<typeof x> => Boolean(x));

              return (
                <article
                  key={tr.id}
                  onClick={() => onInspectTrait(tr.name)}
                  className="cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] transition hover:border-[var(--border-strong)] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                        <TraitIcon trait={tr} className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{tr.name}</h3>
                          <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                            {tr.type}
                          </span>
                          {tr.breakpointsRaw && (
                            <span className="rounded bg-[var(--accent-blue-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-blue)]">
                              {tr.breakpointsRaw}
                            </span>
                          )}
                          {rewardTraitSet.has(tr.name) && (
                            <span className="rounded bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-amber)]">
                              含层数奖励
                            </span>
                          )}
                        </div>
                        {emblem && (
                          <div className="mt-0.5 text-[10px] text-[var(--accent-amber)]">
                            纹章：{emblem.category === 'spatula' ? `金铲铲+${emblem.recipePart}` : emblem.category === 'pan' ? `金锅锅+${emblem.recipePart}` : '不可合成'}
                          </div>
                        )}
                      </div>
                    </div>
                    <BookOpen className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  </div>

                  <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                    {tr.introduce || tr.desc}
                  </p>

                  {tr.levels && tr.levels.length > 0 && (
                    <div className="space-y-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2">
                      {tr.levels.slice(0, 4).map((lv, idx) => (
                        <div key={`${lv.level}-${idx}`} className="flex items-start gap-1.5 text-[11px]">
                          <span className="shrink-0 rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-bold tabular-nums text-[var(--text-primary)]">
                            {lv.level}
                          </span>
                          <span className="text-[var(--text-secondary)]">{lv.desc}</span>
                        </div>
                      ))}
                      {tr.levels.length > 4 && (
                        <div className="text-[10px] font-medium text-[var(--accent-blue)]">
                          点击查看全部 {tr.levels.length} 个阶位效果 →
                        </div>
                      )}
                    </div>
                  )}

                  {members.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {members.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectUnit(u.name);
                          }}
                          title={`${u.name} (${u.cost}费)`}
                          className="rounded-lg transition hover:scale-105"
                        >
                          <UnitAvatar unit={u} size="xs" />
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* 2.5 REWARD TABLES WIKI */}
      {subTab === 'rewards' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `全部 (${(data.rewardTables || []).length})`],
                [
                  'trait',
                  `羁绊层数奖励 (${(data.rewardTables || []).filter((r) => r.category === 'trait').length})`,
                ],
                [
                  'other',
                  `赛季与符文奖励 (${(data.rewardTables || []).filter((r) => r.category !== 'trait').length})`,
                ],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRewardCat(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  rewardCat === k
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filteredRewards.map((rt) => {
              const active = activeRewardTable?.id === rt.id;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setSelectedRewardId(rt.id)}
                  className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {rt.category === 'trait' ? '羁绊 · ' : ''}
                  {rt.name}
                </button>
              );
            })}
          </div>

          {activeRewardTable ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {activeRewardTable.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {activeRewardTable.subtitle}
                  </p>
                </div>
                {activeRewardTable.traitName && (
                  <button
                    type="button"
                    onClick={() => onInspectTrait(activeRewardTable.traitName!)}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                  >
                    查看「{activeRewardTable.traitName}」羁绊 →
                  </button>
                )}
              </div>

              <RewardTableView
                table={activeRewardTable}
                data={data}
                onOpenEquip={onInspectEquip}
                onOpenUnit={onInspectUnit}
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-10 text-center text-xs text-[var(--text-muted)]">
              未找到匹配的奖励表
            </div>
          )}
        </div>
      )}

      {/* 3. EQUIPS & RECIPE COMBINER */}
      {subTab === 'equips' && (
        <div className="space-y-3">
          {/* Interactive Base-Part Combiner */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                散件合成速查（点 1 个查可合列表，点 2 个看成品）
              </div>
              {pickedParts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPickedParts([])}
                  className="text-xs font-medium text-[var(--accent-blue)]"
                >
                  清除已选 ({pickedParts.length})
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {baseParts.map((part) => {
                const count = pickedParts.filter((id) => id === part.id).length;
                return (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() => togglePart(part.id)}
                    className={`relative inline-flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-xs font-medium transition ${
                      count > 0
                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <EquipIcon equip={part} size="sm" />
                    <span>{part.name}</span>
                    {count === 2 && (
                      <span className="rounded bg-[var(--accent-blue)] px-1 text-[10px] font-bold text-white">
                        ×2
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {pickedParts.length === 0 && (
            <div className="flex flex-wrap gap-1.5">
              {EQUIP_CATS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setEquipCat(c.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                    equipCat === c.id
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {filteredEquips.map((eq) => {
              const formulaParts = eq.formula
                .map((id) => equipsById.get(id))
                .filter((x): x is S19Equip => Boolean(x));

              return (
                <article
                  key={eq.id}
                  onClick={() => onInspectEquip(eq.id)}
                  className="cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] transition hover:border-[var(--border-strong)] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <EquipIcon equip={eq} size="md" />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {eq.name}
                        </h3>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-[var(--text-muted)]">
                          <span>{equipCategoryLabel(eq.category)}</span>
                          {eq.nickname && <span>· {eq.nickname}</span>}
                        </div>
                      </div>
                    </div>

                    {formulaParts.length > 0 && (
                      <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-1">
                        {formulaParts.map((fp, i) => (
                          <EquipIcon key={`${fp.id}-${i}`} equip={fp} size="xs" />
                        ))}
                      </div>
                    )}
                  </div>

                  {eq.effectAttr && (
                    <div className="text-[11px] font-semibold text-[var(--accent-blue)]">
                      {eq.effectAttr}
                    </div>
                  )}
                  <p className="line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                    {eq.effect || '基础散件 / 特殊装备'}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. AUGMENTS WIKI */}
      {subTab === 'augments' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {AUGMENT_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAugTier(t.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                    augTier === t.id
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex gap-1">
              {AUGMENT_ROUNDS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setAugRound(r)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                    augRound === r
                      ? 'bg-[var(--accent-blue)] text-white'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {r === 'all' ? '全阶段' : r}
                </button>
              ))}
            </div>
          </div>

          {hasAugmentTiers && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {AUGMENT_RANKS.map((rk) => (
                  <button
                    key={rk}
                    type="button"
                    onClick={() => setAugRankFilter(rk)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      augRankFilter === rk
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {rk === 'all' ? '全部评级' : `${rk} 级`}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAugSort('tier')}
                  className={`rounded-md px-2 py-1 font-medium transition ${
                    augSort === 'tier'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  强度优先
                </button>
                <button
                  type="button"
                  onClick={() => setAugSort('rarity')}
                  className={`rounded-md px-2 py-1 font-medium transition ${
                    augSort === 'rarity'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  默认顺序
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>共 {filteredAugments.length} 个强化符文</span>
            {hasAugmentTiers && metaData.meta.augmentTierVersion && (
              <span>{metaData.meta.augmentTierVersion} 符文强度榜</span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {filteredAugments.map((aug) => {
              const tStyle = augmentTierStyle(aug.tier);
              const rankInfo = augmentTiersMap[aug.id];
              return (
                <article
                  key={aug.id}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {rankInfo && (
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] ${augmentRankBadgeClass(
                            rankInfo.tier
                          )}`}
                          title={`强度评级 ${rankInfo.tier}`}
                        >
                          {rankInfo.tier}
                        </span>
                      )}
                      <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {aug.name}
                      </h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {aug.rounds.length > 0 && (
                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                          {aug.rounds.join('/')}
                        </span>
                      )}
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${tStyle.cls}`}>
                        {tStyle.label}
                      </span>
                    </div>
                  </div>
                  <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                    {aug.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. D-ROLL CALCULATOR, SHOP ODDS, POOL SIZES & ROLES */}
      {subTab === 'rules' && (
        <div className="space-y-4">
          <RollOddsCalculator data={data} unlockedNames={unlocked} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            {/* Shop Odds Table */}
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-2.5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">S19 商店刷卡概率表</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                      <th className="py-1.5 font-medium">等级</th>
                      <th className="py-1.5 font-medium">1费</th>
                      <th className="py-1.5 font-medium">2费</th>
                      <th className="py-1.5 font-medium">3费</th>
                      <th className="py-1.5 font-medium">4费</th>
                      <th className="py-1.5 font-medium">5费</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.reference?.shopRates || []).map((row) => (
                      <tr
                        key={row.level}
                        className="border-b border-[var(--border-hairline)] last:border-none"
                      >
                        <td className="py-1.5 font-semibold text-[var(--text-primary)]">
                          Lv.{row.level}
                        </td>
                        {row.probs.map((p, idx) => (
                          <td key={idx} className={`rounded py-1.5 ${oddsCellTone(p)}`}>
                            {p}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Pool Sizes & Exp */}
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">各费卡池总张数</h3>
                <div className="mt-2 grid grid-cols-5 gap-1.5 text-center text-xs tabular-nums">
                  {(data.reference?.poolSizes || []).map((cnt, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2"
                    >
                      <div className="text-[10px] text-[var(--text-muted)]">{idx + 1}费卡</div>
                      <div className="mt-0.5 font-bold text-[var(--text-primary)]">{cnt} 张</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">升级所需经验</h3>
                <div className="mt-2 grid grid-cols-4 gap-1.5 text-center text-xs tabular-nums">
                  {(data.reference?.levelExps || []).map((exp, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5"
                    >
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {idx + 2}→{idx + 3}级
                      </div>
                      <div className="font-semibold text-[var(--text-primary)]">{exp} XP</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Champion Roles */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-2.5">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              英雄定位与回蓝机制（{(data.reference?.roles || []).length} 种）
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(data.reference?.roles || []).map((role) => (
                <div
                  key={role.key}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5"
                >
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{role.name}</div>
                  <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    {role.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>
          </div>
        </div>
      )}
    </div>
  );
};
