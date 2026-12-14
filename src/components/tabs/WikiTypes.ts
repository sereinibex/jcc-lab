import type {
  AugmentTierRank,
  EquipCategory,
  EquipFitTier,
  S19Augment,
  S19Data,
  S19MetaData
} from '../../types/s19';

export interface WikiTabProps {
  data: S19Data;
  metaData: S19MetaData;
  unlocked?: string[];
  onInspectUnit: (name: string) => void;
  onInspectTrait: (name: string) => void;
  onInspectEquip: (id: number) => void;
}

export type WikiSubTab = 'units' | 'traits' | 'rewards' | 'equips' | 'augments' | 'rules';

export const COST_OPTIONS = ['all', 1, 2, 3, 4, 5, 7] as const;

export type UnitEquipView = 'all' | 'aoen' | 'guangming' | 'emblem';

export const EQUIP_FIT_ORDER: Record<EquipFitTier, number> = { 'S+': 0, S: 1, A: 2, B: 3, C: 4 };

export const EQUIP_CATS: { id: 'all' | EquipCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'common', label: '常规成装' },
  { id: 'emblem', label: '纹章' },
  { id: 'aoen', label: '奥恩神器' },
  { id: 'guangming', label: '光明武器' },
  { id: 'part', label: '基础散件' },
  { id: 'other', label: '特殊' },
];

export const AUGMENT_TIERS: { id: 'all' | S19Augment['tier']; label: string }[] = [
  { id: 'all', label: '全部阶数' },
  { id: 'silver', label: '白银' },
  { id: 'gold', label: '黄金' },
  { id: 'prismatic', label: '棱彩' },
];

export const AUGMENT_ROUNDS = ['all', '2-1', '3-2', '4-2'] as const;
export const AUGMENT_RANKS: ('all' | AugmentTierRank)[] = ['all', 'S', 'A', 'B', 'C', 'D'];
export const AUGMENT_RANK_ORDER: Record<AugmentTierRank, number> = {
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

export function augmentTierStyle(tier: S19Augment['tier']): { label: string; cls: string } {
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

export function oddsCellTone(raw: string): string {
  const num = parseInt(raw, 10);
  if (!Number.isFinite(num) || num <= 0) return 'text-[var(--text-muted)]';
  if (num >= 35) return 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-bold';
  if (num >= 20) return 'text-[var(--text-primary)] font-semibold';
  return 'text-[var(--text-secondary)]';
}
