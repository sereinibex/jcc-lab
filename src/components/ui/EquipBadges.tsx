import React, { useState } from 'react';
import type {
  EquipFitTier,
  S19Equip,
  UnitEquipRec
} from '../../types/s19';

export const EquipIcon: React.FC<{
  equip: Pick<S19Equip, 'id' | 'name' | 'icon'> | { id: number; name?: string; icon?: string };
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
}> = ({ equip, size = 'sm', className = '', onClick }) => {
  const [err, setErr] = useState(false);
  const src = equip.icon || `./assets/equips/${equip.id}.png`;
  const sizeClass =
    size === 'xs'
      ? 'h-4 w-4 rounded'
      : size === 'sm'
        ? 'h-6 w-6 rounded-md'
        : size === 'lg'
          ? 'h-11 w-11 rounded-xl'
          : 'h-8 w-8 rounded-lg';

  const content =
    !err && src ? (
      <img
        src={src}
        alt={equip.name || String(equip.id)}
        loading="lazy"
        onError={() => setErr(true)}
        className={`shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] object-cover ${sizeClass} ${className}`}
      />
    ) : (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[9px] font-semibold text-[var(--text-muted)] ${sizeClass} ${className}`}
      >
        {(equip.name || '?').slice(0, 1)}
      </span>
    );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        title={equip.name}
        className="inline-flex shrink-0 transition hover:scale-105 active:scale-95"
      >
        {content}
      </button>
    );
  }
  return content;
};

export function equipFitTierClass(tier?: EquipFitTier): string {
  switch (tier) {
    case 'S+':
      return 'bg-[var(--accent-rose)] text-white';
    case 'S':
      return 'bg-[var(--accent-amber)] text-white';
    case 'A':
      return 'bg-[var(--accent-blue)] text-white';
    case 'B':
      return 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-strong)]';
    default:
      return 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)]';
  }
}

export function formatEquipDelta(delta?: number | null): string | null {
  if (delta == null || !Number.isFinite(delta)) return null;
  if (delta === 0) return 'Δ0.00';
  return `${delta > 0 ? '+' : ''}${delta.toFixed(2)}`;
}

export const RatedEquipBadge: React.FC<{
  equip: S19Equip;
  rec: UnitEquipRec;
  size?: 'sm' | 'md';
  onClick?: () => void;
}> = ({ equip, rec, size = 'sm', onClick }) => {
  const showTier = rec.tier === 'S+' || rec.tier === 'S' || rec.tier === 'A';
  const deltaText = formatEquipDelta(rec.delta);
  const tooltipParts = [
    equip.name,
    rec.required ? '必备核心' : rec.isCore ? '核心出装' : null,
    rec.tier ? `${rec.tier}级` : null,
    deltaText ? `排名变化 ${deltaText}` : null,
    rec.avgRank != null ? `均名 ${rec.avgRank.toFixed(2)}` : null,
    rec.playRate != null && rec.playRate >= 1 ? `出场 ${rec.playRate.toFixed(1)}%` : null,
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      title={tooltipParts.join(' · ')}
      className="group relative inline-flex shrink-0 transition hover:scale-105 active:scale-95"
    >
      <EquipIcon
        equip={equip}
        size={size}
        className={
          rec.required
            ? 'ring-1.5 ring-[var(--accent-blue)] border-[var(--accent-blue)]'
            : rec.isCore
              ? 'border-[var(--accent-blue)]/65'
              : rec.category === 'aoen'
                ? 'border-[var(--accent-amber)]/60'
                : rec.category === 'guangming'
                  ? 'border-[var(--accent-purple)]/60'
                  : ''
        }
      />
      {showTier && rec.tier && (
        <span
          className={`pointer-events-none absolute -right-1 -top-1 rounded px-1 text-[8px] font-bold leading-[12px] shadow-xs ${equipFitTierClass(
            rec.tier
          )}`}
        >
          {rec.tier}
        </span>
      )}
      {rec.required && (
        <span className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[var(--accent-solid)] px-1 text-[8px] font-bold leading-[11px] text-[var(--accent-solid-fg)] shadow-xs">
          必备
        </span>
      )}
    </button>
  );
};

export function equipCategoryLabel(cat: S19Equip['category']): string {
  switch (cat) {
    case 'part':
      return '基础散件';
    case 'common':
      return '常规成装';
    case 'aoen':
      return '奥恩神器';
    case 'guangming':
      return '光明武器';
    case 'emblem':
      return '转职纹章';
    case 'consumable':
      return '消耗品';
    default:
      return '辅助 / 特殊';
  }
}

export function traitLevelTierLabel(style: number): { text: string; cls: string } {
  switch (style) {
    case 4:
      return { text: '棱彩', cls: 'bg-[var(--accent-purple-soft)] text-[var(--accent-purple)] border-[var(--accent-purple)]' };
    case 3:
      return { text: '黄金', cls: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber)]' };
    case 2:
      return { text: '白银', cls: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border-[var(--accent-blue)]' };
    default:
      return { text: '青铜', cls: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]' };
  }
}
