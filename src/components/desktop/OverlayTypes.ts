import React from 'react';
import type { PersistedState } from '../../store/useAppStore';
import type {
  EquipCategory,
  S19Augment,
  S19Data,
  S19MetaData
} from '../../types/s19';

export interface FloatingOverlayCardProps {
  data: S19Data;
  solverMeta: S19MetaData;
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

export type OverlayCompFilter = 'all' | 'S+' | 'S' | 'A' | 'mine' | 'smeech';

export type OverlayUnlockFilter = 'locked' | 'cost7' | 'all';

export type OverlayWikiSection = 'units' | 'traits' | 'rewards' | 'equips' | 'augments' | 'rates';

export const OPACITY_STEPS = [1, 0.88, 0.74];
export const COST_FILTERS = ['all', 1, 2, 3, 4, 5, 7] as const;

export const WIKI_EQUIP_CATS: { id: 'all' | EquipCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'common', label: '成装' },
  { id: 'emblem', label: '纹章' },
  { id: 'aoen', label: '神器' },
  { id: 'guangming', label: '光明' },
  { id: 'part', label: '散件' },
];

export const WIKI_AUG_TIERS: { id: 'all' | S19Augment['tier']; label: string }[] = [
  { id: 'all', label: '全阶' },
  { id: 'silver', label: '白银' },
  { id: 'gold', label: '黄金' },
  { id: 'prismatic', label: '棱彩' },
];
