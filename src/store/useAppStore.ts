import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { MetaComp } from '../types/s19';
import {
  EMPTY_WORKSHOP_META,
  type SandboxEntry,
  type SavedWorkshopComp,
  type WorkshopMeta,
} from '../engine/workshopStorage';

export type { SandboxEntry, SavedWorkshopComp, WorkshopMeta };

export type AppTab = 'advisor' | 'smeech' | 'comps' | 'wiki' | 'unlocks' | 'sandbox';
export type SmeechMode = 'add' | 'pivot';
export type SmeechSortBy = 'strength' | 'effort';
export type ThemeMode = 'light' | 'dark';
export type PinnedCardType = 'smeech' | 'comps' | 'wiki' | 'unlocks';

export interface PersistedState {
  theme: ThemeMode;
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
  // Tab 3: Sandbox / Workshop
  sandboxLevel: number;
  sandboxBoard: SandboxEntry[];
  sandboxEmblems: Record<string, number>;
  sandboxMeta: WorkshopMeta;
  savedWorkshopComps: SavedWorkshopComp[];
  // Desktop overlay preferences
  overlayOpacity: number;
  overlayScale: number;
  pinnedCardType: PinnedCardType;
  pinnedCompId: string | null;
  pinnedSmeechIndex: number;
}

const STORAGE_KEY = 'jcc_s19_helper_v1';

const DEFAULT_STATE: PersistedState = {
  theme: 'light',
  tab: 'comps',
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
  sandboxMeta: { ...EMPTY_WORKSHOP_META },
  savedWorkshopComps: [],
  overlayOpacity: 0.95,
  overlayScale: 1.1,
  pinnedCardType: 'comps',
  pinnedCompId: null,
  pinnedSmeechIndex: 0,
};

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      tab: 'comps',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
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
      sandboxMeta:
        parsed.sandboxMeta && typeof parsed.sandboxMeta === 'object'
          ? {
              ...EMPTY_WORKSHOP_META,
              ...parsed.sandboxMeta,
            }
          : { ...EMPTY_WORKSHOP_META },
      savedWorkshopComps: Array.isArray(parsed.savedWorkshopComps)
        ? parsed.savedWorkshopComps
        : [],
      overlayOpacity:
        typeof parsed.overlayOpacity === 'number' &&
        parsed.overlayOpacity >= 0.55 &&
        parsed.overlayOpacity <= 1
          ? parsed.overlayOpacity
          : 0.95,
      overlayScale:
        typeof parsed.overlayScale === 'number' &&
        parsed.overlayScale >= 0.85 &&
        parsed.overlayScale <= 1.5
          ? parsed.overlayScale
          : 1.1,
      pinnedCardType:
        parsed.pinnedCardType === 'smeech' ||
        parsed.pinnedCardType === 'unlocks' ||
        parsed.pinnedCardType === 'wiki' ||
        parsed.pinnedCardType === 'comps'
          ? parsed.pinnedCardType
          : 'comps',
      pinnedCompId: typeof parsed.pinnedCompId === 'string' ? parsed.pinnedCompId : null,
      pinnedSmeechIndex:
        typeof parsed.pinnedSmeechIndex === 'number' ? parsed.pinnedSmeechIndex : 0,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useAppStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', state.theme === 'dark' ? '#0f1115' : '#f6f7f9');
    }
    const statusMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (statusMeta) {
      statusMeta.setAttribute('content', state.theme === 'dark' ? 'black-translucent' : 'default');
    }
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('StatusBar')) {
      if (Capacitor.getPlatform() === 'android') {
        void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
        void StatusBar.setBackgroundColor({
          color: state.theme === 'dark' ? '#17191f' : '#ffffff',
        }).catch(() => {});
      }
      void StatusBar.setStyle({
        style: state.theme === 'dark' ? Style.Dark : Style.Light,
      }).catch(() => {});
    }
  }, [state.theme]);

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

  const toggleTheme = useCallback(() => {
    setState((s) => ({ ...s, theme: s.theme === 'light' ? 'dark' : 'light' }));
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
    toggleTheme,
    toggleUnlocked,
    ensureUnlocked,
    resetUnlocked,
    setEnsemble,
    toggleEnsembleActive,
  };
}
