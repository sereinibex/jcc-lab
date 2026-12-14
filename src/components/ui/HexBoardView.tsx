import React, { useMemo } from 'react';
import type { MetaCompUnit, S19Equip, S19Unit } from '../../types/s19';

interface HexBoardViewProps {
  units: MetaCompUnit[];
  unitsByName: Record<string, S19Unit>;
  equipsById: Map<number, S19Equip>;
  fallbackEquipsByUnit?: Map<string, number[]>;
  compact?: boolean;
  onInspectUnit?: (name: string) => void;
  onInspectEquip?: (id: number) => void;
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

export const HexBoardView: React.FC<HexBoardViewProps> = ({
  units,
  unitsByName,
  equipsById,
  fallbackEquipsByUnit,
  compact = false,
  onInspectUnit,
  onInspectEquip,
}) => {
  const slots = useMemo(() => {
    const grid = new Array<MetaCompUnit | null>(28).fill(null);
    for (const cu of units) {
      if (cu.pos != null && cu.pos >= 0 && cu.pos < 28 && !grid[cu.pos]) {
        grid[cu.pos] = cu;
      }
    }
    return grid;
  }, [units]);

  return (
    <div
      className={
        compact
          ? 'space-y-1 pt-0.5 pb-1'
          : 'mx-auto w-full max-w-[520px] space-y-1.5 pt-1 pb-1.5'
      }
    >
      <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] px-0.5">
        <span>前排（第 1~2 排）</span>
        <span>后排（第 3~4 排）</span>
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
              const cu = slots[idx];
              const u = cu ? unitsByName[cu.name] : undefined;

              if (!cu || !u) {
                return (
                  <div key={idx} className="relative">
                    <div
                      className="relative w-full aspect-[78/88] bg-[var(--border-hairline)]"
                      style={{ clipPath: HEX_CLIP }}
                    >
                      <div
                        className={`absolute ${
                          compact ? 'inset-[1.5px]' : 'inset-[2px]'
                        } bg-[var(--bg-subtle)]`}
                        style={{ clipPath: HEX_CLIP }}
                      />
                    </div>
                  </div>
                );
              }

              const eqIds = (
                cu.equipIds && cu.equipIds.length > 0
                  ? cu.equipIds
                  : fallbackEquipsByUnit?.get(cu.name) || []
              ).slice(0, 3);
              const eqItems = eqIds
                .map((id) => equipsById.get(id))
                .filter((x): x is S19Equip => Boolean(x));

              return (
                <div key={idx} className="relative group">
                  <button
                    type="button"
                    onClick={() => onInspectUnit?.(u.name)}
                    title={`${u.name}（${row + 1}排${col + 1}列）`}
                    className="relative block w-full aspect-[78/88] transition-transform hover:scale-[1.04] focus:outline-none"
                    style={{
                      clipPath: HEX_CLIP,
                      backgroundColor: costHexBorder(u.cost),
                    }}
                  >
                    <div
                      className={`absolute ${
                        compact ? 'inset-[1.5px]' : 'inset-[2px]'
                      } overflow-hidden bg-[var(--bg-surface)]`}
                      style={{ clipPath: HEX_CLIP }}
                    >
                      <img
                        src={u.icon}
                        alt={u.name}
                        loading="lazy"
                        className="h-full w-full object-cover object-top"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent pt-2 pb-[18%] px-0.5 text-center">
                        <span
                          className={`block truncate font-semibold text-white leading-none ${
                            compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]'
                          }`}
                        >
                          {u.name}
                        </span>
                      </div>
                    </div>
                  </button>

                  {(cu.isThreeStar || (cu.star != null && cu.star >= 2)) && (
                    <span
                      className={`pointer-events-none absolute -top-0.5 left-1/2 -translate-x-1/2 z-20 rounded px-1 leading-tight font-bold text-white shadow-xs ${
                        cu.isThreeStar ? 'bg-amber-500' : 'bg-slate-700/90'
                      } ${compact ? 'text-[7px]' : 'text-[8px]'}`}
                    >
                      {cu.isThreeStar ? '3★' : `${cu.star}★`}
                    </span>
                  )}

                  {eqItems.length > 0 && (
                    <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-[1px]">
                      {eqItems.map((eq, eIdx) => (
                        <button
                          key={`${eq.id}-${eIdx}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectEquip?.(eq.id);
                          }}
                          title={eq.name}
                          className={`rounded-[3px] border border-black/40 bg-black/80 overflow-hidden shadow-xs hover:border-[var(--accent-blue)] ${
                            compact ? 'h-2.5 w-2.5' : 'h-3 w-3 sm:h-3.5 sm:w-3.5'
                          }`}
                        >
                          <img
                            src={eq.icon}
                            alt={eq.name}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
