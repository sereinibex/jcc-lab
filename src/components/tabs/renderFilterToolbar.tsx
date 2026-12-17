import {
  Plus,
  RefreshCw,
  Search,
  X
} from 'lucide-react';
import { CompFilter } from './CompsTypes';
import { type CompsModel } from './useComps';

export const renderFilterToolbar = (model: CompsModel, compact = false) => {
  const {
    allComps, curatedComps, filter, infographicCount, isAdminAuthed, onOpenAdmin, onRefreshMeta,
    refreshing, search, searchInputRef, setFilter, setSearch,
  } = model;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={compact ? '搜阵容或弈子 (Ctrl+K)' : '搜阵容名或核心棋子'}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pl-9 pr-8 text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)]"
              aria-label="清除搜索"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onRefreshMeta}
          disabled={refreshing}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
          title="同步最新阵容"
          aria-label="同步最新阵容"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>

        {isAdminAuthed && onOpenAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-indigo-500/35 bg-indigo-500/12 px-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20"
            title="发布或管理版主推荐阵容"
          >
            <Plus className="h-3.5 w-3.5" />
            发布
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', `全部 (${allComps.length})`],
            ...(curatedComps.length > 0 || isAdminAuthed
              ? ([['curated', `版主推荐 (${curatedComps.length})`]] as [CompFilter, string][])
              : []),
            ...(infographicCount > 0
              ? ([['infographic', `独家一图流 (${infographicCount})`]] as [CompFilter, string][])
              : []),
            ['strong', 'S/A 强势'],
            ['smeech', '含史密奇'],
            ['fast8', '速升8/9'],
            ['reroll', '追三星'],
          ] as [CompFilter, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              filter === k
                ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] shadow-xs'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};
