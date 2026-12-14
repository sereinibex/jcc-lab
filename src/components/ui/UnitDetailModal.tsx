import { Gift, Lock, Shield, Sparkles, Zap } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type {
  S19Data,
  S19Equip,
  S19MetaData,
  S19Trait,
  S19Unit
} from '../../types/s19';
import { BottomSheet, TraitIcon, UnitAvatar } from './Common';
import { RewardTableView } from './RewardTableView';
import { EquipIcon } from './EquipBadges';
import { UnitRecommendations } from './UnitRecommendations';
interface UnitDetailModalProps {
  unit: S19Unit | null;
  data: S19Data;
  metaData: S19MetaData;
  onClose: () => void;
  onOpenTrait: (traitName: string) => void;
  onOpenEquip: (equipId: number) => void;
}

export const UnitDetailModal: React.FC<UnitDetailModalProps> = ({
  unit,
  data,
  metaData,
  onClose,
  onOpenTrait,
  onOpenEquip,
}) => {
  const equipsById = useMemo(() => {
    const m = new Map<number, S19Equip>();
    for (const eq of data.equips || []) m.set(eq.id, eq);
    return m;
  }, [data.equips]);

  const traitsByName = useMemo(() => {
    const m = new Map<string, S19Trait>();
    for (const tr of data.traits) m.set(tr.name, tr);
    return m;
  }, [data.traits]);

  const roleInfo = useMemo(() => {
    if (!unit?.roleKey && !unit?.role) return null;
    return (
      (data.reference?.roles || []).find(
        (r) => (unit.roleKey && r.key === unit.roleKey) || (unit.role && r.name === unit.role)
      ) || null
    );
  }, [data.reference?.roles, unit]);

  const [rewardExpanded, setRewardExpanded] = useState(false);

  const matchingComps = useMemo(() => {
    if (!unit) return [];
    return metaData.comps.filter((c) => c.units.some((u) => u.name === unit.name)).slice(0, 5);
  }, [metaData.comps, unit]);

  const matchingRewardTables = useMemo(() => {
    if (!unit || !data.rewardTables?.length) return [];
    return data.rewardTables.filter(
      (rt) =>
        rt.heroName === unit.name ||
        (rt.traitName && unit.traits.includes(rt.traitName))
    );
  }, [data.rewardTables, unit]);

  if (!unit) return null;
  const strength = metaData.unitStrength[unit.name];
  return (
    <BottomSheet
      open={Boolean(unit)}
      onClose={onClose}
      title={`${unit.name}${unit.title ? ` · ${unit.title}` : ''}`}
      subtitle={`${unit.cost}费${unit.role ? ` · ${unit.role}` : ''}${unit.slots > 1 ? ` · 占${unit.slots}人口` : ''}`}
    >
      <div className="space-y-3.5 text-xs">
        {/* Header Summary */}
        <div className="flex items-start gap-3">
          <UnitAvatar unit={unit} size="lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {unit.traits.map((trName) => {
                const tr = traitsByName.get(trName);
                return (
                  <button
                    key={trName}
                    type="button"
                    onClick={() => onOpenTrait(trName)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                  >
                    {tr && <TraitIcon trait={tr} className="h-3.5 w-3.5" />}
                    <span>{trName}</span>
                  </button>
                );
              })}
              {strength && (
                <span className="rounded-lg bg-[var(--accent-blue-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-blue)]">
                  战力 {strength.tier} · {strength.score}
                </span>
              )}
            </div>

            {unit.needUnlock && unit.unlockDesc && (
              <div className="flex items-start gap-1.5 rounded-xl border border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] px-2.5 py-2 text-[11px] text-[var(--text-primary)]">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />
                <div>
                  <span className="font-semibold text-[var(--accent-amber)]">解锁条件：</span>
                  {unit.unlockDesc}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Role Mechanic */}
        {roleInfo && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5">
            <div className="font-semibold text-[var(--text-primary)]">定位机制 · {roleInfo.name}</div>
            <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {roleInfo.desc}
            </p>
          </div>
        )}

        {/* Base Stats */}
        {unit.stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 text-center tabular-nums">
            <div className="min-w-0">
              <div className="text-[10px] text-[var(--text-muted)]">生命值</div>
              <div className="font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {unit.stats.hp || '-'}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-[var(--text-muted)]">攻击力</div>
              <div className="font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {unit.stats.ad || '-'}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-[var(--text-muted)]">攻速 / 射程</div>
              <div className="font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {unit.stats.as || '-'} / {unit.stats.range}格
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-[var(--text-muted)]">护甲 / 魔抗</div>
              <div className="font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {unit.stats.armor} / {unit.stats.mr}
              </div>
            </div>
          </div>
        )}

        {/* Ability */}
        {unit.abilityName && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Zap className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
                <span>技能：{unit.abilityName}</span>
              </div>
              {unit.stats && (
                <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
                  法力 {unit.stats.startMana}/{unit.stats.maxMana}
                </span>
              )}
            </div>
            <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
              {(unit.abilityDesc || '').replace(/&nbsp;/gi, ' ')}
            </p>
          </div>
        )}

        {/* Hero Augment Special Skills */}
        {unit.specialSkills && unit.specialSkills.length > 0 && (
          <div className="rounded-xl border border-[var(--accent-purple)] bg-[var(--accent-purple-soft)] p-3 space-y-1.5">
            {unit.specialSkills.map((sk) => (
              <div key={sk.skillName}>
                <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-purple)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>专属强化技能：{sk.skillName}{sk.role ? ` (${sk.role})` : ''}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-[var(--text-primary)]">
                  {sk.skillDetail}
                </p>
              </div>
            ))}
          </div>
        )}

        <UnitRecommendations unit={unit} metaData={metaData} equipsById={equipsById} onOpenEquip={onOpenEquip} />
        {/* Meta Comps using this Unit */}
        {matchingComps.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Shield className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
              <span>常用阵容（{matchingComps.length}）</span>
            </div>
            <div className="space-y-1">
              {matchingComps.map((c) => {
                const entry = c.units.find((u) => u.name === unit.name);
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="rounded bg-[var(--accent-solid)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-solid-fg)]">
                        {c.tier}
                      </span>
                      <span className="truncate font-medium text-[var(--text-primary)]">{c.name}</span>
                      {entry?.isCarry && (
                        <span className="rounded bg-[var(--accent-amber-soft)] px-1 text-[10px] font-semibold text-[var(--accent-amber)]">
                          核心
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {entry?.equipIds?.map((eid) => {
                        const eq = equipsById.get(eid);
                        return eq ? (
                          <EquipIcon
                            key={eid}
                            equip={eq}
                            size="xs"
                            onClick={() => onOpenEquip(eq.id)}
                          />
                        ) : null;
                      })}
                      {c.avgRank != null && (
                        <span className="ml-1 text-[10px] tabular-nums text-[var(--text-muted)]">
                          均名 {c.avgRank.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Linked Trait Reward Table */}
        {matchingRewardTables.length > 0 && (
          <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
            <button
              type="button"
              onClick={() => setRewardExpanded((v) => !v)}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Gift className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                <span>
                  羁绊每层奖励表（{matchingRewardTables.map((t) => t.name).join(' / ')}）
                </span>
              </span>
              <span className="text-[11px] font-medium text-[var(--accent-blue)]">
                {rewardExpanded ? '收起' : `查看 (${matchingRewardTables[0].tiers.length} 档)`}
              </span>
            </button>
            {rewardExpanded &&
              matchingRewardTables.map((rt) => (
                <RewardTableView
                  key={rt.id}
                  table={rt}
                  data={data}
                  compact
                  onOpenEquip={onOpenEquip}
                />
              ))}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
