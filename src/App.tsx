import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Bell,
  BookOpen,
  Download,
  FlaskConical,
  Library,
  Maximize2,
  Minus,
  Moon,
  Pin,
  RefreshCw,
  Sparkles,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import s19DataRaw from './data/s19-data.json';
import s19MetaRaw from './data/s19-meta.json';
import jccNoticesRaw from './data/jcc-notices.json';
import type {
  CompTier,
  CuratedCompsStore,
  JccNoticesData,
  MetaComp,
  S19Data,
  S19MetaData,
} from './types/s19';
import './types/desktop';
import { useAppStore, type AppTab, type SandboxEntry } from './store/useAppStore';
import {
  fetchLatestMeta,
  getInitialMetaData,
  shouldAutoRefresh,
} from './engine/metaSync';
import {
  fetchLatestNotices,
  getInitialNoticesData,
  getLastSeenNoticeId,
  markNoticeSeen,
} from './engine/noticesSync';
import {
  checkForOtaUpdate,
  notifyOtaAppReady,
  type OtaUpdateReady,
} from './engine/otaUpdater';
import {
  applyCompTierOverrides,
  curatedRecordsToMetaComps,
  fetchLatestCuratedComps,
  getHiddenOfficialComps,
  getInitialCuratedStore,
  getSavedAdminToken,
  saveCompHiddenState,
  saveCompTierOverride,
} from './engine/curatedSync';
import { CuratedAdminModal } from './components/ui/CuratedAdminModal';
import { ClientDownloadModal } from './components/ui/ClientDownloadModal';
import { SmeechTab } from './components/tabs/SmeechTab';
import { CompsTab } from './components/tabs/CompsTab';
import { WikiTab } from './components/tabs/WikiTab';
import { UnlocksTab } from './components/tabs/UnlocksTab';
import { SandboxTab } from './components/tabs/SandboxTab';
import { FloatingOverlayCard } from './components/desktop/FloatingOverlayCard';
import {
  EquipDetailModal,
  TraitDetailModal,
  UnitDetailModal,
} from './components/ui/DetailModals';
import { NoticesSheet } from './components/ui/NoticesSheet';

