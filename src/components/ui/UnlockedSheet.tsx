import React from 'react';
import { Check, RotateCcw } from 'lucide-react';
import type { S19Unit } from '../../types/s19';
import { BottomSheet, UnitAvatar } from './Common';

interface UnlockedSheetProps {
  open: boolean;
  onClose: () => void;
  unlockableUnits: S19Unit[];
  unlocked: string[];
  onToggleUnlocked: (name: string) => void;
  onResetUnlocked: () => void;
}

export const UnlockedSheet: React.FC<UnlockedSheetProps> = ({
  open,
  onClose,
  unlockableUnits,
  unlocked,
  onToggleUnlocked,
  onResetUnlocked,
}) => {
  const unlockedSet = new Set(unlocked);
  const candidates = unlockableUnits.filter((u) => u.name !== '史密奇');

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`已解锁的弈子（${unlocked.length} / ${unlockableUnits.length}）`}
      subtitle="点亮本局已解锁的牌后，求解器才会把它们纳入推荐池。"
    >
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {candidates.map((u) => {
            const on = unlockedSet.has(u.name);
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => onToggleUnlocked(u.name)}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left transition active:scale-95 ${
                  on
                    ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] opacity-80'
                }`}
              >
                <UnitAvatar unit={u} size="xs" locked={!on} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-medium text-[var(--text-primary)]">{u.name}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{u.cost}费</div>
                </div>
                {on && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]" />}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
          <button
            type="button"
            onClick={onResetUnlocked}
            disabled={unlocked.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)] disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重置本局解锁
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[var(--accent-solid)] px-5 py-2 text-xs font-semibold text-[var(--accent-solid-fg)]"
          >
            确定
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
