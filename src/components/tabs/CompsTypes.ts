import type { DeepGuide } from '../../data/deepGuides';
import type { Notice } from '../../engine/operations';
import type { SandboxEntry } from '../../store/useAppStore';
import type {
  CompTier,
  JccNotice,
  MetaComp,
  S19Data,
  S19MetaData
} from '../../types/s19';

export interface CompsTabProps {
  data: S19Data;
  metaData: S19MetaData;
  curatedComps?: MetaComp[];
  curatedLoading?: boolean;
  focusedCompId?: string | null;
  onConsumeFocusedComp?: () => void;
  isAdminAuthed?: boolean;
  onOpenAdmin?: () => void;
  onQuickTierChange?: (comp: MetaComp, tier: CompTier | null) => Promise<void> | void;
  onToggleRecommendComp?: (comp: MetaComp) => Promise<void> | void;
  onToggleHideComp?: (comp: MetaComp) => Promise<void> | void;
  refreshing: boolean;
  isDesktop?: boolean;
  latestNotice?: JccNotice | null;
  hasUnreadNotice?: boolean;
  onOpenNotices?: () => void;
  communityNotice?: Notice | null;
  onOpenCommunityNotice?: () => void;
  deepGuides?: DeepGuide[];
  onOpenDeepGuide?: (guideId?: string) => void;
  onPinComp?: (compId: string) => void;
  onRefreshMeta: () => void;
  onSendCompToPivot: (unitNames: string[], threeStarUnits?: string[]) => void;
  onSendCompToSandbox: (entries: SandboxEntry[], sourceComp?: MetaComp) => void;
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onInspectEquip?: (id: number) => void;
  onToast: (msg: string) => void;
}

export type CompFilter = 'all' | 'S+' | 'S' | 'A' | 'curated' | 'smeech' | 'fast8' | 'reroll';

export function tierBadgeStyle(tier: string): string {
  switch (tier.toUpperCase()) {
    case 'S+':
      return 'bg-gradient-to-r from-rose-600 to-amber-500 text-white font-extrabold shadow-xs';
    case 'S':
      return 'bg-[var(--accent-rose)] text-white font-bold';
    case 'A':
      return 'bg-[var(--accent-amber)] text-white font-bold';
    case 'B':
      return 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold';
    default:
      return 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-semibold';
  }
}
