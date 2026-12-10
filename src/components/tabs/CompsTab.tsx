import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  EyeOff,
  FlaskConical,
  Image as ImageIcon,
  Lock,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Shield,
  Sparkles,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  CompTier,
  JccNotice,
  MetaComp,
  S19Augment,
  S19Data,
  S19Equip,
  S19MetaData,
  S19Trait,
  S19Unit,
} from '../../types/s19';
import { COMP_TIERS } from '../../engine/curatedSync';
import type { SandboxEntry } from '../../store/useAppStore';
import {
  classifyCompGear,
  computeCompActiveTraits,
  computeUnitsActiveTraits,
  hasOfficialStrategy,
} from '../../engine/compAnalyzer';
import {
  matchesUnitSearch,
  TraitIcon,
  UnitAvatar,
} from '../ui/Common';
import { EquipIcon } from '../ui/DetailModals';
import { HexBoardView } from '../ui/HexBoardView';
import { ShareCompCardModal } from '../ui/ShareCompCardModal';
import { augmentRankBadgeClass } from './WikiTab';

interface CompsTabProps {
  data: S19Data;
  metaData: S19MetaData;
  curatedComps?: MetaComp[];
  isAdminAuthed?: boolean;
  onOpenAdmin?: () => void;
  onQuickTierChange?: (comp: MetaComp, tier: CompTier | null) => Promise<void> | void;
  onToggleHideComp?: (comp: MetaComp) => Promise<void> | void;
  refreshing: boolean;
  isDesktop?: boolean;
  latestNotice?: JccNotice | null;
  hasUnreadNotice?: boolean;
  onOpenNotices?: () => void;
  onPinComp?: (compId: string) => void;
  onRefreshMeta: () => void;
  onSendCompToPivot: (unitNames: string[], threeStarUnits?: string[]) => void;
  onSendCompToSandbox: (entries: SandboxEntry[]) => void;
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onInspectEquip?: (id: number) => void;
  onToast: (msg: string) => void;
}

type CompFilter = 'all' | 'curated' | 'strong' | 'smeech' | 'fast8' | 'reroll';

