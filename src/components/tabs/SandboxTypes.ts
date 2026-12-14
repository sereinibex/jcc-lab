import React from 'react';
import type { PersistedState } from '../../store/useAppStore';
import type { S19Data } from '../../types/s19';

export interface SandboxTabProps {
  data: S19Data;
  state: PersistedState;
  setState: React.Dispatch<React.SetStateAction<PersistedState>>;
  onSelectEnsemble: (units: string[] | null) => void;
  onSendToSmeech: (mode: 'add' | 'pivot') => void;
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onToast: (msg: string) => void;
}

export const LEVELS = [6, 7, 8, 9, 10, 11];
