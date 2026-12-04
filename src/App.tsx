import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, FlaskConical, HelpCircle, Sparkles, Trophy } from 'lucide-react';
import s19DataRaw from './data/s19-data.json';
import s19MetaRaw from './data/s19-meta.json';
import type { MetaComp, S19Data, S19MetaData } from './types/s19';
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
import { InstallGuideModal } from './components/ui/InstallGuideModal';

const s19Data = s19DataRaw as S19Data;
const bundledMeta = s19MetaRaw as S19MetaData;

export const App: React.FC = () => {
  const {
    state,
    setState,
    setTab,
    toggleUnlocked,
    ensureUnlocked,
    resetUnlocked,
    setEnsemble,
  } = useAppStore();

  const [metaData, setMetaData] = useState<S19MetaData>(() => getInitialMetaData(bundledMeta));
  const [refreshingMeta, setRefreshingMeta] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const handleRefreshMeta = useCallback(
    async (silent = false) => {
      if (refreshingMeta) return;
      setRefreshingMeta(true);
      const res = await fetchLatestMeta(state.customMetaUrl);
      setRefreshingMeta(false);
      if (res.ok) {
        setMetaData(res.data);
        if (!silent) {
          showToast(`已同步最新金铲铲榜单（${res.data.comps.length} 套阵容）`);
        }
      } else if (!silent) {
        showToast(`当前离线或同步失败（${res.error}），展示内置最新快照`);
      }
    },
    [refreshingMeta, state.customMetaUrl, showToast]
  );

  // Auto hot-refresh in background on app open when stale (> 30min)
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
      showToast('已带入自由羁绊试算器');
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
      showToast('已带入改阵求解（强度优先）');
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

  const tabs: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    { id: 'smeech', label: '史密奇', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'comps', label: '上分阵容', icon: <Trophy className="h-4 w-4" /> },
    { id: 'unlocks', label: '解锁速查', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'sandbox', label: '试算器', icon: <FlaskConical className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#0b0f1a] text-slate-100 flex flex-col">
      {/* Top App Header */}
      <header className="safe-top border-b border-slate-800/80 bg-[#0d1220]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 pb-2.5">
          <div className="flex items-center gap-2">
            <img
              src="./icons/icon-192.png"
              alt="S19"
              className="h-7 w-7 rounded-lg border border-[#c8a45c]/40"
            />
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-100">
                金铲铲 S19 解锁助手
              </h1>
              <p className="text-[10px] text-slate-400">
                jcc.datatft.com 大数据 · 支持热更新
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-800/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 active:scale-95"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#c8a45c]" />
            装到手机
          </button>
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
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800/90 bg-[#0d1220]/95 backdrop-blur-md safe-bottom"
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
                    ? 'bg-[#c8a45c]/15 text-[#f3d186]'
                    : 'text-slate-400 hover:text-slate-200'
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
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#c8a45c]/50 bg-[#131a2a]/95 px-4 py-2 text-xs font-medium text-[#f3d186] shadow-xl backdrop-blur-md">
          {toastMsg}
        </div>
      )}

      <InstallGuideModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
};

export default App;
