import React, { useMemo } from 'react';
import type {
  EquipFitTier,
  S19Data,
  S19Equip,
  S19MetaData,
  S19Unit,
  UnitEquipRec
} from '../../types/s19';
import { BottomSheet, UnitAvatar } from './Common';
import { EquipIcon, equipCategoryLabel, equipFitTierClass, formatEquipDelta } from './EquipBadges';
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
