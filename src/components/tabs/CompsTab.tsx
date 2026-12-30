import {
  Bell,
  BookOpen,
  ChevronRight,
  Download,
  Megaphone,
  Star,
  X
} from 'lucide-react';
import React from 'react';
import { ShareCompCardModal } from '../ui/ShareCompCardModal';
import { CompsTabProps, tierBadgeStyle } from './CompsTypes';
import { renderCompDetail } from './renderCompDetail';
import { renderFilterToolbar } from './renderFilterToolbar';
import { renderMobileCompCard } from './renderMobileCompCard';
import { useComps } from './useComps';

export const CompsTab: React.FC<CompsTabProps> = (props) => {
  const model = useComps(props);
  const {
    activeComp, curatedLoading, data, filter, filtered, hasUnreadNotice, latestNotice, lightboxImage,
    onOpenNotices, onToast, search, setLightboxImage, setSelectedId, setShareComp, shareComp,
  } = model;
  const emptyListText =
    curatedLoading && filter === 'all' && !search.trim()
      ? '正在同步最新严选阵容…'
      : '没有符合条件的 S19 阵容';

  const hasOfficialBanner = Boolean(latestNotice && onOpenNotices);
  const hasCommunityBanner = Boolean(props.communityNotice && props.onOpenCommunityNotice);
  const latestDeepGuide = props.deepGuides?.[0] || null;
  const hasGuideBanner = Boolean(latestDeepGuide && props.onOpenDeepGuide);
  const bannerCount =
    Number(hasOfficialBanner) + Number(hasCommunityBanner) + Number(hasGuideBanner);

  // Desktop renders all active banners in a SINGLE horizontal row (saving vertical space!)
  const desktopPaneHeight =
    bannerCount > 0 ? 'lg:h-[calc(100vh-132px)]' : 'lg:h-[calc(100vh-84px)]';
  const desktopBannerCols =
    bannerCount >= 3
      ? 'lg:grid-cols-3'
      : bannerCount === 2
        ? 'lg:grid-cols-2'
        : 'lg:grid-cols-1';

  const communityDate = (() => {
    const raw = props.communityNotice?.updatedAt || props.communityNotice?.start || '';
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${mm}-${dd}`;
  })();

  return (
    <div className="pb-6 lg:pb-0 space-y-2.5 lg:space-y-3">
      {bannerCount > 0 && (
        <>
          {/* DESKTOP: Single-row 3-column balanced banner strip */}
          <div className={`hidden lg:grid ${desktopBannerCols} gap-2.5`}>
            {hasOfficialBanner && latestNotice && onOpenNotices && (
              <button
                type="button"
                onClick={onOpenNotices}
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-left shadow-[var(--shadow-card)] transition hover:border-[var(--accent-blue)] hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      latestNotice.kind === 'hotfix'
                        ? 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
                        : 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    }`}
                  >
                    {latestNotice.kind === 'hotfix' ? '热修' : '版本'}
                  </span>
                  <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                    {latestNotice.shortTitle}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0 text-[11px] text-[var(--text-muted)]">
                  <span className="tabular-nums hidden xl:inline">{latestNotice.date.slice(5)}</span>
                  <span className="inline-flex items-center gap-0.5 font-medium text-[var(--accent-blue)]">
                    <Bell className="h-3 w-3" />
                    公告
                    {hasUnreadNotice && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-rose)]" />
                    )}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            )}

            {hasCommunityBanner && props.communityNotice && props.onOpenCommunityNotice && (
              <button
                type="button"
                onClick={props.onOpenCommunityNotice}
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-left shadow-[var(--shadow-card)] transition hover:border-[var(--accent-purple)] hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="shrink-0 rounded-md bg-[var(--accent-purple-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-purple)]">
                    版主
                  </span>
                  <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                    {props.communityNotice.title}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0 text-[11px] text-[var(--text-muted)]">
                  {communityDate && <span className="tabular-nums hidden xl:inline">{communityDate}</span>}
                  <span className="inline-flex items-center gap-0.5 font-medium text-[var(--accent-purple)]">
                    <Megaphone className="h-3 w-3" />
                    详情
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            )}

            {hasGuideBanner && latestDeepGuide && props.onOpenDeepGuide && (
              <button
                type="button"
                onClick={() => props.onOpenDeepGuide?.(latestDeepGuide.id)}
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-left shadow-[var(--shadow-card)] transition hover:border-[var(--accent-emerald)] hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="shrink-0 rounded-md bg-[var(--accent-emerald-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-emerald)]">
                    攻略
                  </span>
                  <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                    {latestDeepGuide.shortTitle}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0 text-[11px] text-[var(--text-muted)]">
                  <span className="tabular-nums hidden xl:inline">{latestDeepGuide.date}</span>
                  <span className="inline-flex items-center gap-0.5 font-medium text-[var(--accent-emerald)]">
                    <BookOpen className="h-3 w-3" />
                    变阵图
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            )}
          </div>

          {/* MOBILE (< lg): Always max 2 compact rows — Top paired pills (Version + Mod) + Bottom featured Deep Guide */}
          <div className="lg:hidden space-y-1.5">
            {(hasOfficialBanner || hasCommunityBanner) && (
              <div
                className={`grid gap-1.5 ${
                  hasOfficialBanner && hasCommunityBanner ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {hasOfficialBanner && latestNotice && onOpenNotices && (
                  <button
                    type="button"
                    onClick={onOpenNotices}
                    className="flex min-w-0 items-center justify-between gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-left shadow-[var(--shadow-card)] active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          latestNotice.kind === 'hotfix'
                            ? 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
                            : 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                        }`}
                      >
                        {latestNotice.kind === 'hotfix' ? '热修' : '版本'}
                      </span>
                      <span className="truncate text-[11.5px] font-medium text-[var(--text-primary)]">
                        {latestNotice.versionTag ? `${latestNotice.versionTag} 更新` : latestNotice.shortTitle}
                      </span>
                    </div>
                    <span className="flex shrink-0 items-center gap-0.5 text-[var(--accent-blue)]">
                      {hasUnreadNotice && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-rose)]" />
                      )}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                )}

                {hasCommunityBanner && props.communityNotice && props.onOpenCommunityNotice && (
                  <button
                    type="button"
                    onClick={props.onOpenCommunityNotice}
                    className="flex min-w-0 items-center justify-between gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-left shadow-[var(--shadow-card)] active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="shrink-0 rounded-md bg-[var(--accent-purple-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-purple)]">
                        版主
                      </span>
                      <span className="truncate text-[11.5px] font-medium text-[var(--text-primary)]">
                        {props.communityNotice.title}
                      </span>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent-purple)]" />
                  </button>
                )}
              </div>
            )}

            {hasGuideBanner && latestDeepGuide && props.onOpenDeepGuide && (
              <button
                type="button"
                onClick={() => props.onOpenDeepGuide?.(latestDeepGuide.id)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--accent-emerald)]/30 bg-[var(--bg-surface)] px-3 py-2 text-left shadow-[var(--shadow-card)] active:scale-[0.99]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="shrink-0 rounded-md bg-[var(--accent-emerald-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-emerald)]">
                    深度攻略
                  </span>
                  <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                    {latestDeepGuide.shortTitle}
                  </span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-[var(--accent-emerald)]">
                  <BookOpen className="h-3 w-3" />
                  看变阵
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </button>
            )}
          </div>
        </>
      )}

      {/* DESKTOP MASTER-DETAIL WORKSPACE (lg+) */}
      <div
        className={`hidden lg:grid lg:grid-cols-[320px_1fr] xl:grid-cols-[360px_1fr] 2xl:grid-cols-[400px_1fr] lg:gap-4 ${desktopPaneHeight}`}
      >
        {/* Left Scrollable Master List */}
        <aside className="flex flex-col min-h-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
          <div className="shrink-0 pb-2.5 border-b border-[var(--border-hairline)]">
            {renderFilterToolbar(model, true)}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pt-2 space-y-1.5 pr-1">
            {filtered.map((c) => {
              const isSelected = activeComp?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    isSelected
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] ${tierBadgeStyle(
                          c.tier
                        )}`}
                      >
                        {c.source === 'custom' ? '藏' : c.tier}
                      </span>
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {c.name}
                      </span>
                    </div>
                    {c.curated ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                        <Star className="h-2.5 w-2.5" />
                        版主推荐
                      </span>
                    ) : c.avgRank != null ? (
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-[var(--text-primary)]">
                        均{c.avgRank.toFixed(2)}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                    <span className="truncate">
                      {c.playstyle || '推荐阵容'}
                      {c.hasSmeech ? ' · 史密奇' : ''}
                      {c.curated && c.imageUrl ? ' · 一图流' : ''}
                    </span>
                    {c.top4Rate != null ? (
                      <span className="shrink-0 tabular-nums text-[var(--accent-emerald)]">
                        前四 {(c.top4Rate * 100).toFixed(0)}%
                      </span>
                    ) : c.curated && c.updatedAt ? (
                      <span className="shrink-0 tabular-nums">
                        {c.updatedAt.slice(5, 10)}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}

            {filtered.length === 0 && (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                {emptyListText}
              </div>
            )}
          </div>
        </aside>

        {/* Right Scrollable Detail Inspector */}
        <section className="min-h-0 overflow-y-auto pr-1">
          {activeComp ? (
            renderCompDetail(model, activeComp, true)
          ) : (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-16 text-center text-xs text-[var(--text-muted)]">
              请在左侧选择一套阵容查看详情
            </div>
          )}
        </section>
      </div>

      {/* MOBILE / NARROW STACKED VIEW (< lg) */}
      <div className="lg:hidden space-y-3">
        {renderFilterToolbar(model, false)}
        <div className="space-y-2.5">
          {filtered.map((comp) => renderMobileCompCard(model, comp))}
          {filtered.length === 0 && (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-10 text-center text-xs text-[var(--text-muted)]">
              {emptyListText}
            </div>
          )}
        </div>
      </div>

      <ShareCompCardModal
        comp={shareComp}
        data={data}
        onClose={() => setShareComp(null)}
        onToast={onToast}
      />

      {/* Fullscreen Lightbox for Curated Infographic Image */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/90 p-3 sm:p-6 backdrop-blur-xs"
          onClick={() => setLightboxImage(null)}
        >
          <div className="flex items-center justify-between gap-2 pb-2 text-white">
            <span className="truncate text-sm font-semibold">{lightboxImage.title} · 独家一图流</span>
            <div className="flex items-center gap-2 shrink-0">
              {model.canShareCard && (
                <button
                  type="button"
                  disabled={model.savingImageUrl === lightboxImage.url}
                  onClick={(e) => {
                    e.stopPropagation();
                    void model.handleSaveInfographic(lightboxImage.url, lightboxImage.title);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {model.savingImageUrl === lightboxImage.url ? '保存中…' : '保存原图'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                aria-label="关闭大图"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div
            className="flex flex-1 min-h-0 items-center justify-center overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title}
              className="max-h-full max-w-full rounded-lg object-contain"
              onClick={() => setLightboxImage(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
