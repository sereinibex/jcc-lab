import { Check, ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { useMemo } from 'react';
import { computeUnitsActiveTraits } from '../../engine/compAnalyzer';
import type { SandboxEntry } from '../../engine/workshopStorage';
import type { S19Trait } from '../../types/s19';
import { TraitIcon, UnitAvatar } from './Common';
import { EquipIcon } from './DetailModals';
import { InteractiveHexBoard } from './InteractiveHexBoard';
import { WorkshopUnitInspector } from './WorkshopUnitInspector';
import { type AdminModel } from './useAdmin';

export function AdminBoardEditor({ model }: { model: AdminModel }) {
  const {
    activeEditUnit,
    activeEditUnitName,
    assignUnitPos,
    autoLayoutSelectedUnits,
    availableCosts,
    boardEditorOpen,
    data,
    equipsById,
    filteredUnits,
    metaData,
    removeUnitEquipAt,
    selectedUnits,
    setActiveEditUnitName,
    setBoardEditorOpen,
    setUnitCostFilter,
    setUnitPickerOpen,
    setUnitRoleTag,
    setUnitSearch,
    setUnitStar,
    toggleUnitEquip,
    toggleUnitSelection,
    unitCostFilter,
    unitPickerOpen,
    unitPickerRef,
    unitSearch,
    unitsByName,
    unitsByNameRecord,
  } = model;

  const boardEntries = useMemo<SandboxEntry[]>(
    () =>
      selectedUnits.map((u) => ({
        name: u.name,
        star: u.star || (u.isThreeStar ? 3 : 2),
        pos: u.pos,
        equipIds: u.equipIds,
        roleTag: u.isCarry ? 'mainCarry' : undefined,
      })),
    [selectedUnits]
  );

  const traitsByNameRecord = useMemo(() => {
    const rec: Record<string, S19Trait> = {};
    for (const t of data.traits) rec[t.name] = t;
    return rec;
  }, [data.traits]);

  const liveActiveTraits = useMemo(
    () =>
      computeUnitsActiveTraits(
        selectedUnits,
        unitsByNameRecord,
        traitsByNameRecord,
        equipsById
      ),
    [selectedUnits, unitsByNameRecord, traitsByNameRecord, equipsById]
  );

  const activeBoardEntry = useMemo(
    () => (activeEditUnit ? boardEntries.find((b) => b.name === activeEditUnit.name) || null : null),
    [activeEditUnit, boardEntries]
  );
  const activeUnitObj = activeBoardEntry ? unitsByNameRecord[activeBoardEntry.name] : undefined;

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
          成型弈子 / 推荐出装 / 4×7 拖拽站位（已选 {selectedUnits.length}）
        </span>
        {unitPickerOpen ? (
          <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
        )}
      </button>

      {/* Selected Units Strip + Reusable Interactive 4x7 Hex Board & Inspector */}
      {selectedUnits.length > 0 && (
        <div className="border-t border-[var(--border-hairline)] px-3 py-2.5 space-y-2.5">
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
                      setActiveEditUnitName((cur) => (cur === su.name ? null : su.name))
                    }
                    className="font-medium text-[var(--text-primary)]"
                    title="点击配置星级 / 主C / 推荐出装 / 站位"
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

          {liveActiveTraits.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10.5px] font-medium text-[var(--text-muted)] mr-0.5">
                实时羁绊（含纹章）：
              </span>
              {liveActiveTraits.map(({ trait, displayCount }) => (
                <span
                  key={trait.id}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--text-primary)]"
                >
                  <TraitIcon trait={trait} className="h-3 w-3" />
                  <span>
                    {displayCount} {trait.name}
                  </span>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
            <span>与「阵容工坊」同款编辑器：支持拖拽摆位与大数据推荐装备一键装配</span>
            <button
              type="button"
              onClick={() => setBoardEditorOpen((v) => !v)}
              className="font-semibold text-[var(--accent-blue)] hover:underline"
            >
              {boardEditorOpen ? '收起 4×7 拖拽棋盘' : '展开 4×7 拖拽棋盘'}
            </button>
          </div>

          {boardEditorOpen && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
              <InteractiveHexBoard
                compact
                entries={boardEntries}
                unitsByName={unitsByNameRecord}
                equipsById={equipsById}
                selectedUnitName={activeEditUnitName}
                onSelectUnit={setActiveEditUnitName}
                onMoveUnit={assignUnitPos}
                onAutoLayout={autoLayoutSelectedUnits}
              />
            </div>
          )}

          {activeBoardEntry && activeUnitObj && (
            <WorkshopUnitInspector
              entry={activeBoardEntry}
              unit={activeUnitObj}
              equips={data.equips || []}
              equipsById={equipsById}
              unitEquipProfile={metaData?.unitEquips?.[activeUnitObj.name]}
              onChangeStar={(star) => setUnitStar(activeBoardEntry.name, star)}
              onChangeRole={(role) => setUnitRoleTag(activeBoardEntry.name, role)}
              onAddEquip={(eqId) => toggleUnitEquip(activeBoardEntry.name, eqId)}
              onRemoveEquipAt={(idx) => removeUnitEquipAt(activeBoardEntry.name, idx)}
              onRemoveUnit={() => toggleUnitSelection(activeBoardEntry.name)}
              onClose={() => setActiveEditUnitName(null)}
            />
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
                      ? 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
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
