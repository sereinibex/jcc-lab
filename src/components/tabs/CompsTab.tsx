import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  FlaskConical,
  Lock,
  Pin,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { MetaComp, S19Data, S19Equip, S19MetaData, S19Trait, S19Unit } from '../../types/s19';
import type { SandboxEntry } from '../../store/useAppStore';
import { buildSolverModel, decodeTeamCode, encodeTeamCode } from '../../engine/smeechSolver';
import { BottomSheet, matchesUnitSearch, TraitIcon, UnitAvatar } from '../ui/Common';
import { EquipIcon } from '../ui/DetailModals';

interface CompsTabProps {
  data: S19Data;
  metaData: S19MetaData;
  customComps: MetaComp[];
  refreshing: boolean;
  isDesktop?: boolean;
  onPinComp?: (compId: string) => void;
  onRefreshMeta: () => void;
  onAddCustomComp: (comp: MetaComp) => void;
  onRemoveCustomComp: (id: string) => void;
  onSendCompToPivot: (unitNames: string[]) => void;
  onSendCompToSandbox: (entries: SandboxEntry[]) => void;
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onInspectEquip?: (id: number) => void;
  onToast: (msg: string) => void;
}

type CompFilter = 'all' | 'strong' | 'smeech' | 'fast8' | 'reroll' | 'custom';

function tierBadgeStyle(tier: string): string {
  switch (tier.toUpperCase()) {
    case 'S':
      return 'bg-[var(--accent-rose)] text-white font-bold';
    case 'A':
      return 'bg-[var(--accent-amber)] text-white font-bold';
    case 'B':
      return 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold';
    default:
      return 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-semibold';
  }
}

