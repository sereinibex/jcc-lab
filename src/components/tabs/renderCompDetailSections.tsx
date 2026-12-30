import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  Gift,
  Image as ImageIcon,
  Lock,
  Shield,
  Zap,
  ZoomIn
} from 'lucide-react';
import { findDeepGuideForComp } from '../../data/deepGuides';
import {
  classifyCompGear,
  computeCompActiveTraits,
  computeUnitsActiveTraits,
  getCompRewardTables,
  hasOfficialStrategy,
} from '../../engine/compAnalyzer';
import { reconcileCompBoard } from '../../engine/boardPositioner';
import type {
  MetaComp,
  S19Equip
} from '../../types/s19';
import {
  TraitIcon,
  UnitAvatar
} from '../ui/Common';
import { EquipIcon } from '../ui/DetailModals';
import { HexBoardView } from '../ui/HexBoardView';
import { RewardTableView } from '../ui/RewardTableView';
import { CompAugments } from './CompAugments';
import { type CompsModel } from './useComps';

export const renderCompDetailSections = (model: CompsModel, comp: MetaComp, isSplitDesktop: boolean) => {
  const {
    augmentsById, boardStageMap, canShareCard, data, equipsById, expandedRewardKey,
    expandedUnlockKey, guideStageMap, handleSaveInfographic, mobileTransitionOpenId, onInspectEquip,
    onInspectTrait, onInspectUnit, onOpenDeepGuide, onSendCompToSandbox, savingImageUrl,
    setBoardStageMap, setExpandedRewardKey, setExpandedUnlockKey, setGuideStageMap,
    setLightboxImage, setMobileTransitionOpenId, traitsByName, unitsByName,
  } = model;
  const deepGuide = findDeepGuideForComp(comp.name);
  const selectedGuideStageId = guideStageMap[comp.id] || 'comp';
  const activeGuideStage =
    deepGuide && selectedGuideStageId !== 'comp'
      ? deepGuide.stages.find((s) => s.id === selectedGuideStageId) || null
      : null;
  const activeGuideStageTraits = activeGuideStage
    ? computeUnitsActiveTraits(activeGuideStage.units, unitsByName, traitsByName, equipsById)
    : [];
  const compTraits = computeCompActiveTraits(comp, unitsByName, traitsByName, equipsById);
  const gearedList = classifyCompGear(comp, unitsByName, equipsById);
  const gearByUnitName = new Map(gearedList.map((g) => [g.unit.name, g]));
  const officialStrategy = hasOfficialStrategy(comp) ? comp.strategy! : null;
  const reconciledFinal = reconcileCompBoard(comp, unitsByName, equipsById);
  const finalPosUnits = reconciledFinal.units;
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
    ? computeUnitsActiveTraits(earlyUnits, unitsByName, traitsByName, equipsById)
    : [];
  const showTransitions = isSplitDesktop || mobileTransitionOpenId === comp.id;
  const unlockInfoOpenKey = expandedUnlockKey?.startsWith(`${comp.id}:`)
    ? expandedUnlockKey.slice(comp.id.length + 1)
    : null;
  const activeUnlockUnit = unlockInfoOpenKey ? unitsByName[unlockInfoOpenKey] : null;
  const matchingRewardTables = getCompRewardTables(comp, compTraits, data.rewardTables, augmentsById);
  const rewardOpenId = expandedRewardKey?.startsWith(`${comp.id}:`)
    ? expandedRewardKey.slice(comp.id.length + 1)
    : null;
  const activeRewardTable = rewardOpenId
    ? matchingRewardTables.find((rt) => rt.id === rewardOpenId) || null
    : null;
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

      {/* Official 4x7 Hex Board Positioning (+ optional multi-stage Deep Guide switcher) */}
      {(hasBoardPos || Boolean(deepGuide)) && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {activeGuideStage ? activeGuideStage.phaseBadge : '推荐站位'}
              </span>
              {!activeGuideStage && boardStage === 'final' && reconciledFinal.mode !== 'official' && (
                <span
                  title={
                    reconciledFinal.mode === 'patched'
                      ? `已保留官方站位，并为新增弈子（${reconciledFinal.autoFilledNames.join('、')}）智能补位，实战请按对位灵活调整`
                      : '源站暂无固定站位，已按弈子射程与定位自动排布参考站位，实战请按对位灵活调整'
                  }
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
                >
                  {reconciledFinal.mode === 'patched' ? '智能补位' : '智能参考站位'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {deepGuide && onOpenDeepGuide && (
                <button
                  type="button"
                  onClick={() => onOpenDeepGuide(deepGuide.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-emerald)] transition hover:opacity-90"
                >
                  <BookOpen className="h-3 w-3" />
                  完整图文攻略
                </button>
              )}
              {!deepGuide && finalPosUnits.length > 0 && earlyPosUnits.length > 0 && (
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
          </div>

          {deepGuide && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setGuideStageMap((m) => ({ ...m, [comp.id]: 'comp' }))}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  !activeGuideStage
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                成型站位
              </button>
              {deepGuide.stages.map((st) => {
                const active = activeGuideStage?.id === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setGuideStageMap((m) => ({ ...m, [comp.id]: st.id }))}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {st.tabLabel}
                  </button>
                );
              })}
            </div>
          )}

          <HexBoardView
            units={
              activeGuideStage
                ? activeGuideStage.units
                : boardStage === 'early'
                  ? earlyPosUnits
                  : finalPosUnits
            }
            unitsByName={unitsByName}
            equipsById={equipsById}
            fallbackEquipsByUnit={
              !activeGuideStage && boardStage === 'final' ? fallbackEquipsByUnit : undefined
            }
            onInspectUnit={onInspectUnit}
            onInspectEquip={onInspectEquip}
          />

          {activeGuideStage && (
            <div className="space-y-2 border-t border-[var(--border-hairline)] pt-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {activeGuideStage.title}
                </span>
                <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                  {activeGuideStage.units.length} 人口 ·{' '}
                  {activeGuideStageTraits.filter((t) => !t.trait.isUnique).length} 非单人羁绊
                </span>
              </div>

              {activeGuideStageTraits.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {activeGuideStageTraits.map(({ trait, displayCount }) => (
                    <button
                      key={trait.id}
                      type="button"
                      onClick={() => onInspectTrait?.(trait.name)}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                    >
                      <TraitIcon trait={trait} className="h-3 w-3" />
                      <span>
                        {displayCount} {trait.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {activeGuideStage.showInactiveEmblemRule && (
                <div className="flex items-center gap-1.5 rounded-lg border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-emerald)]">
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  <span>未激活非单人羁绊仅剩「1 主宰 + 1 迅击鼓手」→ 史密奇必发其一！</span>
                </div>
              )}

              {activeGuideStage.addSuggestions && activeGuideStage.addSuggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] font-semibold text-[var(--text-muted)]">补位卡：</span>
                  {activeGuideStage.addSuggestions.map((uName) => {
                    const u = unitsByName[uName];
                    if (!u) return null;
                    return (
                      <button
                        key={uName}
                        type="button"
                        onClick={() => onInspectUnit?.(uName)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-1 pr-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
                      >
                        <UnitAvatar unit={u} size="xs" />
                        <span>{u.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                {activeGuideStage.tip}
              </p>
            </div>
          )}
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

      {/* Curated Infographic Showcase (一图流攻略) */}
      {comp.imageUrl && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-amber-500 to-rose-500 text-white">
                <ImageIcon className="h-3 w-3" />
              </span>
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                一图流攻略
              </span>
              <span className="rounded-md bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-amber)]">
                一图看懂
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {canShareCard && (
                <button
                  type="button"
                  disabled={savingImageUrl === comp.imageUrl}
                  onClick={() => void handleSaveInfographic(comp.imageUrl!, comp.name)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                >
                  <Download className="h-3 w-3" />
                  {savingImageUrl === comp.imageUrl ? '保存中…' : '保存原图'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setLightboxImage({ url: comp.imageUrl!, title: comp.name })}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-solid)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-solid-fg)] hover:opacity-90"
              >
                <ZoomIn className="h-3 w-3" />
                全屏看图
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLightboxImage({ url: comp.imageUrl!, title: comp.name })}
            className="group relative block w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[#0d0d0e]"
            title="点击全屏放大查看高清一图流"
          >
            <img
              src={comp.imageUrl}
              alt={`${comp.name} 一图流攻略`}
              loading="lazy"
              className="max-h-[560px] w-full object-contain transition duration-200 group-hover:scale-[1.005]"
            />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-black/65 px-2 py-1 text-[10px] font-medium text-white/95 backdrop-blur-xs opacity-90 transition group-hover:opacity-100">
              <ZoomIn className="h-3 w-3" />
              点击放大原图
            </span>
          </button>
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

      <CompAugments model={model} comp={comp} />

      {/* Inline Stacked Reward Tables Helper */}
      {matchingRewardTables.length > 0 && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <Gift className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
              本阵层数奖励表：
            </span>
            {matchingRewardTables.map((rt) => {
              const active = rewardOpenId === rt.id;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() =>
                    setExpandedRewardKey(active ? null : `${comp.id}:${rt.id}`)
                  }
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium transition ${
                    active
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-amber)]'
                  }`}
                >
                  <span>{rt.name}</span>
                  <span className="opacity-70 text-[10px]">({rt.tiers.length}档)</span>
                </button>
              );
            })}
          </div>
          {activeRewardTable && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
              <RewardTableView
                table={activeRewardTable}
                data={data}
                compact
                onOpenEquip={onInspectEquip}
                onOpenUnit={onInspectUnit}
              />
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
