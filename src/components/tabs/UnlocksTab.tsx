import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  FlaskConical,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { S19Data, S19Unit } from '../../types/s19';
import {
  getCandidateUnitsForUnlock,
  getUnlockMetaList,
  UNLOCK_CATEGORY_LABELS,
  type UnlockCategory,
  type UnlockHelperInfo,
} from '../../engine/unlockEvaluator';
import type { SandboxEntry } from '../../store/useAppStore';
import { costBadgeClass, matchesUnitSearch, UnitAvatar } from '../ui/Common';

interface UnlocksTabProps {
  data: S19Data;
  unlocked: string[];
  ensembleUnits: string[] | null;
  onToggleUnlocked: (name: string) => void;
  onResetUnlocked: () => void;
  onJumpToSmeech: () => void;
  onJumpToSandbox: (entries: SandboxEntry[]) => void;
  onInspectUnit?: (name: string) => void;
}

type StatusFilter = 'all' | 'locked' | 'unlocked';

export const UnlocksTab: React.FC<UnlocksTabProps> = ({
  data,
  unlocked,
  ensembleUnits,
  onToggleUnlocked,
  onResetUnlocked,
  onJumpToSmeech,
  onJumpToSandbox,
  onInspectUnit,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | UnlockCategory>('all');
  const [expandedName, setExpandedName] = useState<string | null>(null);

  const metaList = useMemo(() => getUnlockMetaList(data), [data]);
  const unlockedSet = useMemo(() => new Set(unlocked), [unlocked]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return metaList.filter((item) => {
      const isUnlocked = unlockedSet.has(item.unit.name);
      if (statusFilter === 'unlocked' && !isUnlocked) return false;
      if (statusFilter === 'locked' && isUnlocked) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        matchesUnitSearch(item.unit, q) ||
        item.unit.unlockDesc.toLowerCase().includes(q) ||
        item.tip.toLowerCase().includes(q)
      );
    });
  }, [metaList, unlockedSet, statusFilter, categoryFilter, search]);

  const handleBringToSandbox = (info: UnlockHelperInfo, candidates: S19Unit[]) => {
    const pickCount =
      info.unit.name === '伊芙琳'
        ? 3
        : info.unit.name === '凯尔' || info.unit.name === '拉露恩'
          ? 4
          : info.unit.name === '扎克' || info.unit.name === '纳什男爵'
            ? 5
            : Math.min(4, candidates.length);
    const chosen = candidates.slice(0, pickCount).map((u) => ({
      name: u.name,
      star: info.unit.name === '厄斐琉斯' ? 2 : 1,
    }));
    onJumpToSandbox(chosen);
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Progress Header */}
      <div className="flex items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)]">
        <div>
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            S19 解锁卡速查（{unlocked.length} / {metaList.length}）
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            点亮后同步到史密奇求解器
          </p>
        </div>
        <button
          type="button"
          onClick={onResetUnlocked}
          disabled={unlocked.length === 0}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] disabled:opacity-40 active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索解锁英雄、条件关键词"
          className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pl-9 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)]"
            aria-label="清除搜索"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="space-y-2">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ['all', '全部状态'],
              ['locked', '未解锁'],
              ['unlocked', '已解锁'],
            ] as [StatusFilter, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setStatusFilter(k)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                statusFilter === k
                  ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
              categoryFilter === 'all'
                ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            全部分类
          </button>
          {(Object.entries(UNLOCK_CATEGORY_LABELS) as [UnlockCategory, string][]).map(
            ([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                  categoryFilter === cat
                    ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            )
          )}
        </div>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
        {filtered.map((info) => {
          const isUnlocked = unlockedSet.has(info.unit.name);
          const isExpanded = expandedName === info.unit.name;
          const candidates = isExpanded
            ? getCandidateUnitsForUnlock(info, data.units, ensembleUnits)
            : [];

          return (
            <div
              key={info.unit.id}
              className={`rounded-2xl border shadow-[var(--shadow-card)] transition ${
                isUnlocked
                  ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
              }`}
            >
              <div className="flex items-start gap-3 p-3">
                <button
                  type="button"
                  onClick={() => onInspectUnit?.(info.unit.name)}
                  className="relative shrink-0 transition hover:scale-105"
                  title="查看单卡技能与推荐装备"
                >
                  <UnitAvatar unit={info.unit} size="lg" />
                  <span
                    className={`absolute -bottom-1 -right-1 rounded px-1 text-[9px] font-bold ${costBadgeClass(
                      info.unit.cost
                    )}`}
                  >
                    {info.unit.cost}费
                  </span>
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectUnit?.(info.unit.name)}
                      className="text-sm font-bold text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
                    >
                      {info.unit.name}
                    </button>
                    <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                      {UNLOCK_CATEGORY_LABELS[info.category]}
                    </span>
                    {info.minLevel && (
                      <span className="rounded bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-amber)]">
                        需{info.minLevel}级
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {info.unit.traits.join(' · ')}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]">
                    {info.unit.unlockDesc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleUnlocked(info.unit.name)}
                  className={`flex shrink-0 flex-col items-center gap-0.5 rounded-xl border px-2.5 py-2 text-[10px] font-semibold transition active:scale-95 ${
                    isUnlocked
                      ? 'border-[var(--accent-emerald)] bg-[var(--bg-surface)] text-[var(--accent-emerald)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isUnlocked ? (
                    <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)]" />
                  ) : (
                    <Circle className="h-4 w-4 text-[var(--text-muted)]" />
                  )}
                  <span>{isUnlocked ? '已解锁' : '标记'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border-hairline)] px-3 py-2">
                <button
                  type="button"
                  onClick={() => setExpandedName(isExpanded ? null : info.unit.name)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-blue)]"
                >
                  {isExpanded ? (
                    <>
                      收起解锁助手 <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      查看推荐凑卡与攻略 <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>

                {info.unit.name === '史密奇' && (
                  <button
                    type="button"
                    onClick={onJumpToSmeech}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-solid)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-solid-fg)]"
                  >
                    <Sparkles className="h-3 w-3" />
                    去求解器
                  </button>
                )}
              </div>

              {isExpanded && (
                <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5 rounded-b-2xl">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-xs text-[var(--text-primary)]">
                    <span className="font-semibold text-[var(--accent-blue)]">操作提示：</span>
                    {info.tip}
                  </div>

                  {candidates.length > 0 && (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          关联弈子（{candidates.length} 张）
                        </span>
                        <button
                          type="button"
                          onClick={() => handleBringToSandbox(info, candidates)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
                        >
                          <FlaskConical className="h-3 w-3" />
                          带入试算器
                        </button>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-8">
                        {candidates.map((cu) => (
                          <button
                            key={cu.id}
                            type="button"
                            onClick={() => onInspectUnit?.(cu.name)}
                            className="flex flex-col items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 hover:border-[var(--accent-blue)]"
                          >
                            <UnitAvatar unit={cu} size="xs" />
                            <span className="mt-1 w-full truncate text-center text-[10px] text-[var(--text-primary)]">
                              {cu.name}
                            </span>
                            <span className="text-[9px] text-[var(--text-muted)]">{cu.cost}费</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-10 text-center text-xs text-[var(--text-muted)]">
            没有符合条件的解锁弈子
          </div>
        )}
      </div>
    </div>
  );
};
