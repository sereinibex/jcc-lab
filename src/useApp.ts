import {useCommunity,visibleFeed} from './engine/useCommunity';
import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { reportAppVisit } from './engine/analyticsPing';
import {
  applyCompTierOverrides,
  curatedRecordsToMetaComps,
  fetchLatestCuratedComps,
  getHiddenOfficialComps,
  getInitialCuratedStore,
  getSavedAdminToken,
  saveCompHiddenState,
  saveCompRecommendedState,
  saveCompTierOverride,
} from './engine/curatedSync';
import {
  fetchLatestMeta,
  getInitialMetaData,
} from './engine/metaSync';
import {
  fetchLatestNotices,
  getInitialNoticesData,
  getLastSeenNoticeId,
  markNoticeSeen,
} from './engine/noticesSync';
import {
  checkForOtaUpdate,
  type OtaUpdateReady,
} from './engine/otaUpdater';
import { resolveEmblemTraitName } from './engine/compAnalyzer';
import {
  EMPTY_WORKSHOP_META,
  buildSandboxEntriesFromComp,
  buildWorkshopMetaFromComp,
  workshopToMetaComp,
} from './engine/workshopStorage';
import { useAppStore, type SandboxEntry } from './store/useAppStore';
import './types/desktop';
import type {
  CompTier,
  CuratedCompsStore,
  JccNoticesData,
  MetaComp,
  S19MetaData
} from './types/s19';
import { bundledMeta, bundledNotices, s19Data } from './bundledData';

