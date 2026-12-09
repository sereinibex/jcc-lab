import React, { useState } from 'react';
import type { S19Trait, S19Unit } from '../../types/s19';

export function costRingClass(cost: number): string {
  switch (cost) {
    case 1:
      return 'cost-ring-1';
    case 2:
      return 'cost-ring-2';
    case 3:
      return 'cost-ring-3';
    case 4:
      return 'cost-ring-4';
    case 5:
      return 'cost-ring-5';
    case 7:
      return 'cost-ring-7';
    default:
      return 'cost-ring-1';
  }
}

export function costBadgeClass(cost: number): string {
  switch (cost) {
    case 1:
      return 'cost-badge-1';
    case 2:
      return 'cost-badge-2';
    case 3:
      return 'cost-badge-3';
    case 4:
      return 'cost-badge-4';
    case 5:
      return 'cost-badge-5';
    case 7:
      return 'cost-badge-7';
    default:
      return 'cost-badge-1';
  }
}

export const UnitAvatar: React.FC<{
  unit: { name: string; cost: number; icon: string };
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isEnsemble?: boolean;
  locked?: boolean;
  className?: string;
}> = ({ unit, size = 'md', isEnsemble = false, locked = false, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  const sizeClass =
    size === 'xs'
      ? 'w-7 h-7 rounded-md text-[10px]'
      : size === 'sm'
        ? 'w-9 h-9 rounded-lg text-xs'
        : size === 'lg'
          ? 'w-12 h-12 rounded-xl text-sm'
          : 'w-11 h-11 rounded-xl text-xs';

  return (
    <div
      className={`relative shrink-0 overflow-hidden border-2 bg-[var(--bg-subtle)] ${costRingClass(unit.cost)} ${sizeClass} ${className}`}
    >
      {!imgError && unit.icon ? (
        <img
          src={unit.icon}
          alt={unit.name}
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-bold text-[var(--text-secondary)]">
          {unit.name.slice(0, 2)}
        </div>
      )}
      {isEnsemble && (
        <span
          title="合奏成员"
          className="absolute bottom-0 right-0 flex h-3.5 w-3.5 items-center justify-center rounded-tl bg-[var(--accent-purple)] text-[8px] font-bold text-white shadow"
        >
          奏
        </span>
      )}
      {locked && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-[11px]">
          🔒
        </span>
      )}
    </div>
  );
};

export const TraitIcon: React.FC<{
  trait: Pick<S19Trait, 'name' | 'icon' | 'svgBody' | 'svgViewBox'> | { name: string; icon: string };
  className?: string;
}> = ({ trait, className = 'w-4 h-4' }) => {
  const [err, setErr] = useState(false);
  if (!err && trait.icon) {
    return (
      <img
        src={trait.icon}
        alt={trait.name}
        loading="lazy"
        onError={() => setErr(true)}
        className={`shrink-0 object-contain brightness-90 dark:brightness-100 ${className}`}
      />
    );
  }
  const svgTrait = trait as Pick<S19Trait, 'svgBody' | 'svgViewBox'>;
  if (svgTrait.svgBody && svgTrait.svgViewBox) {
    return (
      <svg
        viewBox={svgTrait.svgViewBox}
        className={`shrink-0 fill-current ${className}`}
        dangerouslySetInnerHTML={{ __html: svgTrait.svgBody }}
      />
    );
  }
  return <span className="inline-block w-2 h-2 rounded-full bg-current shrink-0" />;
};

export function matchesUnitSearch(unit: S19Unit, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (unit.name.toLowerCase().includes(q)) return true;
  if (unit.nameEn.toLowerCase().includes(q)) return true;
  if (unit.traits.some((t) => t.toLowerCase().includes(q))) return true;
  if (unit.aliases.some((a) => a.toLowerCase().includes(q))) return true;
  return false;
}

export const BottomSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'xl', children }) => {
  if (!open) return null;
  const widthClass =
    size === 'md'
      ? 'sm:max-w-xl'
      : size === 'lg'
        ? 'sm:w-[90vw] sm:max-w-2xl md:max-w-3xl'
        : 'sm:w-[92vw] sm:max-w-3xl lg:max-w-4xl';
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 flex max-h-[88vh] sm:max-h-[90vh] w-full ${widthClass} flex-col rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between border-b border-[var(--border-hairline)] px-4 sm:px-6 py-3.5 sm:py-4">
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] active:scale-95"
            aria-label="关闭"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto px-4 sm:px-6 py-3.5 sm:py-4 safe-bottom">{children}</div>
      </div>
    </div>
  );
};
