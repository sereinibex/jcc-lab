import React from 'react';
import type { PersistedState } from '../../store/useAppStore';
import type { MetaComp, S19Data, S19MetaData } from '../../types/s19';

export interface SandboxTabProps {
  data: S19Data;
  metaData?: S19MetaData;
  state: PersistedState;
  setState: React.Dispatch<React.SetStateAction<PersistedState>>;
  isAdminAuthed?: boolean;
  onPublishToAdmin?: (comp: MetaComp) => void;
  onSelectEnsemble: (units: string[] | null) => void;
  onSendToSmeech: (mode: 'add' | 'pivot') => void;
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onToast: (msg: string) => void;
}

export const LEVELS = [6, 7, 8, 9, 10, 11];
