import React, { useMemo, useState } from 'react';
import type { S19EnsembleData, S19Unit } from '../../types/s19';
import { BottomSheet, UnitAvatar } from './Common';

interface EnsembleSheetProps {
  open: boolean;
  onClose: () => void;
  ensemble: S19EnsembleData;
  unitsByName: Record<string, S19Unit>;
  selectedUnits: string[] | null;
  onSelect: (units: string[] | null) => void;
}

export const EnsembleSheet: React.FC<EnsembleSheetProps> = ({
  open,
  onClose,
  ensemble,
  unitsByName,
  selectedUnits,
  onSelect,
}) => {
  const [search, setSearch] = useState('');

  const selectedKey = selectedUnits ? selectedUnits.slice().sort().join('|') : '';

  const filteredLineups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ensemble.lineups;
    return ensemble.lineups.filter((lu) => {
      if (lu.label.toLowerCase().includes(q)) return true;
      return lu.units.some((uName) => {
        const u = unitsByName[uName];
        if (uName.toLowerCase().includes(q)) return true;
        return Boolean(u && u.aliases.some((a) => a.toLowerCase().includes(q)));
      });
    });
  }, [ensemble.lineups, search, unitsByName]);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="选择本局合奏组合（40 选 1）"
      subtitle="每局从 40 组中随机抽取 1 组，选中后组内 6 人 + 娑娜将额外获得「合奏(3)」羁绊并参与计算。"
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="输入弈子名/外号筛选（如 凯南、赛娜）"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:border-[#c8a45c] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              onClose();
            }}
            className="shrink-0 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-medium text-slate-300"
          >
            不计入
          </button>
        </div>

        <div className="space-y-2">
          {filteredLineups.map((lu) => {
            const key = lu.units.slice().sort().join('|');
            const isSelected = key === selectedKey;
            return (
              <button
                key={lu.id}
                type="button"
                onClick={() => {
                  onSelect(lu.units);
                  onClose();
                }}
                className={`w-full rounded-xl border p-2.5 text-left transition active:scale-[0.99] ${
                  isSelected
                    ? 'border-fuchsia-500/80 bg-fuchsia-500/15'
                    : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-fuchsia-300">{lu.label}</span>
                  {isSelected && (
                    <span className="rounded-full bg-fuchsia-500/30 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200">
                      本局已选
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {lu.units.map((uName) => {
                    const u = unitsByName[uName];
                    return (
                      <div key={uName} className="flex flex-col items-center gap-1">
                        {u ? (
                          <UnitAvatar unit={u} size="sm" />
                        ) : (
                          <div className="h-9 w-9 rounded-lg bg-slate-800" />
                        )}
                        <span className="w-full truncate text-center text-[10px] text-slate-300">
                          {uName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </button>
            );
          })}
          {filteredLineups.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-500">没有匹配的合奏组合</div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
