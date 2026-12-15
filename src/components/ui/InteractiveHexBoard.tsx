import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Sparkles } from 'lucide-react';
import type { SandboxEntry } from '../../engine/workshopStorage';
import type { S19Equip, S19Unit } from '../../types/s19';
import { UnitAvatar } from './Common';

interface InteractiveHexBoardProps {
  entries: SandboxEntry[];
  unitsByName: Record<string, S19Unit>;
  equipsById: Map<number, S19Equip>;
  selectedUnitName: string | null;
  onSelectUnit: (name: string | null) => void;
  onMoveUnit: (unitName: string, targetPos: number) => void;
  onAutoLayout?: () => void;
  compact?: boolean;
}

const HEX_CLIP = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

function costHexBorder(cost: number): string {
  switch (cost) {
    case 1:
      return '#94a3b8';
    case 2:
      return '#10b981';
    case 3:
      return '#3b82f6';
    case 4:
      return '#a855f7';
    case 5:
      return '#f59e0b';
    case 7:
      return '#ec4899';
    default:
      return 'var(--border-strong)';
  }
}

function roleShortBadge(roleTag?: SandboxEntry['roleTag']) {
  if (roleTag === 'mainCarry') return { label: '主C', cls: 'bg-amber-500 text-white' };
  if (roleTag === 'subCarry') return { label: '副C', cls: 'bg-amber-600/90 text-white' };
  if (roleTag === 'mainTank') return { label: '主坦', cls: 'bg-sky-600 text-white' };
  return null;
}

