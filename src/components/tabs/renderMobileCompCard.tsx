import {
  ChevronDown,
  ChevronUp,
  Copy,
  EyeOff,
  FlaskConical,
  Image as ImageIcon,
  Share2,
  Sparkles,
  Star
} from 'lucide-react';
import { COMP_TIERS } from '../../engine/curatedSync';
import type { MetaComp } from '../../types/s19';
import { UnitAvatar } from '../ui/Common';
import { tierBadgeStyle } from './CompsTypes';
import { renderCompDetailSections } from './renderCompDetailSections';
import { type CompsModel } from './useComps';

export const renderMobileCompCard = (model: CompsModel, comp: MetaComp) => {
  const {
    canShareCard, expandedMobileCompId, handleCopyCode, isAdminAuthed, onQuickTierChange,
    onSendCompToPivot, onSendCompToSandbox, onToggleHideComp, onToggleRecommendComp,
    savingTierCompId, setExpandedMobileCompId, setSavingTierCompId, setShareComp, unitsByName,
  } = model;
  const isExpanded = expandedMobileCompId === comp.id;
  const toggleExpand = () =>
    setExpandedMobileCompId((cur) => (cur === comp.id ? null : comp.id));

  return (
    <article
      key={comp.id}
      id={`mobile-comp-${comp.id}`}
      className={`rounded-2xl border bg-[var(--bg-surface)] shadow-[var(--shadow-card)] overflow-hidden transition ${
        isExpanded
          ? 'border-[var(--accent-blue)]'
          : 'border-[var(--border-hairline)]'
      }`}
    >
      {/* Compact Accordion Header */}
      <button
        type="button"
        onClick={toggleExpand}
        aria-expanded={isExpanded}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition hover:bg-[var(--bg-subtle)]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs ${tierBadgeStyle(
              comp.tier
            )}`}
          >
            {comp.source === 'custom' ? '藏' : comp.tier}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                {comp.name}
              </h3>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
              {comp.curated && (
                <span className="inline-flex items-center gap-0.5 rounded bg-indigo-500/15 px-1.5 py-0.5 font-semibold text-indigo-600 dark:text-indigo-400">
                  <Star className="h-2.5 w-2.5" />
                  版主推荐
                </span>
              )}
              {comp.playstyle && comp.playstyle !== '版主推荐' && (
                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                  {comp.playstyle}
                </span>
              )}
              {isExpanded && comp.difficulty && (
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

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right tabular-nums leading-tight">
            {comp.curated ? (
              <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                版主推荐
              </div>
            ) : comp.avgRank != null ? (
              <div className="text-xs font-bold text-[var(--text-primary)]">
                均{comp.avgRank.toFixed(2)}
              </div>
            ) : null}
            {comp.top4Rate != null ? (
              <div className="text-[10px] font-medium text-[var(--accent-emerald)]">
                前四 {(comp.top4Rate * 100).toFixed(0)}%
              </div>
            ) : comp.curated && comp.updatedAt ? (
              <div className="text-[10px] text-[var(--text-muted)]">
                {comp.updatedAt.slice(5, 10)}
              </div>
            ) : null}
          </div>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          )}
        </div>
      </button>

      {/* Collapsed Lineup Preview Strip + Quick Copy (sibling buttons, no nesting) */}
      {!isExpanded && (comp.units.length > 0 || comp.imageUrl || comp.jccCode) && (
        <div className="flex items-center justify-between gap-2 px-3.5 pb-2.5 pt-0.5">
          <button
            type="button"
            onClick={toggleExpand}
            className="flex flex-1 min-w-0 flex-wrap items-center gap-1 text-left"
            aria-label={`展开「${comp.name}」详情`}
          >
            {comp.units.length > 0 ? (
              comp.units.map((cu) => {
                const u = unitsByName[cu.name];
                if (!u) return null;
                return (
                  <div
                    key={cu.name}
                    className={
                      cu.isCarry
                        ? 'rounded-md ring-1 ring-[var(--accent-amber)]'
                        : undefined
                    }
                  >
                    <UnitAvatar unit={u} size="xs" />
                  </div>
                );
              })
            ) : comp.imageUrl ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <ImageIcon className="h-3.5 w-3.5 text-indigo-500" />
                <span>含高清一图流 · 点击展开查看</span>
              </span>
            ) : (
              <span className="truncate text-[11px] text-[var(--text-secondary)]">
                点击展开查看攻略说明
              </span>
            )}
          </button>
          {comp.jccCode && (
            <button
              type="button"
              onClick={() => handleCopyCode(comp)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--accent-solid)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
              title="复制金铲铲阵容码"
            >
              <Copy className="h-3 w-3" />
              复制码
            </button>
          )}
        </div>
      )}

      {/* Expanded Detail Body */}
      {isExpanded && (
        <div className="border-t border-[var(--border-hairline)] px-3.5 pb-3.5 pt-3 space-y-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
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

          {isAdminAuthed && onQuickTierChange && comp.source === 'jcc' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/5 px-2.5 py-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold">
                <Star className="h-3 w-3" />
                版主定级
                {comp.tierOverridden && comp.originalTier && (
                  <span className="font-normal text-[var(--text-muted)]">（原 {comp.originalTier}）</span>
                )}
              </span>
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
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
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
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]"
                  >
                    恢复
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
                    className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-0.5 text-[10px] font-semibold transition disabled:opacity-50 ${
                      comp.curated
                        ? 'bg-indigo-600 text-white'
                        : 'border border-indigo-500/35 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    <Star className={`h-3 w-3 ${comp.curated ? 'fill-current' : ''}`} />
                    {comp.curated ? '已推荐' : '版主推荐'}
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
                    className="inline-flex items-center gap-0.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400 disabled:opacity-50"
                  >
                    <EyeOff className="h-3 w-3" />
                    下架
                  </button>
                )}
              </div>
            </div>
          )}

          {renderCompDetailSections(model, comp, false)}

          <button
            type="button"
            onClick={() => setExpandedMobileCompId(null)}
            className="flex w-full items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <ChevronUp className="h-3.5 w-3.5" />
            收起详情
          </button>
        </div>
      )}
    </article>
  );
};
