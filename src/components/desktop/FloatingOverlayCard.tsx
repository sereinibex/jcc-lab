import {
  ChevronLeft,
  ChevronRight,
  Eye,
  List,
  Maximize2,
  Minus,
  Moon,
  RefreshCw,
  Search,
  Sun,
  X
} from 'lucide-react';
import React from 'react';
import type { PinnedCardType } from '../../store/useAppStore';
import { EmblemSheet } from '../ui/EmblemSheet';
import { EnsembleSheet } from '../ui/EnsembleSheet';
import { OverlayCompDetail } from './OverlayCompDetail';
import { OverlaySolver } from './OverlaySolver';
import { FloatingOverlayCardProps, OverlayCompFilter } from './OverlayTypes';
import { OverlayUnlocks } from './OverlayUnlocks';
import { OverlayWiki } from './OverlayWiki';
import { useOverlay } from './useOverlay';

export const FloatingOverlayCard: React.FC<FloatingOverlayCardProps> = (props) => {
  const model = useOverlay(props);
  const {
    activeEnsembleUnits, activeSmeechCard, adjustScale, allComps, collapsed, compDrawerOpen, compFilter,
    compSearch, compSearchRef, cycleOpacity, data, emblemOpen, ensembleOpen, filteredComps, isWideComps,
    onExitOverlay, onRefreshMeta, onSelectEnsemble, onToggleTheme, refreshing, selectedComp,
    selectedCompIdx, setCompDrawerOpen, setCompFilter, setCompSearch, setEmblemOpen, setEnsembleOpen,
    setState, state, stepComp, toggleCollapse, unitsByName,
  } = model;
  if (collapsed) {
    return (
      <div className="h-screen w-screen flex items-center justify-between px-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] drag-region">
        <div className="flex items-center gap-2 min-w-0">
          <img src="./icons/icon-192.png" alt="S19" className="h-5 w-5 rounded" />
          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
            {state.pinnedCardType === 'comps' && selectedComp
              ? `[${selectedComp.tier}] ${selectedComp.name}`
              : state.pinnedCardType === 'smeech' && activeSmeechCard
                ? `${activeSmeechCard.label} · ${activeSmeechCard.strengthGrade}`
                : state.pinnedCardType === 'wiki'
                  ? 'S19 资料图鉴'
                  : `S19 解锁 (${state.unlocked.length}/32)`}
          </span>
        </div>
        <div className="flex items-center gap-1 no-drag">
          <button
            type="button"
            onClick={toggleCollapse}
            className="rounded-lg bg-[var(--accent-solid)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-solid-fg)]"
          >
            展开
          </button>
          <button
            type="button"
            onClick={onExitOverlay}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
          >
            主界面
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-hairline)] overflow-hidden">
      {/* Draggable Title, Tabs & Controls */}
      <header className="shrink-0 flex items-center justify-between gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 drag-region">
        <div className="flex items-center gap-0.5 no-drag">
          {(
            [
              ['smeech', '史密奇'],
              ['comps', '阵容'],
              ['wiki', '图鉴'],
              ['unlocks', '解锁'],
            ] as [PinnedCardType, string][]
          ).map(([id, label], idx) => {
            const on = state.pinnedCardType === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setState((s) => ({ ...s, pinnedCardType: id }))}
                title={`快捷键 ${idx + 1}`}
                className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
                  on
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 no-drag">
          <div
            className="inline-flex h-6 items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-semibold text-[var(--text-secondary)]"
            title="调节悬浮窗字号大小 (Ctrl +/-)"
          >
            <button
              type="button"
              onClick={() => adjustScale(-0.1)}
              className="px-1.5 hover:text-[var(--text-primary)]"
              aria-label="减小字号"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setState((s) => ({ ...s, overlayScale: 1.0 }))}
              className="border-x border-[var(--border-hairline)] px-1 text-[10px] tabular-nums hover:text-[var(--text-primary)]"
              title="重置为 100%"
            >
              {Math.round(state.overlayScale * 100)}%
            </button>
            <button
              type="button"
              onClick={() => adjustScale(0.1)}
              className="px-1.5 hover:text-[var(--text-primary)]"
              aria-label="增大字号"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={onRefreshMeta}
            disabled={refreshing}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
            title="同步最新阵容"
          >
            <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={cycleOpacity}
            className="flex h-6 items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 text-[10px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="切换透明度"
          >
            <Eye className="h-3 w-3" />
            {Math.round(state.overlayOpacity * 100)}%
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="切换主题"
          >
            {state.theme === 'light' ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={toggleCollapse}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="收起成小条"
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onExitOverlay}
            className="flex h-6 items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            title="回到完整桌面界面"
          >
            <Maximize2 className="h-3 w-3" />
            主界面
          </button>
          <button
            type="button"
            onClick={() => void window.desktopAPI?.close()}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--accent-rose-soft)] hover:text-[var(--accent-rose)]"
            title="关闭"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Main Scalable Viewport */}
      <div
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
        style={{ zoom: state.overlayScale }}
      >
        {/* 1. SMEECH INTERACTIVE SOLVER */}
        {state.pinnedCardType === 'smeech' && (
          <OverlaySolver model={model} />
        )}

        {/* 2. COMPS MASTER-DETAIL (GitHub Desktop Style — Zero Horizontal Scroll Traps!) */}
        {state.pinnedCardType === 'comps' && (
          <div className="flex-1 min-h-0 flex flex-col">
            {!isWideComps && (
              <div className="shrink-0 flex items-center justify-between gap-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                <button
                  type="button"
                  onClick={() => setCompDrawerOpen((v) => !v)}
                  className="inline-flex flex-1 items-center justify-between gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <List className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {selectedComp ? `[${selectedComp.tier}] ${selectedComp.name}` : '选择阵容'}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                    {selectedCompIdx + 1}/{filteredComps.length}
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => stepComp(-1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]"
                    title="上一套 (↑)"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepComp(1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]"
                    title="下一套 (↓)"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 flex overflow-hidden">
              {/* Left Sidebar Comp List (Persistent on Wide Overlay, Toggleable Drawer on Narrow) */}
              {(isWideComps || compDrawerOpen) && (
                <aside
                  className={`${
                    isWideComps ? 'w-[205px] shrink-0' : 'w-full'
                  } flex flex-col min-h-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2`}
                >
                  <div className="shrink-0 space-y-1.5 pb-2 border-b border-[var(--border-hairline)]">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        ref={compSearchRef}
                        type="search"
                        value={compSearch}
                        onChange={(e) => setCompSearch(e.target.value)}
                        placeholder="搜阵容/棋子"
                        className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1 pl-7 pr-6 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
                      />
                      {compSearch && (
                        <button
                          type="button"
                          onClick={() => setCompSearch('')}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          ['all', `全部(${allComps.length})`],
                          ['S+', 'S+'],
                          ['S', 'S'],
                          ['A', 'A'],
                          ...(allComps.some((c) => c.source === 'custom')
                            ? ([['mine', `我的(${allComps.filter((c) => c.source === 'custom').length})`]] as [
                                OverlayCompFilter,
                                string,
                              ][])
                            : []),
                          ['smeech', '史密奇'],
                        ] as [OverlayCompFilter, string][]
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setCompFilter(k)}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            compFilter === k
                              ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                              : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto pt-1.5 space-y-1 pr-0.5">
                    {filteredComps.map((c) => {
                      const active = selectedComp?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setState((s) => ({ ...s, pinnedCompId: c.id }));
                            setCompDrawerOpen(false);
                          }}
                          className={`w-full rounded-lg border p-1.5 text-left transition ${
                            active
                              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1 min-w-0">
                              <span
                                className={`shrink-0 rounded px-1 text-[10px] font-bold ${
                                  c.tier === 'S'
                                    ? 'bg-[var(--accent-rose)] text-white'
                                    : c.tier === 'A'
                                      ? 'bg-[var(--accent-amber)] text-white'
                                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {c.source === 'custom' ? '藏' : c.tier}
                              </span>
                              <span className="truncate text-[11px] font-semibold text-[var(--text-primary)]">
                                {c.name}
                              </span>
                            </div>
                            {c.avgRank != null && (
                              <span className="shrink-0 text-[10px] tabular-nums text-[var(--text-muted)]">
                                {c.avgRank.toFixed(1)}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                            {c.playstyle || '体系'}
                            {c.hasSmeech ? ' · 史密奇' : ''}
                          </div>
                        </button>
                      );
                    })}
                    {filteredComps.length === 0 && (
                      <div className="py-6 text-center text-xs text-[var(--text-muted)]">无匹配</div>
                    )}
                  </div>
                </aside>
              )}

              {/* Right Scrollable Detail Inspector */}
              {(isWideComps || !compDrawerOpen) && (
                <OverlayCompDetail model={model} />
              )}
            </div>
          </div>
        )}

        {/* 3. FULL UNCLIPPED DESKTOP WIKI */}
        {state.pinnedCardType === 'wiki' && (
          <OverlayWiki model={model} />
        )}

        {/* 4. UNLOCKS CHECKLIST */}
        {state.pinnedCardType === 'unlocks' && (
          <OverlayUnlocks model={model} />
        )}
      </div>

      {/* Subtle Bottom Hint */}
      <footer className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-center text-[11px] text-[var(--text-muted)]">
        1-4 切页 · ↑↓ 切阵容 · A-/A+ 调字号 · Alt+Q 显隐
      </footer>

      <EmblemSheet
        open={emblemOpen}
        onClose={() => setEmblemOpen(false)}
        allEmblems={data.emblems}
        emblems={state.emblems}
        onChangeEmblem={(trait, delta) => {
          setState((s) => {
            const next = Math.max(0, (s.emblems[trait] || 0) + delta);
            const nextEmblems = { ...s.emblems };
            if (next === 0) delete nextEmblems[trait];
            else nextEmblems[trait] = next;
            return { ...s, emblems: nextEmblems };
          });
        }}
        spatula={state.spatula}
        pan={state.pan}
        onChangeSpatula={(delta) =>
          setState((s) => ({ ...s, spatula: Math.max(0, s.spatula + delta) }))
        }
        onChangePan={(delta) =>
          setState((s) => ({ ...s, pan: Math.max(0, s.pan + delta) }))
        }
        onClearAll={() =>
          setState((s) => ({ ...s, emblems: {}, spatula: 0, pan: 0 }))
        }
      />

      <EnsembleSheet
        open={ensembleOpen}
        onClose={() => setEnsembleOpen(false)}
        ensemble={data.ensemble}
        unitsByName={unitsByName}
        selectedUnits={activeEnsembleUnits}
        onSelect={onSelectEnsemble}
      />
    </div>
  );
};
