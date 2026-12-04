import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  FlaskConical,
  Maximize2,
  Minus,
  Moon,
  Pin,
  Sparkles,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import s19DataRaw from './data/s19-data.json';
import s19MetaRaw from './data/s19-meta.json';
import type { MetaComp, S19Data, S19MetaData } from './types/s19';
import './types/desktop';
import { useAppStore, type AppTab, type SandboxEntry } from './store/useAppStore';
import {
  fetchLatestMeta,
  getInitialMetaData,
  shouldAutoRefresh,
} from './engine/metaSync';
import { SmeechTab } from './components/tabs/SmeechTab';
import { CompsTab } from './components/tabs/CompsTab';
import { UnlocksTab } from './components/tabs/UnlocksTab';
import { SandboxTab } from './components/tabs/SandboxTab';
import { FloatingOverlayCard } from './components/desktop/FloatingOverlayCard';

const s19Data = s19DataRaw as S19Data;
const bundledMeta = s19MetaRaw as S19MetaData;

export const App: React.FC = () => {
  const {
    state,
    setState,
    setTab,
    toggleTheme,
    toggleUnlocked,
    ensureUnlocked,
    resetUnlocked,
    setEnsemble,
  } = useAppStore();

  const isDesktop = Boolean(window.desktopAPI?.isDesktop);
  const [overlayMode, setOverlayMode] = useState(false);
  const [metaData, setMetaData] = useState<S19MetaData>(() => getInitialMetaData(bundledMeta));
  const [refreshingMeta, setRefreshingMeta] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2400);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (!window.desktopAPI?.onOverlayChange) return;
    return window.desktopAPI.onOverlayChange((enabled) => {
      setOverlayMode(enabled);
    });
  }, []);

  const enterOverlay = useCallback(
    async (cardType?: 'smeech' | 'comps' | 'unlocks', opts?: { compId?: string; smeechIdx?: number }) => {
      if (!window.desktopAPI) return;
      setState((s) => ({
        ...s,
        ...(cardType ? { pinnedCardType: cardType } : {}),
        ...(opts?.compId !== undefined ? { pinnedCompId: opts.compId } : {}),
        ...(opts?.smeechIdx !== undefined ? { pinnedSmeechIndex: opts.smeechIdx } : {}),
      }));
      setOverlayMode(true);
      await window.desktopAPI.setOverlayMode(true);
      await window.desktopAPI.setOpacity(state.overlayOpacity);
    },
    [setState, state.overlayOpacity]
  );

  const exitOverlay = useCallback(async () => {
    setOverlayMode(false);
    await window.desktopAPI?.setOverlayMode(false);
  }, []);

  const handleRefreshMeta = useCallback(
    async (silent = false) => {
      if (refreshingMeta) return;
      setRefreshingMeta(true);
      const res = await fetchLatestMeta(state.customMetaUrl);
      setRefreshingMeta(false);
      if (res.ok) {
        setMetaData(res.data);
        if (!silent) {
          showToast(`已同步最新阵容（${res.data.comps.length} 套）`);
        }
      } else if (!silent) {
        showToast('当前离线，已显示本地缓存阵容');
      }
    },
    [refreshingMeta, state.customMetaUrl, showToast]
  );

  useEffect(() => {
    if (shouldAutoRefresh()) {
      void handleRefreshMeta(true);
    }
  }, []);

  const handleSendToSandbox = useCallback(
    (entries: SandboxEntry[], emblems: Record<string, number>) => {
      setState((s) => ({
        ...s,
        tab: 'sandbox',
        sandboxBoard: entries,
        sandboxEmblems: emblems,
      }));
      showToast('已带入羁绊试算器');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setState, showToast]
  );

  const handleJumpToSandboxFromUnlocks = useCallback(
    (entries: SandboxEntry[]) => {
      setState((s) => ({
        ...s,
        tab: 'sandbox',
        sandboxBoard: entries,
      }));
      showToast('已将关联弈子带入试算器');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setState, showToast]
  );

  const handleSendCompToPivot = useCallback(
    (unitNames: string[]) => {
      setState((s) => {
        const filtered = unitNames.filter((n) => n !== '史密奇');
        const unlockedAdds = filtered.filter((name) => {
          const u = s19Data.units.find((x) => x.name === name);
          return Boolean(u && u.needUnlock);
        });
        return {
          ...s,
          tab: 'smeech',
          smeechMode: 'pivot',
          smeechSortBy: 'strength',
          owned: filtered,
          locked: [],
          unlocked: Array.from(new Set([...s.unlocked, ...unlockedAdds])),
        };
      });
      showToast('已带入改阵求解');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setState, showToast]
  );

  const handleSendCompToSandbox = useCallback(
    (entries: SandboxEntry[]) => {
      setState((s) => ({
        ...s,
        tab: 'sandbox',
        sandboxBoard: entries,
      }));
      showToast('已带入试算器');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setState, showToast]
  );

  const handleSendToSmeechFromSandbox = useCallback(
    (mode: 'add' | 'pivot') => {
      setState((s) => {
        const filtered = s.sandboxBoard.filter((b) => b.name !== '史密奇');
        const stars = { ...s.stars };
        for (const item of filtered) stars[item.name] = item.star;
        const unlockedAdds = filtered
          .filter((b) => {
            const u = s19Data.units.find((x) => x.name === b.name);
            return Boolean(u && u.needUnlock);
          })
          .map((b) => b.name);
        return {
          ...s,
          tab: 'smeech',
          smeechMode: mode,
          owned: filtered.map((b) => b.name),
          stars,
          emblems: { ...s.sandboxEmblems },
          unlocked: Array.from(new Set([...s.unlocked, ...unlockedAdds])),
        };
      });
      showToast('已发送到史密奇求解器');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setState, showToast]
  );

  const handleAddCustomComp = useCallback(
    (comp: MetaComp) => {
      setState((s) => ({
        ...s,
        customComps: [comp, ...s.customComps],
      }));
    },
    [setState]
  );

  const handleRemoveCustomComp = useCallback(
    (id: string) => {
      setState((s) => ({
        ...s,
        customComps: s.customComps.filter((c) => c.id !== id),
      }));
    },
    [setState]
  );

  if (isDesktop && overlayMode) {
    return (
      <>
        <FloatingOverlayCard
          data={s19Data}
          metaData={metaData}
          state={state}
          setState={setState}
          onToggleTheme={toggleTheme}
          onToggleUnlocked={toggleUnlocked}
          onExitOverlay={() => void exitOverlay()}
          onSendCompToPivot={handleSendCompToPivot}
          onToast={showToast}
        />
        {toastMsg && (
          <div className="pointer-events-none fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-solid)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--accent-solid-fg)] shadow-lg">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  const tabs: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    { id: 'smeech', label: '史密奇', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'comps', label: '上分阵容', icon: <Trophy className="h-4 w-4" /> },
    { id: 'unlocks', label: '解锁速查', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'sandbox', label: '试算器', icon: <FlaskConical className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Minimal Antigravity Top Header */}
      <header
        className={`safe-top sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-md ${
          isDesktop ? 'drag-region' : ''
        }`}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 pb-2.5">
          <div className="flex items-center gap-2.5">
            <img
              src="./icons/icon-192.png"
              alt="S19"
              className="h-7 w-7 rounded-lg border border-[var(--border-hairline)]"
            />
            <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
              S19 阵容助手
            </span>
          </div>

          <div className="flex items-center gap-1.5 no-drag">
            {isDesktop && (
              <button
                type="button"
                onClick={() =>
                  void enterOverlay(
                    state.tab === 'smeech'
                      ? 'smeech'
                      : state.tab === 'unlocks'
                        ? 'unlocks'
                        : 'comps'
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] active:scale-95"
                title="切换为桌面悬浮置顶卡片，覆盖在游戏界面上"
              >
                <Pin className="h-3.5 w-3.5" />
                悬浮置顶
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] active:scale-95"
              title={state.theme === 'light' ? '切换深色模式' : '切换浅色模式'}
              aria-label="切换主题"
            >
              {state.theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            {isDesktop && (
              <div className="ml-1 flex items-center gap-0.5 border-l border-[var(--border-hairline)] pl-1.5">
                <button
                  type="button"
                  onClick={() => void window.desktopAPI?.minimize()}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  aria-label="最小化"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void window.desktopAPI?.toggleMaximize()}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  aria-label="最大化"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => void window.desktopAPI?.close()}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--accent-rose-soft)] hover:text-[var(--accent-rose)]"
                  aria-label="关闭"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-3.5 pt-3 pb-24">
        {state.tab === 'smeech' && (
          <SmeechTab
            data={s19Data}
            metaData={metaData}
            state={state}
            setState={setState}
            isDesktop={isDesktop}
            onPinCard={(idx) => void enterOverlay('smeech', { smeechIdx: idx })}
            onToggleUnlocked={toggleUnlocked}
            onEnsureUnlocked={ensureUnlocked}
            onResetUnlocked={resetUnlocked}
            onSelectEnsemble={setEnsemble}
            onSendToSandbox={handleSendToSandbox}
            onToast={showToast}
          />
        )}
        {state.tab === 'comps' && (
          <CompsTab
            data={s19Data}
            metaData={metaData}
            customComps={state.customComps}
            refreshing={refreshingMeta}
            isDesktop={isDesktop}
            onPinComp={(compId) => void enterOverlay('comps', { compId })}
            onRefreshMeta={() => void handleRefreshMeta(false)}
            onAddCustomComp={handleAddCustomComp}
            onRemoveCustomComp={handleRemoveCustomComp}
            onSendCompToPivot={handleSendCompToPivot}
            onSendCompToSandbox={handleSendCompToSandbox}
            onToast={showToast}
          />
        )}
        {state.tab === 'unlocks' && (
          <UnlocksTab
            data={s19Data}
            unlocked={state.unlocked}
            ensembleUnits={state.ensemble && state.ensembleOn ? state.ensemble : null}
            onToggleUnlocked={toggleUnlocked}
            onResetUnlocked={resetUnlocked}
            onJumpToSmeech={() => {
              setTab('smeech');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onJumpToSandbox={handleJumpToSandboxFromUnlocks}
          />
        )}
        {state.tab === 'sandbox' && (
          <SandboxTab
            data={s19Data}
            state={state}
            setState={setState}
            onSelectEnsemble={setEnsemble}
            onSendToSmeech={handleSendToSmeechFromSandbox}
            onToast={showToast}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation */}
      <nav
        aria-label="主导航"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-md safe-bottom"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-4 gap-1 px-2 pt-1.5">
          {tabs.map((t) => {
            const active = state.tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast */}
      {toastMsg && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-solid)] px-4 py-2 text-xs font-medium text-[var(--accent-solid-fg)] shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
};

export default App;
