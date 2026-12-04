import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { S19Unit } from '../../types/s19';
import { costBadgeClass, matchesUnitSearch, UnitAvatar } from './Common';

const COST_FILTERS = ['all', 1, 2, 3, 4, 5, 7] as const;

interface UnitPickerProps {
  units: S19Unit[];
  selectedNames: Set<string>;
  unlockedNames: Set<string>;
  ensembleSet: Set<string>;
  excludeSelf?: boolean;
  onSelectUnit: (unit: S19Unit) => void;
}

export const UnitPicker: React.FC<UnitPickerProps> = ({
  units,
  selectedNames,
  unlockedNames,
  ensembleSet,
  excludeSelf = false,
  onSelectUnit,
}) => {
  const [search, setSearch] = useState('');
  const [costTab, setCostTab] = useState<(typeof COST_FILTERS)[number]>('all');

  const filtered = useMemo(() => {
    const q = search.trim();
    return units
      .filter((u) => {
        if (excludeSelf && u.name === '史密奇') return false;
        if (!q && costTab !== 'all' && u.cost !== costTab) return false;
        return matchesUnitSearch(u, q);
      })
      .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));
  }, [units, excludeSelf, search, costTab]);

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜弈子 / 羁绊 / 拼音（如：莎弥拉、K/DA、jiansheng）"
          className="w-full rounded-xl border border-slate-700/80 bg-[#0d1322] py-2.5 pl-9 pr-9 text-slate-100 placeholder:text-slate-500 focus:border-[#c8a45c] focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-200"
            aria-label="清除搜索"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {COST_FILTERS.map((c) => {
          const active = costTab === c && !search.trim();
          return (
            <button
              key={String(c)}
              type="button"
              onClick={() => {
                setCostTab(c);
                if (search) setSearch('');
              }}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-[#c8a45c] text-slate-950 shadow'
                  : 'border border-slate-800 bg-slate-900/80 text-slate-300'
              }`}
            >
              {c === 'all' ? '全部' : `${c}费`}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {filtered.map((u) => {
          const selected = selectedNames.has(u.name);
          const isLocked = u.needUnlock && !unlockedNames.has(u.name) && u.name !== '史密奇';
          const isEns = ensembleSet.has(u.name) || u.name === '娑娜';
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => onSelectUnit(u)}
              className={`relative flex flex-col items-center rounded-xl border p-1.5 transition active:scale-95 ${
                selected
                  ? 'border-[#c8a45c] bg-[#c8a45c]/15 ring-1 ring-[#c8a45c]/50'
                  : 'border-slate-800/90 bg-[#131a2a] hover:border-slate-700'
              }`}
            >
              <span
                className={`absolute left-1 top-1 z-10 rounded px-1 text-[9px] font-bold leading-tight ${costBadgeClass(
                  u.cost
                )}`}
              >
                {u.cost}
              </span>
              <UnitAvatar unit={u} size="md" isEnsemble={isEns} locked={isLocked && !selected} />
              <span className="mt-1 w-full truncate text-center text-[11px] font-medium text-slate-100">
                {u.name}
              </span>
              <span className="w-full truncate text-center text-[9px] text-slate-400">
                {u.traits.slice(0, 2).join('·')}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 py-8 text-center text-xs text-slate-500">
          未找到匹配的 S19 弈子
        </div>
      )}
    </div>
  );
};
