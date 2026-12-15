import React, { useMemo, useState } from 'react';
import { ExternalLink, Search, Sparkles, Trash2, X } from 'lucide-react';
import type { SandboxEntry, WorkshopRoleTag } from '../../engine/workshopStorage';
import type { S19Equip, S19Unit, UnitEquipProfile } from '../../types/s19';
import { UnitAvatar } from './Common';
import { EquipIcon } from './DetailModals';

interface WorkshopUnitInspectorProps {
  entry: SandboxEntry;
  unit: S19Unit;
  equips: S19Equip[];
  equipsById: Map<number, S19Equip>;
  unitEquipProfile?: UnitEquipProfile;
  onChangeStar: (star: number) => void;
  onChangeRole: (role?: WorkshopRoleTag) => void;
  onAddEquip: (equipId: number) => void;
  onRemoveEquipAt: (index: number) => void;
  onRemoveUnit: () => void;
  onClose: () => void;
  onInspectUnit?: (name: string) => void;
}

const EQUIP_CATS: Array<{ id: string; label: string }> = [
  { id: 'rec', label: '推荐出装' },
  { id: 'common', label: '成装' },
  { id: 'aoen', label: '神器' },
  { id: 'guangming', label: '光明' },
  { id: 'emblem', label: '纹章' },
  { id: 'part', label: '散件' },
];

const ROLE_OPTIONS: Array<{ id: WorkshopRoleTag; label: string; activeCls: string }> = [
  { id: 'mainCarry', label: '主C', activeCls: 'bg-amber-500 text-white border-amber-500' },
  { id: 'subCarry', label: '副C', activeCls: 'bg-amber-500/80 text-white border-amber-500/80' },
  { id: 'mainTank', label: '主坦', activeCls: 'bg-sky-600 text-white border-sky-600' },
];