export function useApp() {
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
  const [curatedLoading, setCuratedLoading] = useState<boolean>(() =>
    getInitialCuratedStore().comps.length === 0
  );
  const [focusedCompId, setFocusedCompId] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [pendingAdminDraft, setPendingAdminDraft] = useState<MetaComp | null>(null);
  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(() => Boolean(getSavedAdminToken()));
  const logoTapRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });
  const refreshingRef = useRef(false);
  const lastRefreshAtRef = useRef(0);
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

  const community=useCommunity(state.tab,setTab);
  const effectiveMetaData = useMemo<S19MetaData>(
    () => ({
      ...metaData,
      comps: applyCompTierOverrides(visibleFeed(metaData,community), curatedStore.tierOverrides),
    }),
    [metaData, curatedStore.tierOverrides, community]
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
    const pinnedOfficial = effectiveMetaData.comps.filter((c) => c.curated && c.pinned !== false);
    const normalOfficial = effectiveMetaData.comps.filter((c) => !(c.curated && c.pinned !== false));
    const pinnedCurated = [
      ...curatedMetaComps.filter((c) => c.pinned !== false),
      ...pinnedOfficial,
    ].sort(
      (a, b) =>
        a.tierRank - b.tierRank ||
        (a.order ?? 100000) - (b.order ?? 100000) ||
        (a.avgRank ?? 9.9) - (b.avgRank ?? 9.9)
    );
    const normalCurated = curatedMetaComps.filter((c) => c.pinned === false);
    const blended = [...normalCurated, ...normalOfficial].sort(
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
      const res = await saveCompTierOverride(token, comp, tier, curatedStore.tierOverrides || {});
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
    [showToast, curatedStore.tierOverrides]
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
      const res = await saveCompHiddenState(token, comp, true, curatedStore.tierOverrides || {});
      if (!res.ok) {
        if (res.error.includes('口令')) setIsAdminAuthed(false);
        showToast(res.error);
        return;
      }
      setCuratedStore((prev) => ({ ...prev, tierOverrides: res.tierOverrides }));
      showToast(`已下架「${comp.name}」（弈子不变不再抓取回来，可在后台恢复）`);
    },
    [showToast, curatedStore.tierOverrides]
  );

  const handleQuickToggleRecommendComp = useCallback(
    async (comp: MetaComp) => {
      const token = getSavedAdminToken();
      if (!token) {
        setIsAdminAuthed(false);
        setAdminModalOpen(true);
        showToast('请先验证版主口令');
        return;
      }
      const nextRecommended = !comp.curated;
      const res = await saveCompRecommendedState(
        token,
        comp,
        nextRecommended,
        curatedStore.tierOverrides || {}
      );
      if (!res.ok) {
        if (res.error.includes('口令')) setIsAdminAuthed(false);
        showToast(res.error);
        return;
      }
      setCuratedStore((prev) => ({ ...prev, tierOverrides: res.tierOverrides }));
      showToast(
        nextRecommended
          ? `已将「${comp.name}」设为版主推荐并置顶到上方`
          : `已取消「${comp.name}」的版主推荐置顶`
      );
    },
    [showToast, curatedStore.tierOverrides]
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
      if (refreshingRef.current) return;
      refreshingRef.current = true;
      lastRefreshAtRef.current = Date.now();
      if (!silent) setRefreshingMeta(true);
      try {
        const forceFresh = !silent;
        if (!silent) {
          window.dispatchEvent(new Event('jcc:refresh'));
        }
        const [metaRes, noticeRes, curatedRes] = await Promise.all([
          fetchLatestMeta(state.customMetaUrl, metaData, forceFresh),
          fetchLatestNotices(noticesData, forceFresh),
          fetchLatestCuratedComps(),
        ]);
        void checkForOtaUpdate().then((otaRes) => {
          if (otaRes.hasUpdate) {
            setOtaUpdate(otaRes);
            setOtaDismissed(false);
          }
        });
        if (noticeRes.ok) {
          setNoticesData(noticeRes.data);
        }
        if (curatedRes.ok) {
          setCuratedStore(curatedRes.store);
        }
        setCuratedLoading(false);
        if (metaRes.ok) {
          setMetaData(metaRes.data);
          if (!silent) {
            const nextCuratedStore = curatedRes.ok ? curatedRes.store : curatedStore;
            const curatedCount = nextCuratedStore.comps.length;
            const visibleOfficialCount = applyCompTierOverrides(
              visibleFeed(metaRes.data, community),
              nextCuratedStore.tierOverrides
            ).length;
            const totalCount = visibleOfficialCount + curatedCount;
            showToast(
              noticeRes.ok
                ? `已同步最新阵容（${totalCount} 套）与更新公告`
                : `已同步最新阵容（${totalCount} 套）`
            );
          }
        } else if (curatedRes.ok && !silent) {
          showToast(`已同步最新阵容（${curatedRes.store.comps.length} 套）`);
        } else if (noticeRes.ok) {
          if (!silent) {
            showToast(`已同步最新公告（${noticeRes.data.notices.length} 条）`);
          }
        } else if (!silent) {
          showToast(metaRes.error || '同步失败，当前显示本地最新数据');
        }
      } finally {
        refreshingRef.current = false;
        if (!silent) setRefreshingMeta(false);
      }
    },
    [state.customMetaUrl, metaData, noticesData, curatedStore, community, showToast]
  );

  useEffect(() => {
    void reportAppVisit();

    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === '1') {
        setAdminModalOpen(true);
      }
    } catch {
      // ignore
    }
    // Always fetch latest notices, curated comps & meta in background on launch (instant local render + live revalidate)
    void handleRefreshMeta(true);
  }, []);

  useEffect(() => {
    const resumeRefresh = () => {
      if (document.hidden) return;
      if (Date.now() - lastRefreshAtRef.current < 2 * 60 * 1000) return;
      window.dispatchEvent(new Event('jcc:refresh'));
      void handleRefreshMeta(true);
    };
    document.addEventListener('visibilitychange', resumeRefresh);
    window.addEventListener('pageshow', resumeRefresh);
    return () => {
      document.removeEventListener('visibilitychange', resumeRefresh);
      window.removeEventListener('pageshow', resumeRefresh);
    };
  }, [handleRefreshMeta]);

  useEffect(()=>{
    const interval=window.setInterval(()=>{if(!document.hidden)void handleRefreshMeta(true)},(community.config.refresh||30)*60000);
    return ()=>window.clearInterval(interval);
  },[community.config.refresh,handleRefreshMeta]);

  const handleSendToSandbox = useCallback(
    (entries: SandboxEntry[], emblems: Record<string, number>) => {
      setState((s) => ({
        ...s,
        tab: 'sandbox',
        sandboxBoard: entries,
        sandboxEmblems: emblems,
        sandboxMeta: { ...EMPTY_WORKSHOP_META },
      }));
      showToast('已带入阵容工坊');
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
        sandboxMeta: { ...EMPTY_WORKSHOP_META },
      }));
      showToast('已将关联弈子带入阵容工坊');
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
    (entries: SandboxEntry[], sourceComp?: MetaComp) => {
      if (sourceComp) {
        const unitsByName = Object.fromEntries(s19Data.units.map((u) => [u.name, u]));
        const equipsById = new Map((s19Data.equips || []).map((e) => [e.id, e]));
        const richEntries = buildSandboxEntriesFromComp(sourceComp, unitsByName, equipsById);
        const slots = richEntries.reduce(
          (sum, e) => sum + (unitsByName[e.name]?.slots || 1),
          0
        );
        setState((s) => ({
          ...s,
          tab: 'sandbox',
          sandboxBoard: richEntries,
          sandboxEmblems: {},
          sandboxLevel: Math.min(11, Math.max(6, slots)),
          sandboxMeta: buildWorkshopMetaFromComp(sourceComp),
        }));
        showToast(`已将「${sourceComp.name}」带入阵容工坊（含站位与装备）`);
      } else {
        setState((s) => ({
          ...s,
          tab: 'sandbox',
          sandboxBoard: entries,
          sandboxMeta: { ...EMPTY_WORKSHOP_META },
        }));
        showToast('已带入阵容工坊');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setState, showToast]
  );

  const handleOpenCompDetail = useCallback(
    (comp: MetaComp) => {
      setFocusedCompId(comp.id);
      setTab('comps');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setTab]
  );

  const handlePublishWorkshopToAdmin = useCallback(
    (comp: MetaComp) => {
      setPendingAdminDraft(comp);
      setAdminModalOpen(true);
    },
    []
  );

  const savedWorkshopMetaComps = useMemo(() => {
    if (!state.savedWorkshopComps.length) return [];
    const unitsByName = Object.fromEntries(s19Data.units.map((u) => [u.name, u]));
    return state.savedWorkshopComps.map((saved) =>
      workshopToMetaComp(
        {
          id: saved.id,
          name: saved.name,
          playstyle: saved.playstyle,
          notes: saved.notes,
          jccCode: saved.jccCode,
          units: saved.units,
          updatedAt: saved.updatedAt,
        },
        unitsByName
      )
    );
  }, [state.savedWorkshopComps]);

  const handleSendToSmeechFromSandbox = useCallback(
    (mode: 'add' | 'pivot') => {
      const equipsById = new Map((s19Data.equips || []).map((e) => [e.id, e]));
      const traitsByName = Object.fromEntries(s19Data.traits.map((t) => [t.name, t]));
      setState((s) => {
        const filtered = s.sandboxBoard.filter((b) => b.name !== '史密奇');
        const stars = { ...s.stars };
        const mergedEmblems = { ...s.sandboxEmblems };
        for (const item of filtered) {
          stars[item.name] = item.star;
          const u = s19Data.units.find((x) => x.name === item.name);
          const addedOnUnit = new Set<string>(u?.traits || []);
          for (const eid of item.equipIds || []) {
            const embTrait = resolveEmblemTraitName(equipsById.get(eid), traitsByName);
            if (embTrait && !addedOnUnit.has(embTrait)) {
              addedOnUnit.add(embTrait);
              mergedEmblems[embTrait] = (mergedEmblems[embTrait] || 0) + 1;
            }
          }
        }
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
          emblems: mergedEmblems,
          unlocked: Array.from(new Set([...s.unlocked, ...unlockedAdds])),
        };
      });
      showToast('已发送到史密奇求解器');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setState, showToast]
  );

  return {
    community,adminModalOpen, buildCompPivotStars, curatedLoading, curatedMetaComps, curatedStore, downloadModalOpen,
    effectiveMetaData, ensureUnlocked, enterOverlay, exitOverlay, focusedCompId, handleJumpToSandboxFromUnlocks,
    handleLogoTap, handleOpenCompDetail, handlePublishWorkshopToAdmin, handleQuickHideComp, handleQuickTierOverride,
    handleQuickToggleRecommendComp, handleRefreshMeta,
    handleSendCompToPivot, handleSendCompToSandbox, handleSendToSandbox, handleSendToSmeechFromSandbox,
    hasUnreadNotice, hiddenOfficialComps, inspectEquip, inspectTrait, inspectUnit, inspectedEquip,
    inspectedTrait, inspectedUnit, isAdminAuthed, isDesktop, isWebClient, latestNotice, metaData,
    noticesData, noticesOpen, openNotices, otaDismissed, otaUpdate, overlayMetaData, overlayMode,
    pendingAdminDraft, refreshingMeta, resetUnlocked, savedWorkshopMetaComps, setAdminModalOpen,
    setCuratedStore, setDetailModal, setDownloadModalOpen, setEnsemble, setFocusedCompId, setIsAdminAuthed,
    setNoticesOpen, setOtaDismissed, setPendingAdminDraft, setState, setTab, showToast, state,
    toastMsg, toggleTheme, toggleUnlocked,
  };
}

export type AppModel = ReturnType<typeof useApp>;
