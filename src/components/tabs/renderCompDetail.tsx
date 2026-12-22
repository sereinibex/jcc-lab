import {
  Copy,
  EyeOff,
  FlaskConical,
  Pin,
  Share2,
  Sparkles,
  Star
} from 'lucide-react';
import { COMP_TIERS } from '../../engine/curatedSync';
import type { MetaComp } from '../../types/s19';
import { tierBadgeStyle } from './CompsTypes';
import { renderCompDetailSections } from './renderCompDetailSections';
import { type CompsModel } from './useComps';

export const renderCompDetail = (model: CompsModel, comp: MetaComp, isSplitDesktop: boolean) => {
  const {
    canShareCard, handleCopyCode, isAdminAuthed, isDesktop, onPinComp, onQuickTierChange,
    onSendCompToPivot, onSendCompToSandbox, onToggleHideComp, onToggleRecommendComp,
    savingTierCompId, setSavingTierCompId, setShareComp,
  } = model;
  return (
    <article
      key={comp.id}
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)] space-y-3.5"
    >
      {/* Title & Actions Row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs ${tierBadgeStyle(
              comp.tier
            )}`}
          >
            {comp.source === 'custom' ? '藏' : comp.tier}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-[var(--text-primary)]">{comp.name}</h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              {comp.curated && (
                <span className="inline-flex items-center gap-0.5 rounded bg-indigo-500/15 px-1.5 py-0.5 font-semibold text-indigo-600 dark:text-indigo-400">
                  <Star className="h-3 w-3" />
                  版主推荐
                </span>
              )}
              {comp.playstyle && comp.playstyle !== '版主推荐' && (
                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                  {comp.playstyle}
                </span>
              )}
              {comp.difficulty && (
                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-muted)]">
                  {comp.difficulty}
                </span>
              )}
              {comp.hasSmeech && (
                <span className="rounded bg-[var(--accent-blue-soft)] px-1.5 py-0.5 font-semibold text-[var(--accent-blue)]">
                  带史密奇
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {isDesktop && onPinComp && (
            <button
              type="button"
              onClick={() => onPinComp(comp.id)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              title="置顶显示在游戏页面上"
            >
              <Pin className="h-3.5 w-3.5" />
              置顶悬浮
            </button>
          )}
          <button
            type="button"
            onClick={() => handleCopyCode(comp)}
            disabled={!comp.jccCode}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90 disabled:opacity-45"
            title={comp.jccCode ? '复制金铲铲阵容码' : '该阵容暂无官方阵容码'}
          >
            <Copy className="h-3.5 w-3.5" />
            {comp.jccCode ? '复制阵容码' : '暂无阵容码'}
          </button>
          {canShareCard && (
            <button
              type="button"
              onClick={() => setShareComp(comp)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              title="一键生成高清一图流分享卡片"
            >
              <Share2 className="h-3.5 w-3.5" />
              分享图
            </button>
          )}
          {comp.units.length > 0 && (
            <>
              <button
                type="button"
                onClick={() =>
                  onSendCompToPivot(
                    comp.units.map((u) => u.name),
                    comp.units.filter((u) => u.isThreeStar).map((u) => u.name)
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                改阵解锁史密奇
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendCompToSandbox(
                    comp.units.map((u) => ({ name: u.name, star: u.isThreeStar ? 3 : 2 })),
                    comp
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                title="带入阵容工坊（继承站位与装备自由微调）"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                带入工坊
              </button>
            </>
          )}
        </div>
      </div>

      {isAdminAuthed && onQuickTierChange && comp.source === 'jcc' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/5 px-3 py-1.5 text-[11px]">
          <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-semibold">
            <Star className="h-3 w-3" />
            <span>版主定级</span>
            {comp.tierOverridden && comp.originalTier && (
              <span className="font-normal text-[var(--text-muted)]">
                （原 {comp.originalTier} → 现 {comp.tier}）
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {COMP_TIERS.map((t) => {
              const active = comp.tier.toUpperCase() === t;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={savingTierCompId === comp.id}
                  onClick={async () => {
                    setSavingTierCompId(comp.id);
                    try {
                      await onQuickTierChange(comp, t);
                    } finally {
                      setSavingTierCompId(null);
                    }
                  }}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition disabled:opacity-50 ${
                    active
                      ? tierBadgeStyle(t)
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {t}
                </button>
              );
            })}
            {comp.tierOverridden && (
              <button
                type="button"
                disabled={savingTierCompId === comp.id}
                onClick={async () => {
                  setSavingTierCompId(comp.id);
                  try {
                    await onQuickTierChange(comp, null);
                  } finally {
                    setSavingTierCompId(null);
                  }
                }}
                className="ml-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                恢复默认
              </button>
            )}
            {onToggleRecommendComp && (
              <button
                type="button"
                disabled={savingTierCompId === comp.id}
                onClick={async () => {
                  setSavingTierCompId(comp.id);
                  try {
                    await onToggleRecommendComp(comp);
                  } finally {
                    setSavingTierCompId(null);
                  }
                }}
                className={`ml-1 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-semibold transition disabled:opacity-50 ${
                  comp.curated
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                    : 'border border-indigo-500/35 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20'
                }`}
                title={comp.curated ? '取消版主推荐置顶' : '设为版主推荐并置顶到上方'}
              >
                <Star className={`h-3 w-3 ${comp.curated ? 'fill-current' : ''}`} />
                {comp.curated ? '已版主推荐' : '版主推荐'}
              </button>
            )}
            {onToggleHideComp && (
              <button
                type="button"
                disabled={savingTierCompId === comp.id}
                onClick={async () => {
                  if (
                    !window.confirm(
                      `确定下架原平台阵容「${comp.name}」吗？\n后续自动抓取只要弈子未更换，这套阵容不会再出现；随时可在后台恢复。`
                    )
                  ) {
                    return;
                  }
                  setSavingTierCompId(comp.id);
                  try {
                    await onToggleHideComp(comp);
                  } finally {
                    setSavingTierCompId(null);
                  }
                }}
                className="ml-1 inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:opacity-50"
                title="下架此源站阵容（弈子不变不再抓回）"
              >
                <EyeOff className="h-3 w-3" />
                下架
              </button>
            )}
          </div>
        </div>
      )}

      {renderCompDetailSections(model, comp, isSplitDesktop)}
    </article>
  );
};
