import { Gift } from 'lucide-react';
import React, { useMemo } from 'react';
import type {
  S19Data,
  S19Trait,
  S19Unit
} from '../../types/s19';
import { BottomSheet, TraitIcon, UnitAvatar } from './Common';
import { RewardTableView } from './RewardTableView';
import { traitLevelTierLabel } from './EquipBadges';
interface TraitDetailModalProps {
  trait: S19Trait | null;
  data: S19Data;
  onClose: () => void;
  onOpenUnit: (unitName: string) => void;
  onOpenEquip?: (equipId: number) => void;
}

export const TraitDetailModal: React.FC<TraitDetailModalProps> = ({
  trait,
  data,
  onClose,
  onOpenUnit,
  onOpenEquip,
}) => {
  const unitsByName = useMemo(() => {
    const m = new Map<string, S19Unit>();
    for (const u of data.units) m.set(u.name, u);
    return m;
  }, [data.units]);

  if (!trait) return null;

  const emblem = data.emblems.find((e) => e.trait === trait.name);
  const rewardTable = (data.rewardTables || []).find((rt) => rt.traitName === trait.name);
  const memberUnits = (trait.unitNames || data.units.filter((u) => u.traits.includes(trait.name)).map((u) => u.name))
    .map((n) => unitsByName.get(n))
    .filter((x): x is S19Unit => Boolean(x));

  return (
    <BottomSheet
      open={Boolean(trait)}
      onClose={onClose}
      title={trait.name}
      subtitle={`${trait.type}${trait.breakpointsRaw ? ` · 档位 ${trait.breakpointsRaw}` : ''}${trait.isExcludedFromSmeech ? ' · 不计入史密奇' : ''}`}
    >
      <div className="space-y-3.5 text-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <TraitIcon trait={trait} className="h-7 w-7" />
          </div>
          <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
            {trait.introduce || trait.desc}
          </p>
        </div>

        {emblem && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
            <img src={emblem.icon} alt={trait.name} className="h-6 w-6 rounded" />
            <div className="text-[11px] text-[var(--text-primary)]">
              <b>{trait.name}纹章：</b>
              {emblem.category === 'spatula'
                ? `金铲铲 + ${emblem.recipePart}`
                : emblem.category === 'pan'
                  ? `金锅锅 + ${emblem.recipePart}`
                  : '不可合成（仅海克斯 / 纹章书 / 转职掉落）'}
            </div>
          </div>
        )}

        {trait.levels && trait.levels.length > 0 && (
          <div className="space-y-1.5">
            <div className="font-semibold text-[var(--text-primary)]">羁绊效果层级</div>
            <div className="space-y-1.5">
              {trait.levels.map((lv, idx) => {
                const badge = traitLevelTierLabel(lv.style);
                return (
                  <div
                    key={`${lv.level}-${idx}`}
                    className="flex items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5"
                  >
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold tabular-nums ${badge.cls}`}
                    >
                      {lv.level}
                    </span>
                    <p className="whitespace-pre-line text-[11px] leading-relaxed text-[var(--text-primary)]">
                      {lv.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {rewardTable && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Gift className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                <span>每层奖励表（{rewardTable.tiers.length} 档）</span>
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">{rewardTable.subtitle}</span>
            </div>
            <RewardTableView
              table={rewardTable}
              data={data}
              compact
              onOpenEquip={onOpenEquip}
              onOpenUnit={onOpenUnit}
            />
          </div>
        )}

        {memberUnits.length > 0 && (
          <div className="space-y-1.5">
            <div className="font-semibold text-[var(--text-primary)]">
              所属弈子（{memberUnits.length} 位，点击查单卡）
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
              {memberUnits.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onOpenUnit(u.name)}
                  className="flex flex-col items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5 hover:border-[var(--accent-blue)]"
                >
                  <UnitAvatar unit={u} size="sm" />
                  <span className="mt-1 w-full truncate text-center text-[11px] font-medium text-[var(--text-primary)]">
                    {u.name}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">{u.cost}费</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
