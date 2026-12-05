import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Copy,
  FlaskConical,
  Lock,
  Pin,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import type {
  MetaComp,
  S19Data,
  S19Equip,
  S19MetaData,
  S19Trait,
  S19Unit,
} from '../../types/s19';
import type { SandboxEntry } from '../../store/useAppStore';
import {
  buildCompTransitions,
  classifyCompGear,
  computeCompActiveTraits,
  type GearRoleTag,
} from '../../engine/compAnalyzer';
import {
  buildSolverModel,
  decodeTeamCode,
  encodeTeamCode,
} from '../../engine/smeechSolver';
import {
  BottomSheet,
  matchesUnitSearch,
  TraitIcon,
  UnitAvatar,
} from '../ui/Common';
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
  onSendCompToPivot: (unitNames: string[], threeStarUnits?: string[]) => void;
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

export function gearRoleBadgeClass(roleTag: GearRoleTag): string {
  switch (roleTag) {
    case '主C':
      return 'bg-[var(--accent-amber)] text-white';
    case '副C':
      return 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border border-[var(--accent-emerald)]';
    case '主坦':
    case '主坦推荐':
      return 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--accent-blue)]';
    default:
      return 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]';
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedUnlockKey, setExpandedUnlockKey] = useState<string | null>(null);
  const [mobileTransitionOpenId, setMobileTransitionOpenId] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveCode, setSaveCode] = useState('');
  const [saveErr, setSaveErr] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  const activeComp: MetaComp | null = useMemo(() => {
    if (!filtered.length) return null;
    if (selectedId) {
      const hit = filtered.find((c) => c.id === selectedId);
      if (hit) return hit;
    }
    return filtered[0];
  }, [filtered, selectedId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (typing) return;
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'ArrowDown' && filtered.length > 0) {
        e.preventDefault();
        const curIdx = activeComp ? filtered.findIndex((c) => c.id === activeComp.id) : -1;
        const nextIdx = (curIdx + 1) % filtered.length;
        setSelectedId(filtered[nextIdx].id);
      } else if (e.key === 'ArrowUp' && filtered.length > 0) {
        e.preventDefault();
        const curIdx = activeComp ? filtered.findIndex((c) => c.id === activeComp.id) : 0;
        const nextIdx = (curIdx - 1 + filtered.length) % filtered.length;
        setSelectedId(filtered[nextIdx].id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filtered, activeComp]);

  const handleCopyUnitsCode = async (unitList: { name: string; tftCode?: string }[], label: string) => {
    const code = encodeTeamCode(unitList, false);
    if (!code) {
      onToast('生成阵容码失败');
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      onToast(`已复制「${label}」阵容码`);
    } catch {
      onToast(`阵容码：${code}`);
    }
  };

  const handleCopyCode = async (comp: MetaComp) => {
    const codeUnits = comp.units
      .map((cu) => {
        const u = unitsByName[cu.name];
        return u ? { name: u.name, tftCode: u.tftCode } : null;
      })
      .filter((x): x is { name: string; tftCode: string } => Boolean(x));
    await handleCopyUnitsCode(codeUnits, comp.name);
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
    setSelectedId(newComp.id);
    setSaveName('');
    setSaveCode('');
    setSaveErr('');
    setSaveOpen(false);
    setFilter('all');
    onToast(`已收藏「${name}」`);
  };

  const renderCompDetail = (comp: MetaComp, isSplitDesktop: boolean) => {
    const compTraits = computeCompActiveTraits(comp, unitsByName, traitsByName);
    const gearedList = classifyCompGear(comp, unitsByName, equipsById);
    const gearByUnitName = new Map(gearedList.map((g) => [g.unit.name, g]));
    const transitions = buildCompTransitions(comp, data, metaData);
    const showTransitions = isSplitDesktop || mobileTransitionOpenId === comp.id;
    const unlockInfoOpenKey = expandedUnlockKey?.startsWith(`${comp.id}:`)
      ? expandedUnlockKey.slice(comp.id.length + 1)
      : null;
    const activeUnlockUnit = unlockInfoOpenKey ? unitsByName[unlockInfoOpenKey] : null;

    return (
      <article
        key={comp.id}
        className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)] space-y-3.5"
      >
        {/* Title & Actions Row */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs ${tierBadgeStyle(
                comp.tier
              )}`}
            >
              {comp.source === 'custom' ? '藏' : comp.tier}
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-[var(--text-primary)]">{comp.name}</h3>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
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

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isDesktop && onPinComp && (
              <button
                type="button"
                onClick={() => onPinComp(comp.id)}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                title="置顶显示在游戏页面上"
              >
                <Pin className="h-3.5 w-3.5" />
                置顶悬浮
              </button>
            )}
            <button
              type="button"
              onClick={() => handleCopyCode(comp)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Copy className="h-3.5 w-3.5" />
              复制阵容码
            </button>
            <button
              type="button"
              onClick={() =>
                onSendCompToPivot(
                  comp.units.map((u) => u.name),
                  comp.units.filter((u) => u.isThreeStar).map((u) => u.name)
                )
              }
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              改阵解锁史密奇
            </button>
            <button
              type="button"
              onClick={() =>
                onSendCompToSandbox(
                  comp.units.map((u) => ({ name: u.name, star: u.isThreeStar ? 3 : 2 }))
                )
              }
              className="inline-flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              title="带入羁绊试算器"
            >
              <FlaskConical className="h-4 w-4" />
            </button>
            {comp.source === 'custom' && (
              <button
                type="button"
                onClick={() => onRemoveCustomComp(comp.id)}
                className="rounded-xl p-1.5 text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
                aria-label="删除收藏"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* 4-Column Tabular Stats */}
        {(comp.avgRank != null || comp.top4Rate != null || comp.top1Rate != null) && (
          <div className="grid grid-cols-4 gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-center tabular-nums">
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">平均排名</div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                {comp.avgRank != null ? comp.avgRank.toFixed(2) : '-'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">前四率</div>
              <div className="text-sm font-bold text-[var(--accent-emerald)]">
                {comp.top4Rate != null ? `${(comp.top4Rate * 100).toFixed(1)}%` : '-'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">登顶率</div>
              <div className="text-sm font-bold text-[var(--accent-amber)]">
                {comp.top1Rate != null ? `${(comp.top1Rate * 100).toFixed(1)}%` : '-'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">出场率</div>
              <div className="text-sm font-semibold text-[var(--text-secondary)]">
                {comp.playRate != null ? `${(comp.playRate * 100).toFixed(2)}%` : '-'}
              </div>
            </div>
          </div>
        )}

        {/* Active Traits (K/DA counted by stars!) */}
        {compTraits.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {compTraits.map(({ trait, displayCount }) => (
              <button
                key={trait.id}
                type="button"
                onClick={() => onInspectTrait?.(trait.name)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                title={trait.isStarTrait ? 'K/DA 按弈子总星级计数（默认2★/标星3★）' : '点击查看羁绊详情'}
              >
                <TraitIcon trait={trait} className="h-3.5 w-3.5" />
                <span>
                  {displayCount} {trait.name}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Final Board Grid */}
        <div>
          <div className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            成型阵容（{comp.units.length} 弈子 · 点击看技能/属性）
          </div>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
            {comp.units.map((cu) => {
              const u = unitsByName[cu.name];
              if (!u) return null;
              const gearInfo = gearByUnitName.get(u.name);
              const unitEquipIds = cu.equipIds || [];
              const badgeLabel =
                gearInfo?.roleTag === '主C'
                  ? '主C'
                  : gearInfo?.roleTag === '主坦' || gearInfo?.roleTag === '主坦推荐'
                    ? '坦'
                    : cu.isCarry
                      ? 'C'
                      : null;

              return (
                <button
                  key={cu.name}
                  type="button"
                  onClick={() => onInspectUnit?.(u.name)}
                  className={`relative flex flex-col items-center rounded-xl border p-1.5 transition hover:border-[var(--accent-blue)] ${
                    gearInfo?.roleTag === '主C' || cu.isCarry
                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                      : gearInfo?.roleTag === '主坦' || gearInfo?.roleTag === '主坦推荐'
                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  {badgeLabel && (
                    <span
                      className={`absolute -top-1.5 right-0.5 z-10 rounded px-1 text-[9px] font-bold text-white ${
                        badgeLabel === '坦' ? 'bg-[var(--accent-blue)]' : 'bg-[var(--accent-amber)]'
                      }`}
                    >
                      {badgeLabel}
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
                      {unitEquipIds.map((eid) => {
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
                  <span className="mt-1 w-full truncate text-center text-[11px] font-medium text-[var(--text-primary)]">
                    {cu.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Full Equipment Recommendations (Main Carry, Sub Carry, Main Tank, Utility) */}
        {gearedList.length > 0 && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Swords className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                <span>全队装备分配（主C / 副C / 主坦 / 功能）</span>
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">点击装备查合成公式</span>
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {gearedList.map((g) => (
                <div
                  key={g.unit.id}
                  className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectUnit?.(g.unit.name)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
                    >
                      <UnitAvatar unit={g.unit} size="xs" />
                      <span>{g.unit.name}</span>
                    </button>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${gearRoleBadgeClass(
                        g.roleTag
                      )}`}
                    >
                      {g.roleTag}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {g.items.map((eq) => (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => onInspectEquip?.(eq.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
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

        {/* Early / Mid Transitions & Tempo Guide */}
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
          {!isSplitDesktop ? (
            <button
              type="button"
              onClick={() =>
                setMobileTransitionOpenId((cur) => (cur === comp.id ? null : comp.id))
              }
              className="flex w-full items-center justify-between text-left"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Shield className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                前期 / 中期强势过渡与运营节奏
              </span>
              {showTransitions ? (
                <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
              )}
            </button>
          ) : (
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Shield className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                前期 / 中期强势过渡与运营节奏
              </span>
            </div>
          )}

          {showTransitions && (
            <div className="space-y-2.5">
              {/* Item Holders */}
              {(transitions.carryHolder || transitions.tankHolder) && (
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {transitions.carryHolder && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1">
                      <span className="font-semibold text-[var(--accent-amber)]">输出装打工：</span>
                      <button
                        type="button"
                        onClick={() => onInspectUnit?.(transitions.carryHolder!.from.name)}
                        className="font-semibold hover:text-[var(--accent-blue)]"
                      >
                        {transitions.carryHolder.from.name}
                      </button>
                      <ArrowRight className="h-3 w-3 text-[var(--text-muted)]" />
                      <span>{transitions.carryHolder.to.name}</span>
                    </div>
                  )}
                  {transitions.tankHolder && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1">
                      <span className="font-semibold text-[var(--accent-blue)]">肉装打工：</span>
                      <button
                        type="button"
                        onClick={() => onInspectUnit?.(transitions.tankHolder!.from.name)}
                        className="font-semibold hover:text-[var(--accent-blue)]"
                      >
                        {transitions.tankHolder.from.name}
                      </button>
                      <ArrowRight className="h-3 w-3 text-[var(--text-muted)]" />
                      <span>{transitions.tankHolder.to.name}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Early & Mid Boards */}
              <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
                {[transitions.early, transitions.mid].map((stage) => (
                  <div
                    key={stage.levelLabel}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          {stage.levelLabel}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)]">{stage.stageHint}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyUnitsCode(stage.units, stage.levelLabel)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[10px] font-medium hover:bg-[var(--bg-hover)]"
                          title="复制该过渡阵容码"
                        >
                          复制码
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSendCompToSandbox(
                              stage.units.map((u) => ({ name: u.name, star: 2 }))
                            )
                          }
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[10px] font-medium hover:bg-[var(--bg-hover)]"
                          title="带入试算器"
                        >
                          试算
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {stage.units.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => onInspectUnit?.(u.name)}
                          className="flex flex-col items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 hover:border-[var(--accent-blue)]"
                        >
                          <UnitAvatar unit={u} size="xs" />
                          <span className="mt-0.5 max-w-[46px] truncate text-[10px] font-medium text-[var(--text-primary)]">
                            {u.name}
                          </span>
                        </button>
                      ))}
                    </div>

                    {stage.activeTraits.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {stage.activeTraits.map(({ trait, count }) => (
                          <button
                            key={trait.id}
                            type="button"
                            onClick={() => onInspectTrait?.(trait.name)}
                            className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)] hover:text-[var(--accent-blue)]"
                          >
                            {count}
                            {trait.isStarTrait ? '★' : ''} {trait.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Tempo Bullet Steps */}
              <div className="space-y-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-xs text-[var(--text-secondary)]">
                {transitions.tempoSteps.map((step, i) => (
                  <div key={i} className="leading-relaxed">
                    <b className="text-[var(--text-primary)]">{i + 1}. </b>
                    {step}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Unlockable Units Inline Helper */}
        {comp.unlockUnits.length > 0 && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
                <Lock className="h-3.5 w-3.5" />
                含解锁卡：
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
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-medium transition ${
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
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]">
                <b className="text-[var(--accent-blue)]">{activeUnlockUnit.name}：</b>
                {activeUnlockUnit.unlockDesc}
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

  const renderFilterToolbar = (compact = false) => (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={compact ? '搜阵容或弈子 (Ctrl+K)' : '搜阵容名或核心棋子'}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pl-9 pr-8 text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)]"
              aria-label="清除搜索"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSaveOpen(true)}
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          title="导入并收藏阵容码"
        >
          <BookmarkPlus className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
          {!compact && '收藏'}
        </button>

        <button
          type="button"
          onClick={onRefreshMeta}
          disabled={refreshing}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
          title="同步最新阵容"
          aria-label="同步最新阵容"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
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
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              filter === k
                ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] shadow-xs'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="pb-6 lg:pb-0">
      {/* DESKTOP MASTER-DETAIL WORKSPACE (lg+) */}
      <div className="hidden lg:grid lg:grid-cols-[310px_1fr] xl:grid-cols-[340px_1fr] lg:gap-4 lg:h-[calc(100vh-84px)]">
        {/* Left Scrollable Master List */}
        <aside className="flex flex-col min-h-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
          <div className="shrink-0 pb-2.5 border-b border-[var(--border-hairline)]">
            {renderFilterToolbar(true)}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pt-2 space-y-1.5 pr-1">
            {filtered.map((c) => {
              const isSelected = activeComp?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    isSelected
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] ${tierBadgeStyle(
                          c.tier
                        )}`}
                      >
                        {c.source === 'custom' ? '藏' : c.tier}
                      </span>
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {c.name}
                      </span>
                    </div>
                    {c.avgRank != null && (
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-[var(--text-primary)]">
                        均{c.avgRank.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                    <span className="truncate">
                      {c.playstyle || '推荐阵容'}
                      {c.hasSmeech ? ' · 史密奇' : ''}
                    </span>
                    {c.top4Rate != null && (
                      <span className="shrink-0 tabular-nums text-[var(--accent-emerald)]">
                        前四 {(c.top4Rate * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                </button>
              );
            })}

            {filtered.length === 0 && (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                没有符合条件的 S19 阵容
              </div>
            )}
          </div>
        </aside>

        {/* Right Scrollable Detail Inspector */}
        <section className="min-h-0 overflow-y-auto pr-1">
          {activeComp ? (
            renderCompDetail(activeComp, true)
          ) : (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-16 text-center text-xs text-[var(--text-muted)]">
              请在左侧选择一套阵容查看详情
            </div>
          )}
        </section>
      </div>

      {/* MOBILE / NARROW STACKED VIEW (< lg) */}
      <div className="lg:hidden space-y-3">
        {renderFilterToolbar(false)}
        <div className="space-y-3.5">
          {filtered.map((comp) => renderCompDetail(comp, false))}
          {filtered.length === 0 && (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-10 text-center text-xs text-[var(--text-muted)]">
              没有符合条件的 S19 阵容
            </div>
          )}
        </div>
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
