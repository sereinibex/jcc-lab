import type {
  CompTier,
  CompTierOverride,
  CuratedCompRecord,
  CuratedCompsStore,
  MetaComp,
  S19Data,
  S19MetaData
} from '../../types/s19';

export interface CuratedAdminModalProps {
  open: boolean;
  rawComps?:MetaComp[];
  metaData?: S19MetaData;
  initialDraft?: MetaComp | null;
  onConsumeDraft?: () => void;
  metaUpdatedAt?:string;
  audit?:import('../../types/s19').S19MetaData['meta']['audit'];
  refreshFeed?:()=>void;
  onClose: () => void;
  data: S19Data;
  curatedComps: CuratedCompRecord[];
  officialComps?: MetaComp[];
  hiddenOfficialComps?: MetaComp[];
  tierOverrides?: Record<string, CompTierOverride>;
  onUpdated: (store: CuratedCompsStore) => void;
  onTierOverridesUpdated?: (tierOverrides: Record<string, CompTierOverride>) => void;
  onAdminStateChange?: (isAuthed: boolean) => void;
  onToast: (msg: string) => void;
}

export const TIERS: CompTier[] = ['S+', 'S', 'A', 'B', 'C', 'D'];
export const PLAYSTYLE_PRESETS = ['速升8级', '6级慢D', '7级慢D', '九五运营', '低费赌狗', '专属强化'];

export function adminTierBtnClass(tier: CompTier, active: boolean): string {
  if (!active) {
    return 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]';
  }
  switch (tier) {
    case 'S+':
      return 'border-rose-600 bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-xs';
    case 'S':
      return 'border-[var(--accent-rose)] bg-[var(--accent-rose)] text-white';
    case 'A':
      return 'border-[var(--accent-amber)] bg-[var(--accent-amber)] text-white';
    case 'B':
      return 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-white';
    default:
      return 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]';
  }
}
