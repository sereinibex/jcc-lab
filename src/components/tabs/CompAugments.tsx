import { Sparkles } from 'lucide-react';
import { hasOfficialStrategy } from '../../engine/compAnalyzer';
import type {
  MetaComp,
  S19Augment
} from '../../types/s19';
import { augmentRankBadgeClass } from './WikiTypes';
import { type CompsModel } from './useComps';

export function CompAugments({ model, comp }: { model: CompsModel; comp: MetaComp }) {
  const { augmentsById, expandedAugmentKey, metaData, setExpandedAugmentKey } = model;
  const officialStrategy = hasOfficialStrategy(comp) ? comp.strategy! : null;
  const recAugments = (officialStrategy?.recommendedAugments || [])
    .map((id) => augmentsById.get(id))
    .filter((x): x is S19Augment => Boolean(x));
  const augInfoOpenKey = expandedAugmentKey?.startsWith(`${comp.id}:`)
    ? expandedAugmentKey.slice(comp.id.length + 1)
    : null;
  const activeAugment = augInfoOpenKey ? augmentsById.get(augInfoOpenKey) : null;

  return (
    <>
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

    </>
  );
}
