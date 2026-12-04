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
      <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#131a2a] p-3.5">
        <div>
          <h2 className="text-base font-bold text-[#f3d186]">
            S19 全解锁卡速查（{unlocked.length} / {metaList.length}）
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            点亮后自动同步到「史密奇求解器」，方便单局内随时勾选已解锁牌。
          </p>
        </div>
        <button
          type="button"
          onClick={onResetUnlocked}
          disabled={unlocked.length === 0}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 disabled:opacity-40 active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索解锁英雄、条件关键词（如：霞、利息、锁子甲）"
          className="w-full rounded-xl border border-slate-700/80 bg-[#0d1322] py-2.5 pl-9 pr-9 text-slate-100 placeholder:text-slate-500 focus:border-[#c8a45c] focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400"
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
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                statusFilter === k
                  ? 'bg-[#c8a45c] text-slate-950'
                  : 'border border-slate-800 bg-slate-900 text-slate-300'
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
                ? 'border border-sky-500/60 bg-sky-500/20 text-sky-200'
                : 'border border-slate-800 bg-slate-900/70 text-slate-400'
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
                    ? 'border border-sky-500/60 bg-sky-500/20 text-sky-200'
                    : 'border border-slate-800 bg-slate-900/70 text-slate-400'
                }`}
              >
                {label}
              </button>
            )
          )}
        </div>
      </div>

      {/* Cards */}
      <div className="space-y-2.5">
        {filtered.map((info) => {
          const isUnlocked = unlockedSet.has(info.unit.name);
          const isExpanded = expandedName === info.unit.name;
          const candidates = isExpanded
            ? getCandidateUnitsForUnlock(info, data.units, ensembleUnits)
            : [];

          return (
            <div
              key={info.unit.id}
              className={`rounded-2xl border transition ${
                isUnlocked
                  ? 'border-emerald-500/40 bg-emerald-950/15'
                  : 'border-slate-800 bg-[#131a2a]'
              }`}
            >
              <div className="flex items-start gap-3 p-3">
                <div className="relative shrink-0">
                  <UnitAvatar unit={info.unit} size="lg" />
                  <span
                    className={`absolute -bottom-1 -right-1 rounded px-1 text-[9px] font-bold ${costBadgeClass(
                      info.unit.cost
                    )}`}
                  >
                    {info.unit.cost}费
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-100">{info.unit.name}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                      {UNLOCK_CATEGORY_LABELS[info.category]}
                    </span>
                    {info.minLevel && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        需{info.minLevel}级
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {info.unit.traits.join(' · ')}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                    {info.unit.unlockDesc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleUnlocked(info.unit.name)}
                  className={`flex shrink-0 flex-col items-center gap-0.5 rounded-xl border px-2.5 py-2 text-[10px] font-semibold transition active:scale-95 ${
                    isUnlocked
                      ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  {isUnlocked ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-500" />
                  )}
                  <span>{isUnlocked ? '已解锁' : '标记'}</span>
                </button>
              </div>

              {/* Expand footer */}
              <div className="flex items-center justify-between border-t border-slate-800/70 px-3 py-2">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedName(isExpanded ? null : info.unit.name)
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300"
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
                    className="inline-flex items-center gap-1 rounded-lg bg-[#c8a45c] px-2.5 py-1 text-[11px] font-bold text-slate-950"
                  >
                    <Sparkles className="h-3 w-3" />
                    去求解器
                  </button>
                )}
              </div>

              {isExpanded && (
                <div className="border-t border-slate-800/70 bg-slate-950/40 p-3 space-y-2.5">
                  <div className="rounded-xl border border-sky-500/20 bg-sky-500/10 p-2.5 text-xs text-sky-200">
                    <span className="font-semibold">操作提示：</span>
                    {info.tip}
                  </div>

                  {candidates.length > 0 && (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-400">
                          相关关联弈子（共 {candidates.length} 张）
                        </span>
                        <button
                          type="button"
                          onClick={() => handleBringToSandbox(info, candidates)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200"
                        >
                          <FlaskConical className="h-3 w-3" />
                          带入试算器
                        </button>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-8">
                        {candidates.map((cu) => (
                          <div
                            key={cu.id}
                            className="flex flex-col items-center rounded-lg border border-slate-800 bg-slate-900/70 p-1"
                          >
                            <UnitAvatar unit={cu} size="xs" />
                            <span className="mt-1 w-full truncate text-center text-[10px] text-slate-200">
                              {cu.name}
                            </span>
                            <span className="text-[9px] text-slate-400">{cu.cost}费</span>
                          </div>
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
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-10 text-center text-xs text-slate-500">
            没有符合条件的解锁弈子
          </div>
        )}
      </div>
    </div>
  );
};
