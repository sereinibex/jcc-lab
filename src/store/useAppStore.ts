import { useCallback, useEffect, useState } from 'react';
import type { MetaComp } from '../types/s19';

export type AppTab = 'smeech' | 'comps' | 'unlocks' | 'sandbox';
export type SmeechMode = 'add' | 'pivot';
export type SmeechSortBy = 'strength' | 'effort';

export interface SandboxEntry {
  name: string;
  star: number;
}

export interface PersistedState {
  tab: AppTab;
  // Shared across tabs
  unlocked: string[];
  ensemble: string[] | null;
  ensembleOn: boolean;
  // Tab 1: Smeech solver
  smeechMode: SmeechMode;
  smeechSortBy: SmeechSortBy;
  owned: string[];
  locked: string[];
  stars: Record<string, number>;
  emblems: Record<string, number>;
  spatula: number;
  pan: number;
  crown: boolean;
  // Tab 2: Comps custom saves & optional custom meta URL
  customComps: MetaComp[];
  customMetaUrl: string;
  // Tab 3: Sandbox
  sandboxLevel: number;
  sandboxBoard: SandboxEntry[];
  sandboxEmblems: Record<string, number>;
}

const STORAGE_KEY = 'jcc_s19_helper_v1';

const DEFAULT_STATE: PersistedState = {
  tab: 'smeech',
  unlocked: [],
  ensemble: null,
  ensembleOn: true,
  smeechMode: 'add',
  smeechSortBy: 'strength',
  owned: [],
  locked: [],
  stars: {},
  emblems: {},
  spatula: 0,
  pan: 0,
  crown: false,
  customComps: [],
  customMetaUrl: '',
  sandboxLevel: 9,
  sandboxBoard: [],
  sandboxEmblems: {},
};

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      smeechSortBy: parsed.smeechSortBy === 'effort' ? 'effort' : 'strength',
      unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : [],
      owned: Array.isArray(parsed.owned) ? parsed.owned : [],
      locked: Array.isArray(parsed.locked) ? parsed.locked : [],
      stars: parsed.stars && typeof parsed.stars === 'object' ? parsed.stars : {},
      emblems: parsed.emblems && typeof parsed.emblems === 'object' ? parsed.emblems : {},
      customComps: Array.isArray(parsed.customComps) ? parsed.customComps : [],
      customMetaUrl: typeof parsed.customMetaUrl === 'string' ? parsed.customMetaUrl : '',
      sandboxBoard: Array.isArray(parsed.sandboxBoard) ? parsed.sandboxBoard : [],
      sandboxEmblems:
        parsed.sandboxEmblems && typeof parsed.sandboxEmblems === 'object'
          ? parsed.sandboxEmblems
          : {},
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useAppStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state]);

  const setTab = useCallback((tab: AppTab) => {
    setState((s) => ({ ...s, tab }));
  }, []);

  const toggleUnlocked = useCallback((name: string) => {
    setState((s) => {
      const exists = s.unlocked.includes(name);
      return {
        ...s,
        unlocked: exists ? s.unlocked.filter((n) => n !== name) : [...s.unlocked, name],
      };
    });
  }, []);

  const ensureUnlocked = useCallback((name: string) => {
    setState((s) => {
      if (s.unlocked.includes(name)) return s;
      return { ...s, unlocked: [...s.unlocked, name] };
    });
  }, []);

  const resetUnlocked = useCallback(() => {
    setState((s) => ({ ...s, unlocked: [] }));
  }, []);

  const setEnsemble = useCallback((units: string[] | null) => {
    setState((s) => ({
      ...s,
      ensemble: units,
      ensembleOn: Boolean(units && units.length),
    }));
  }, []);

  const toggleEnsembleActive = useCallback(() => {
    setState((s) => {
      if (!s.ensemble || !s.ensemble.length) return s;
      return { ...s, ensembleOn: !s.ensembleOn };
    });
  }, []);

  return {
    state,
    setState,
    setTab,
    toggleUnlocked,
    ensureUnlocked,
    resetUnlocked,
    setEnsemble,
    toggleEnsembleActive,
  };
}
