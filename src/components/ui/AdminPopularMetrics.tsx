import { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Copy, Eye, LayoutGrid } from 'lucide-react';
import { DEEP_GUIDES } from '../../data/deepGuides';
import type { Dashboard } from '../../engine/operations';

const SECTION_ORDER = [
  { id: 'comps', label: '上分阵容', color: 'bg-blue-500' },
  { id: 'smeech', label: '史密奇求解', color: 'bg-indigo-500' },
  { id: 'advisor', label: '智能对局助手', color: 'bg-purple-500' },
  { id: 'sandbox', label: '阵容工坊', color: 'bg-emerald-500' },
  { id: 'wiki', label: '资料图鉴', color: 'bg-amber-500' },
  { id: 'unlocks', label: '解锁速查', color: 'bg-cyan-500' },
] as const;

const OTHER_CATEGORY_LABELS: Record<string, string> = {
  分享: '生成分享图',
  公告已读: '阅读公告',
  更新下载: '热更下载',
  更新启用: '热更生效',
};

export function AdminPopularMetrics({
  metrics,
  liveCompNames = [],
}: {
  metrics: Dashboard['metrics'];
  liveCompNames?: string[];
}) {
  const [compSort, setCompSort] = useState<'views' | 'copies'>('views');
  const [compScope, setCompScope] = useState<'all' | 'live'>('all');
  const [showAllComps, setShowAllComps] = useState(false);
  const [showOthers, setShowOthers] = useState(false);

  const liveSet = useMemo(() => new Set(liveCompNames), [liveCompNames]);

  const { sections, totalPageVisits, guideRows, totalGuideViews, compRows, otherRows } = useMemo(() => {
    const pageMap = new Map<string, number>();
    const guideMap = new Map<string, { title: string; views: number; isLive: boolean }>();
    const compMap = new Map<string, { name: string; views: number; copies: number; isLive: boolean }>();
    const others: Array<{ category: string; item: string; total: number }> = [];

    // Seed all active deep guides so newly published guides appear immediately
    for (const g of DEEP_GUIDES) {
      const label = g.shortTitle || g.title;
      guideMap.set(label, { title: label, views: 0, isLive: true });
    }

    // Seed all currently live comps so newly published comps appear even at 0 hits
    for (const name of liveSet) {
      if (name) compMap.set(name, { name, views: 0, copies: 0, isLive: true });
    }

    for (const m of metrics || []) {
      const total = Number(m.total) || 0;
      if (m.category === '页面') {
        pageMap.set(m.item, (pageMap.get(m.item) || 0) + total);
      } else if (m.category === '攻略') {
        const cur = guideMap.get(m.item) || { title: m.item, views: 0, isLive: false };
        cur.views += total;
        guideMap.set(m.item, cur);
      } else if (m.category === '详情' || m.category === '复制') {
        const cur = compMap.get(m.item) || {
          name: m.item,
          views: 0,
          copies: 0,
          isLive: liveSet.has(m.item),
        };
        if (m.category === '详情') cur.views += total;
        else cur.copies += total;
        compMap.set(m.item, cur);
      } else {
        others.push({ category: m.category, item: m.item, total });
      }
    }

    const sectionList: Array<{ id: string; label: string; color: string; total: number }> = SECTION_ORDER.map((s) => ({
      id: s.id,
      label: s.label,
      color: s.color,
      total: pageMap.get(s.id) || 0,
    })).sort((a, b) => b.total - a.total);

    for (const [id, total] of pageMap.entries()) {
      if (!SECTION_ORDER.some((s) => s.id === id)) {
        sectionList.push({ id, label: id, color: 'bg-slate-500', total });
      }
    }

    const totalVisits = sectionList.reduce((sum, s) => sum + s.total, 0);
    const guides = Array.from(guideMap.values()).sort(
      (a, b) => Number(b.isLive) - Number(a.isLive) || b.views - a.views || a.title.localeCompare(b.title, 'zh-CN'),
    );
    const guideTotal = guides.reduce((sum, g) => sum + g.views, 0);
    const comps = Array.from(compMap.values());

    return {
      sections: sectionList,
      totalPageVisits: totalVisits,
      guideRows: guides,
      totalGuideViews: guideTotal,
      compRows: comps,
      otherRows: others.sort((a, b) => b.total - a.total),
    };
  }, [metrics, liveSet]);

  const liveCount = useMemo(() => compRows.filter((c) => c.isLive).length, [compRows]);

  const sortedComps = useMemo(() => {
    const base = compScope === 'live' ? compRows.filter((c) => c.isLive) : compRows;
    return [...base].sort((a, b) => {
      // Keep currently live comps pinned at the top
      if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
      return compSort === 'copies'
        ? b.copies - a.copies || b.views - a.views || a.name.localeCompare(b.name, 'zh-CN')
        : b.views - a.views || b.copies - a.copies || a.name.localeCompare(b.name, 'zh-CN');
    });
  }, [compRows, compScope, compSort]);

  const totalViews = useMemo(() => sortedComps.reduce((sum, c) => sum + c.views, 0), [sortedComps]);
  const totalCopies = useMemo(() => sortedComps.reduce((sum, c) => sum + c.copies, 0), [sortedComps]);

  const visibleComps = showAllComps ? sortedComps : sortedComps.slice(0, 12);

  return (
    <div className="space-y-3.5">
      {/* Section 1: Page visits grouped by tab/module */}
      <div className="work-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <LayoutGrid className="h-4 w-4 text-[var(--accent-blue)]" />
            <h3>近七天各板块访问统计</h3>
          </div>
          <small className="tabular-nums">合计 {totalPageVisits} 次访问</small>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {sections.map((sec) => {
            const pct = totalPageVisits > 0 ? Math.round((sec.total / totalPageVisits) * 100) : 0;
            return (
              <div
                key={sec.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {sec.label}
                  </span>
                  <span className="shrink-0 text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                    {pct}%
                  </span>
                </div>
                <div className="text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
                  {sec.total}
                  <span className="ml-1 text-[11px] font-normal text-[var(--text-muted)]">次</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    className={`h-full rounded-full transition-all ${sec.color}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 1.5: Deep Guides views */}
      {guideRows.length > 0 && (
        <div className="work-panel space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-[var(--accent-emerald)]" />
              <h3>深度攻略 · 近七天浏览量</h3>
            </div>
            <small className="tabular-nums">
              共 {guideRows.length} 篇攻略 · 累计浏览 {totalGuideViews} 次
            </small>
          </div>
          <div className="space-y-1.5">
            {guideRows.map((g) => {
              const pct = totalGuideViews > 0 ? Math.round((g.views / totalGuideViews) * 100) : 0;
              return (
                <div
                  key={g.title}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                        g.isLive
                          ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                      }`}
                    >
                      {g.isLive ? '在架' : '历史'}
                    </span>
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {g.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs tabular-nums">
                    <span className="inline-flex items-center gap-1 font-bold text-[var(--text-primary)]">
                      <Eye className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                      {g.views} 次
                    </span>
                    {totalGuideViews > 0 && (
                      <span className="w-9 text-right text-[11px] text-[var(--text-muted)]">
                        {pct}%
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Section 2: Comps views & code copies breakdown */}
      <div className="work-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h3>上分阵容 · 查看与复制阵容码（近七天）</h3>
            <small className="tabular-nums">
              共 {sortedComps.length} 套阵容有互动 · 累计查看 {totalViews} 次 · 复制阵容码 {totalCopies} 次
            </small>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {liveCount > 0 && (
              <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setCompScope('all')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    compScope === 'all'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  全部（在架置顶）
                </button>
                <button
                  type="button"
                  onClick={() => setCompScope('live')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    compScope === 'live'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  仅看在架 ({liveCount})
                </button>
              </div>
            )}
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setCompSort('views')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  compSort === 'views'
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                按查看排序
              </button>
              <button
                type="button"
                onClick={() => setCompSort('copies')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  compSort === 'copies'
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                按复制排序
              </button>
            </div>
          </div>
        </div>

        {sortedComps.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">近七天暂无阵容查看或复制记录</p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {visibleComps.map((row, idx) => {
              const copyRate = row.views > 0 ? Math.round((row.copies / row.views) * 100) : null;
              return (
                <div
                  key={row.name}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[10px] font-bold tabular-nums text-[var(--text-muted)]">
                      {idx + 1}
                    </span>
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {row.name}
                    </span>
                    {liveCount > 0 && (
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          row.isLive
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                        }`}
                      >
                        {row.isLive ? '在架' : '已下架'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums text-xs">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-purple-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-purple)]">
                      <Eye className="h-3 w-3" />
                      查看 {row.views}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-emerald)]">
                      <Copy className="h-3 w-3" />
                      复制码 {row.copies}
                    </span>
                    {copyRate != null && (
                      <span className="w-12 text-right text-[10px] text-[var(--text-muted)]" title="复制率 = 复制阵容码 / 查看阵容">
                        {copyRate}%
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {sortedComps.length > 12 && (
          <button
            type="button"
            onClick={() => setShowAllComps((v) => !v)}
            className="flex w-full items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            {showAllComps ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                收起列表
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                展开全部 {sortedComps.length} 套阵容
              </>
            )}
          </button>
        )}
      </div>

      {/* Collapsible secondary events (notices, share cards, OTA) */}
      {otherRows.length > 0 && (
        <div className="work-panel space-y-2">
          <button
            type="button"
            onClick={() => setShowOthers((v) => !v)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              其他互动记录（公告阅读 / 分享图 / 热更，共 {otherRows.length} 项）
            </span>
            {showOthers ? (
              <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
            )}
          </button>
          {showOthers && (
            <div className="divide-y divide-[var(--border-hairline)] pt-1">
              {otherRows.map((x) => (
                <div
                  key={`${x.category}:${x.item}`}
                  className="flex items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="shrink-0 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                      {OTHER_CATEGORY_LABELS[x.category] || x.category}
                    </span>
                    <span className="truncate text-[var(--text-primary)]">{x.item}</span>
                  </div>
                  <b className="shrink-0 tabular-nums text-[var(--text-primary)]">{x.total} 次</b>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
