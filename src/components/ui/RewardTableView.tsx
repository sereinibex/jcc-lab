import React, { useMemo } from 'react';
import type {
  S19Data,
  S19Equip,
  S19RewardItem,
  S19RewardTable,
  S19Unit,
} from '../../types/s19';
import { UnitAvatar } from './Common';
import { EquipIcon } from './DetailModals';

interface RewardTableViewProps {
  table: S19RewardTable;
  data: S19Data;
  compact?: boolean;
  onOpenEquip?: (id: number) => void;
  onOpenUnit?: (name: string) => void;
}

function formatRewardLabel(rw: S19RewardItem): string {
  if (rw.count == null) return rw.title;
  const cStr = String(rw.count).trim();
  if (!cStr || rw.title.startsWith(cStr)) {
    return rw.title;
  }
  return `${cStr}× ${rw.title}`;
}

export const RewardTableView: React.FC<RewardTableViewProps> = ({
  table,
  data,
  compact = false,
  onOpenEquip,
  onOpenUnit,
}) => {
  const equipsById = useMemo(() => {
    const m = new Map<number, S19Equip>();
    for (const eq of data.equips || []) m.set(eq.id, eq);
    return m;
  }, [data.equips]);

  const unitsByName = useMemo(() => {
    const m = new Map<string, S19Unit>();
    for (const u of data.units) m.set(u.name, u);
    return m;
  }, [data.units]);

  return (
    <div className="space-y-2">
      {table.tiers.map((tier, tIdx) => (
        <div
          key={`${table.id}-${tier.label}-${tIdx}`}
          className={`rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] ${
            compact ? 'p-2 space-y-1.5' : 'p-2.5 space-y-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-md bg-[var(--accent-solid)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-solid-fg)] tabular-nums">
              {tier.label}
            </span>
            {tier.options.length > 1 && (
              <span className="text-[10px] text-[var(--text-muted)]">
                {tier.options.length} 种随机档位
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            {tier.options.map((opt, oIdx) => (
              <div
                key={oIdx}
                className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5"
              >
                {opt.percent && (
                  <span className="shrink-0 rounded bg-[var(--accent-blue-soft)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[var(--accent-blue)]">
                    {opt.percent}
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                  {opt.rewards.map((rw, rIdx) => {
                    const eq = rw.equipId != null ? equipsById.get(rw.equipId) : undefined;
                    const unit = rw.heroName ? unitsByName.get(rw.heroName) : undefined;
                    const text = formatRewardLabel(rw);

                    if (eq) {
                      return (
                        <button
                          key={rIdx}
                          type="button"
                          onClick={() => onOpenEquip?.(eq.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                        >
                          <EquipIcon equip={eq} size="xs" />
                          <span>{text}</span>
                        </button>
                      );
                    }

                    if (unit) {
                      return (
                        <button
                          key={rIdx}
                          type="button"
                          onClick={() => onOpenUnit?.(unit.name)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                        >
                          <UnitAvatar unit={unit} size="xs" />
                          <span>
                            {rw.star ? `${rw.star}★ ` : ''}
                            {unit.name}
                          </span>
                        </button>
                      );
                    }

                    return (
                      <span
                        key={rIdx}
                        className="inline-flex items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-primary)]"
                      >
                        {text}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
