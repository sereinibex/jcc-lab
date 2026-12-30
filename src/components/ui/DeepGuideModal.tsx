import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Copy,
  X,
  Zap,
} from 'lucide-react';
import type { DeepGuide, DeepGuideStage } from '../../data/deepGuides';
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

interface StageCardProps {
  stage: DeepGuideStage;
  unitsByName: Record<string, S19Unit>;
  traitsByName: Record<string, S19Trait>;
  equipsById: Map<number, S19Equip>;
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onInspectEquip?: (id: number) => void;
}

const StageBoardCard: React.FC<StageCardProps> = ({
  stage,
  unitsByName,
  traitsByName,
  equipsById,
  onInspectUnit,
  onInspectTrait,
  onInspectEquip,
}) => {
  const { active, inactive, nonUniqueCount } = useMemo(() => {
    const act = computeUnitsActiveTraits(stage.units, unitsByName, traitsByName, equipsById);
    const nonUniq = act.filter((t) => !t.trait.isUnique).length;
    const counts: Record<string, number> = {};
    for (const cu of stage.units) {
      const u = unitsByName[cu.name];
      if (!u) continue;
      for (const tr of u.traits) counts[tr] = (counts[tr] || 0) + 1;
    }
    const inact: Array<{ trait: S19Trait; count: number }> = [];
    for (const [name, cnt] of Object.entries(counts)) {
      const tr = traitsByName[name];
      if (tr && !tr.isUnique && cnt < tr.min) {
        inact.push({ trait: tr, count: cnt });
      }
    }
    return { active: act, inactive: inact, nonUniqueCount: nonUniq };
  }, [stage.units, unitsByName, traitsByName, equipsById]);

  return (
    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3 sm:p-5 space-y-3">
      {/* Compact Header: Title + Population pill on one clean row */}
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-[13px] sm:text-[15px] font-bold leading-snug text-[var(--text-primary)]">
            {stage.title}
          </h4>
          <span className="shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-[var(--text-secondary)]">
            {stage.units.length}人口 · {nonUniqueCount}羁绊
          </span>
        </div>
        <p className="text-[11.5px] sm:text-xs leading-relaxed text-[var(--text-secondary)]">
          {stage.subtitle}
        </p>
      </div>

      {/* Full-width 4x7 Hex Board (minimal wrapper padding on mobile so hexes stay big & legible) */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-2.5 sm:px-5 sm:py-4">
        <HexBoardView
          units={stage.units}
          unitsByName={unitsByName}
          equipsById={equipsById}
          onInspectUnit={onInspectUnit}
          onInspectEquip={onInspectEquip}
        />
      </div>

      {/* Active Trait Badges */}
      {active.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {active.map(({ trait, displayCount }) => (
            <button
              key={trait.id}
              type="button"
              onClick={() => onInspectTrait?.(trait.name)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 sm:px-2 py-0.5 sm:py-1 text-[10.5px] sm:text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
            >
              <TraitIcon trait={trait} className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>
                {displayCount} {trait.name}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Emblem Control Rule Callout */}
      {stage.showInactiveEmblemRule && inactive.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)] px-3 py-2 text-[11.5px] sm:text-xs font-semibold text-[var(--accent-emerald)]">
          <Zap className="h-3.5 w-3.5 shrink-0" />
          <span>未激活非单人羁绊仅剩 {inactive.length} 个（史密奇必发其一）：</span>
          {inactive.map(({ trait, count: cnt }) => (
            <button
              key={trait.id}
              type="button"
              onClick={() => onInspectTrait?.(trait.name)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-emerald)]/40 bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-emerald)]"
            >
              <TraitIcon trait={trait} className="h-3 w-3" />
              <span>
                {cnt} {trait.name}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Key Add / Replacement Units */}
      {stage.addSuggestions && stage.addSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">补位卡：</span>
          {stage.addSuggestions.map((uName) => {
            const u = unitsByName[uName];
            if (!u) return null;
            return (
              <button
                key={uName}
                type="button"
                onClick={() => onInspectUnit?.(uName)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-1 pr-2 py-0.5 text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
              >
                <UnitAvatar unit={u} size="xs" />
                <span>{u.name}</span>
                <span className="text-[10px] text-[var(--text-muted)]">{u.cost}费</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Clean Operational Tip */}
      <p className="border-t border-[var(--border-hairline)] pt-2.5 text-[11.5px] sm:text-xs leading-relaxed text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-primary)]">要点：</span>
        {stage.tip}
      </p>
    </div>
  );
};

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
  const [earlyTab, setEarlyTab] = useState(0);
  const [unlockTab, setUnlockTab] = useState(0);
  const [activeNavId, setActiveNavId] = useState('dg-sec-early');

  useEffect(() => {
    if (!open) return;
    if (initialGuideId && guides.some((g) => g.id === initialGuideId)) {
      setSelectedGuideId(initialGuideId);
    } else if (!guides.some((g) => g.id === selectedGuideId) && guides[0]) {
      setSelectedGuideId(guides[0].id);
    }
    setEarlyTab(0);
    setUnlockTab(0);
    setActiveNavId('dg-sec-early');
  }, [open, initialGuideId, guides, selectedGuideId]);

  const guide = useMemo(
    () => guides.find((g) => g.id === selectedGuideId) || guides[0] || null,
    [guides, selectedGuideId],
  );

  useEffect(() => {
    if (!open || !guide) return;
    count('攻略', guide.shortTitle || guide.title);
  }, [open, guide?.id]);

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
  const augmentDescByName = useMemo<Map<string, string>>(
    () => new Map((data.augments || []).map((a) => [a.name, a.desc])),
    [data.augments],
  );

  if (!open || !guide) return null;

  const earlyStages = guide.stages.filter((s) => s.id.startsWith('early-'));
  const unlockStages = guide.stages.filter((s) => s.id.startsWith('unlock-'));
  const lateStages = guide.stages.filter(
    (s) => !s.id.startsWith('early-') && !s.id.startsWith('unlock-'),
  );

  const activeEarly = earlyStages[earlyTab] || earlyStages[0] || null;
  const activeUnlock = unlockStages[unlockTab] || unlockStages[0] || null;

  const cnNum = (index: number) => ['一', '二', '三', '四', '五', '六', '七', '八'][index] || `${index + 1}`;
  let secIdx = 0;
  const earlyCn = activeEarly ? cnNum(secIdx++) : '';
  const unlockCn = activeUnlock ? cnNum(secIdx++) : '';
  const lateCnList = lateStages.map(() => cnNum(secIdx++));
  const equipCn = cnNum(secIdx++);

  const navItems = [
    ...(activeEarly ? [{ id: 'dg-sec-early', short: '前期打工', full: `${earlyCn}、前期打工过渡` }] : []),
    ...(activeUnlock ? [{ id: 'dg-sec-unlock', short: '8级解锁', full: `${unlockCn}、8级解锁公式` }] : []),
    ...lateStages.map((st, idx) => ({
      id: `dg-sec-${st.id}`,
      short: st.tabLabel,
      full: `${lateCnList[idx]}、${st.tabLabel}`,
    })),
    { id: 'dg-sec-equip', short: '装备海克斯', full: `${equipCn}、装备与海克斯` },
  ];

  const scrollToSection = (id: string) => {
    setActiveNavId(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs pt-10 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-full sm:max-h-[92dvh] w-full sm:max-w-3xl lg:max-w-6xl xl:max-w-[1320px] flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header */}
        <div className="flex items-center justify-between gap-2.5 border-b border-[var(--border-hairline)] px-4 sm:px-6 py-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]">
              <BookOpen className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] leading-none ${tierBadgeStyle(guide.tier)}`}>
                  {guide.tier}
                </span>
                <h2 className="truncate text-sm sm:text-base font-bold text-[var(--text-primary)]">
                  <span className="sm:hidden">{guide.compName} · 变阵攻略</span>
                  <span className="hidden sm:inline">{guide.title}</span>
                </h2>
              </div>
              <p className="hidden sm:block truncate text-[11px] text-[var(--text-muted)] mt-0.5">
                适配 {guide.patch} · 更新于 {guide.date} · 点击任意棋子/装备可查详情
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-2.5 sm:px-3 py-1.5 text-[11.5px] sm:text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>复制码</span>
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

        {/* MOBILE Sticky Quick-Jump Chapter Bar (instant 1-tap jump to any phase!) */}
        <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3 py-2 shrink-0">
          {navItems.map((nav) => {
            const active = activeNavId === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => scrollToSection(nav.id)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {nav.short}
              </button>
            );
          })}
        </div>

        {/* Body: Desktop Left TOC + Centered Article Flow */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <aside className="hidden lg:flex w-48 xl:w-52 shrink-0 flex-col gap-1 border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35 p-4 overflow-y-auto">
            <div className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              攻略目录
            </div>
            {navItems.map((nav) => {
              const active = activeNavId === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => scrollToSection(nav.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? 'bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]'
                      : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {nav.full}
                </button>
              );
            })}
          </aside>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 sm:px-8 lg:px-10 py-4 sm:py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            <article className="mx-auto max-w-5xl space-y-6 sm:space-y-7">
              {/* Lead Summary Callout */}
              <div className="rounded-2xl border-l-4 border-[var(--accent-emerald)] border-y border-r border-y-[var(--border-hairline)] border-r-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-3.5 sm:p-4 space-y-2">
                <p className="text-xs sm:text-[13.5px] leading-relaxed text-[var(--text-primary)]">
                  {guide.summary}
                </p>
              </div>

              {/* Chapter 1: Stage 1 Early Game */}
              {activeEarly && (
                <section id="dg-sec-early" className="scroll-mt-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-1.5">
                    <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                      {earlyCn}、前期连胜保血打工（2~3 阶段）
                    </h3>
                    {earlyStages.length > 1 && (
                      <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5">
                        {earlyStages.map((s, idx) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setEarlyTab(idx)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition ${
                              earlyTab === idx
                                ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {s.tabLabel}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <StageBoardCard
                    stage={activeEarly}
                    unitsByName={unitsByName}
                    traitsByName={traitsByName}
                    equipsById={equipsById}
                    onInspectUnit={onInspectUnit}
                    onInspectTrait={onInspectTrait}
                    onInspectEquip={onInspectEquip}
                  />
                </section>
              )}

              {/* Chapter 2: Stage 2 8-slot Smeech Unlock Formulas */}
              {activeUnlock && (
                <section id="dg-sec-unlock" className="scroll-mt-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-1.5">
                    <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                      {unlockCn}、8 人口解锁史密奇公式（3 选 1）
                    </h3>
                    {unlockStages.length > 1 && (
                      <div className="inline-flex flex-wrap rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5">
                        {unlockStages.map((s, idx) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setUnlockTab(idx)}
                            className={`rounded-lg px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition ${
                              unlockTab === idx
                                ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {s.tabLabel}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl border border-[var(--accent-blue)]/30 bg-[var(--accent-blue-soft)] px-3 py-2 text-[11.5px] sm:text-xs leading-relaxed text-[var(--text-primary)]">
                    <b>4-2 左右拉 8 不 D 牌</b>扛血量，双经济最快 <b>4-5 直接上 9</b>；血量告急时果断迫降「爵士天使」或「薇恩」吃分。
                  </div>
                  <StageBoardCard
                    stage={activeUnlock}
                    unitsByName={unitsByName}
                    traitsByName={traitsByName}
                    equipsById={equipsById}
                    onInspectUnit={onInspectUnit}
                    onInspectTrait={onInspectTrait}
                    onInspectEquip={onInspectEquip}
                  />
                </section>
              )}

              {/* Chapters 3 & 4: Lv9 Emblem Control + Final Board */}
              {lateStages.map((st, idx) => (
                <section id={`dg-sec-${st.id}`} key={st.id} className="scroll-mt-3 space-y-2.5">
                  <h3 className="border-b border-[var(--border-hairline)] pb-1.5 text-sm sm:text-base font-bold text-[var(--text-primary)]">
                    {lateCnList[idx]}、{st.phaseBadge}
                  </h3>
                  <StageBoardCard
                    stage={st}
                    unitsByName={unitsByName}
                    traitsByName={traitsByName}
                    equipsById={equipsById}
                    onInspectUnit={onInspectUnit}
                    onInspectTrait={onInspectTrait}
                    onInspectEquip={onInspectEquip}
                  />
                </section>
              ))}

              {/* Final Chapter: Equips & Augments */}
              <section id="dg-sec-equip" className="scroll-mt-3 space-y-3.5">
                <h3 className="border-b border-[var(--border-hairline)] pb-1.5 text-sm sm:text-base font-bold text-[var(--text-primary)]">
                  {equipCn}、核心装备与海克斯优先级
                </h3>

                {/* MOBILE (< sm): Zero-horizontal-scroll clean equip cards */}
                <div className="sm:hidden space-y-2">
                  {guide.equipPlans.map((plan) => {
                    const u = unitsByName[plan.unitName];
                    return (
                      <div
                        key={plan.unitName}
                        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-3 space-y-2"
                      >
                        <button
                          type="button"
                          onClick={() => u && onInspectUnit?.(u.name)}
                          className="flex items-center gap-2 text-left"
                        >
                          {u && <UnitAvatar unit={u} size="xs" />}
                          <span className="text-xs font-bold text-[var(--text-primary)]">{plan.unitName}</span>
                          <span className="text-[11px] text-[var(--text-muted)]">{plan.role}</span>
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10.5px] font-semibold text-[var(--text-muted)]">核心：</span>
                          {plan.primaryIds.map((id) => {
                            const eq = equipsById.get(id);
                            return eq ? (
                              <button
                                key={id}
                                type="button"
                                onClick={() => onInspectEquip?.(eq.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-1 pr-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
                              >
                                <EquipIcon equip={eq} size="xs" />
                                <span>{eq.name}</span>
                              </button>
                            ) : null;
                          })}
                        </div>

                        {plan.altIds.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10.5px] text-[var(--text-muted)]">备选：</span>
                            {plan.altIds.map((id) => {
                              const eq = equipsById.get(id);
                              return eq ? (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => onInspectEquip?.(eq.id)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 pl-1 pr-1.5 py-0.5 text-[10.5px] text-[var(--text-secondary)]"
                                >
                                  <EquipIcon equip={eq} size="xs" />
                                  <span>{eq.name}</span>
                                </button>
                              ) : null;
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* DESKTOP (sm+): Clean tabular equip overview */}
                <div className="hidden sm:block overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] text-[var(--text-muted)]">
                        <th className="py-2.5 px-3.5 font-semibold">弈子 / 定位</th>
                        <th className="py-2.5 px-3 font-semibold">推荐三件套（BiS）</th>
                        <th className="py-2.5 px-3 font-semibold">备选装备</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {guide.equipPlans.map((plan) => {
                        const u = unitsByName[plan.unitName];
                        return (
                          <tr key={plan.unitName} className="align-middle">
                            <td className="py-2.5 px-3.5">
                              <button
                                type="button"
                                onClick={() => u && onInspectUnit?.(u.name)}
                                className="flex items-center gap-2 text-left hover:text-[var(--accent-blue)]"
                              >
                                {u && <UnitAvatar unit={u} size="xs" />}
                                <div>
                                  <div className="font-bold text-[var(--text-primary)] whitespace-nowrap">
                                    {plan.unitName}
                                  </div>
                                  <div className="text-[10.5px] text-[var(--text-muted)] whitespace-nowrap">
                                    {plan.role}
                                  </div>
                                </div>
                              </button>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {plan.primaryIds.map((id) => {
                                  const eq = equipsById.get(id);
                                  return eq ? (
                                    <button
                                      key={id}
                                      type="button"
                                      onClick={() => onInspectEquip?.(eq.id)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pr-2 pl-1 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                                    >
                                      <EquipIcon equip={eq} size="xs" />
                                      <span>{eq.name}</span>
                                    </button>
                                  ) : null;
                                })}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap items-center gap-1">
                                {plan.altIds.map((id) => {
                                  const eq = equipsById.get(id);
                                  return eq ? (
                                    <button
                                      key={id}
                                      type="button"
                                      onClick={() => onInspectEquip?.(eq.id)}
                                      title={eq.name}
                                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-1.5 py-0.5 text-[10.5px] text-[var(--text-secondary)] hover:border-[var(--accent-blue)] hover:text-[var(--text-primary)]"
                                    >
                                      <EquipIcon equip={eq} size="xs" />
                                      <span>{eq.name}</span>
                                    </button>
                                  ) : null;
                                })}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Augments List */}
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3.5 sm:p-4 space-y-2">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    海克斯强化推荐（双经济起步）
                  </div>
                  <p className="text-[11.5px] sm:text-xs leading-relaxed text-[var(--text-secondary)]">
                    {guide.augments.tip}
                  </p>
                  <div className="space-y-1.5 text-xs pt-0.5">
                    {[
                      {
                        label: '银色',
                        items: guide.augments.silver,
                        cls: 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-strong)]',
                      },
                      {
                        label: '金色',
                        items: guide.augments.gold,
                        cls: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber)]/35',
                      },
                      {
                        label: '彩色',
                        items: guide.augments.prismatic,
                        cls: 'bg-[var(--accent-purple-soft)] text-[var(--accent-purple)] border-[var(--accent-purple)]/35',
                      },
                    ].map((row) => (
                      <div key={row.label} className="flex flex-wrap items-center gap-1.5">
                        <span className="w-8 shrink-0 text-[11px] font-semibold text-[var(--text-muted)]">
                          {row.label}
                        </span>
                        {row.items.map((name) => (
                          <span
                            key={name}
                            title={augmentDescByName.get(name) || undefined}
                            className={`rounded-md border px-2 py-0.5 text-[11px] sm:text-[11.5px] font-semibold ${row.cls}`}
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
};
