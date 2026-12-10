import React, { useMemo, useState } from 'react';
import { Gift, Lock, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import type {
  EquipFitTier,
  S19Data,
  S19Equip,
  S19MetaData,
  S19Trait,
  S19Unit,
  UnitEquipRec,
} from '../../types/s19';
import { BottomSheet, TraitIcon, UnitAvatar } from './Common';
import { RewardTableView } from './RewardTableView';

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
  const equipProfile = metaData.unitEquips?.[unit.name];
  const fallbackRecEquips = (unit.recEquips || [])
    .map((id) => equipsById.get(id))
    .filter((x): x is S19Equip => Boolean(x));
  const commonRecs = (equipProfile?.common || [])
    .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
    .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
  const artifactRecs = (equipProfile?.artifacts || [])
    .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
    .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
  const radiantRecs = (equipProfile?.radiants || [])
    .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
    .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
  const emblemRecs = (equipProfile?.emblems || [])
    .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
    .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
  const comboList = (equipProfile?.combos || [])
    .map((c) => ({
      ...c,
      equips: c.equipIds.map((id) => equipsById.get(id)).filter((x): x is S19Equip => Boolean(x)),
    }))
    .filter((c) => c.equips.length === 3);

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

        {/* Recommended Items (Big-Data Categorized) */}
        {commonRecs.length > 0 ? (
          <div className="space-y-3">
            {/* Common / Required */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Swords className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
                  <span>常规出装推荐（核心 & 备选）</span>
                </div>
                <span className="text-[10px] text-[var(--text-muted)]">点击查合成</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {commonRecs.map(({ rec, eq }) => {
                  const parts = eq.formula
                    .map((pid) => equipsById.get(pid))
                    .filter((x): x is S19Equip => Boolean(x));
                  const deltaText = formatEquipDelta(rec.delta);
                  return (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => onOpenEquip(eq.id)}
                      className={`flex items-center gap-2 rounded-xl border p-2 text-left transition hover:border-[var(--accent-blue)] ${
                        rec.required || rec.isCore
                          ? 'border-[var(--accent-blue)]/45 bg-[var(--accent-blue-soft)]/30'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <EquipIcon equip={eq} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-semibold text-[var(--text-primary)]">
                            {eq.name}
                          </span>
                          {rec.required ? (
                            <span className="shrink-0 rounded bg-[var(--accent-solid)] px-1 py-0.5 text-[9px] font-bold leading-none text-[var(--accent-solid-fg)]">
                              必备
                            </span>
                          ) : rec.isCore ? (
                            <span className="shrink-0 rounded bg-[var(--accent-blue-soft)] px-1 py-0.5 text-[9px] font-bold leading-none text-[var(--accent-blue)]">
                              核心
                            </span>
                          ) : null}
                          {rec.tier && (
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold leading-none ${equipFitTierClass(
                                rec.tier
                              )}`}
                            >
                              {rec.tier}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                          <span className="truncate">
                            {parts.length ? parts.map((p) => p.name).join(' + ') : equipCategoryLabel(eq.category)}
                          </span>
                          {(deltaText || rec.playRate != null) && (
                            <span className="shrink-0 tabular-nums">
                              {rec.playRate != null && rec.playRate >= 1 ? `${rec.playRate.toFixed(0)}%` : ''}
                              {rec.playRate != null && rec.playRate >= 1 && deltaText ? ' · ' : ''}
                              {deltaText ? (
                                <span
                                  className={
                                    rec.delta != null && rec.delta < 0
                                      ? 'font-semibold text-[var(--accent-emerald)]'
                                      : ''
                                  }
                                >
                                  {deltaText}
                                </span>
                              ) : null}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ornn Artifacts */}
            {artifactRecs.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                  <span>奥恩神器推荐（{artifactRecs.length}）</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {artifactRecs.map(({ rec, eq }) => {
                    const deltaText = formatEquipDelta(rec.delta);
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => onOpenEquip(eq.id)}
                        className="flex items-center gap-2 rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)]/35 p-2 text-left transition hover:border-[var(--accent-amber)]"
                      >
                        <EquipIcon equip={eq} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-semibold text-[var(--text-primary)]">
                              {eq.name}
                            </span>
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold leading-none ${equipFitTierClass(
                                rec.tier
                              )}`}
                            >
                              {rec.tier}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[10px] tabular-nums text-[var(--text-muted)]">
                            {deltaText && (
                              <span className="font-semibold text-[var(--accent-emerald)]">
                                排名 {deltaText}
                              </span>
                            )}
                            {rec.avgRank != null && <span>均名 {rec.avgRank.toFixed(2)}</span>}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Radiant Items */}
            {radiantRecs.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
                  <span>光明装备推荐（{radiantRecs.length}）</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {radiantRecs.map(({ rec, eq }) => {
                    const deltaText = formatEquipDelta(rec.delta);
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => onOpenEquip(eq.id)}
                        className="flex items-center gap-2 rounded-xl border border-[var(--accent-purple)]/35 bg-[var(--accent-purple-soft)]/35 p-2 text-left transition hover:border-[var(--accent-purple)]"
                      >
                        <EquipIcon equip={eq} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-semibold text-[var(--text-primary)]">
                              {eq.name}
                            </span>
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold leading-none ${equipFitTierClass(
                                rec.tier
                              )}`}
                            >
                              {rec.tier}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[10px] tabular-nums text-[var(--text-muted)]">
                            {deltaText && (
                              <span className="font-semibold text-[var(--accent-emerald)]">
                                排名 {deltaText}
                              </span>
                            )}
                            {rec.avgRank != null && <span>均名 {rec.avgRank.toFixed(2)}</span>}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recommended Emblems */}
            {emblemRecs.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-semibold text-[var(--text-primary)]">适配转职纹章</div>
                <div className="flex flex-wrap gap-1.5">
                  {emblemRecs.map(({ rec, eq }) => {
                    const deltaText = formatEquipDelta(rec.delta);
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => onOpenEquip(eq.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 hover:border-[var(--accent-blue)]"
                      >
                        <EquipIcon equip={eq} size="xs" />
                        <span className="font-medium text-[var(--text-primary)]">{eq.name}</span>
                        <span
                          className={`rounded px-1 py-0.5 text-[9px] font-bold leading-none ${equipFitTierClass(
                            rec.tier
                          )}`}
                        >
                          {rec.tier}
                        </span>
                        {deltaText && (
                          <span className="text-[10px] font-semibold tabular-nums text-[var(--accent-emerald)]">
                            {deltaText}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Popular 3-item Combos */}
            {comboList.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-semibold text-[var(--text-primary)]">高分实战三件套</div>
                <div className="space-y-1">
                  {comboList.map((combo, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        {combo.equips.map((eq, i) => (
                          <EquipIcon
                            key={`${eq.id}-${i}`}
                            equip={eq}
                            size="sm"
                            onClick={() => onOpenEquip(eq.id)}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] tabular-nums text-[var(--text-muted)]">
                        {combo.avgRank != null && (
                          <span className="font-semibold text-[var(--text-primary)]">
                            均名 {combo.avgRank.toFixed(2)}
                          </span>
                        )}
                        {combo.top4Rate != null && (
                          <span>前四 {(combo.top4Rate * 100).toFixed(0)}%</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : fallbackRecEquips.length > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Swords className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
              <span>推荐三件套（点击查合成）</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {fallbackRecEquips.map((eq) => {
                const parts = eq.formula
                  .map((pid) => equipsById.get(pid))
                  .filter((x): x is S19Equip => Boolean(x));
                return (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => onOpenEquip(eq.id)}
                    className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 text-left hover:border-[var(--accent-blue)]"
                  >
                    <EquipIcon equip={eq} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-[var(--text-primary)]">
                        {eq.name}
                      </div>
                      <div className="truncate text-[10px] text-[var(--text-muted)]">
                        {parts.length ? parts.map((p) => p.name).join(' + ') : equipCategoryLabel(eq.category)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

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

interface EquipDetailModalProps {
  equip: S19Equip | null;
  data: S19Data;
  metaData?: S19MetaData;
  onClose: () => void;
  onOpenEquip: (equipId: number) => void;
  onOpenUnit: (unitName: string) => void;
}

const FIT_TIER_ORDER: Record<EquipFitTier, number> = { 'S+': 0, S: 1, A: 2, B: 3, C: 4 };

export const EquipDetailModal: React.FC<EquipDetailModalProps> = ({
  equip,
  data,
  metaData,
  onClose,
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

  const bestCarriers = useMemo(() => {
    if (!equip) return [];
    const ue = metaData?.unitEquips;
    const found: { unit: S19Unit; rec?: UnitEquipRec }[] = [];
    const seen = new Set<string>();
    if (ue) {
      for (const [uName, profile] of Object.entries(ue)) {
        const unit = unitsByName.get(uName);
        if (!unit) continue;
        const list =
          equip.category === 'aoen'
            ? profile.artifacts
            : equip.category === 'guangming'
              ? profile.radiants
              : equip.category === 'emblem'
                ? profile.emblems
                : profile.common;
        const hit = list?.find((r) => r.equipId === equip.id);
        if (hit) {
          seen.add(uName);
          found.push({ unit, rec: hit });
        }
      }
      found.sort((a, b) => {
        const ra = a.rec!;
        const rb = b.rec!;
        if (Boolean(rb.required) !== Boolean(ra.required)) return rb.required ? 1 : -1;
        const ta = ra.tier ? (FIT_TIER_ORDER[ra.tier] ?? 4) : ra.isCore ? 2.5 : 5;
        const tb = rb.tier ? (FIT_TIER_ORDER[rb.tier] ?? 4) : rb.isCore ? 2.5 : 5;
        if (ta !== tb) return ta - tb;
        if ((ra.delta ?? 9) !== (rb.delta ?? 9)) return (ra.delta ?? 9) - (rb.delta ?? 9);
        return (rb.sampleCount || 0) - (ra.sampleCount || 0);
      });
    }
    if (!found.length) {
      for (const u of data.units) {
        if (u.recEquips?.includes(equip.id) && !seen.has(u.name)) {
          found.push({ unit: u });
        }
      }
    }
    return found;
  }, [data.units, equip, metaData?.unitEquips, unitsByName]);

  const buildsInto = useMemo(() => {
    if (!equip || equip.category !== 'part') return [];
    return (data.equips || []).filter((e) => e.formula.includes(equip.id));
  }, [data.equips, equip]);

  if (!equip) return null;

  const recipeParts = equip.formula
    .map((pid) => equipsById.get(pid))
    .filter((x): x is S19Equip => Boolean(x));

  return (
    <BottomSheet
      open={Boolean(equip)}
      onClose={onClose}
      title={equip.name}
      subtitle={`${equipCategoryLabel(equip.category)}${
        equip.tftName && equip.tftName !== equip.name ? ` · 云顶名：${equip.tftName}` : ''
      }${equip.nickname ? ` · 俗称：${equip.nickname}` : ''}`}
    >
      <div className="space-y-3.5 text-xs">
        <div className="flex items-start gap-3">
          <EquipIcon equip={equip} size="lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            {equip.effectAttr && (
              <div className="inline-block rounded-lg bg-[var(--accent-blue-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-blue)]">
                {equip.effectAttr}
              </div>
            )}
            <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-primary)]">
              {equip.effect || '暂无补充说明'}
            </p>
          </div>
        </div>

        {recipeParts.length > 0 && (
          <div className="space-y-1.5">
            <div className="font-semibold text-[var(--text-primary)]">合成公式</div>
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5">
              {recipeParts.map((part, idx) => (
                <React.Fragment key={`${part.id}-${idx}`}>
                  {idx > 0 && <span className="font-bold text-[var(--text-muted)]">+</span>}
                  <button
                    type="button"
                    onClick={() => onOpenEquip(part.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 hover:border-[var(--accent-blue)]"
                  >
                    <EquipIcon equip={part} size="sm" />
                    <span className="font-medium">{part.name}</span>
                  </button>
                </React.Fragment>
              ))}
              <span className="font-bold text-[var(--text-muted)]">=</span>
              <span className="font-semibold text-[var(--text-primary)]">{equip.name}</span>
            </div>
          </div>
        )}

        {buildsInto.length > 0 && (
          <div className="space-y-1.5">
            <div className="font-semibold text-[var(--text-primary)]">
              可合成成装（{buildsInto.length}）
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {buildsInto.map((target) => {
                const otherIdx = target.formula.indexOf(equip.id);
                const otherId = target.formula[otherIdx === 0 ? 1 : 0];
                const otherPart = equipsById.get(otherId);
                return (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => onOpenEquip(target.id)}
                    className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 text-left hover:border-[var(--accent-blue)]"
                  >
                    <EquipIcon equip={target} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-[var(--text-primary)]">
                        {target.name}
                      </div>
                      {otherPart && (
                        <div className="truncate text-[10px] text-[var(--text-muted)]">
                          + {otherPart.name}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {bestCarriers.length > 0 && (
          <div className="space-y-1.5">
            <div className="font-semibold text-[var(--text-primary)]">
              {bestCarriers[0].rec ? '大数据最适配弈子' : '推荐佩戴英雄'}（{bestCarriers.length}）
            </div>
            <div className="flex flex-wrap gap-1.5">
              {bestCarriers.slice(0, 18).map(({ unit: u, rec }) => {
                const deltaText = rec ? formatEquipDelta(rec.delta) : null;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onOpenUnit(u.name)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 hover:border-[var(--accent-blue)]"
                  >
                    <UnitAvatar unit={u} size="xs" />
                    <span className="font-medium text-[var(--text-primary)]">{u.name}</span>
                    {rec?.required ? (
                      <span className="rounded bg-[var(--accent-solid)] px-1 py-0.5 text-[9px] font-bold leading-none text-[var(--accent-solid-fg)]">
                        必备
                      </span>
                    ) : rec?.isCore && !rec.tier ? (
                      <span className="rounded bg-[var(--accent-blue-soft)] px-1 py-0.5 text-[9px] font-bold leading-none text-[var(--accent-blue)]">
                        核心
                      </span>
                    ) : null}
                    {rec?.tier && (
                      <span
                        className={`rounded px-1 py-0.5 text-[9px] font-bold leading-none ${equipFitTierClass(
                          rec.tier
                        )}`}
                      >
                        {rec.tier}
                      </span>
                    )}
                    {deltaText && rec?.delta != null && rec.delta < 0 && (
                      <span className="text-[10px] font-semibold tabular-nums text-[var(--accent-emerald)]">
                        {deltaText}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
