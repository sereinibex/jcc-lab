import {
  Check,
  ChevronDown,
  ChevronUp,
  Search,
  X
} from 'lucide-react';
import { UnitAvatar } from './Common';
import { EquipIcon } from './DetailModals';
import { type AdminModel } from './useAdmin';

export function AdminBoardEditor({ model }: { model: AdminModel }) {
  const {
    activeEditUnit, activeEditUnitName, assignUnitPos, availableCosts, boardEditorOpen, equipSearch,
    equipsById, filteredEquips, filteredUnits, onToast, removeUnitEquipAt, selectedUnits,
    setActiveEditUnitName, setBoardEditorOpen, setEquipSearch, setUnitCostFilter, setUnitPickerOpen,
    setUnitSearch, toggleUnitEquip, toggleUnitFlag, toggleUnitSelection, unitCostFilter, unitPickerOpen,
    unitPickerRef, unitSearch, unitsByName,
  } = model;
  return (
    <div
      ref={unitPickerRef}
      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 overflow-hidden"
    >
      <button
        type="button"
        onClick={() => {
          setUnitPickerOpen((v) => {
            const next = !v;
            if (next) {
              window.setTimeout(() => {
                unitPickerRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'nearest',
                });
              }, 50);
            }
            return next;
          });
        }}
        className="flex w-full items-center justify-between px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
      >
        <span>
          成型弈子 / 装备 / 站位（已选 {selectedUnits.length}，不传图也可直接手动选）
        </span>
        {unitPickerOpen ? (
          <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
        )}
      </button>

      {/* Selected Units Strip */}
      {selectedUnits.length > 0 && (
        <div className="border-t border-[var(--border-hairline)] px-3 py-2 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedUnits.map((su) => {
              const u = unitsByName.get(su.name);
              const isEditingThis = activeEditUnitName === su.name;
              return (
                <div
                  key={su.name}
                  className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[11px] transition ${
                    isEditingThis
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                      : su.isCarry
                        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                  }`}
                >
                  {u && <UnitAvatar unit={u} size="xs" />}
                  <button
                    type="button"
                    onClick={() =>
                      setActiveEditUnitName((cur) =>
                        cur === su.name ? null : su.name
                      )
                    }
                    className="font-medium text-[var(--text-primary)]"
                    title="点击配置主C / 三星 / 装备 / 站位"
                  >
                    {su.name}
                    {su.isThreeStar ? ' ★★★' : su.isCarry ? ' (C)' : ''}
                  </button>
                  {(su.equipIds?.length || 0) > 0 && (
                    <span className="flex items-center gap-0.5">
                      {su.equipIds!.map((eid, eIdx) => {
                        const eq = equipsById.get(eid);
                        return eq ? (
                          <EquipIcon key={`${eid}-${eIdx}`} equip={eq} size="xs" />
                        ) : null;
                      })}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleUnitSelection(su.name)}
                    className="text-[var(--text-muted)] hover:text-rose-500"
                    aria-label={`移除 ${su.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
            <span>点击已选弈子可设置「主C / ★★★ / 装备 / 站位」</span>
            <button
              type="button"
              onClick={() => setBoardEditorOpen((v) => !v)}
              className="font-semibold text-[var(--accent-blue)] hover:underline"
            >
              {boardEditorOpen ? '收起 4×7 站位棋盘' : '展开 4×7 站位摆盘'}
            </button>
          </div>

          {/* Active Unit Quick Inspector (Carry / 3★ / Equips) */}
          {activeEditUnit && (
            <div className="rounded-xl border border-[var(--accent-blue)]/40 bg-[var(--bg-surface)] p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  配置：{activeEditUnit.name}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleUnitFlag(activeEditUnit.name, 'isCarry')}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                      activeEditUnit.isCarry
                        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber)] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    主C
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleUnitFlag(activeEditUnit.name, 'isThreeStar')}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                      activeEditUnit.isThreeStar
                        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber)] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    追三星 ★★★
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {(activeEditUnit.equipIds?.length || 0) > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[10px] text-[var(--text-muted)]">已配装（点击移除）：</span>
                    {activeEditUnit.equipIds!.map((eid, eIdx) => {
                      const eq = equipsById.get(eid);
                      if (!eq) return null;
                      return (
                        <button
                          key={`${eid}-${eIdx}`}
                          type="button"
                          onClick={() => removeUnitEquipAt(activeEditUnit.name, eIdx)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-blue)]"
                          title="点击卸下该装备"
                        >
                          <EquipIcon equip={eq} size="xs" />
                          <span>{eq.name}</span>
                          <X className="h-2.5 w-2.5" />
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={equipSearch}
                    onChange={(e) => setEquipSearch(e.target.value)}
                    placeholder="搜装备（如：青龙刀、羊刀、泰坦、狂徒...最多选3件）"
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1 pl-7 pr-2 text-[11px] text-[var(--text-primary)] outline-none"
                  />
                </div>
                <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                  {filteredEquips.map((eq) => {
                    const equipped = (activeEditUnit.equipIds || []).includes(eq.id);
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => toggleUnitEquip(activeEditUnit.name, eq.id)}
                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] transition ${
                          equipped
                            ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] font-semibold text-[var(--accent-blue)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <EquipIcon equip={eq} size="xs" />
                        <span>{eq.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Interactive 4x7 Board Position Editor */}
          {boardEditorOpen && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2">
              <div className="text-[11px] text-[var(--text-secondary)]">
                {activeEditUnit
                  ? `点击下方格子放置「${activeEditUnit.name}」（第 1 排前排，第 4 排后排）`
                  : '先点上方某个已选弈子，再点下方格子摆站位'}
              </div>
              <div className="space-y-1">
                {[0, 1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className={`grid grid-cols-7 gap-1 ${row % 2 === 1 ? 'pl-3' : 'pr-3'}`}
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((col) => {
                      const pos = row * 7 + col;
                      const occupant = selectedUnits.find((u) => u.pos === pos);
                      const occUnit = occupant
                        ? unitsByName.get(occupant.name)
                        : undefined;
                      return (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => {
                            if (activeEditUnit) {
                              assignUnitPos(activeEditUnit.name, pos);
                            } else if (occupant) {
                              setActiveEditUnitName(occupant.name);
                            } else {
                              onToast('请先点击上方某个已选弈子再点格子');
                            }
                          }}
                          className={`flex h-9 items-center justify-center rounded-lg border text-[10px] transition ${
                            occupant
                              ? occupant.name === activeEditUnitName
                                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                                : 'border-[var(--border-strong)] bg-[var(--bg-subtle)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 hover:border-[var(--accent-blue)]'
                          }`}
                          title={occupant ? occupant.name : `第${row + 1}排第${col + 1}列`}
                        >
                          {occUnit ? (
                            <UnitAvatar unit={occUnit} size="xs" />
                          ) : (
                            <span className="text-[9px] text-[var(--text-muted)]/60">
                              {row + 1}-{col + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Champion Picker Grid (Search + Cost Filter) */}
      {unitPickerOpen && (
        <div className="border-t border-[var(--border-hairline)] p-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative flex-1 min-w-[140px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={unitSearch}
                onChange={(e) => setUnitSearch(e.target.value)}
                placeholder="搜弈子名/简称/羁绊..."
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {availableCosts.map((cost) => (
                <button
                  key={cost}
                  type="button"
                  onClick={() => setUnitCostFilter(cost)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                    unitCostFilter === cost
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {cost === 0 ? '全部' : `${cost}费`}
                </button>
              ))}
            </div>
          </div>
          <div className="grid max-h-52 grid-cols-5 sm:grid-cols-8 gap-1.5 overflow-y-auto pr-1">
            {filteredUnits.map((u) => {
              const picked = selectedUnits.some((x) => x.name === u.name);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => toggleUnitSelection(u.name)}
                  className={`relative flex flex-col items-center rounded-lg border p-1 text-[10px] transition ${
                    picked
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {picked && (
                    <span className="absolute right-0.5 top-0.5 rounded-full bg-[var(--accent-blue)] p-0.5 text-white">
                      <Check className="h-2 w-2" />
                    </span>
                  )}
                  <UnitAvatar unit={u} size="xs" />
                  <span className="mt-0.5 w-full truncate text-center text-[var(--text-primary)]">
                    {u.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