export const InteractiveHexBoard: React.FC<InteractiveHexBoardProps> = ({
  entries,
  unitsByName,
  equipsById,
  selectedUnitName,
  onSelectUnit,
  onMoveUnit,
  onAutoLayout,
  compact = false,
}) => {
  const [draggingUnit, setDraggingUnit] = useState<string | null>(null);
  const [dragOverPos, setDragOverPos] = useState<number | null>(null);
  const [swapMode, setSwapMode] = useState(false);

  const { slots, unplaced } = useMemo(() => {
    const grid = new Array<SandboxEntry | null>(28).fill(null);
    const leftOut: SandboxEntry[] = [];
    for (const entry of entries) {
      if (entry.pos != null && entry.pos >= 0 && entry.pos < 28 && !grid[entry.pos]) {
        grid[entry.pos] = entry;
      } else {
        leftOut.push(entry);
      }
    }
    return { slots: grid, unplaced: leftOut };
  }, [entries]);

  const handleCellClick = (idx: number, occupant: SandboxEntry | null) => {
    if (occupant) {
      if (swapMode && selectedUnitName && selectedUnitName !== occupant.name) {
        onMoveUnit(selectedUnitName, idx);
        setSwapMode(false);
        return;
      }
      if (selectedUnitName === occupant.name) {
        setSwapMode(false);
        onSelectUnit(null);
      } else {
        setSwapMode(false);
        onSelectUnit(occupant.name);
      }
      return;
    }

    if (selectedUnitName) {
      onMoveUnit(selectedUnitName, idx);
      setSwapMode(false);
    }
  };

  return (
    <div className={compact ? 'space-y-1.5' : 'mx-auto w-full max-w-[560px] space-y-2'}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)] px-0.5">
        <span>
          {selectedUnitName
            ? swapMode
              ? `点击另一棋子或空格与「${selectedUnitName}」互换`
              : `已选「${selectedUnitName}」· 点空格移位，桌面端支持直接拖拽`
            : '前排（1~2 排）· 点棋子调星/装，桌面端可拖拽摆位'}
        </span>
        <div className="flex items-center gap-1.5">
          {selectedUnitName && entries.length >= 2 && (
            <button
              type="button"
              onClick={() => setSwapMode((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition ${
                swapMode
                  ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="点击另一个棋子交换站位"
            >
              <ArrowLeftRight className="h-2.5 w-2.5" />
              {swapMode ? '取消换位' : '换位'}
            </button>
          )}
          {onAutoLayout && entries.length > 0 && (
            <button
              type="button"
              onClick={onAutoLayout}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="根据英雄射程、坦克与主C定位自动排布"
            >
              <Sparkles className="h-2.5 w-2.5" />
              智能摆位
            </button>
          )}
        </div>
      </div>

      <div className="select-none">
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className={`grid grid-cols-7 ${compact ? 'gap-1' : 'gap-1.5'} ${
              row > 0 ? (compact ? '-mt-[2.6%]' : '-mt-[2.8%]') : ''
            }`}
            style={{
              width: '93.3333%',
              marginLeft: row % 2 === 1 ? '6.6667%' : '0%',
            }}
          >
            {[0, 1, 2, 3, 4, 5, 6].map((col) => {
              const idx = row * 7 + col;
              const entry = slots[idx];
              const unit = entry ? unitsByName[entry.name] : undefined;
              const isSelected = Boolean(entry && selectedUnitName === entry.name);
              const isDragTarget = dragOverPos === idx;
              const canDropHere = Boolean(selectedUnitName && !entry);

              if (!entry || !unit) {
                return (
                  <div
                    key={idx}
                    className="relative"
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverPos !== idx) setDragOverPos(idx);
                    }}
                    onDragLeave={() => {
                      if (dragOverPos === idx) setDragOverPos(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const droppedName =
                        e.dataTransfer.getData('text/jcc-unit') || draggingUnit;
                      setDragOverPos(null);
                      setDraggingUnit(null);
                      if (droppedName) onMoveUnit(droppedName, idx);
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleCellClick(idx, null)}
                      title={
                        selectedUnitName
                          ? `将「${selectedUnitName}」移至第 ${row + 1} 排第 ${col + 1} 列`
                          : `第 ${row + 1} 排第 ${col + 1} 列`
                      }
                      className={`relative block w-full aspect-[78/88] transition ${
                        isDragTarget
                          ? 'scale-[1.05] bg-[var(--accent-blue)]'
                          : canDropHere
                            ? 'bg-[var(--accent-blue)]/45 hover:bg-[var(--accent-blue)]'
                            : 'bg-[var(--border-hairline)] hover:bg-[var(--border-strong)]'
                      }`}
                      style={{ clipPath: HEX_CLIP }}
                    >
                      <div
                        className={`absolute ${
                          compact ? 'inset-[1.5px]' : 'inset-[2px]'
                        } transition ${
                          isDragTarget
                            ? 'bg-[var(--accent-blue-soft)]'
                            : 'bg-[var(--bg-subtle)]'
                        }`}
                        style={{ clipPath: HEX_CLIP }}
                      />
                    </button>
                  </div>
                );
              }

              const eqItems = (entry.equipIds || [])
                .slice(0, 3)
                .map((id) => equipsById.get(id))
                .filter((x): x is S19Equip => Boolean(x));
              const roleBadge = roleShortBadge(entry.roleTag);

              return (
                <div
                  key={idx}
                  className="relative group"
                  draggable
                  onDragStart={(e) => {
                    setDraggingUnit(entry.name);
                    e.dataTransfer.setData('text/jcc-unit', entry.name);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => {
                    setDraggingUnit(null);
                    setDragOverPos(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverPos !== idx) setDragOverPos(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverPos === idx) setDragOverPos(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const droppedName =
                      e.dataTransfer.getData('text/jcc-unit') || draggingUnit;
                    setDragOverPos(null);
                    setDraggingUnit(null);
                    if (droppedName && droppedName !== entry.name) {
                      onMoveUnit(droppedName, idx);
                    }
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleCellClick(idx, entry)}
                    title={`${unit.name}（${row + 1}排${col + 1}列 · 拖拽或点击编辑）`}
                    className={`relative block w-full aspect-[78/88] transition-transform focus:outline-none ${
                      isSelected || isDragTarget
                        ? 'scale-[1.06] ring-2 ring-[var(--accent-blue)] rounded-md'
                        : 'hover:scale-[1.03]'
                    } ${draggingUnit === entry.name ? 'opacity-50' : ''}`}
                    style={{
                      clipPath: HEX_CLIP,
                      backgroundColor: isSelected
                        ? 'var(--accent-blue)'
                        : costHexBorder(unit.cost),
                    }}
                  >
                    <div
                      className={`absolute ${
                        compact ? 'inset-[2px]' : 'inset-[2.5px]'
                      } overflow-hidden bg-[var(--bg-surface)]`}
                      style={{ clipPath: HEX_CLIP }}
                    >
                      <img
                        src={unit.icon}
                        alt={unit.name}
                        draggable={false}
                        className="h-full w-full object-cover object-top"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent pt-2 pb-[18%] px-0.5 text-center">
                        <span
                          className={`block truncate font-semibold text-white leading-none ${
                            compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]'
                          }`}
                        >
                          {unit.name}
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Top Star + Role Badges */}
                  <div className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5">
                    <span
                      className={`rounded px-1 leading-tight font-bold text-white shadow-xs ${
                        entry.star >= 3
                          ? 'bg-amber-500'
                          : entry.star === 2
                            ? 'bg-slate-700/95'
                            : 'bg-slate-500/90'
                      } ${compact ? 'text-[7px]' : 'text-[8px]'}`}
                    >
                      {entry.star}★
                    </span>
                    {roleBadge && (
                      <span
                        className={`rounded px-1 leading-tight font-bold shadow-xs ${roleBadge.cls} ${
                          compact ? 'text-[7px]' : 'text-[8px]'
                        }`}
                      >
                        {roleBadge.label}
                      </span>
                    )}
                  </div>

                  {/* Bottom Equips */}
                  {eqItems.length > 0 && (
                    <div className="pointer-events-none absolute -bottom-0.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-[1px]">
                      {eqItems.map((eq, eIdx) => (
                        <div
                          key={`${eq.id}-${eIdx}`}
                          className={`rounded-[3px] border border-black/40 bg-black/80 overflow-hidden shadow-xs ${
                            compact ? 'h-2.5 w-2.5' : 'h-3 w-3 sm:h-3.5 sm:w-3.5'
                          }`}
                        >
                          <img
                            src={eq.icon}
                            alt={eq.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Unplaced tray if any unit lacks a hex position */}
      {unplaced.length > 0 && (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/70 p-2 space-y-1.5">
          <div className="text-[10.5px] font-medium text-[var(--text-muted)]">
            未落位弈子（点击后点棋盘空格放置）
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unplaced.map((entry) => {
              const unit = unitsByName[entry.name];
              if (!unit) return null;
              const isSelected = selectedUnitName === entry.name;
              return (
                <button
                  key={entry.name}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    setDraggingUnit(entry.name);
                    e.dataTransfer.setData('text/jcc-unit', entry.name);
                  }}
                  onClick={() => onSelectUnit(isSelected ? null : entry.name)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                    isSelected
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  <UnitAvatar unit={unit} size="xs" />
                  <span>{unit.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
