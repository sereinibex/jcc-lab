import {
  ChevronDown,
  ChevronUp,
  Copy,
  Shield,
  Sparkles
} from 'lucide-react';
import type { S19Equip } from '../../types/s19';
import { TraitIcon, UnitAvatar } from '../ui/Common';
import { EquipIcon } from '../ui/DetailModals';
import { HexBoardView } from '../ui/HexBoardView';
import { type OverlayModel } from './useOverlay';

export function OverlayCompDetail({ model }: { model: OverlayModel }) {
  const {
    activeBoardStage, boardOpen, copyCompJccCode, equipsById, onInspectEquip, onInspectTrait,
    onInspectUnit, onSendCompToPivot, selectedComp, selectedCompBoardData, selectedCompEarlyTraits,
    selectedCompGearMap, selectedCompStrategy, selectedCompTraits, setBoardOpen, setBoardStage,
    setTransitionOpen, transitionOpen, unitsByName,
  } = model;
  return (
    <section className="flex-1 min-w-0 min-h-0 overflow-y-auto p-2.5 space-y-2.5">
      {selectedComp ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2.5 shadow-[var(--shadow-card)]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="rounded bg-[var(--accent-solid)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--accent-solid-fg)]">
                  {selectedComp.source === 'custom' ? '收藏' : selectedComp.tier}
                </span>
                <span className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {selectedComp.name}
                </span>
              </div>
              {selectedComp.playstyle && (
                <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                  {selectedComp.playstyle}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
              {selectedComp.avgRank != null ? `均名 ${selectedComp.avgRank.toFixed(2)} · ` : ''}
              {selectedComp.top4Rate != null ? `前四 ${(selectedComp.top4Rate * 100).toFixed(1)}% · ` : ''}
              {selectedComp.top1Rate != null ? `登顶 ${(selectedComp.top1Rate * 100).toFixed(1)}%` : ''}
            </div>
          </div>

          {selectedCompTraits.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {selectedCompTraits.map(({ trait, displayCount }) => (
                <button
                  key={trait.id}
                  type="button"
                  onClick={() => onInspectTrait(trait.name)}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent-blue)]"
                >
                  <TraitIcon trait={trait} className="h-3 w-3" />
                  <span>
                    {displayCount} {trait.name}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Board Units Grid */}
          <div className="grid grid-cols-5 gap-1.5">
            {selectedComp.units.map((cu) => {
              const u = unitsByName[cu.name];
              if (!u) return null;
              const eqIds = cu.equipIds || [];
              const gear = selectedCompGearMap.get(u.name);
              const badge =
                gear?.roleTag === '主C'
                  ? 'C'
                  : gear?.roleTag === '主坦' || gear?.roleTag === '主坦推荐'
                    ? '坦'
                    : null;
              return (
                <button
                  key={cu.name}
                  type="button"
                  onClick={() => onInspectUnit(u.name)}
                  className={`relative flex flex-col items-center rounded-lg border p-1 hover:border-[var(--accent-blue)] ${
                    gear?.roleTag === '主C' || cu.isCarry
                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                      : badge === '坦'
                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  {badge && (
                    <span
                      className={`absolute -top-1 right-0.5 z-10 rounded px-1 text-[8px] font-bold text-white ${
                        badge === '坦' ? 'bg-[var(--accent-blue)]' : 'bg-[var(--accent-amber)]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                  {cu.isThreeStar && (
                    <span className="absolute -top-1 left-0.5 z-10 rounded bg-[var(--accent-amber)] px-1 text-[8px] font-bold text-white">
                      ★★★
                    </span>
                  )}
                  <UnitAvatar unit={u} size="sm" />
                  {eqIds.length > 0 && (
                    <div className="-mt-1 z-10 flex gap-0.5">
                      {eqIds.map((eid) => {
                        const eq = equipsById.get(eid);
                        return eq ? (
                          <EquipIcon
                            key={eid}
                            equip={eq}
                            size="xs"
                            onClick={() => onInspectEquip(eq.id)}
                          />
                        ) : null;
                      })}
                    </div>
                  )}
                  <span className="mt-0.5 w-full truncate text-center text-[11px] font-medium text-[var(--text-primary)]">
                    {cu.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Curated Infographic & Notes */}
          {selectedComp.imageUrl && (
            <div className="overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
              <img
                src={selectedComp.imageUrl}
                alt={`${selectedComp.name} 一图流`}
                className="w-full object-contain"
              />
            </div>
          )}
          {selectedComp.notes && (
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 text-[11px] leading-relaxed whitespace-pre-wrap text-[var(--text-secondary)]">
              {selectedComp.notes}
            </div>
          )}

          {/* Official 4x7 Hex Board Positioning */}
          {selectedCompBoardData && (
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setBoardOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-primary)]"
                >
                  <span>推荐站位</span>
                  {activeBoardStage === 'final' && selectedCompBoardData.boardMode !== 'official' && (
                    <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1 py-0 text-[9px] font-medium text-[var(--text-muted)]">
                      {selectedCompBoardData.boardMode === 'patched' ? '补位' : '参考'}
                    </span>
                  )}
                  {boardOpen ? (
                    <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  )}
                </button>
                {boardOpen &&
                  selectedCompBoardData.finalPos.length > 0 &&
                  selectedCompBoardData.earlyPos.length > 0 && (
                    <div className="inline-flex rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setBoardStage('final')}
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          activeBoardStage === 'final'
                            ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        成型
                      </button>
                      <button
                        type="button"
                        onClick={() => setBoardStage('early')}
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          activeBoardStage === 'early'
                            ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        前期
                      </button>
                    </div>
                  )}
              </div>

              {boardOpen && (
                <HexBoardView
                  compact
                  units={
                    activeBoardStage === 'early'
                      ? selectedCompBoardData.earlyPos
                      : selectedCompBoardData.finalPos
                  }
                  unitsByName={unitsByName}
                  equipsById={equipsById}
                  fallbackEquipsByUnit={
                    activeBoardStage === 'final'
                      ? selectedCompBoardData.fallbackEquips
                      : undefined
                  }
                  onInspectUnit={onInspectUnit}
                  onInspectEquip={onInspectEquip}
                />
              )}
            </div>
          )}

          {/* Official Early Transition & Strategy Notes */}
          {selectedCompStrategy &&
            (selectedCompStrategy.earlyUnits?.length ||
              selectedCompStrategy.open ||
              selectedCompStrategy.core ||
              selectedCompStrategy.earlyDesc ||
              selectedCompStrategy.midDesc ||
              selectedCompStrategy.finalDesc) && (
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1.5">
              <button
                type="button"
                onClick={() => setTransitionOpen((v) => !v)}
                className="flex w-full items-center justify-between text-left text-[11px] font-semibold text-[var(--text-primary)]"
              >
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                  前期过渡与运营思路
                </span>
                {transitionOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                )}
              </button>

              {transitionOpen && (
                <div className="space-y-1.5 pt-0.5">
                  {selectedCompStrategy.earlyUnits &&
                    selectedCompStrategy.earlyUnits.length > 0 && (
                      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 space-y-1">
                        <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                          前期过渡推荐（{selectedCompStrategy.earlyUnits.length} 弈子）
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {selectedCompStrategy.earlyUnits.map((eu) => {
                            const u = unitsByName[eu.name];
                            if (!u) return null;
                            const eqList = (eu.equipIds || [])
                              .map((id) => equipsById.get(id))
                              .filter((x): x is S19Equip => Boolean(x));
                            return (
                              <div
                                key={u.id}
                                className="flex flex-col items-center rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1 py-0.5 text-[10px]"
                              >
                                <button
                                  type="button"
                                  onClick={() => onInspectUnit(u.name)}
                                  className="flex items-center gap-1 hover:text-[var(--accent-blue)]"
                                >
                                  <UnitAvatar unit={u} size="xs" />
                                  <span>{u.name}</span>
                                </button>
                                {eqList.length > 0 && (
                                  <div className="mt-0.5 flex items-center gap-0.5">
                                    {eqList.map((eq) => (
                                      <button
                                        key={eq.id}
                                        type="button"
                                        onClick={() => onInspectEquip(eq.id)}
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
                        {selectedCompEarlyTraits.length > 0 && (
                          <div className="flex flex-wrap gap-1 text-[10px] text-[var(--text-muted)]">
                            {selectedCompEarlyTraits.map(({ trait, displayCount }) => (
                              <span key={trait.id}>
                                {displayCount} {trait.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                  {(selectedCompStrategy.open ||
                    selectedCompStrategy.core ||
                    selectedCompStrategy.earlyDesc ||
                    selectedCompStrategy.midDesc ||
                    selectedCompStrategy.finalDesc) && (
                    <div className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                      {[
                        ['开局', selectedCompStrategy.open],
                        ['核心', selectedCompStrategy.core],
                        ['前期', selectedCompStrategy.earlyDesc],
                        ['中期', selectedCompStrategy.midDesc],
                        ['后期', selectedCompStrategy.finalDesc],
                      ]
                        .filter(([, text]) => Boolean(text))
                        .map(([label, text]) => (
                          <div key={label} className="whitespace-pre-line">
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

          {selectedComp.unlockUnits.length > 0 && (
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 space-y-1 text-[11px]">
              {selectedComp.unlockUnits.map((uName) => (
                <div key={uName} className="text-[var(--text-secondary)]">
                  <b className="text-[var(--accent-blue)]">{uName}：</b>
                  {unitsByName[uName]?.unlockDesc}
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => copyCompJccCode(selectedComp)}
              disabled={!selectedComp.jccCode}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 text-xs font-medium text-[var(--text-primary)] disabled:opacity-45"
            >
              <Copy className="h-3.5 w-3.5" />
              {selectedComp.jccCode ? '复制阵容码' : '暂无阵容码'}
            </button>
            <button
              type="button"
              onClick={() =>
                onSendCompToPivot(
                  selectedComp.units.map((u) => u.name),
                  selectedComp.units.filter((u) => u.isThreeStar).map((u) => u.name)
                )
              }
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--accent-solid)] py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              改阵解锁史密奇
            </button>
          </div>
        </div>
      ) : (
        <div className="py-8 text-center text-xs text-[var(--text-muted)]">无匹配阵容</div>
      )}
    </section>
  );
}
