
import { type WikiModel } from './useWiki';
import { AUGMENT_RANKS, AUGMENT_ROUNDS, AUGMENT_TIERS, augmentRankBadgeClass, augmentTierStyle } from './WikiTypes';

export function WikiAugments({ model }: { model: WikiModel }) {
  const {
    augRankFilter, augRound, augSort, augTier, augmentTiersMap, filteredAugments, hasAugmentTiers,
    metaData, setAugRankFilter, setAugRound, setAugSort, setAugTier,
  } = model;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {AUGMENT_TIERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setAugTier(t.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                augTier === t.id
                  ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex gap-1">
          {AUGMENT_ROUNDS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setAugRound(r)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                augRound === r
                  ? 'bg-[var(--accent-blue)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {r === 'all' ? '全阶段' : r}
            </button>
          ))}
        </div>
      </div>

      {hasAugmentTiers && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {AUGMENT_RANKS.map((rk) => (
              <button
                key={rk}
                type="button"
                onClick={() => setAugRankFilter(rk)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  augRankFilter === rk
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {rk === 'all' ? '全部评级' : `${rk} 级`}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setAugSort('tier')}
              className={`rounded-md px-2 py-1 font-medium transition ${
                augSort === 'tier'
                  ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              强度优先
            </button>
            <button
              type="button"
              onClick={() => setAugSort('rarity')}
              className={`rounded-md px-2 py-1 font-medium transition ${
                augSort === 'rarity'
                  ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              默认顺序
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span>共 {filteredAugments.length} 个强化符文</span>
        {hasAugmentTiers && metaData.meta.augmentTierVersion && (
          <span>{metaData.meta.augmentTierVersion} 符文强度榜</span>
        )}
      </div>
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {filteredAugments.map((aug) => {
          const tStyle = augmentTierStyle(aug.tier);
          const rankInfo = augmentTiersMap[aug.id];
          return (
            <article
              key={aug.id}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {rankInfo && (
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] ${augmentRankBadgeClass(
                        rankInfo.tier
                      )}`}
                      title={`强度评级 ${rankInfo.tier}`}
                    >
                      {rankInfo.tier}
                    </span>
                  )}
                  <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {aug.name}
                  </h3>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {aug.rounds.length > 0 && (
                    <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                      {aug.rounds.join('/')}
                    </span>
                  )}
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${tStyle.cls}`}>
                    {tStyle.label}
                  </span>
                </div>
              </div>
              <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                {aug.desc}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
