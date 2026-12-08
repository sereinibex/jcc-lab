import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  RefreshCw,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import type { JccNotice, JccNoticesData, NoticeKind, S19Data } from '../../types/s19';

interface NoticesSheetProps {
  open: boolean;
  onClose: () => void;
  noticesData: JccNoticesData;
  data: S19Data;
  refreshing: boolean;
  initialNoticeId?: string | null;
  highlightEntities?: string[];
  onRefresh: () => void;
  onInspectUnit: (name: string) => void;
  onInspectTrait: (name: string) => void;
}

type NoticeFilter = 'all' | 'hotfix' | 'patch';

function kindBadgeInfo(kind: NoticeKind): { label: string; cls: string } {
  switch (kind) {
    case 'hotfix':
      return {
        label: '热修',
        cls: 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] border border-[var(--accent-rose)]/30',
      };
    case 'patch':
      return {
        label: '版本',
        cls: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--accent-blue)]/30',
      };
    case 'maintenance':
      return {
        label: '维护',
        cls: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border border-[var(--accent-amber)]/30',
      };
    default:
      return {
        label: '公告',
        cls: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]',
      };
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface EntityRef {
  kind: 'unit' | 'trait';
  canonical: string;
}

export const NoticesSheet: React.FC<NoticesSheetProps> = ({
  open,
  onClose,
  noticesData,
  data,
  refreshing,
  initialNoticeId,
  highlightEntities = [],
  onRefresh,
  onInspectUnit,
  onInspectTrait,
}) => {
  const [filter, setFilter] = useState<NoticeFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(
    () => noticesData.notices[0]?.id ?? null
  );

  // Build entity lookup for interactive S19 hero/trait highlights inside notice text
  const entityMatcher = useMemo(() => {
    const map = new Map<string, EntityRef>();
    const quotedOnlyTokens = new Set<string>();

    for (const u of data.units) {
      if (u.name.length === 1) {
        quotedOnlyTokens.add(u.name);
        map.set(u.name, { kind: 'unit', canonical: u.name });
      } else {
        map.set(u.name, { kind: 'unit', canonical: u.name });
      }
    }
    map.set('阿卡丽', { kind: 'unit', canonical: '阿卡丽 (K/DA)' });
    map.set('努努', { kind: 'unit', canonical: '努努和威朗普' });
    map.set('烈娜塔', { kind: 'unit', canonical: '烈娜塔·戈拉斯克' });

    for (const t of data.traits) {
      if (t.name.length <= 2 && t.name !== 'R&B') {
        quotedOnlyTokens.add(t.name);
      }
      if (!map.has(t.name)) {
        map.set(t.name, { kind: 'trait', canonical: t.name });
      }
    }

    const keys = Array.from(map.keys()).sort((a, b) => b.length - a.length);
    const fullRegex =
      keys.length > 0 ? new RegExp(`(${keys.map(escapeRegExp).join('|')})`, 'g') : null;

    return { map, quotedOnlyTokens, fullRegex };
  }, [data.units, data.traits]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return noticesData.notices.filter((n) => {
      if (filter === 'hotfix' && n.kind !== 'hotfix') return false;
      if (filter === 'patch' && n.kind !== 'patch' && n.kind !== 'maintenance') return false;
      if (!q) return true;
      if (n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q)) return true;
      return n.sections.some(
        (sec) =>
          (sec.heading && sec.heading.toLowerCase().includes(q)) ||
          sec.lines.some((line) => line.toLowerCase().includes(q))
      );
    });
  }, [noticesData.notices, filter, search]);

  useEffect(() => {
    if (!open) return;
    if (initialNoticeId && noticesData.notices.some((n) => n.id === initialNoticeId)) {
      setFilter('all');
      setSearch('');
      setExpandedId(initialNoticeId);
    } else if (!expandedId || !noticesData.notices.some((n) => n.id === expandedId)) {
      setExpandedId(noticesData.notices[0]?.id ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialNoticeId]);

  useEffect(() => {
    if (!open) return;
    if (expandedId !== null && !filtered.some((n) => n.id === expandedId)) {
      setExpandedId(filtered[0]?.id ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered]);

  const highlightSet = useMemo(() => new Set(highlightEntities), [highlightEntities]);

  if (!open) return null;

  const renderInteractiveLine = (line: string) => {
    const { map, quotedOnlyTokens, fullRegex } = entityMatcher;
    if (!fullRegex) return line;

    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    fullRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    let partKey = 0;

    while ((m = fullRegex.exec(line)) !== null) {
      const token = m[0];
      const idx = m.index;
      const ref = map.get(token);
      if (!ref) continue;

      // Require quotes around short/ambiguous 1-2 char tokens to avoid prose false-positives
      if (quotedOnlyTokens.has(token)) {
        const prevChar = idx > 0 ? line[idx - 1] : '';
        const nextChar = idx + token.length < line.length ? line[idx + token.length] : '';
        const isQuoted =
          (prevChar === '“' && nextChar === '”') ||
          (prevChar === '"' && nextChar === '"') ||
          (prevChar === '【' && nextChar === '】') ||
          line.trim() === token;
        if (!isQuoted) continue;
      }

      if (idx > lastIndex) {
        nodes.push(line.slice(lastIndex, idx));
      }
      nodes.push(
        <button
          key={`ent-${partKey++}`}
          type="button"
          onClick={() =>
            ref.kind === 'unit'
              ? onInspectUnit(ref.canonical)
              : onInspectTrait(ref.canonical)
          }
          className={`mx-0.5 inline rounded px-1 py-0.5 text-[11px] font-semibold transition hover:opacity-80 ${
            ref.kind === 'unit'
              ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
              : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
          }`}
          title={`点击查看${ref.kind === 'unit' ? '弈子' : '羁绊'}详情`}
        >
          {token}
        </button>
      );
      lastIndex = idx + token.length;
    }

    if (lastIndex < line.length) {
      nodes.push(line.slice(lastIndex));
    }

    return nodes.length > 0 ? nodes : line;
  };

  const renderNoticeCard = (notice: JccNotice) => {
    const isExpanded = expandedId === notice.id;
    const badge = kindBadgeInfo(notice.kind);

    return (
      <article
        key={notice.id}
        className={`rounded-2xl border bg-[var(--bg-surface)] transition overflow-hidden ${
          isExpanded ? 'border-[var(--accent-blue)]' : 'border-[var(--border-hairline)]'
        }`}
      >
        <button
          type="button"
          onClick={() => setExpandedId((cur) => (cur === notice.id ? null : notice.id))}
          aria-expanded={isExpanded}
          className="flex w-full items-start justify-between gap-2.5 px-3.5 py-3 text-left hover:bg-[var(--bg-subtle)]"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}
              >
                {notice.kind === 'hotfix' && <Wrench className="h-2.5 w-2.5" />}
                {badge.label}
              </span>
              {notice.versionTag && (
                <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                  {notice.versionTag}
                </span>
              )}
              <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                {notice.date}
              </span>
            </div>
            <h4 className="text-xs sm:text-sm font-bold leading-snug text-[var(--text-primary)]">
              {notice.shortTitle}
            </h4>
            {!isExpanded && notice.summary && (
              <p className="line-clamp-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {notice.summary}
              </p>
            )}
          </div>
          {isExpanded ? (
            <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          )}
        </button>

        {isExpanded && (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-3 space-y-2.5">
            {notice.sections.map((sec, idx) => (
              <div
                key={`${notice.id}-sec-${idx}`}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-1.5"
              >
                {sec.heading && (
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {sec.heading}
                  </div>
                )}
                <div className="space-y-1">
                  {sec.lines.map((line, li) => {
                    const isChangeLine = line.includes('⇒') || line.includes('→');
                    const isHighlighted =
                      highlightSet.size > 0 &&
                      Array.from(highlightSet).some((tok) => line.includes(tok));
                    return (
                      <p
                        key={`${notice.id}-line-${idx}-${li}`}
                        className={`text-xs leading-relaxed ${
                          isHighlighted
                            ? 'rounded-lg border-l-2 border-[var(--accent-rose)] bg-[var(--accent-rose-soft)]/55 px-2 py-1 font-medium text-[var(--text-primary)]'
                            : isChangeLine
                              ? 'rounded-lg bg-[var(--bg-subtle)] px-2 py-1 font-medium text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {renderInteractiveLine(line)}
                      </p>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between pt-0.5 text-[11px] text-[var(--text-muted)]">
              <span className="tabular-nums">发布时间：{notice.publishedAt}</span>
              <a
                href={notice.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--accent-blue)] hover:underline"
              >
                官网原文
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 rounded-t-2xl">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                更新与热修公告
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                金铲铲官网同步 · 共 {noticesData.notices.length} 条（可点蓝/橙标签查详情）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
              title="同步最新公告"
              aria-label="同步最新公告"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] active:scale-95"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="shrink-0 space-y-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜英雄、羁绊、符文或关键词（如：巴德 / R&B / 真实伤害）"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)]"
                aria-label="清除"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `全部 (${noticesData.notices.length})`],
                ['hotfix', '问题修复 / 热修'],
                ['patch', '版本平衡 / 维护'],
              ] as [NoticeFilter, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                  filter === k
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Notice List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5 safe-bottom">
          {filtered.map((n) => renderNoticeCard(n))}
          {filtered.length === 0 && (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-12 text-center text-xs text-[var(--text-muted)]">
              没有匹配到相关更新公告
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
