import {
  MessageSquare,
  Download,
  Maximize2,
  Minus,
  Moon,
  Pin,
  RefreshCw,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import React from 'react';
import {
  EquipDetailModal,
  TraitDetailModal,
  UnitDetailModal,
} from './components/ui/DetailModals';
import { tabs, MobileNavigation, MobileLibrarySwitch } from './components/tabs/navigation';
import './types/desktop';
import { s19Data } from './bundledData';
import './work.css';
import {CommunityBar} from './components/ui/CommunityBar';
import { lazyWithRetry } from './components/ui/AppErrorBoundary';
import { CompsTab } from './components/tabs/CompsTab';
import { DEEP_GUIDES } from './data/deepGuides';
import { platform } from './engine/useCommunity';
import type { Notice } from './engine/operations';
import { useApp } from './useApp';

import { OtaReady } from './components/ui/OtaReady';

const loadAdvisor = () => import('./components/tabs/Advisor');
const loadCuratedAdminModal = () =>
  import('./components/ui/CuratedAdminModal').then((m) => ({ default: m.CuratedAdminModal }));
const loadClientDownloadModal = () =>
  import('./components/ui/ClientDownloadModal').then((m) => ({ default: m.ClientDownloadModal }));
const loadSmeechTab = () => import('./components/tabs/SmeechTab').then((m) => ({ default: m.SmeechTab }));
const loadWikiTab = () => import('./components/tabs/WikiTab').then((m) => ({ default: m.WikiTab }));
const loadUnlocksTab = () => import('./components/tabs/UnlocksTab').then((m) => ({ default: m.UnlocksTab }));
const loadSandboxTab = () => import('./components/tabs/SandboxTab').then((m) => ({ default: m.SandboxTab }));
const loadFloatingOverlayCard = () =>
  import('./components/desktop/FloatingOverlayCard').then((m) => ({ default: m.FloatingOverlayCard }));
const loadNoticesSheet = () =>
  import('./components/ui/NoticesSheet').then((m) => ({ default: m.NoticesSheet }));
const loadDeepGuideModal = () =>
  import('./components/ui/DeepGuideModal').then((m) => ({ default: m.DeepGuideModal }));

const Advisor = lazyWithRetry(loadAdvisor);
const CuratedAdminModal = lazyWithRetry(loadCuratedAdminModal);
const ClientDownloadModal = lazyWithRetry(loadClientDownloadModal);
const SmeechTab = lazyWithRetry(loadSmeechTab);
const WikiTab = lazyWithRetry(loadWikiTab);
const UnlocksTab = lazyWithRetry(loadUnlocksTab);
const SandboxTab = lazyWithRetry(loadSandboxTab);
const FloatingOverlayCard = lazyWithRetry(loadFloatingOverlayCard);
const NoticesSheet = lazyWithRetry(loadNoticesSheet);
const DeepGuideModal = lazyWithRetry(loadDeepGuideModal);

export const App: React.FC = () => {
  const model = useApp();
  const [feedback, showFeedback] = React.useState(false);
  const [unreadFeedbackCount, setUnreadFeedbackCount] = React.useState(0);
  const [manualCommunityNotice, setManualCommunityNotice] = React.useState<Notice | null>(null);
  const [deepGuideModal, setDeepGuideModal] = React.useState<{ open: boolean; guideId?: string }>({
    open: false,
  });
  const main = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(() => { main.current?.scrollTo(0, 0); }, [model.state.tab]);
  const [adminLoaded, setAdminLoaded] = React.useState(false);
  React.useEffect(() => { if (model.adminModalOpen) setAdminLoaded(true); }, [model.adminModalOpen]);

  // Silently preload secondary tab chunks after first paint so switching tabs is 0ms with zero loading flash
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSmeechTab();
      void loadAdvisor();
      void loadWikiTab();
      void loadUnlocksTab();
      void loadSandboxTab();
      void loadNoticesSheet();
      if (model.isAdminAuthed) void loadCuratedAdminModal();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [model.isAdminAuthed]);

  const switchTab = React.useCallback(
    (next: typeof model.state.tab) => {
      React.startTransition(() => {
        model.setTab(next);
      });
    },
    [model.setTab],
  );

  const openAdminSmooth = React.useCallback(() => {
    void loadCuratedAdminModal();
    React.startTransition(() => {
      model.setAdminModalOpen(true);
    });
  }, [model.setAdminModalOpen]);
  const {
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
  } = model;
  const activeCommunityNotice = React.useMemo(() => {
    const curPlatform = platform();
    const nowTs = Date.now();
    return (
      community.notices.find((n) => {
        const platMatches =
          n.platform === 'all' ||
          n.platform === curPlatform ||
          (n.platform === 'web' && curPlatform === 'pwa');
        return platMatches && (!n.end || Date.parse(n.end) > nowTs);
      }) || null
    );
  }, [community.notices]);
  const renderDetailModals = () => (
    <>
      <UnitDetailModal
        unit={inspectedUnit}
        data={s19Data}
        metaData={overlayMetaData}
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
        metaData={overlayMetaData}
        onClose={() => setDetailModal(null)}
        onOpenEquip={inspectEquip}
        onOpenUnit={inspectUnit}
      />
    </>
  );

  const dialogs = (
    <React.Suspense fallback={null}>
      {noticesOpen && <NoticesSheet
        open={noticesOpen}
        onClose={() => setNoticesOpen(false)}
        noticesData={noticesData}
        data={s19Data}
        refreshing={refreshingMeta}
        onRefresh={() => void handleRefreshMeta(false)}
        onInspectUnit={inspectUnit}
        onInspectTrait={inspectTrait}
      />}

      {(adminLoaded || adminModalOpen) && <CuratedAdminModal
        open={adminModalOpen} rawComps={metaData.comps} metaData={effectiveMetaData} initialDraft={pendingAdminDraft} onConsumeDraft={() => setPendingAdminDraft(null)} audit={metaData.meta.audit} metaUpdatedAt={metaData.meta.updatedAt} refreshFeed={()=>void handleRefreshMeta(false)}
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
      />}

      {downloadModalOpen && <ClientDownloadModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
      />}

      {deepGuideModal.open && <DeepGuideModal
        open={deepGuideModal.open}
        guides={DEEP_GUIDES}
        initialGuideId={deepGuideModal.guideId}
        data={s19Data}
        onClose={() => setDeepGuideModal({ open: false })}
        onJumpToComp={(compName) => {
          const matched = overlayMetaData.comps.find((c) => c.name === compName);
          if (matched) handleOpenCompDetail(matched);
          else setTab('comps');
        }}
        onInspectUnit={inspectUnit}
        onInspectTrait={inspectTrait}
        onInspectEquip={inspectEquip}
        onToast={showToast}
      />}

      {renderDetailModals()}
    </React.Suspense>
  );

  if (isDesktop && overlayMode) {
    return (
      <>
        <React.Suspense fallback={<div>正在加载悬浮窗…</div>}>
          <FloatingOverlayCard
            solverMeta={overlayMetaData}
            data={s19Data}
            metaData={
              savedWorkshopMetaComps.length
                ? {
                    ...overlayMetaData,
                    comps: [...savedWorkshopMetaComps, ...overlayMetaData.comps],
                  }
                : overlayMetaData
            }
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
          <OtaReady />
        </React.Suspense>
        {dialogs}
        {toastMsg && (
          <div className="pointer-events-none fixed bottom-8 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-solid)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--accent-solid-fg)] shadow-lg">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  const visibleTabs=tabs.filter(t=>!community.config.hidden?.includes(t.id));
  const resolveOverlayTab = (): 'smeech' | 'comps' | 'wiki' | 'unlocks' => {
    if (state.tab === 'smeech') return 'smeech';
    if (state.tab === 'wiki') return 'wiki';
    if (state.tab === 'unlocks') return 'unlocks';
    return 'comps';
  };

  return (
    <div className="h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      {/* Full-Width Minimal Top Bar */}
      <header
        className={`safe-top shrink-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] ${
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
              铲研所<span className="hidden min-[420px]:inline"> · JCC Lab</span>
            </span>
          </button>

          <div className="flex items-center gap-1.5 no-drag">
            {isAdminAuthed && (
              <button
                type="button"
                onMouseEnter={() => void loadCuratedAdminModal()}
                onClick={openAdminSmooth}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2 sm:px-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/18 active:scale-95"
                aria-label="管理后台"
                title="打开版主管理后台"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">管理后台</span>
              </button>
            )}

            {isWebClient && (
              <button
                type="button"
                onClick={() => community.config.download?.startsWith('https://')?window.open(community.config.download,'_blank','noopener'):setDownloadModalOpen(true)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--accent-blue)]/35 bg-[var(--accent-blue-soft)] px-2 sm:px-2.5 text-xs font-semibold text-[var(--accent-blue)] hover:opacity-90 active:scale-95"
                aria-label="下载客户端" title="下载 iOS IPA 与 Windows 桌面端"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">下载客户端</span>
                <span className="hidden min-[365px]:inline sm:hidden">客户端</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => showFeedback(true)}
              className="relative inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 sm:px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] active:scale-95"
              title={
                unreadFeedbackCount > 0
                  ? `收到 ${unreadFeedbackCount} 条版主反馈回复`
                  : '提交意见反馈或查询回复进度'
              }
              aria-label="意见反馈"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">意见反馈</span>
              {unreadFeedbackCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9.5px] font-bold text-white shadow-xs">
                  {unreadFeedbackCount}
                </span>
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
      <CommunityBar
        feedback={feedback}
        show={showFeedback}
        data={community}
        toast={showToast}
        onUnreadFeedbackChange={setUnreadFeedbackCount}
        manualNotice={manualCommunityNotice}
        onCloseManualNotice={() => setManualCommunityNotice(null)}
      />

      {/* Body: Left Sidebar (Desktop lg+) + Full-Width Workspace */}
      <div className="flex flex-1 min-h-0">
        <aside className="hidden lg:flex w-48 shrink-0 flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
          <div className="space-y-1">
            {visibleTabs.map((t) => {
              const active = state.tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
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

        <main ref={main} className="flex-1 min-w-0 overflow-y-auto px-3.5 lg:px-5 pt-3.5 pb-24 lg:pb-6">
          <div className="w-full">
            <React.Suspense
              fallback={
                <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                  页面模块加载中…
                </div>
              }
            >
              {state.tab === 'advisor'&&<Advisor data={s19Data} meta={overlayMetaData} owned={state.owned} unlocked={state.unlocked}
                weights={community.config.weights} limit={community.config.limit} onInspect={inspectUnit} onEquip={inspectEquip}
                onViewComp={handleOpenCompDetail} onToast={showToast}
                onTrial={community.config.hidden?.includes("sandbox")?undefined:c=>handleSendCompToSandbox([],c)}/>}
              {state.tab === 'smeech' && (
                <SmeechTab
                  data={s19Data}
                  metaData={overlayMetaData}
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
                  curatedLoading={curatedLoading}
                  focusedCompId={focusedCompId}
                  onConsumeFocusedComp={() => setFocusedCompId(null)}
                  isAdminAuthed={isAdminAuthed}
                  onOpenAdmin={openAdminSmooth}
                  onQuickTierChange={isAdminAuthed ? handleQuickTierOverride : undefined}
                  onToggleRecommendComp={isAdminAuthed ? handleQuickToggleRecommendComp : undefined}
                  onToggleHideComp={isAdminAuthed ? handleQuickHideComp : undefined}
                  refreshing={refreshingMeta}
                  isDesktop={isDesktop}
                  latestNotice={latestNotice}
                  hasUnreadNotice={hasUnreadNotice}
                  onOpenNotices={openNotices}
                  communityNotice={activeCommunityNotice}
                  onOpenCommunityNotice={() =>
                    activeCommunityNotice && setManualCommunityNotice(activeCommunityNotice)
                  }
                  deepGuides={DEEP_GUIDES}
                  onOpenDeepGuide={(guideId) =>
                    setDeepGuideModal({ open: true, guideId: guideId || DEEP_GUIDES[0]?.id })
                  }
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
              <MobileLibrarySwitch visibleTabs={visibleTabs} current={state.tab} setTab={switchTab} />
              {state.tab === 'wiki' && (
                <WikiTab
                  data={s19Data}
                  metaData={overlayMetaData}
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
                  metaData={effectiveMetaData}
                  state={state}
                  setState={setState}
                  isAdminAuthed={isAdminAuthed}
                  onPublishToAdmin={handlePublishWorkshopToAdmin}
                  onSelectEnsemble={setEnsemble}
                  onSendToSmeech={handleSendToSmeechFromSandbox}
                  onInspectUnit={inspectUnit}
                  onInspectTrait={inspectTrait}
                  onToast={showToast}
                />
              )}
              <OtaReady />
            </React.Suspense>
          </div>
        </main>
      </div>

      <MobileNavigation visibleTabs={visibleTabs} current={state.tab} setTab={switchTab} />

      {dialogs}

      {/* Offline OTA Update Prompt (iOS IPA & Desktop EXE) */}
      {otaUpdate?.force&&<div className="work-ui fixed inset-0 z-[90] grid place-items-center bg-black/60"><div className="work-panel"><h3>需要更新至 {otaUpdate.version}</h3><p>{otaUpdate.notes}</p><button className="action primary" onClick={()=>void otaUpdate.apply()}>立即更新</button></div></div>}
      {otaUpdate && !otaUpdate.force && !otaDismissed && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 z-40 flex items-center gap-1 rounded-full border border-[var(--accent-blue)]/40 bg-[var(--bg-surface)] p-1 pl-3 shadow-xl">
          <button
            type="button"
            onClick={() => void otaUpdate.apply()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-blue)] hover:opacity-85"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{otaUpdate.notes || "发现新版资源 · 点击热更新"}</span>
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
        <div className="pointer-events-none fixed bottom-20 lg:bottom-6 left-1/2 z-[80] -translate-x-1/2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-solid)] px-4 py-2 text-xs font-medium text-[var(--accent-solid-fg)] shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
};

export default App;
