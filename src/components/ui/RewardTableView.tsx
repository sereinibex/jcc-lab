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

export interface RewardDisplayParts {
  star?: number;
  label: string;
  qtyText?: string;
}

const COUNTABLE_NON_CARD_RE =
  /^(散件|成装|光明武器|神器|冠冕类装备|随机纹章|相同散件|.*复制器|.*锻造器|.*拆卸器|.*重铸器|杰作升级)$/;

export function isCardReward(rw: S19RewardItem): boolean {
  return Boolean(rw.heroName) || /^\d+费卡/.test(rw.title) || rw.title === '同名弈子';
}

export function parseRewardCount(count?: string | number): number | null {
  if (count == null) return null;
  const trimmed = String(count).trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function formatRewardDisplay(
  rw: S19RewardItem,
  unitName?: string
): RewardDisplayParts {
  if (isCardReward(rw) || unitName) {
    const star = rw.star ?? 1;
    const qty = parseRewardCount(rw.count) ?? 1;
    const label = unitName || rw.title;
    return {
      star,
      label,
      qtyText: `×${qty}张`,
    };
  }

  if (rw.count != null) {
    const cStr = String(rw.count).trim();
    if (cStr && !rw.title.startsWith(cStr)) {
      return {
        label: rw.title,
        qtyText: `×${cStr}`,
      };
    }
    return { label: rw.title };
  }

  if (rw.equipId != null || COUNTABLE_NON_CARD_RE.test(rw.title)) {
    return {
      label: rw.title,
      qtyText: '×1',
    };
  }

  return { label: rw.title };
}

function renderRewardContent(display: RewardDisplayParts) {
  return (
    <>
      {display.star != null && (
        <span
          className={`tabular-nums ${
            display.star >= 2
              ? 'font-bold text-amber-600 dark:text-amber-400'
              : 'text-[var(--text-muted)]'
          }`}
        >
          {display.star}★
        </span>
      )}
      <span>{display.label}</span>
      {display.qtyText && (
        <span className="tabular-nums font-semibold text-[var(--text-secondary)]">
          {display.qtyText}
        </span>
      )}
    </>
  );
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
                {opt.desc && (
                  <span className="shrink-0 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[var(--text-primary)]">
                    点数 {opt.desc}
                  </span>
                )}
                {opt.percent && (
                  <span className="shrink-0 rounded bg-[var(--accent-blue-soft)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[var(--accent-blue)]">
                    {opt.percent}
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                  {opt.rewards.map((rw, rIdx) => {
                    const eq = rw.equipId != null ? equipsById.get(rw.equipId) : undefined;
                    const unit = rw.heroName ? unitsByName.get(rw.heroName) : undefined;
                    const display = formatRewardDisplay(rw, unit?.name);

                    if (eq) {
                      return (
                        <button
                          key={rIdx}
                          type="button"
                          onClick={() => onOpenEquip?.(eq.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                        >
                          <EquipIcon equip={eq} size="xs" />
                          {renderRewardContent(display)}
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
                          {renderRewardContent(display)}
                        </button>
                      );
                    }

                    return (
                      <span
                        key={rIdx}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-primary)]"
                      >
                        {renderRewardContent(display)}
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
