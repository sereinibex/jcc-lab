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
      subtitle="选中后组内 6 人 + 娑娜将额外获得「合奏(3)」羁绊并参与计算。"
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="输入弈子名/外号筛选"
            className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              onClose();
            }}
            className="shrink-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)]"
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
                    ? 'border-[var(--accent-purple)] bg-[var(--accent-purple-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--accent-purple)]">{lu.label}</span>
                  {isSelected && (
                    <span className="rounded-full bg-[var(--accent-purple)] px-2 py-0.5 text-[10px] font-bold text-white">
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
                          <div className="h-9 w-9 rounded-lg bg-[var(--bg-hover)]" />
                        )}
                        <span className="w-full truncate text-center text-[10px] text-[var(--text-secondary)]">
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
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">没有匹配的合奏组合</div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
