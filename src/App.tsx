import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, FlaskConical, HelpCircle, Sparkles } from 'lucide-react';
import s19DataRaw from './data/s19-data.json';
import type { S19Data } from './types/s19';
import { useAppStore, type AppTab, type SandboxEntry } from './store/useAppStore';
import { SmeechTab } from './components/tabs/SmeechTab';
import { UnlocksTab } from './components/tabs/UnlocksTab';
import { SandboxTab } from './components/tabs/SandboxTab';
import { InstallGuideModal } from './components/ui/InstallGuideModal';

const s19Data = s19DataRaw as S19Data;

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

  const [helpOpen, setHelpOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2400);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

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

  const tabs: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    { id: 'smeech', label: '史密奇计算', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'unlocks', label: '全解锁速查', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'sandbox', label: '羁绊试算器', icon: <FlaskConical className="h-4 w-4" /> },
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
              <p className="text-[10px] text-slate-400">离线可用 · 强音对决 S19</p>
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
        <div className="mx-auto grid max-w-3xl grid-cols-3 gap-1 px-2 pt-1.5">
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