const s19Data = s19DataRaw as S19Data;
const bundledMeta = s19MetaRaw as S19MetaData;
const bundledNotices = jccNoticesRaw as JccNoticesData;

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
  const isWebClient = !isDesktop && !Capacitor.isNativePlatform();
  const [overlayMode, setOverlayMode] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [metaData, setMetaData] = useState<S19MetaData>(() => getInitialMetaData(bundledMeta));
  const [noticesData, setNoticesData] = useState<JccNoticesData>(() =>
    getInitialNoticesData(bundledNotices)
  );
  const [lastSeenNoticeId, setLastSeenNoticeId] = useState<string | null>(() =>
    getLastSeenNoticeId()
  );
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [curatedStore, setCuratedStore] = useState<CuratedCompsStore>(() =>
    getInitialCuratedStore()
  );
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(() => Boolean(getSavedAdminToken()));
  const logoTapRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });
  const [refreshingMeta, setRefreshingMeta] = useState(false);
  const [otaUpdate, setOtaUpdate] = useState<OtaUpdateReady | null>(null);
  const [otaDismissed, setOtaDismissed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [detailModal, setDetailModal] = useState<
    | { kind: 'unit'; name: string }
    | { kind: 'trait'; name: string }
    | { kind: 'equip'; id: number }
    | null
  >(null);

  const inspectedUnit = useMemo(() => {
    if (detailModal?.kind !== 'unit') return null;
    return s19Data.units.find((u) => u.name === detailModal.name) || null;
  }, [detailModal]);

  const inspectedTrait = useMemo(() => {
    if (detailModal?.kind !== 'trait') return null;
    return s19Data.traits.find((t) => t.name === detailModal.name) || null;
  }, [detailModal]);

  const inspectedEquip = useMemo(() => {
    if (detailModal?.kind !== 'equip') return null;
    return (s19Data.equips || []).find((e) => e.id === detailModal.id) || null;
  }, [detailModal]);

  const inspectUnit = useCallback((name: string) => setDetailModal({ kind: 'unit', name }), []);
  const inspectTrait = useCallback((name: string) => setDetailModal({ kind: 'trait', name }), []);
  const inspectEquip = useCallback((id: number) => setDetailModal({ kind: 'equip', id }), []);

  const latestNotice = noticesData.notices[0] || null;
  const hasUnreadNotice = Boolean(latestNotice && latestNotice.id !== lastSeenNoticeId);

  const openNotices = useCallback(() => {
    setNoticesOpen(true);
    if (latestNotice) {
      markNoticeSeen(latestNotice.id);
      setLastSeenNoticeId(latestNotice.id);
    }
  }, [latestNotice]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2400);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    notifyOtaAppReady();

    const unsubOta = window.desktopAPI?.onOtaReady?.((payload) => {
      if (!payload?.version) return;
      setOtaUpdate({
        hasUpdate: true,
        version: payload.version,
        apply: async () => {
          await window.desktopAPI?.applyOtaUpdate();
        },
      });
    });

    const otaTimer = window.setTimeout(() => {
      void checkForOtaUpdate().then((res) => {
        if (res.hasUpdate) setOtaUpdate(res);
      });
    }, 2500);

    return () => {
      window.clearTimeout(otaTimer);
      unsubOta?.();
    };
  }, []);

  useEffect(() => {
    if (!window.desktopAPI?.onOverlayChange) return;
    return window.desktopAPI.onOverlayChange((enabled) => {
      setOverlayMode(enabled);
    });
  }, []);

  const enterOverlay = useCallback(
    async (
      cardType?: 'smeech' | 'comps' | 'wiki' | 'unlocks',
      opts?: { compId?: string; smeechIdx?: number }
    ) => {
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

  const effectiveMetaData = useMemo<S19MetaData>(
    () => ({
      ...metaData,
      comps: applyCompTierOverrides(metaData.comps, curatedStore.tierOverrides),
    }),
    [metaData, curatedStore.tierOverrides]
  );

  const hiddenOfficialComps = useMemo(
    () => getHiddenOfficialComps(metaData.comps, curatedStore.tierOverrides),
    [metaData.comps, curatedStore.tierOverrides]
  );

  const curatedMetaComps = useMemo(
    () => curatedRecordsToMetaComps(curatedStore.comps, s19Data),
    [curatedStore.comps]
  );

  const overlayMetaData = useMemo<S19MetaData>(() => {
    if (!curatedMetaComps.length) return effectiveMetaData;
    const pinnedCurated = curatedMetaComps.filter((c) => c.pinned !== false);
    const normalCurated = curatedMetaComps.filter((c) => c.pinned === false);
    const blended = [...normalCurated, ...effectiveMetaData.comps].sort(
      (a, b) =>
        a.tierRank - b.tierRank ||
        (a.avgRank ?? 9.9) - (b.avgRank ?? 9.9) ||
        (b.top4Rate ?? 0) - (a.top4Rate ?? 0)
    );
    return {
      ...effectiveMetaData,
      comps: [...pinnedCurated, ...blended],
    };
  }, [curatedMetaComps, effectiveMetaData]);

  const handleQuickTierOverride = useCallback(
    async (comp: MetaComp, tier: CompTier | null) => {
      const token = getSavedAdminToken();
      if (!token) {
        setIsAdminAuthed(false);
        setAdminModalOpen(true);
        showToast('请先验证版主口令');
        return;
      }
      const res = await saveCompTierOverride(token, comp, tier);
      if (!res.ok) {
        if (res.error.includes('口令')) setIsAdminAuthed(false);
        showToast(res.error);
        return;
      }
      setCuratedStore((prev) => ({ ...prev, tierOverrides: res.tierOverrides }));
      showToast(
        tier ? `已将「${comp.name}」定级为 ${tier}，全端生效` : `已恢复「${comp.name}」默认评级`
      );
    },
    [showToast]
  );

  const handleQuickHideComp = useCallback(
    async (comp: MetaComp) => {
      const token = getSavedAdminToken();
      if (!token) {
        setIsAdminAuthed(false);
        setAdminModalOpen(true);
        showToast('请先验证版主口令');
        return;
      }
      const res = await saveCompHiddenState(token, comp, true);
      if (!res.ok) {
        if (res.error.includes('口令')) setIsAdminAuthed(false);
        showToast(res.error);
        return;
      }
      setCuratedStore((prev) => ({ ...prev, tierOverrides: res.tierOverrides }));
      showToast(`已下架「${comp.name}」（弈子不变不再抓取回来，可在后台恢复）`);
    },
    [showToast]
  );

  const handleLogoTap = useCallback(() => {
    const now = Date.now();
    const prev = logoTapRef.current;
    const count = now - prev.lastTs < 1500 ? prev.count + 1 : 1;
    logoTapRef.current = { count, lastTs: now };
    if (count >= 5) {
      logoTapRef.current = { count: 0, lastTs: 0 };
      setAdminModalOpen(true);
    }
  }, []);

  const handleRefreshMeta = useCallback(
    async (silent = false) => {
      if (refreshingMeta) return;
      setRefreshingMeta(true);
      const [metaRes, noticeRes, curatedRes] = await Promise.all([
        fetchLatestMeta(state.customMetaUrl, metaData),
        fetchLatestNotices(noticesData),
        fetchLatestCuratedComps(),
      ]);
      void checkForOtaUpdate().then((otaRes) => {
        if (otaRes.hasUpdate) {
          setOtaUpdate(otaRes);
          setOtaDismissed(false);
        }
      });
      setRefreshingMeta(false);
      if (noticeRes.ok) {
        setNoticesData(noticeRes.data);
      }
      if (curatedRes.ok) {
        setCuratedStore(curatedRes.store);
      }
      if (metaRes.ok) {
        setMetaData(metaRes.data);
        if (!silent) {
          const curatedCount = curatedRes.ok ? curatedRes.store.comps.length : curatedStore.comps.length;
          const totalCount = metaRes.data.comps.length + curatedCount;
          showToast(
            noticeRes.ok
              ? `已同步最新阵容（${totalCount} 套）与更新公告`
              : `已同步最新阵容（${totalCount} 套）`
          );
        }
      } else if (curatedRes.ok && !silent) {
        showToast(`已同步版主推荐（${curatedRes.store.comps.length} 套）`);
      } else if (noticeRes.ok) {
        if (!silent) {
          showToast(`已同步最新公告（${noticeRes.data.notices.length} 条）`);
        }
      } else if (!silent) {
        showToast(metaRes.error || '同步失败，当前显示本地最新数据');
      }
    },
    [refreshingMeta, state.customMetaUrl, metaData, noticesData, curatedStore.comps.length, showToast]
  );

  useEffect(() => {
    void fetchLatestCuratedComps().then((res) => {
      if (res.ok) setCuratedStore(res.store);
    });
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === '1') {
        setAdminModalOpen(true);
      }
    } catch {
      // ignore
    }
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

  const buildCompPivotStars = useCallback(
    (unitNames: string[], threeStarUnits?: string[], prevStars?: Record<string, number>) => {
      const threeSet = new Set(threeStarUnits || []);
      const nextStars = { ...(prevStars || {}) };
      for (const name of unitNames) {
        const u = s19Data.units.find((x) => x.name === name);
        if (threeSet.has(name)) {
          nextStars[name] = 3;
        } else if (u?.traits.includes('K/DA')) {
          nextStars[name] = Math.max(2, nextStars[name] || 2);
        }
      }
      return nextStars;
    },
    []
  );

  const handleSendCompToPivot = useCallback(
    (unitNames: string[], threeStarUnits?: string[]) => {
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
          stars: buildCompPivotStars(filtered, threeStarUnits, s.stars),
          unlocked: Array.from(new Set([...s.unlocked, ...unlockedAdds])),
        };
      });
      showToast('已带入改阵求解');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setState, showToast, buildCompPivotStars]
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

  const renderDetailModals = () => (
    <>
      <UnitDetailModal
        unit={inspectedUnit}
        data={s19Data}
        metaData={metaData}
        onClose={() => setDetailModal(null)}
        onOpenTrait={inspectTrait}
        onOpenEquip={inspectEquip}
      />
      <TraitDetailModal
        trait={inspectedTrait}
        data={s19Data}
        onClose={() => setDetailModal(null)}
        onOpenUnit={inspectUnit}
        onOpenEquip={inspectEquip}
      />
      <EquipDetailModal
        equip={inspectedEquip}
        data={s19Data}
        metaData={metaData}
        onClose={() => setDetailModal(null)}
        onOpenEquip={inspectEquip}
        onOpenUnit={inspectUnit}
      />
    </>
  );

  if (isDesktop && overlayMode) {
    return (
      <>
        <FloatingOverlayCard
          data={s19Data}
          metaData={overlayMetaData}
          state={state}
          setState={setState}
          refreshing={refreshingMeta}
          onRefreshMeta={() => void handleRefreshMeta(false)}
          onToggleTheme={toggleTheme}
          onToggleUnlocked={toggleUnlocked}
          onEnsureUnlocked={ensureUnlocked}
          onResetUnlocked={resetUnlocked}
          onSelectEnsemble={setEnsemble}
          onExitOverlay={() => void exitOverlay()}
          onSendCompToPivot={(unitNames, threeStarUnits) => {
            const filtered = unitNames.filter((n) => n !== '史密奇');
            const unlockedAdds = filtered.filter((name) => {
              const u = s19Data.units.find((x) => x.name === name);
              return Boolean(u && u.needUnlock);
            });
            setState((s) => ({
              ...s,
              smeechMode: 'pivot',
              smeechSortBy: 'strength',
              owned: filtered,
              locked: [],
              stars: buildCompPivotStars(filtered, threeStarUnits, s.stars),
              pinnedCardType: 'smeech',
              pinnedSmeechIndex: 0,
              unlocked: Array.from(new Set([...s.unlocked, ...unlockedAdds])),
            }));
            showToast('已切到悬浮史密奇改阵');
          }}
          onInspectUnit={inspectUnit}
          onInspectTrait={inspectTrait}
          onInspectEquip={inspectEquip}
          onToast={showToast}
        />
        <NoticesSheet
        open={noticesOpen}
        onClose={() => setNoticesOpen(false)}
        noticesData={noticesData}
        data={s19Data}
        refreshing={refreshingMeta}
        onRefresh={() => void handleRefreshMeta(false)}
        onInspectUnit={inspectUnit}
        onInspectTrait={inspectTrait}
      />

      <CuratedAdminModal
        open={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        data={s19Data}
        curatedComps={curatedStore.comps}
        officialComps={effectiveMetaData.comps}
        hiddenOfficialComps={hiddenOfficialComps}
        tierOverrides={curatedStore.tierOverrides || {}}
        onUpdated={(store) => setCuratedStore(store)}
        onTierOverridesUpdated={(tierOverrides) =>
          setCuratedStore((prev) => ({ ...prev, tierOverrides }))
        }
        onAdminStateChange={(authed) => setIsAdminAuthed(authed)}
        onToast={showToast}
      />

      <ClientDownloadModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
      />

      {renderDetailModals()}
        {toastMsg && (
          <div className="pointer-events-none fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-solid)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--accent-solid-fg)] shadow-lg">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  const tabs: { id: AppTab; label: string; desktopLabel: string; icon: React.ReactNode }[] = [
    { id: 'smeech', label: '史密奇', desktopLabel: '史密奇求解', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'comps', label: '上分阵容', desktopLabel: '上分阵容', icon: <Trophy className="h-4 w-4" /> },
    { id: 'wiki', label: '图鉴', desktopLabel: '资料图鉴', icon: <Library className="h-4 w-4" /> },
    { id: 'unlocks', label: '解锁', desktopLabel: '解锁速查', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'sandbox', label: '试算器', desktopLabel: '羁绊试算器', icon: <FlaskConical className="h-4 w-4" /> },
  ];

  const resolveOverlayTab = (): 'smeech' | 'comps' | 'wiki' | 'unlocks' => {
    if (state.tab === 'smeech') return 'smeech';
    if (state.tab === 'wiki') return 'wiki';
    if (state.tab === 'unlocks') return 'unlocks';
    return 'comps';
  };

  const isIosLightStatusBarFix =
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'ios' &&
    !Capacitor.isPluginAvailable('StatusBar') &&
    state.theme === 'light';

  return (
    <div className="h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      {/* Keep iOS native white status bar icons crisp in light mode without requiring IPA reinstall */}
      {isIosLightStatusBarFix && (
        <div
          aria-hidden="true"
          className="shrink-0 bg-[#0f1115]"
          style={{ height: 'max(env(safe-area-inset-top), 20px)' }}
        />
      )}
      {/* Full-Width Minimal Top Bar */}
      <header
        className={`${isIosLightStatusBarFix ? '' : 'safe-top'} shrink-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] ${
          isDesktop ? 'drag-region' : ''
        }`}
      >
        <div className="flex h-11 items-center justify-between gap-2 px-4">
          <button
            type="button"
            onClick={handleLogoTap}
            className="no-drag flex items-center gap-2.5 text-left select-none shrink-0"
          >
            <img
              src="./icons/icon-192.png"
              alt="铲研所 · JCC Lab"
              className="h-6 w-6 rounded-md border border-[var(--border-hairline)]"
            />
            <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
              铲研所 · JCC Lab
            </span>
          </button>

          <div className="flex items-center gap-1.5 no-drag">
            {isWebClient && (
              <button
                type="button"
                onClick={() => setDownloadModalOpen(true)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--accent-blue)]/35 bg-[var(--accent-blue-soft)] px-2 sm:px-2.5 text-xs font-semibold text-[var(--accent-blue)] hover:opacity-90 active:scale-95"
                title="下载 iOS IPA 与 Windows 桌面端"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">下载客户端</span>
                <span className="sm:hidden">客户端</span>
              </button>
            )}

            <button
              type="button"
              onClick={openNotices}
              className="relative inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 sm:px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] active:scale-95"
              title="查看金铲铲官方更新与热修公告"
              aria-label="更新公告"
            >
              <Bell className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">更新公告</span>
              {hasUnreadNotice && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-rose)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleRefreshMeta(false)}
              disabled={refreshingMeta}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] active:scale-95 disabled:opacity-50"
              title="同步最新阵容"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingMeta ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">同步阵容</span>
            </button>

            {isDesktop && (
              <button
                type="button"
                onClick={() => void enterOverlay(resolveOverlayTab())}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--accent-solid)] px-2.5 text-xs font-semibold text-[var(--accent-solid-fg)] active:scale-95"
                title="切换为悬浮置顶卡片，覆盖在游戏页面上方"
              >
                <Pin className="h-3.5 w-3.5" />
                悬浮置顶
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] active:scale-95"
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

      {/* Body: Left Sidebar (Desktop lg+) + Full-Width Workspace */}
      <div className="flex flex-1 min-h-0">
        <aside className="hidden lg:flex w-48 shrink-0 flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
          <div className="space-y-1">
            {tabs.map((t) => {
              const active = state.tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                    active
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.icon}
                  <span>{t.desktopLabel}</span>
                </button>
              );
            })}
          </div>

          {isDesktop && (
            <div className="border-t border-[var(--border-hairline)] pt-2.5">
              <button
                type="button"
                onClick={() => void enterOverlay(resolveOverlayTab())}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <Pin className="h-3.5 w-3.5" />
                缩成悬浮置顶卡
              </button>
            </div>
          )}
        </aside>

        <main className="flex-1 min-w-0 overflow-y-auto px-3.5 lg:px-5 pt-3.5 pb-24 lg:pb-6">
          <div className="mx-auto w-full max-w-[1440px]">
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
                onInspectUnit={inspectUnit}
                onInspectTrait={inspectTrait}
                onToast={showToast}
              />
            )}
            {state.tab === 'comps' && (
              <CompsTab
                data={s19Data}
                metaData={effectiveMetaData}
                curatedComps={curatedMetaComps}
                isAdminAuthed={isAdminAuthed}
                onOpenAdmin={() => setAdminModalOpen(true)}
                onQuickTierChange={isAdminAuthed ? handleQuickTierOverride : undefined}
                onToggleHideComp={isAdminAuthed ? handleQuickHideComp : undefined}
                refreshing={refreshingMeta}
                isDesktop={isDesktop}
                latestNotice={latestNotice}
                hasUnreadNotice={hasUnreadNotice}
                onOpenNotices={openNotices}
                onPinComp={(compId) => void enterOverlay('comps', { compId })}
                onRefreshMeta={() => void handleRefreshMeta(false)}
                onSendCompToPivot={handleSendCompToPivot}
                onSendCompToSandbox={handleSendCompToSandbox}
                onInspectUnit={inspectUnit}
                onInspectTrait={inspectTrait}
                onInspectEquip={inspectEquip}
                onToast={showToast}
              />
            )}
            {state.tab === 'wiki' && (
              <WikiTab
                data={s19Data}
                metaData={effectiveMetaData}
                unlocked={state.unlocked}
                onInspectUnit={inspectUnit}
                onInspectTrait={inspectTrait}
                onInspectEquip={inspectEquip}
              />
            )}
            {state.tab === 'unlocks' && (
              <UnlocksTab
                data={s19Data}
                unlocked={state.unlocked}
                ensembleUnits={state.ensemble && state.ensembleOn ? state.ensemble : null}
                onToggleUnlocked={toggleUnlocked}
                onResetUnlocked={resetUnlocked}
                onJumpToSmeech={() => setTab('smeech')}
                onJumpToSandbox={handleJumpToSandboxFromUnlocks}
                onInspectUnit={inspectUnit}
              />
            )}
            {state.tab === 'sandbox' && (
              <SandboxTab
                data={s19Data}
                state={state}
                setState={setState}
                onSelectEnsemble={setEnsemble}
                onSendToSmeech={handleSendToSmeechFromSandbox}
                onInspectUnit={inspectUnit}
                onInspectTrait={inspectTrait}
                onToast={showToast}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile-Only Fixed Bottom Navigation */}
      <nav
        aria-label="主导航"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-md safe-bottom"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-5 gap-1 px-2 pt-1.5">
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

      <NoticesSheet
        open={noticesOpen}
        onClose={() => setNoticesOpen(false)}
        noticesData={noticesData}
        data={s19Data}
        refreshing={refreshingMeta}
        onRefresh={() => void handleRefreshMeta(false)}
        onInspectUnit={inspectUnit}
        onInspectTrait={inspectTrait}
      />

      <CuratedAdminModal
        open={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        data={s19Data}
        curatedComps={curatedStore.comps}
        officialComps={effectiveMetaData.comps}
        hiddenOfficialComps={hiddenOfficialComps}
        tierOverrides={curatedStore.tierOverrides || {}}
        onUpdated={(store) => setCuratedStore(store)}
        onTierOverridesUpdated={(tierOverrides) =>
          setCuratedStore((prev) => ({ ...prev, tierOverrides }))
        }
        onAdminStateChange={(authed) => setIsAdminAuthed(authed)}
        onToast={showToast}
      />

      <ClientDownloadModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
      />

      {renderDetailModals()}

      {/* Offline OTA Update Prompt (iOS IPA & Desktop EXE) */}
      {otaUpdate && !otaDismissed && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 z-40 flex items-center gap-1 rounded-full border border-[var(--accent-blue)]/40 bg-[var(--bg-surface)] p-1 pl-3 shadow-xl">
          <button
            type="button"
            onClick={() => void otaUpdate.apply()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-blue)] hover:opacity-85"
          >
            <Download className="h-3.5 w-3.5" />
            <span>发现新版资源 · 点击热更新</span>
          </button>
          <button
            type="button"
            onClick={() => setOtaDismissed(true)}
            className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            aria-label="稍后提醒"
            title="下次打开自动应用"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Toast */}
      {toastMsg && (
        <div className="pointer-events-none fixed bottom-20 lg:bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-solid)] px-4 py-2 text-xs font-medium text-[var(--accent-solid-fg)] shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
};

export default App;
