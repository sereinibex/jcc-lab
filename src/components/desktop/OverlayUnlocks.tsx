import {
  CheckCircle2,
  Circle,
  Search,
  X
} from 'lucide-react';
import { UnitAvatar } from '../ui/Common';
import { OverlayUnlockFilter } from './OverlayTypes';
import { type OverlayModel } from './useOverlay';

export function OverlayUnlocks({ model }: { model: OverlayModel }) {
  const {
    filteredUnlocks, isTwoColWiki, onInspectUnit, onToggleUnlocked, setUnlockFilter, setUnlockSearch,
    unlockFilter, unlockSearch, unlockedSet,
  } = model;
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 space-y-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={unlockSearch}
            onChange={(e) => setUnlockSearch(e.target.value)}
            placeholder="搜索解锁英雄或条件..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
          />
          {unlockSearch && (
            <button
              type="button"
              onClick={() => setUnlockSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {(
            [
              ['locked', '未解锁'],
              ['cost7', '7费'],
              ['all', '全部32张'],
            ] as [OverlayUnlockFilter, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setUnlockFilter(k)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                unlockFilter === k
                  ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
        <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {filteredUnlocks.map((item) => {
            const done = unlockedSet.has(item.unit.name);
            return (
              <div
                key={item.unit.id}
                className={`flex items-start gap-2 rounded-xl border p-2 ${
                  done
                    ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
                <button type="button" onClick={() => onInspectUnit(item.unit.name)}>
                  <UnitAvatar unit={item.unit} size="xs" />
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onInspectUnit(item.unit.name)}
                    className="text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
                  >
                    {item.unit.name} · {item.unit.cost}费
                  </button>
                  <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                    {item.unit.unlockDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleUnlocked(item.unit.name)}
                  className="shrink-0 p-1 text-[var(--text-muted)]"
                >
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)]" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