export const WorkshopUnitInspector: React.FC<WorkshopUnitInspectorProps> = ({
  entry,
  unit,
  equips,
  equipsById,
  unitEquipProfile,
  onChangeStar,
  onChangeRole,
  onAddEquip,
  onRemoveEquipAt,
  onRemoveUnit,
  onClose,
  onInspectUnit,
}) => {
  const [cat, setCat] = useState<string>('rec');
  const [query, setQuery] = useState('');

  const recommendedEquips = useMemo(() => {
    const out: Array<{ eq: S19Equip; badge?: string }> = [];
    const seen = new Set<number>();
    const pushId = (id: number, badge?: string) => {
      if (seen.has(id)) return;
      const eq = equipsById.get(id);
      if (!eq) return;
      seen.add(id);
      out.push({ eq, badge });
    };

    if (unitEquipProfile) {
      for (const r of (unitEquipProfile.common || []).slice(0, 6)) {
        pushId(r.equipId, r.required ? '必备' : r.tier || undefined);
      }
      for (const r of (unitEquipProfile.artifacts || []).slice(0, 3)) {
        pushId(r.equipId, '神器');
      }
      for (const r of (unitEquipProfile.radiants || []).slice(0, 3)) {
        pushId(r.equipId, '光明');
      }
    }
    if (out.length === 0 && unit.recEquips?.length) {
      for (const id of unit.recEquips.slice(0, 8)) pushId(id, '推荐');
    }
    return out;
  }, [unitEquipProfile, unit.recEquips, equipsById]);

  const filteredEquips = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return equips
        .filter((e) => {
          const hay = [e.name, e.tftName, e.nickname, ...(e.aliases || [])]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        })
        .slice(0, 30);
    }
    if (cat === 'rec') return [];
    return equips.filter((e) => e.category === cat).slice(0, 40);
  }, [equips, cat, query]);

  const equippedIds = entry.equipIds || [];

  return (
    <div className="rounded-2xl border border-[var(--accent-blue)]/35 bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <UnitAvatar unit={unit} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                {unit.name}
              </span>
              <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                {unit.cost}费 · {unit.role || '弈子'}
              </span>
            </div>
            <div className="text-[10.5px] text-[var(--text-muted)] truncate">
              {unit.traits.join(' / ')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {onInspectUnit && (
            <button
              type="button"
              onClick={() => onInspectUnit(unit.name)}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              title="查看英雄图鉴与大数据出装"
            >
              <ExternalLink className="h-3 w-3" />
              详情
            </button>
          )}
          <button
            type="button"
            onClick={onRemoveUnit}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-500/25 bg-rose-500/8 px-2 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/15"
            title="从棋盘移除该弈子"
          >
            <Trash2 className="h-3 w-3" />
            移除
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            aria-label="关闭编辑"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Star & Core Role Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
        <div className="flex items-center gap-1">
          <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">星级</span>
          {[1, 2, 3].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onChangeStar(st)}
              className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                entry.star === st
                  ? st === 3
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {st}★
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">定位</span>
          {ROLE_OPTIONS.map((opt) => {
            const active = entry.roleTag === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeRole(active ? undefined : opt.id)}
                className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition ${
                  active
                    ? opt.activeCls
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Current Equipped Slots (up to 3) */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[var(--bg-subtle)]/75 px-2.5 py-2">
        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
          装备 ({equippedIds.length}/3)
        </span>
        {equippedIds.length === 0 ? (
          <span className="text-[11px] text-[var(--text-muted)]">点下方推荐装备或搜索一键装配</span>
        ) : (
          equippedIds.map((eid, idx) => {
            const eq = equipsById.get(eid);
            if (!eq) return null;
            return (
              <button
                key={`${eid}-${idx}`}
                type="button"
                onClick={() => onRemoveEquipAt(idx)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-blue)]/40 bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-rose-500/50"
                title="点击卸下"
              >
                <EquipIcon equip={eq} size="xs" />
                <span>{eq.name}</span>
                <X className="h-2.5 w-2.5 text-[var(--text-muted)]" />
              </button>
            );
          })
        )}
      </div>

      {/* Equip Picker Tabs + Search */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {EQUIP_CATS.map((c) => {
            const active = !query.trim() && cat === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setQuery('');
                  setCat(c.id);
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] font-semibold'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {c.id === 'rec' && <Sparkles className="h-3 w-3" />}
                {c.label}
              </button>
            );
          })}

          <div className="relative flex-1 min-w-[130px]">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜装备简称（羊刀/青龙刀/狂徒）"
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1 pl-6 pr-6 text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                aria-label="清空搜索"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Recommended Quick Strip OR Category/Search Grid */}
        {!query.trim() && cat === 'rec' ? (
          recommendedEquips.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {recommendedEquips.map(({ eq, badge }) => {
                const count = equippedIds.filter((id) => id === eq.id).length;
                return (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => onAddEquip(eq.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] transition ${
                      count > 0
                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] font-semibold text-[var(--accent-blue)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <EquipIcon equip={eq} size="xs" />
                    <span>{eq.name}</span>
                    {badge && (
                      <span className="rounded bg-[var(--bg-surface)] px-1 text-[9.5px] font-semibold text-[var(--text-muted)]">
                        {badge}
                      </span>
                    )}
                    {count > 0 && <span className="text-[10px] font-bold">×{count}</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-[11px] text-[var(--text-muted)] py-1">
              暂无该英雄大数据出装，请切换上方「成装 / 神器 / 光明」或直接搜索
            </div>
          )
        ) : (
          <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto pr-0.5">
            {filteredEquips.length === 0 ? (
              <span className="text-[11px] text-[var(--text-muted)] py-1">未找到匹配装备</span>
            ) : (
              filteredEquips.map((eq) => {
                const count = equippedIds.filter((id) => id === eq.id).length;
                return (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => onAddEquip(eq.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px] transition ${
                      count > 0
                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] font-semibold text-[var(--accent-blue)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <EquipIcon equip={eq} size="xs" />
                    <span>{eq.name}</span>
                    {count > 0 && <span className="text-[10px] font-bold">×{count}</span>}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
