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
      subtitle="点亮本局已解锁的牌后，求解器才会把它们纳入推荐池（与「全解锁速查」Tab 实时同步）。"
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
                    ? 'border-emerald-500/70 bg-emerald-500/15'
                    : 'border-slate-800 bg-slate-900/70 opacity-75'
                }`}
              >
                <UnitAvatar unit={u} size="xs" locked={!on} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-medium text-slate-100">{u.name}</div>
                  <div className="text-[10px] text-slate-400">{u.cost}费</div>
                </div>
                {on && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={onResetUnlocked}
            disabled={unlocked.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重置本局解锁
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#c8a45c] px-5 py-2 text-xs font-bold text-slate-950"
          >
            确定
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
