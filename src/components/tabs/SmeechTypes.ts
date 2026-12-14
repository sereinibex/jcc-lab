import React from 'react';
import type {
  PersistedState,
  SandboxEntry
} from '../../store/useAppStore';
import type { S19Data, S19MetaData } from '../../types/s19';

export interface SmeechTabProps {
  data: S19Data;
  metaData: S19MetaData;
  state: PersistedState;
  setState: React.Dispatch<React.SetStateAction<PersistedState>>;
  isDesktop?: boolean;
  onPinCard?: (index: number) => void;
  onToggleUnlocked: (name: string) => void;
  onEnsureUnlocked: (name: string) => void;
  onResetUnlocked: () => void;
  onSelectEnsemble: (units: string[] | null) => void;
  onSendToSandbox: (entries: SandboxEntry[], emblems: Record<string, number>) => void;
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onToast: (msg: string) => void;
}
