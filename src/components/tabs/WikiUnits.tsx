import { Lock } from 'lucide-react';
import type {
  S19Equip,
  UnitEquipRec
} from '../../types/s19';
import { costBadgeClass, UnitAvatar } from '../ui/Common';
import { EquipIcon, RatedEquipBadge } from '../ui/DetailModals';
import { COST_OPTIONS, UnitEquipView } from './WikiTypes';
import { type WikiModel } from './useWiki';

export function WikiUnits({ model }: { model: WikiModel }) {
  const {
    data, equipsById, filteredUnits, metaData, onInspectEquip, onInspectTrait, onInspectUnit,
    setUnitCost, setUnitEquipView, setUnitTrait, unitCost, unitEquipView, unitEquipViewCounts,
    unitEquipsMap, unitTrait,
  } = model;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {COST_OPTIONS.map((c) => (
            <button
              key={String(c)}
              type="button"
              onClick={() => setUnitCost(c)}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                unitCost === c
                  ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {c === 'all' ? '全部费用' : `${c}费`}
            </button>
          ))}
        </div>

        <select
          value={unitTrait}
          onChange={(e) => setUnitTrait(e.target.value)}
          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
        >
          <option value="all">全部羁绊</option>
          {data.traits.map((t) => (
            <option key={t.id} value={t.name}>
              {t.name} ({t.type})
            </option>
          ))}
        </select>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'all', label: '全部出装' },
              { id: 'aoen', label: `奥恩神器 (${unitEquipViewCounts.aoen})` },
              { id: 'guangming', label: `光明装备 (${unitEquipViewCounts.guangming})` },
              { id: 'emblem', label: `转职纹章 (${unitEquipViewCounts.emblem})` },
            ] as { id: UnitEquipView; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setUnitEquipView(opt.id)}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                unitEquipView === opt.id
                  ? 'bg-[var(--accent-blue)] text-white shadow-xs'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {filteredUnits.map((u) => {
          const strength = metaData.unitStrength[u.name];
          const profile = unitEquipsMap[u.name];
          const fallbackList = (u.recEquips || [])
            .map((id) => equipsById.get(id))
            .filter((x): x is S19Equip => Boolean(x));
          const commonItems = (profile?.common || [])
            .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
            .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
          const artifactItems = (profile?.artifacts || [])
            .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
            .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
          const radiantItems = (profile?.radiants || [])
            .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
            .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
          const emblemItems = (profile?.emblems || [])
            .map((rec) => ({ rec, eq: equipsById.get(rec.equipId) }))
            .filter((x): x is { rec: UnitEquipRec; eq: S19Equip } => Boolean(x.eq));
          const requiredOnly = commonItems.filter((x) => x.rec.required);

          return (
            <article
              key={u.id}
              onClick={() => onInspectUnit(u.name)}
              className="cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] transition hover:border-[var(--border-strong)] space-y-2.5"
            >
              <div className="flex items-start gap-2.5">
                <div className="relative">
                  <UnitAvatar unit={u} size="md" />
                  <span
                    className={`absolute -bottom-1 -right-1 rounded px-1 text-[9px] font-bold ${costBadgeClass(
                      u.cost
                    )}`}
                  >
                    {u.cost}费
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {u.name}
                      </h3>
                      {u.needUnlock && (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />
                      )}
                    </div>
                    {strength && (
                      <span className="shrink-0 rounded-md bg-[var(--accent-blue-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-blue)]">
                        {strength.tier} · {strength.score}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {u.role || '弈子'}
                    {u.stats ? ` · 法力 ${u.stats.startMana}/${u.stats.maxMana}` : ''}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {u.traits.map((tr) => (
                      <button
                        key={tr}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectTrait(tr);
                        }}
                        className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                      >
                        {tr}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                <b className="text-[var(--text-primary)]">{u.abilityName}：</b>
                {(u.abilityDesc || '').replace(/&nbsp;/gi, ' ')}
              </p>

              {/* Multi-category Big-Data Equipment Recommendations */}
              <div className="space-y-2 border-t border-[var(--border-hairline)] pt-2">
                {unitEquipView === 'all' ? (
                  <>
                    {commonItems.length > 0 ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                          常规出装
                        </span>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {commonItems.slice(0, 5).map(({ rec, eq }) => (
                            <RatedEquipBadge
                              key={eq.id}
                              equip={eq}
                              rec={rec}
                              size="sm"
                              onClick={() => onInspectEquip(eq.id)}
                            />
                          ))}
                        </div>
                      </div>
                    ) : fallbackList.length > 0 ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                          推荐神装
                        </span>
                        <div className="flex items-center gap-1.5">
                          {fallbackList.map((eq) => (
                            <EquipIcon
                              key={eq.id}
                              equip={eq}
                              size="sm"
                              onClick={() => onInspectEquip(eq.id)}
                            />
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {artifactItems.length > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="shrink-0 text-[11px] font-medium text-[var(--accent-amber)]">
                          奥恩神器
                        </span>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {artifactItems.slice(0, 4).map(({ rec, eq }) => (
                            <RatedEquipBadge
                              key={eq.id}
                              equip={eq}
                              rec={rec}
                              size="sm"
                              onClick={() => onInspectEquip(eq.id)}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {radiantItems.length > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="shrink-0 text-[11px] font-medium text-[var(--accent-purple)]">
                          光明装备
                        </span>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {radiantItems.slice(0, 4).map(({ rec, eq }) => (
                            <RatedEquipBadge
                              key={eq.id}
                              equip={eq}
                              rec={rec}
                              size="sm"
                              onClick={() => onInspectEquip(eq.id)}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`shrink-0 text-[11px] font-semibold ${
                          unitEquipView === 'aoen'
                            ? 'text-[var(--accent-amber)]'
                            : unitEquipView === 'guangming'
                              ? 'text-[var(--accent-purple)]'
                              : 'text-[var(--accent-blue)]'
                        }`}
                      >
                        {unitEquipView === 'aoen'
                          ? '奥恩神器'
                          : unitEquipView === 'guangming'
                            ? '光明装备'
                            : '转职纹章'}
                      </span>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {(unitEquipView === 'aoen'
                          ? artifactItems
                          : unitEquipView === 'guangming'
                            ? radiantItems
                            : emblemItems
                        ).map(({ rec, eq }) => (
                          <RatedEquipBadge
                            key={eq.id}
                            equip={eq}
                            rec={rec}
                            size="md"
                            onClick={() => onInspectEquip(eq.id)}
                          />
                        ))}
                      </div>
                    </div>
                    {requiredOnly.length > 0 && (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                          常规必备
                        </span>
                        <div className="flex items-center gap-1.5">
                          {requiredOnly.map(({ rec, eq }) => (
                            <RatedEquipBadge
                              key={eq.id}
                              equip={eq}
                              rec={rec}
                              size="sm"
                              onClick={() => onInspectEquip(eq.id)}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
