import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Copy,
  Layers,
  Shield,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type { DeepGuide } from '../../data/deepGuides';
import { copyTextToClipboard } from '../../engine/clipboard';
import { computeUnitsActiveTraits } from '../../engine/compAnalyzer';
import { count } from '../../engine/operations';
import type { S19Data, S19Equip, S19Trait, S19Unit } from '../../types/s19';
import { TraitIcon, UnitAvatar } from './Common';
import { EquipIcon } from './EquipBadges';
import { HexBoardView } from './HexBoardView';
import { tierBadgeStyle } from '../tabs/CompsTypes';

interface DeepGuideModalProps {
  open: boolean;
  guides: DeepGuide[];
  initialGuideId?: string | null;
  data: S19Data;
  onClose: () => void;
  onJumpToComp?: (compName: string) => void;
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onInspectEquip?: (id: number) => void;
  onToast: (msg: string) => void;
}

export const DeepGuideModal: React.FC<DeepGuideModalProps> = ({
  open,
  guides,
  initialGuideId,
  data,
  onClose,
  onJumpToComp,
  onInspectUnit,
  onInspectTrait,
  onInspectEquip,
  onToast,
}) => {
  const [selectedGuideId, setSelectedGuideId] = useState<string>(
    initialGuideId || guides[0]?.id || '',
  );
  const [activeStageId, setActiveStageId] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    if (initialGuideId && guides.some((g) => g.id === initialGuideId)) {
      setSelectedGuideId(initialGuideId);
    } else if (!guides.some((g) => g.id === selectedGuideId) && guides[0]) {
      setSelectedGuideId(guides[0].id);
    }
  }, [open, initialGuideId, guides, selectedGuideId]);

  const guide = useMemo(
    () => guides.find((g) => g.id === selectedGuideId) || guides[0] || null,
    [guides, selectedGuideId],
  );

  useEffect(() => {
    if (!guide) return;
    // Default to the first stage when switching guides (or keep valid selection)
    if (!guide.stages.some((s) => s.id === activeStageId)) {
      setActiveStageId(guide.stages[0]?.id || '');
    }
  }, [guide, activeStageId]);

  const unitsByName = useMemo<Record<string, S19Unit>>(
    () => Object.fromEntries(data.units.map((u) => [u.name, u])),
    [data.units],
  );
  const traitsByName = useMemo<Record<string, S19Trait>>(
    () => Object.fromEntries(data.traits.map((t) => [t.name, t])),
    [data.traits],
  );
  const equipsById = useMemo<Map<number, S19Equip>>(
    () => new Map((data.equips || []).map((e) => [e.id, e])),
    [data.equips],
  );

  const stage = useMemo(
    () => guide?.stages.find((s) => s.id === activeStageId) || guide?.stages[0] || null,
    [guide, activeStageId],
  );

  const stageTraitInfo = useMemo(() => {
    if (!stage) return { active: [], inactive: [], nonUniqueCount: 0 };
    const active = computeUnitsActiveTraits(stage.units, unitsByName, traitsByName, equipsById);
    const nonUniqueCount = active.filter((t) => !t.trait.isUnique).length;
    const counts: Record<string, number> = {};
    for (const cu of stage.units) {
      const u = unitsByName[cu.name];
      if (!u) continue;
      for (const tr of u.traits) counts[tr] = (counts[tr] || 0) + 1;
    }
    const inactive: Array<{ trait: S19Trait; count: number }> = [];
    for (const [name, cnt] of Object.entries(counts)) {
      const tr = traitsByName[name];
      if (tr && !tr.isUnique && cnt < tr.min) {
        inactive.push({ trait: tr, count: cnt });
      }
    }
    return { active, inactive, nonUniqueCount };
  }, [stage, unitsByName, traitsByName, equipsById]);

  if (!open || !guide || !stage) return null;

  const handleCopyCode = async () => {
    const ok = await copyTextToClipboard(guide.jccCode);
    if (ok) {
      count('复制', guide.compName);
      onToast(`已复制「${guide.compName}」金铲铲阵容码`);
    } else {
      onToast(`阵容码：${guide.jccCode}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs pt-12 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-full sm:max-h-[90dvh] w-full max-w-md sm:max-w-3xl lg:max-w-5xl flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 sm:px-6 py-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]">
              <BookOpen className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`rounded-md px-1.5 py-0.5 text-[10px] leading-none ${tierBadgeStyle(guide.tier)}`}>
                  {guide.tier}
                </span>
                <h2 className="truncate text-sm sm:text-base font-bold text-[var(--text-primary)]">
                  {guide.title}
                </h2>
              </div>
              <p className="truncate text-[11px] text-[var(--text-muted)] mt-0.5">
                适配 {guide.patch} 版本 · 更新于 {guide.date} · 点击任意棋子/装备/羁绊可查看详情
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="hidden sm:inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
            >
              <Copy className="h-3.5 w-3.5" />
              复制阵容码
            </button>
            {onJumpToComp && (
              <button
                type="button"
                onClick={() => {
                  onJumpToComp(guide.compName);
                  onClose();
                }}
                className="hidden md:inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                去阵容页
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭攻略"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Guide Switcher when multiple guides exist */}
        {guides.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-4 sm:px-6 py-2 shrink-0">
            {guides.map((g) => {
              const active = g.id === guide.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGuideId(g.id)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  [{g.tier}] {g.shortTitle}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-5">
          {/* Mobile Quick Actions */}
          <div className="flex sm:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] py-2 text-xs font-semibold text-[var(--accent-solid-fg)]"
            >
              <Copy className="h-3.5 w-3.5" />
              复制阵容码
            </button>
            {onJumpToComp && (
              <button
                type="button"
                onClick={() => {
                  onJumpToComp(guide.compName);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
              >
                去阵容页
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Core Summary & Highlights */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-4 space-y-2.5">
            <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--text-primary)]">
              {guide.summary}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 pt-1">
              {guide.highlights.map((hl, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--text-secondary)]"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-emerald-soft)] text-[10px] font-bold text-[var(--accent-emerald)]">
                    {idx + 1}
                  </span>
                  <span>{hl}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Stage-by-Stage 4x7 Hex Board Section */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:p-5 space-y-3.5 shadow-[var(--shadow-card)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--accent-emerald)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">分阶段变阵与实战站位</h3>
              </div>
              <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                {stage.units.length} 人口 · {stageTraitInfo.nonUniqueCount} 非单人羁绊
              </span>
            </div>

            {/* Stage Selector Pills */}
            <div className="flex flex-wrap gap-1.5">
              {guide.stages.map((s) => {
                const active = s.id === stage.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveStageId(s.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] shadow-xs'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {s.tabLabel}
                  </button>
                );
              })}
            </div>

            {/* Active Stage Board + Context */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-4 items-start pt-1">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 p-3 sm:p-4">
                <HexBoardView
                  units={stage.units}
                  unitsByName={unitsByName}
                  equipsById={equipsById}
                  onInspectUnit={onInspectUnit}
                  onInspectEquip={onInspectEquip}
                />
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <span className="inline-block rounded-full bg-[var(--accent-blue-soft)] px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--accent-blue)]">
                    {stage.phaseBadge}
                  </span>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">{stage.title}</h4>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {stage.subtitle}
                  </p>
                </div>

                {/* Active Traits for this Stage */}
                {stageTraitInfo.active.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">当前激活羁绊</div>
                    <div className="flex flex-wrap gap-1.5">
                      {stageTraitInfo.active.map(({ trait, displayCount }) => (
                        <button
                          key={trait.id}
                          type="button"
                          onClick={() => onInspectTrait?.(trait.name)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                        >
                          <TraitIcon trait={trait} className="h-3.5 w-3.5" />
                          <span>
                            {displayCount} {trait.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Emblem Control Highlight */}
                {stage.showInactiveEmblemRule && stageTraitInfo.inactive.length > 0 && (
                  <div className="rounded-xl border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)] p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-emerald)]">
                      <Zap className="h-3.5 w-3.5" />
                      <span>
                        未激活非单人羁绊仅剩 {stageTraitInfo.inactive.length} 个（史密奇必发其一）
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {stageTraitInfo.inactive.map(({ trait, count: cnt }) => (
                        <button
                          key={trait.id}
                          type="button"
                          onClick={() => onInspectTrait?.(trait.name)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-emerald)] border border-[var(--accent-emerald)]/35"
                        >
                          <TraitIcon trait={trait} className="h-3.5 w-3.5" />
                          <span>
                            {cnt} {trait.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add / Replacement Unit Suggestions */}
                {stage.addSuggestions && stage.addSuggestions.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">关键补位 / 替换弈子</div>
                    <div className="flex flex-wrap gap-1.5">
                      {stage.addSuggestions.map((uName) => {
                        const u = unitsByName[uName];
                        if (!u) return null;
                        return (
                          <button
                            key={uName}
                            type="button"
                            onClick={() => onInspectUnit?.(uName)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-1 pr-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                          >
                            <UnitAvatar unit={u} size="xs" />
                            <span>{u.name}</span>
                            <span className="text-[10px] text-[var(--text-muted)]">{u.cost}费</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Stage Operational Tip */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/80 p-3 text-xs leading-relaxed text-[var(--text-primary)]">
                  <span className="font-semibold text-[var(--accent-amber)]">本阶段要点：</span>
                  {stage.tip}
                </div>
              </div>
            </div>
          </section>

          {/* Bottom 2-Column Details: Equips + Augments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Equip Plans */}
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[var(--accent-amber)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">核心装备与备选替换</h3>
              </div>
              <div className="space-y-2.5">
                {guide.equipPlans.map((plan) => {
                  const u = unitsByName[plan.unitName];
                  return (
                    <div
                      key={plan.unitName}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => u && onInspectUnit?.(u.name)}
                          className="flex items-center gap-2 text-left hover:text-[var(--accent-blue)]"
                        >
                          {u && <UnitAvatar unit={u} size="xs" />}
                          <div>
                            <div className="text-xs font-bold text-[var(--text-primary)]">{plan.unitName}</div>
                            <div className="text-[10.5px] text-[var(--text-muted)]">{plan.role}</div>
                          </div>
                        </button>
                        <div className="flex items-center gap-1.5">
                          <div className="flex items-center gap-1">
                            {plan.primaryIds.map((id) => {
                              const eq = equipsById.get(id);
                              return eq ? (
                                <EquipIcon
                                  key={id}
                                  equip={eq}
                                  size="sm"
                                  onClick={() => onInspectEquip?.(eq.id)}
                                />
                              ) : null;
                            })}
                          </div>
                          {plan.altIds.length > 0 && (
                            <>
                              <span className="text-[10px] text-[var(--text-muted)]">备选</span>
                              <div className="flex items-center gap-1 opacity-85">
                                {plan.altIds.map((id) => {
                                  const eq = equipsById.get(id);
                                  return eq ? (
                                    <EquipIcon
                                      key={id}
                                      equip={eq}
                                      size="xs"
                                      onClick={() => onInspectEquip?.(eq.id)}
                                    />
                                  ) : null;
                                })}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                      {plan.note && (
                        <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                          {plan.note}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Augment Recommendations */}
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--accent-purple)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">海克斯强化推荐</h3>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {guide.augments.tip}
              </p>
              <div className="space-y-2.5">
                {[
                  {
                    label: '银色海克斯',
                    items: guide.augments.silver,
                    cls: 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]',
                  },
                  {
                    label: '金色海克斯',
                    items: guide.augments.gold,
                    cls: 'border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
                  },
                  {
                    label: '彩色海克斯',
                    items: guide.augments.prismatic,
                    cls: 'border-[var(--accent-purple)]/35 bg-[var(--accent-purple-soft)] text-[var(--accent-purple)]',
                  },
                ].map((tierGroup) => (
                  <div
                    key={tierGroup.label}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-1.5"
                  >
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {tierGroup.label}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tierGroup.items.map((name) => (
                        <span
                          key={name}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${tierGroup.cls}`}
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