export const CompsTab: React.FC<CompsTabProps> = ({
  data,
  metaData,
  customComps,
  refreshing,
  isDesktop = false,
  onPinComp,
  onRefreshMeta,
  onAddCustomComp,
  onRemoveCustomComp,
  onSendCompToPivot,
  onSendCompToSandbox,
  onInspectUnit,
  onInspectTrait,
  onInspectEquip,
  onToast,
}) => {
  const [filter, setFilter] = useState<CompFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedUnlockKey, setExpandedUnlockKey] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveCode, setSaveCode] = useState('');
  const [saveErr, setSaveErr] = useState('');

  const model = useMemo(() => buildSolverModel(data), [data]);
  const unitsByName = useMemo(() => {
    const m: Record<string, S19Unit> = {};
    for (const u of data.units) m[u.name] = u;
    return m;
  }, [data.units]);
  const traitsByName = useMemo(() => {
    const m: Record<string, S19Trait> = {};
    for (const t of data.traits) m[t.name] = t;
    return m;
  }, [data.traits]);
  const equipsById = useMemo(() => {
    const m = new Map<number, S19Equip>();
    for (const eq of data.equips || []) m.set(eq.id, eq);
    return m;
  }, [data.equips]);

  const allComps = useMemo(() => {
    return [...customComps, ...metaData.comps];
  }, [customComps, metaData.comps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allComps.filter((c) => {
      if (filter === 'strong' && !['S', 'A'].includes(c.tier.toUpperCase())) return false;
      if (filter === 'smeech' && !c.hasSmeech) return false;
      if (filter === 'fast8' && !(c.playstyle || '').includes('8')) return false;
      if (filter === 'reroll' && !(c.playstyle || '').includes('三')) return false;
      if (filter === 'custom' && c.source !== 'custom') return false;
      if (!q) return true;
      if (c.name.toLowerCase().includes(q)) return true;
      return c.units.some((cu) => {
        const u = unitsByName[cu.name];
        return u ? matchesUnitSearch(u, q) : cu.name.toLowerCase().includes(q);
      });
    });
  }, [allComps, filter, search, unitsByName]);

  const handleCopyCode = async (comp: MetaComp) => {
    const codeUnits = comp.units
      .map((cu) => {
        const u = unitsByName[cu.name];
        return u ? { name: u.name, tftCode: u.tftCode } : null;
      })
      .filter((x): x is { name: string; tftCode: string } => Boolean(x));

    const code = encodeTeamCode(codeUnits, false);
    if (!code) {
      onToast('生成阵容码失败');
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      onToast(`已复制「${comp.name}」阵容码`);
    } catch {
      onToast(`阵容码：${code}`);
    }
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const decoded = decodeTeamCode(saveCode, model);
    if (!decoded.length) {
      setSaveErr('未识别到有效的 S19 阵容码（需 02...TFTSet19）');
      return;
    }
    const name = saveName.trim() || `自存阵容 ${customComps.length + 1}`;
    const unlockUnits = decoded.filter((u) => u.gated).map((u) => u.name);
    const newComp: MetaComp = {
      id: `custom_${Date.now()}`,
      name,
      source: 'custom',
      tier: 'S',
      tierRank: 0,
      avgRank: null,
      top4Rate: null,
      top1Rate: null,
      playRate: null,
      playstyle: '我的收藏',
      units: decoded.map((u) => ({ name: u.name })),
      hasSmeech: decoded.some((u) => u.name === '史密奇'),
      unlockUnits,
    };
    onAddCustomComp(newComp);
    setSaveName('');
    setSaveCode('');
    setSaveErr('');
    setSaveOpen(false);
    setFilter('all');
    onToast(`已收藏「${name}」`);
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Sleek Single-Row Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜阵容名或核心棋子"
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pl-9 pr-8 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)]"
              aria-label="清除搜索"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSaveOpen(true)}
          className="inline-flex h-9.5 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] active:scale-95"
        >
          <BookmarkPlus className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
          收藏
        </button>

        <button
          type="button"
          onClick={onRefreshMeta}
          disabled={refreshing}
          className="inline-flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] active:scale-95 disabled:opacity-50"
          title="同步最新阵容"
          aria-label="同步最新阵容"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            ['all', `全部 (${allComps.length})`],
            ['strong', 'S/A 强势'],
            ['smeech', '含史密奇'],
            ['fast8', '速升8级'],
            ['reroll', '追三星'],
            ['custom', `收藏 (${customComps.length})`],
          ] as [CompFilter, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              filter === k
                ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] shadow-xs'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Comp Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {filtered.map((comp) => {
          const unlockInfoOpenKey = expandedUnlockKey?.startsWith(`${comp.id}:`)
            ? expandedUnlockKey.slice(comp.id.length + 1)
            : null;
          const activeUnlockUnit = unlockInfoOpenKey ? unitsByName[unlockInfoOpenKey] : null;

          // Compute active traits for this comp
          const traitCounts: Record<string, number> = {};
          for (const cu of comp.units) {
            const u = unitsByName[cu.name];
            if (!u) continue;
            for (const tr of u.traits) {
              traitCounts[tr] = (traitCounts[tr] || 0) + 1;
            }
          }
          const compTraits = Object.entries(traitCounts)
            .map(([tName, cnt]) => ({ trait: traitsByName[tName], count: cnt }))
            .filter(
              (x): x is { trait: S19Trait; count: number } =>
                Boolean(x.trait && x.trait.min > 0 && x.count >= x.trait.min)
            )
            .sort((a, b) => b.count - a.count || a.trait.min - b.trait.min);

          // Collect carry / geared units: prefer scraped equipIds, fallback to carries' recEquips
          const gearedUnits = comp.units
            .map((cu) => {
              const u = unitsByName[cu.name];
              if (!u) return null;
              const eqIds =
                cu.equipIds && cu.equipIds.length > 0
                  ? cu.equipIds
                  : cu.isCarry && u.recEquips && u.recEquips.length > 0
                    ? u.recEquips
                    : [];
              if (!eqIds.length) return null;
              const items = eqIds
                .map((id) => equipsById.get(id))
                .filter((x): x is S19Equip => Boolean(x));
              if (!items.length) return null;
              return { unit: u, isCarry: Boolean(cu.isCarry), items, fromLive: Boolean(cu.equipIds?.length) };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x))
            .slice(0, 3);

          return (
            <article
              key={comp.id}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-3"
            >
              {/* Title Row */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs ${tierBadgeStyle(
                      comp.tier
                    )}`}
                  >
                    {comp.source === 'custom' ? '藏' : comp.tier}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {comp.name}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                      {comp.playstyle && (
                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                          {comp.playstyle}
                        </span>
                      )}
                      {comp.difficulty && (
                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-muted)]">
                          {comp.difficulty}
                        </span>
                      )}
                      {comp.hasSmeech && (
                        <span className="rounded bg-[var(--accent-blue-soft)] px-1.5 py-0.5 font-semibold text-[var(--accent-blue)]">
                          带史密奇
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isDesktop && onPinComp && (
                    <button
                      type="button"
                      onClick={() => onPinComp(comp.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      title="置顶显示在游戏页面上"
                    >
                      <Pin className="h-3 w-3" />
                      置顶
                    </button>
                  )}
                  {comp.source === 'custom' && (
                    <button
                      type="button"
                      onClick={() => onRemoveCustomComp(comp.id)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
                      aria-label="删除收藏"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* 4-Column Tabular Stats */}
              {(comp.avgRank != null || comp.top4Rate != null || comp.top1Rate != null) && (
                <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-2 text-center tabular-nums">
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">平均排名</div>
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      {comp.avgRank != null ? comp.avgRank.toFixed(2) : '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">前四率</div>
                    <div className="text-xs font-bold text-[var(--accent-emerald)]">
                      {comp.top4Rate != null ? `${(comp.top4Rate * 100).toFixed(1)}%` : '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">登顶率</div>
                    <div className="text-xs font-bold text-[var(--accent-amber)]">
                      {comp.top1Rate != null ? `${(comp.top1Rate * 100).toFixed(1)}%` : '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">出场率</div>
                    <div className="text-xs font-semibold text-[var(--text-secondary)]">
                      {comp.playRate != null ? `${(comp.playRate * 100).toFixed(2)}%` : '-'}
                    </div>
                  </div>
                </div>
              )}

              {/* Active Traits Strip */}
              {compTraits.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {compTraits.map(({ trait, count }) => (
                    <button
                      key={trait.id}
                      type="button"
                      onClick={() => onInspectTrait?.(trait.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                      title="点击查看羁绊详情"
                    >
                      <TraitIcon trait={trait} className="h-3 w-3" />
                      <span>
                        {count} {trait.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Unit Grid */}
              <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10 xl:grid-cols-5">
                {comp.units.map((cu) => {
                  const u = unitsByName[cu.name];
                  if (!u) return null;
                  const unitEquipIds = cu.equipIds || [];
                  return (
                    <button
                      key={cu.name}
                      type="button"
                      onClick={() => onInspectUnit?.(u.name)}
                      className={`relative flex flex-col items-center rounded-xl border p-1 transition hover:border-[var(--accent-blue)] ${
                        cu.isCarry
                          ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                      }`}
                    >
                      {cu.isCarry && (
                        <span className="absolute -top-1.5 right-0.5 z-10 rounded bg-[var(--accent-amber)] px-1 text-[8px] font-bold text-white">
                          C
                        </span>
                      )}
                      {cu.isThreeStar && (
                        <span className="absolute -top-1.5 left-0.5 z-10 rounded bg-[var(--accent-amber)] px-1 text-[8px] font-bold text-white">
                          ★★★
                        </span>
                      )}
                      <UnitAvatar unit={u} size="sm" />
                      {unitEquipIds.length > 0 && (
                        <div className="-mt-1.5 z-10 flex items-center justify-center gap-0.5">
                          {unitEquipIds.slice(0, 3).map((eid) => {
                            const eq = equipsById.get(eid);
                            return eq ? (
                              <EquipIcon
                                key={eid}
                                equip={eq}
                                size="xs"
                                onClick={() => onInspectEquip?.(eq.id)}
                              />
                            ) : null;
                          })}
                        </div>
                      )}
                      <span className="mt-1 w-full truncate text-center text-[10px] font-medium text-[var(--text-primary)]">
                        {cu.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Carry / Core Equipment Strip */}
              {gearedUnits.length > 0 && (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1.5">
                  <div className="text-[10px] font-semibold text-[var(--text-secondary)]">
                    主C / 核心装备推荐（点击装备查合成公式）
                  </div>
                  <div className="space-y-1.5">
                    {gearedUnits.map((g) => (
                      <div key={g.unit.id} className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onInspectUnit?.(g.unit.name)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] border border-[var(--border-hairline)] hover:border-[var(--accent-blue)]"
                        >
                          <UnitAvatar unit={g.unit} size="xs" />
                          <span>{g.unit.name}</span>
                        </button>
                        <div className="flex flex-wrap items-center gap-1">
                          {g.items.map((eq) => (
                            <button
                              key={eq.id}
                              type="button"
                              onClick={() => onInspectEquip?.(eq.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                            >
                              <EquipIcon equip={eq} size="xs" />
                              <span>{eq.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Unlockable Units Inline Helper */}
              {comp.unlockUnits.length > 0 && (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--text-secondary)]">
                      <Lock className="h-3 w-3" />
                      需解锁：
                    </span>
                    {comp.unlockUnits.map((uName) => {
                      const active = unlockInfoOpenKey === uName;
                      return (
                        <button
                          key={uName}
                          type="button"
                          onClick={() =>
                            setExpandedUnlockKey(active ? null : `${comp.id}:${uName}`)
                          }
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-medium transition ${
                            active
                              ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                              : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                          }`}
                        >
                          {uName}
                        </button>
                      );
                    })}
                  </div>
                  {activeUnlockUnit && (
                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)]">
                      <b className="text-[var(--accent-blue)]">{activeUnlockUnit.name}：</b>
                      {activeUnlockUnit.unlockDesc}
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                <button
                  type="button"
                  onClick={() => handleCopyCode(comp)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-95"
                >
                  <Copy className="h-3.5 w-3.5" />
                  复制阵容码
                </button>
                <button
                  type="button"
                  onClick={() => onSendCompToPivot(comp.units.map((u) => u.name))}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--accent-solid)] px-2.5 py-2 text-xs font-semibold text-[var(--accent-solid-fg)] active:scale-95"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  改阵解锁史密奇
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendCompToSandbox(comp.units.map((u) => ({ name: u.name, star: 1 })))
                  }
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] active:scale-95"
                  title="带入试算器"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-10 text-center text-xs text-[var(--text-muted)]">
            没有符合条件的 S19 阵容
          </div>
        )}
      </div>

      {/* Save Custom Comp Modal */}
      <BottomSheet
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="收藏阵容码"
        subtitle="粘贴阵容码，永久保存到「收藏」。"
      >
        <form onSubmit={handleSaveCustom} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              阵容名称（选填）
            </label>
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="例如：自用九五娑娜"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              阵容码（02...TFTSet19）
            </label>
            <textarea
              rows={3}
              value={saveCode}
              onChange={(e) => {
                setSaveCode(e.target.value);
                if (saveErr) setSaveErr('');
              }}
              placeholder="粘贴阵容码"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
          </div>
          {saveErr && <p className="text-xs text-[var(--accent-rose)]">{saveErr}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  const txt = await navigator.clipboard.readText();
                  if (txt) setSaveCode(txt);
                } catch {
                  // ignore
                }
              }}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)]"
            >
              读取剪贴板
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent-solid)] px-5 py-2 text-xs font-semibold text-[var(--accent-solid-fg)]"
            >
              保存收藏
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