function tierBadgeStyle(tier: string): string {
  switch (tier.toUpperCase()) {
    case 'S+':
      return 'bg-gradient-to-r from-rose-600 to-amber-500 text-white font-extrabold shadow-xs';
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
  curatedComps = [],
  isAdminAuthed = false,
  onOpenAdmin,
  onQuickTierChange,
  onToggleHideComp,
  refreshing,
  isDesktop = false,
  latestNotice,
  hasUnreadNotice = false,
  onOpenNotices,
  onPinComp,
  onRefreshMeta,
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
  const [expandedAugmentKey, setExpandedAugmentKey] = useState<string | null>(null);
  const [expandedMobileCompId, setExpandedMobileCompId] = useState<string | null>(null);
  const [mobileTransitionOpenId, setMobileTransitionOpenId] = useState<string | null>(null);
  const [boardStageMap, setBoardStageMap] = useState<Record<string, 'final' | 'early'>>({});
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);
  const [shareComp, setShareComp] = useState<MetaComp | null>(null);
  const [savingTierCompId, setSavingTierCompId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Hide share-card button on older iOS IPA shells that lack Info.plist photo-library permission (Media plugin)
  const canShareCard = !(
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'ios' &&
    !Capacitor.isPluginAvailable('Media')
  );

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
  const augmentsById = useMemo(() => {
    const m = new Map<string, S19Augment>();
    for (const a of data.augments || []) m.set(a.id, a);
    return m;
  }, [data.augments]);

  const allComps = useMemo(() => {
    const pinnedCurated = [...curatedComps.filter((c) => c.pinned !== false)].sort(
      (a, b) => a.tierRank - b.tierRank || (a.avgRank ?? 9.9) - (b.avgRank ?? 9.9)
    );
    const normalCurated = curatedComps.filter((c) => c.pinned === false);
    const blended = [...normalCurated, ...metaData.comps].sort(
      (a, b) =>
        a.tierRank - b.tierRank ||
        (a.avgRank ?? 9.9) - (b.avgRank ?? 9.9) ||
        (b.top4Rate ?? 0) - (a.top4Rate ?? 0)
    );
    return [...pinnedCurated, ...blended];
  }, [curatedComps, metaData.comps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allComps.filter((c) => {
      if (filter === 'curated' && !c.curated) return false;
      if (filter === 'strong' && !['S+', 'S', 'A'].includes(c.tier.toUpperCase())) return false;
      if (filter === 'smeech' && !c.hasSmeech) return false;
      if (filter === 'fast8' && !(c.playstyle || '').includes('8')) return false;
      if (filter === 'reroll' && !(c.playstyle || '').includes('三') && !(c.playstyle || '').includes('慢D')) return false;
      if (!q) return true;
      if (c.name.toLowerCase().includes(q)) return true;
      if ((c.notes || '').toLowerCase().includes(q)) return true;
      if ((c.author || '').toLowerCase().includes(q)) return true;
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

  const handleCopyCode = async (comp: MetaComp) => {
    const code = (comp.jccCode || '').trim();
    if (!code) {
      onToast('该阵容暂无官方阵容码');
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      onToast(`已复制「${comp.name}」金铲铲阵容码`);
    } catch {
      onToast(`阵容码：${code}`);
    }
  };

  const renderCompDetailSections = (comp: MetaComp, isSplitDesktop: boolean) => {
    const compTraits = computeCompActiveTraits(comp, unitsByName, traitsByName);
    const gearedList = classifyCompGear(comp, unitsByName, equipsById);
    const gearByUnitName = new Map(gearedList.map((g) => [g.unit.name, g]));
    const officialStrategy = hasOfficialStrategy(comp) ? comp.strategy! : null;
    const finalPosUnits = (officialStrategy?.finalUnits || []).filter((u) => u.pos != null);
    const earlyUnits = officialStrategy?.earlyUnits || [];
    const earlyPosUnits = earlyUnits.filter((u) => u.pos != null);
    const hasBoardPos = finalPosUnits.length > 0 || earlyPosUnits.length > 0;
    const rawBoardStage = boardStageMap[comp.id] || 'final';
    const boardStage: 'final' | 'early' =
      rawBoardStage === 'early' && earlyPosUnits.length > 0
        ? 'early'
        : finalPosUnits.length > 0
          ? 'final'
          : 'early';
    const fallbackEquipsByUnit = new Map(
      comp.units
        .filter((cu) => cu.equipIds && cu.equipIds.length > 0)
        .map((cu) => [cu.name, cu.equipIds!])
    );
    const hasTransitionOrNotes = Boolean(
      earlyUnits.length ||
        officialStrategy?.open ||
        officialStrategy?.core ||
        officialStrategy?.earlyDesc ||
        officialStrategy?.midDesc ||
        officialStrategy?.finalDesc
    );
    const earlyTraits = earlyUnits.length
      ? computeUnitsActiveTraits(earlyUnits, unitsByName, traitsByName)
      : [];
    const showTransitions = isSplitDesktop || mobileTransitionOpenId === comp.id;
    const unlockInfoOpenKey = expandedUnlockKey?.startsWith(`${comp.id}:`)
      ? expandedUnlockKey.slice(comp.id.length + 1)
      : null;
    const activeUnlockUnit = unlockInfoOpenKey ? unitsByName[unlockInfoOpenKey] : null;
    const recAugments = (officialStrategy?.recommendedAugments || [])
      .map((id) => augmentsById.get(id))
      .filter((x): x is S19Augment => Boolean(x));
    const augInfoOpenKey = expandedAugmentKey?.startsWith(`${comp.id}:`)
      ? expandedAugmentKey.slice(comp.id.length + 1)
      : null;
    const activeAugment = augInfoOpenKey ? augmentsById.get(augInfoOpenKey) : null;

    return (
      <>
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

        {/* Curated Infographic Image (一图流) */}
        {comp.imageUrl && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">一图流攻略</span>
              <button
                type="button"
                onClick={() => setLightboxImage({ url: comp.imageUrl!, title: comp.name })}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-blue)] hover:underline"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                点击放大全屏查看
              </button>
            </div>
            <button
              type="button"
              onClick={() => setLightboxImage({ url: comp.imageUrl!, title: comp.name })}
              className="group relative block w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
            >
              <img
                src={comp.imageUrl}
                alt={`${comp.name} 一图流`}
                loading="lazy"
                className="max-h-[460px] w-full object-contain transition group-hover:opacity-95"
              />
            </button>
          </div>
        )}

        {/* Curated Notes */}
        {comp.notes && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-1">
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              {comp.author && comp.author !== '版主推荐' ? `${comp.author} · 攻略说明` : '版主攻略说明'}
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-secondary)]">
              {comp.notes}
            </p>
          </div>
        )}

        {/* Final Board Grid */}
        {comp.units.length > 0 && (
        <div>
          <div className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            成型阵容（{comp.units.length} 弈子 · 点击头像/装备看详情）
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
                      {unitEquipIds.map((eid, eIdx) => {
                        const eq = equipsById.get(eid);
                        return eq ? (
                          <EquipIcon
                            key={`${eid}-${eIdx}`}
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
        )}

        {/* Official 4x7 Hex Board Positioning */}
        {hasBoardPos && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">推荐站位</span>
              {finalPosUnits.length > 0 && earlyPosUnits.length > 0 && (
                <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setBoardStageMap((m) => ({ ...m, [comp.id]: 'final' }))
                    }
                    className={`rounded-md px-2 py-0.5 font-medium transition ${
                      boardStage === 'final'
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    成型站位
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBoardStageMap((m) => ({ ...m, [comp.id]: 'early' }))
                    }
                    className={`rounded-md px-2 py-0.5 font-medium transition ${
                      boardStage === 'early'
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    前期过渡
                  </button>
                </div>
              )}
            </div>
            <HexBoardView
              units={boardStage === 'early' ? earlyPosUnits : finalPosUnits}
              unitsByName={unitsByName}
              equipsById={equipsById}
              fallbackEquipsByUnit={boardStage === 'final' ? fallbackEquipsByUnit : undefined}
              onInspectUnit={onInspectUnit}
              onInspectEquip={onInspectEquip}
            />
          </div>
        )}

        {/* Official Early Transition & Strategy Notes from jcc.datatft.com */}
        {officialStrategy && hasTransitionOrNotes && (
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
                  前期过渡与运营思路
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
                  前期过渡与运营思路
                </span>
              </div>
            )}

            {showTransitions && (
              <div className="space-y-2.5">
                {earlyUnits.length > 0 && (
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        前期过渡推荐（{earlyUnits.length} 弈子）
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onSendCompToSandbox(
                            earlyUnits.map((eu) => ({
                              name: eu.name,
                              star: eu.star || (eu.isThreeStar ? 3 : 2),
                            }))
                          )
                        }
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[10px] font-medium hover:bg-[var(--bg-hover)]"
                        title="带入试算器"
                      >
                        带入试算
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {earlyUnits.map((eu) => {
                        const u = unitsByName[eu.name];
                        if (!u) return null;
                        const eqList = (eu.equipIds || [])
                          .map((id) => equipsById.get(id))
                          .filter((x): x is S19Equip => Boolean(x));
                        return (
                          <div
                            key={u.id}
                            className="flex flex-col items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
                          >
                            <button
                              type="button"
                              onClick={() => onInspectUnit?.(u.name)}
                              className="relative flex flex-col items-center hover:opacity-90"
                            >
                              {(eu.isThreeStar || (eu.star && eu.star >= 2)) && (
                                <span className="absolute -top-1 right-0 z-10 rounded bg-[var(--accent-amber)] px-1 text-[8px] font-bold text-white">
                                  {eu.isThreeStar ? '3★' : `${eu.star}★`}
                                </span>
                              )}
                              <UnitAvatar unit={u} size="xs" />
                              <span className="mt-0.5 max-w-[48px] truncate text-[10px] font-medium text-[var(--text-primary)]">
                                {u.name}
                              </span>
                            </button>
                            {eqList.length > 0 && (
                              <div className="mt-0.5 flex items-center gap-0.5">
                                {eqList.map((eq) => (
                                  <button
                                    key={eq.id}
                                    type="button"
                                    onClick={() => onInspectEquip?.(eq.id)}
                                    title={eq.name}
                                  >
                                    <EquipIcon equip={eq} size="xs" />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {earlyTraits.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {earlyTraits.map(({ trait, displayCount }) => (
                          <button
                            key={trait.id}
                            type="button"
                            onClick={() => onInspectTrait?.(trait.name)}
                            className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)] hover:text-[var(--accent-blue)]"
                          >
                            {displayCount} {trait.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {(officialStrategy.open ||
                  officialStrategy.core ||
                  officialStrategy.earlyDesc ||
                  officialStrategy.midDesc ||
                  officialStrategy.finalDesc) && (
                  <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-xs text-[var(--text-secondary)]">
                    {[
                      ['开局思路', officialStrategy.open],
                      ['核心要点', officialStrategy.core],
                      ['前期过渡', officialStrategy.earlyDesc],
                      ['中期过渡', officialStrategy.midDesc],
                      ['后期成型', officialStrategy.finalDesc],
                    ]
                      .filter(([, text]) => Boolean(text))
                      .map(([label, text]) => (
                        <div key={label} className="leading-relaxed whitespace-pre-line">
                          <b className="text-[var(--text-primary)]">{label}：</b>
                          {text}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Recommended Augments (when present in strategy) */}
        {recAugments.length > 0 && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                推荐符文：
              </span>
              {recAugments.map((aug) => {
                const active = augInfoOpenKey === aug.id;
                const rk = metaData.augmentTiers?.[aug.id];
                return (
                  <button
                    key={aug.id}
                    type="button"
                    onClick={() =>
                      setExpandedAugmentKey(active ? null : `${comp.id}:${aug.id}`)
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium transition ${
                      active
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-blue)]'
                    }`}
                  >
                    {rk && (
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded text-[9px] ${augmentRankBadgeClass(
                          rk.tier
                        )}`}
                      >
                        {rk.tier}
                      </span>
                    )}
                    <span>{aug.name}</span>
                  </button>
                );
              })}
            </div>
            {activeAugment && (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]">
                <b className="text-[var(--accent-amber)]">{activeAugment.name}：</b>
                {activeAugment.desc}
              </div>
            )}
          </div>
        )}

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
      </>
    );
  };

  const renderCompDetail = (comp: MetaComp, isSplitDesktop: boolean) => (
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
              {comp.curated && (
                <span className="inline-flex items-center gap-0.5 rounded bg-indigo-500/15 px-1.5 py-0.5 font-semibold text-indigo-600 dark:text-indigo-400">
                  <Star className="h-3 w-3" />
                  版主推荐
                </span>
              )}
              {comp.playstyle && comp.playstyle !== '版主推荐' && (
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
            disabled={!comp.jccCode}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-45"
            title={comp.jccCode ? '复制金铲铲大数据官方阵容码' : '该阵容暂无官方阵容码'}
          >
            <Copy className="h-3.5 w-3.5" />
            {comp.jccCode ? '复制阵容码' : '暂无阵容码'}
          </button>
          {canShareCard && (
            <button
              type="button"
              onClick={() => setShareComp(comp)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              title="一键生成高清一图流分享卡片"
            >
              <Share2 className="h-3.5 w-3.5" />
              分享图
            </button>
          )}
          {comp.units.length > 0 && (
            <>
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
            </>
          )}
        </div>
      </div>

      {isAdminAuthed && onQuickTierChange && comp.source === 'jcc' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/5 px-3 py-1.5 text-[11px]">
          <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-semibold">
            <Star className="h-3 w-3" />
            <span>版主定级</span>
            {comp.tierOverridden && comp.originalTier && (
              <span className="font-normal text-[var(--text-muted)]">
                （原 {comp.originalTier} → 现 {comp.tier}）
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {COMP_TIERS.map((t) => {
              const active = comp.tier.toUpperCase() === t;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={savingTierCompId === comp.id}
                  onClick={async () => {
                    setSavingTierCompId(comp.id);
                    try {
                      await onQuickTierChange(comp, t);
                    } finally {
                      setSavingTierCompId(null);
                    }
                  }}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition disabled:opacity-50 ${
                    active
                      ? tierBadgeStyle(t)
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {t}
                </button>
              );
            })}
            {comp.tierOverridden && (
              <button
                type="button"
                disabled={savingTierCompId === comp.id}
                onClick={async () => {
                  setSavingTierCompId(comp.id);
                  try {
                    await onQuickTierChange(comp, null);
                  } finally {
                    setSavingTierCompId(null);
                  }
                }}
                className="ml-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                恢复默认
              </button>
            )}
            {onToggleHideComp && (
              <button
                type="button"
                disabled={savingTierCompId === comp.id}
                onClick={async () => {
                  if (
                    !window.confirm(
                      `确定下架原平台阵容「${comp.name}」吗？\n后续自动抓取只要弈子未更换，这套阵容不会再出现；随时可在后台恢复。`
                    )
                  ) {
                    return;
                  }
                  setSavingTierCompId(comp.id);
                  try {
                    await onToggleHideComp(comp);
                  } finally {
                    setSavingTierCompId(null);
                  }
                }}
                className="ml-1 inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:opacity-50"
                title="下架此源站阵容（弈子不变不再抓回）"
              >
                <EyeOff className="h-3 w-3" />
                下架
              </button>
            )}
          </div>
        </div>
      )}

      {renderCompDetailSections(comp, isSplitDesktop)}
    </article>
  );

  const renderMobileCompCard = (comp: MetaComp) => {
    const isExpanded = expandedMobileCompId === comp.id;
    const toggleExpand = () =>
      setExpandedMobileCompId((cur) => (cur === comp.id ? null : comp.id));

    return (
      <article
        key={comp.id}
        className={`rounded-2xl border bg-[var(--bg-surface)] shadow-[var(--shadow-card)] overflow-hidden transition ${
          isExpanded
            ? 'border-[var(--accent-blue)]'
            : 'border-[var(--border-hairline)]'
        }`}
      >
        {/* Compact Accordion Header */}
        <button
          type="button"
          onClick={toggleExpand}
          aria-expanded={isExpanded}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition hover:bg-[var(--bg-subtle)]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs ${tierBadgeStyle(
                comp.tier
              )}`}
            >
              {comp.source === 'custom' ? '藏' : comp.tier}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {comp.name}
                </h3>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                {comp.curated && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-indigo-500/15 px-1.5 py-0.5 font-semibold text-indigo-600 dark:text-indigo-400">
                    <Star className="h-2.5 w-2.5" />
                    版主推荐
                  </span>
                )}
                {comp.playstyle && comp.playstyle !== '版主推荐' && (
                  <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                    {comp.playstyle}
                  </span>
                )}
                {isExpanded && comp.difficulty && (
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

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right tabular-nums leading-tight">
              {comp.avgRank != null ? (
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  均{comp.avgRank.toFixed(2)}
                </div>
              ) : comp.curated ? (
                <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  版主推荐
                </div>
              ) : null}
              {comp.top4Rate != null ? (
                <div className="text-[10px] font-medium text-[var(--accent-emerald)]">
                  前四 {(comp.top4Rate * 100).toFixed(0)}%
                </div>
              ) : comp.curated && comp.updatedAt ? (
                <div className="text-[10px] text-[var(--text-muted)]">
                  {comp.updatedAt.slice(5, 10)}
                </div>
              ) : null}
            </div>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            )}
          </div>
        </button>

        {/* Collapsed Lineup Preview Strip + Quick Copy (sibling buttons, no nesting) */}
        {!isExpanded && (comp.units.length > 0 || comp.imageUrl || comp.jccCode) && (
          <div className="flex items-center justify-between gap-2 px-3.5 pb-2.5 pt-0.5">
            <button
              type="button"
              onClick={toggleExpand}
              className="flex flex-1 min-w-0 flex-wrap items-center gap-1 text-left"
              aria-label={`展开「${comp.name}」详情`}
            >
              {comp.units.length > 0 ? (
                comp.units.map((cu) => {
                  const u = unitsByName[cu.name];
                  if (!u) return null;
                  return (
                    <div
                      key={cu.name}
                      className={
                        cu.isCarry
                          ? 'rounded-md ring-1 ring-[var(--accent-amber)]'
                          : undefined
                      }
                    >
                      <UnitAvatar unit={u} size="xs" />
                    </div>
                  );
                })
              ) : comp.imageUrl ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <ImageIcon className="h-3.5 w-3.5 text-indigo-500" />
                  <span>含高清一图流 · 点击展开查看</span>
                </span>
              ) : (
                <span className="truncate text-[11px] text-[var(--text-secondary)]">
                  点击展开查看攻略说明
                </span>
              )}
            </button>
            {comp.jccCode && (
              <button
                type="button"
                onClick={() => handleCopyCode(comp)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                title="复制金铲铲大数据官方阵容码"
              >
                <Copy className="h-3 w-3" />
                复制码
              </button>
            )}
          </div>
        )}

        {/* Expanded Detail Body */}
        {isExpanded && (
          <div className="border-t border-[var(--border-hairline)] px-3.5 pb-3.5 pt-3 space-y-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopyCode(comp)}
                disabled={!comp.jccCode}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-45"
                title={comp.jccCode ? '复制金铲铲大数据官方阵容码' : '该阵容暂无官方阵容码'}
              >
                <Copy className="h-3.5 w-3.5" />
                {comp.jccCode ? '复制阵容码' : '暂无阵容码'}
              </button>
              {canShareCard && (
                <button
                  type="button"
                  onClick={() => setShareComp(comp)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  title="一键生成高清一图流分享卡片"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  分享图
                </button>
              )}
              {comp.units.length > 0 && (
                <>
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
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    title="带入羁绊试算器"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    试算
                  </button>
                </>
              )}
            </div>

            {isAdminAuthed && onQuickTierChange && comp.source === 'jcc' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/5 px-2.5 py-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold">
                  <Star className="h-3 w-3" />
                  版主定级
                  {comp.tierOverridden && comp.originalTier && (
                    <span className="font-normal text-[var(--text-muted)]">（原 {comp.originalTier}）</span>
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {COMP_TIERS.map((t) => {
                    const active = comp.tier.toUpperCase() === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={savingTierCompId === comp.id}
                        onClick={async () => {
                          setSavingTierCompId(comp.id);
                          try {
                            await onQuickTierChange(comp, t);
                          } finally {
                            setSavingTierCompId(null);
                          }
                        }}
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition disabled:opacity-50 ${
                          active
                            ? tierBadgeStyle(t)
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                  {comp.tierOverridden && (
                    <button
                      type="button"
                      disabled={savingTierCompId === comp.id}
                      onClick={async () => {
                        setSavingTierCompId(comp.id);
                        try {
                          await onQuickTierChange(comp, null);
                        } finally {
                          setSavingTierCompId(null);
                        }
                      }}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]"
                    >
                      恢复
                    </button>
                  )}
                  {onToggleHideComp && (
                    <button
                      type="button"
                      disabled={savingTierCompId === comp.id}
                      onClick={async () => {
                        if (
                          !window.confirm(
                            `确定下架原平台阵容「${comp.name}」吗？\n后续自动抓取只要弈子未更换，这套阵容不会再出现；随时可在后台恢复。`
                          )
                        ) {
                          return;
                        }
                        setSavingTierCompId(comp.id);
                        try {
                          await onToggleHideComp(comp);
                        } finally {
                          setSavingTierCompId(null);
                        }
                      }}
                      className="inline-flex items-center gap-0.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400 disabled:opacity-50"
                    >
                      <EyeOff className="h-3 w-3" />
                      下架
                    </button>
                  )}
                </div>
              </div>
            )}

            {renderCompDetailSections(comp, false)}

            <button
              type="button"
              onClick={() => setExpandedMobileCompId(null)}
              className="flex w-full items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <ChevronUp className="h-3.5 w-3.5" />
              收起详情
            </button>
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
          onClick={onRefreshMeta}
          disabled={refreshing}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
          title="同步最新阵容"
          aria-label="同步最新阵容"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>

        {isAdminAuthed && onOpenAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-indigo-500/35 bg-indigo-500/12 px-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20"
            title="发布或管理版主推荐阵容"
          >
            <Plus className="h-3.5 w-3.5" />
            发布
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', `全部 (${allComps.length})`],
            ...(curatedComps.length > 0 || isAdminAuthed
              ? ([['curated', `版主推荐 (${curatedComps.length})`]] as [CompFilter, string][])
              : []),
            ['strong', 'S/A 强势'],
            ['smeech', '含史密奇'],
            ['fast8', '速升8级'],
            ['reroll', '追三星'],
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

  const desktopPaneHeight =
    latestNotice && onOpenNotices
      ? 'lg:h-[calc(100vh-132px)]'
      : 'lg:h-[calc(100vh-84px)]';

  return (
    <div className="pb-6 lg:pb-0 space-y-2.5 lg:space-y-3">
      {latestNotice && onOpenNotices && (
        <button
          type="button"
          onClick={onOpenNotices}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-left shadow-[var(--shadow-card)] transition hover:border-[var(--accent-blue)] hover:bg-[var(--bg-subtle)]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                latestNotice.kind === 'hotfix'
                  ? 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
                  : 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
              }`}
            >
              {latestNotice.kind === 'hotfix' ? '热修' : '版本'}
            </span>
            <span className="truncate text-xs font-medium text-[var(--text-primary)]">
              {latestNotice.shortTitle}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-[var(--text-muted)]">
            <span className="tabular-nums">{latestNotice.date.slice(5)}</span>
            <span className="inline-flex items-center gap-0.5 font-medium text-[var(--accent-blue)]">
              <Bell className="h-3 w-3" />
              全部公告
              {hasUnreadNotice && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-rose)]" />
              )}
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </button>
      )}

      {/* DESKTOP MASTER-DETAIL WORKSPACE (lg+) */}
      <div
        className={`hidden lg:grid lg:grid-cols-[310px_1fr] xl:grid-cols-[340px_1fr] lg:gap-4 ${desktopPaneHeight}`}
      >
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
                    {c.avgRank != null ? (
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-[var(--text-primary)]">
                        均{c.avgRank.toFixed(2)}
                      </span>
                    ) : c.curated ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                        <Star className="h-2.5 w-2.5" />
                        版主推荐
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                    <span className="truncate">
                      {c.playstyle || '推荐阵容'}
                      {c.hasSmeech ? ' · 史密奇' : ''}
                      {c.curated && c.imageUrl ? ' · 一图流' : ''}
                    </span>
                    {c.top4Rate != null ? (
                      <span className="shrink-0 tabular-nums text-[var(--accent-emerald)]">
                        前四 {(c.top4Rate * 100).toFixed(0)}%
                      </span>
                    ) : c.curated && c.updatedAt ? (
                      <span className="shrink-0 tabular-nums">
                        {c.updatedAt.slice(5, 10)}
                      </span>
                    ) : null}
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
        <div className="space-y-2.5">
          {filtered.map((comp) => renderMobileCompCard(comp))}
          {filtered.length === 0 && (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-10 text-center text-xs text-[var(--text-muted)]">
              没有符合条件的 S19 阵容
            </div>
          )}
        </div>
      </div>

      <ShareCompCardModal
        comp={shareComp}
        data={data}
        onClose={() => setShareComp(null)}
        onToast={onToast}
      />

      {/* Fullscreen Lightbox for Curated Infographic Image */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/90 p-3 sm:p-6 backdrop-blur-xs"
          onClick={() => setLightboxImage(null)}
        >
          <div className="flex items-center justify-between gap-2 pb-2 text-white">
            <span className="truncate text-sm font-semibold">{lightboxImage.title}</span>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              aria-label="关闭大图"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div
            className="flex flex-1 min-h-0 items-center justify-center overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title}
              className="max-h-full max-w-full rounded-lg object-contain"
              onClick={() => setLightboxImage(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
