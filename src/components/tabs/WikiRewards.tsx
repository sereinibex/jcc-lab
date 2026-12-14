import { RewardTableView } from '../ui/RewardTableView';
import { type WikiModel } from './useWiki';

export function WikiRewards({ model }: { model: WikiModel }) {
  const {
    activeRewardTable, data, filteredRewards, onInspectEquip, onInspectTrait, onInspectUnit, rewardCat,
    setRewardCat, setSelectedRewardId,
  } = model;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', `全部 (${(data.rewardTables || []).length})`],
            [
              'trait',
              `羁绊层数奖励 (${(data.rewardTables || []).filter((r) => r.category === 'trait').length})`,
            ],
            [
              'other',
              `赛季与符文奖励 (${(data.rewardTables || []).filter((r) => r.category !== 'trait').length})`,
            ],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setRewardCat(k)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              rewardCat === k
                ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {filteredRewards.map((rt) => {
          const active = activeRewardTable?.id === rt.id;
          return (
            <button
              key={rt.id}
              type="button"
              onClick={() => setSelectedRewardId(rt.id)}
              className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {rt.category === 'trait' ? '羁绊 · ' : ''}
              {rt.name}
            </button>
          );
        })}
      </div>

      {activeRewardTable ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {activeRewardTable.name}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {activeRewardTable.subtitle}
              </p>
            </div>
            {activeRewardTable.traitName && (
              <button
                type="button"
                onClick={() => onInspectTrait(activeRewardTable.traitName!)}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
              >
                查看「{activeRewardTable.traitName}」羁绊 →
              </button>
            )}
          </div>

          <RewardTableView
            table={activeRewardTable}
            data={data}
            onOpenEquip={onInspectEquip}
            onOpenUnit={onInspectUnit}
          />
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-10 text-center text-xs text-[var(--text-muted)]">
          未找到匹配的奖励表
        </div>
      )}
    </div>
  );
}
