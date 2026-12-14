import type { S19Equip } from '../../types/s19';
import { equipCategoryLabel, EquipIcon } from '../ui/DetailModals';
import { type WikiModel } from './useWiki';
import { EQUIP_CATS } from './WikiTypes';

export function WikiEquips({ model }: { model: WikiModel }) {
  const {
    baseParts, equipCat, equipsById, filteredEquips, onInspectEquip, pickedParts, setEquipCat,
    setPickedParts, togglePart,
  } = model;
  return (
    <div className="space-y-3">
      {/* Interactive Base-Part Combiner */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            散件合成速查（点 1 个查可合列表，点 2 个看成品）
          </div>
          {pickedParts.length > 0 && (
            <button
              type="button"
              onClick={() => setPickedParts([])}
              className="text-xs font-medium text-[var(--accent-blue)]"
            >
              清除已选 ({pickedParts.length})
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {baseParts.map((part) => {
            const count = pickedParts.filter((id) => id === part.id).length;
            return (
              <button
                key={part.id}
                type="button"
                onClick={() => togglePart(part.id)}
                className={`relative inline-flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-xs font-medium transition ${
                  count > 0
                    ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <EquipIcon equip={part} size="sm" />
                <span>{part.name}</span>
                {count === 2 && (
                  <span className="rounded bg-[var(--accent-blue)] px-1 text-[10px] font-bold text-white">
                    ×2
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {pickedParts.length === 0 && (
        <div className="flex flex-wrap gap-1.5">
          {EQUIP_CATS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setEquipCat(c.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                equipCat === c.id
                  ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {filteredEquips.map((eq) => {
          const formulaParts = eq.formula
            .map((id) => equipsById.get(id))
            .filter((x): x is S19Equip => Boolean(x));

          return (
            <article
              key={eq.id}
              onClick={() => onInspectEquip(eq.id)}
              className="cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] transition hover:border-[var(--border-strong)] space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <EquipIcon equip={eq} size="md" />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {eq.name}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-[var(--text-muted)]">
                      <span>{equipCategoryLabel(eq.category)}</span>
                      {eq.nickname && <span>· {eq.nickname}</span>}
                    </div>
                  </div>
                </div>

                {formulaParts.length > 0 && (
                  <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-1">
                    {formulaParts.map((fp, i) => (
                      <EquipIcon key={`${fp.id}-${i}`} equip={fp} size="xs" />
                    ))}
                  </div>
                )}
              </div>

              {eq.effectAttr && (
                <div className="text-[11px] font-semibold text-[var(--accent-blue)]">
                  {eq.effectAttr}
                </div>
              )}
              <p className="line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                {eq.effect || '基础散件 / 特殊装备'}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
