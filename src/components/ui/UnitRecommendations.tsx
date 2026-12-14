import { Sparkles, Swords } from 'lucide-react';
import type {
  S19Equip,
  S19MetaData,
  S19Unit,
  UnitEquipRec
} from '../../types/s19';
import { EquipIcon, equipCategoryLabel, equipFitTierClass, formatEquipDelta } from './EquipBadges';

export function UnitRecommendations({ unit, metaData, equipsById, onOpenEquip }: {
  unit: S19Unit;
  metaData: S19MetaData;
  equipsById: Map<number, S19Equip>;
  onOpenEquip: (equipId: number) => void;
}) {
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
    <>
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
    </>
  );
}
