import { BookOpen } from 'lucide-react';
import type { S19Trait } from '../../types/s19';
import { TraitIcon, UnitAvatar } from '../ui/Common';
import { type WikiModel } from './useWiki';

export function WikiTraits({ model }: { model: WikiModel }) {
  const {
    data, filteredTraits, onInspectTrait, onInspectUnit, rewardTraitSet, setTraitType, traitType,
    unitsByName,
  } = model;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {(['all', '种族', '职业', '独占'] as const).map((tp) => (
          <button
            key={tp}
            type="button"
            onClick={() => setTraitType(tp)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
              traitType === tp
                ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            {tp === 'all' ? `全部 (${data.traits.length})` : tp}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {filteredTraits.map((tr: S19Trait) => {
          const emblem = data.emblems.find((e) => e.trait === tr.name);
          const members = (tr.unitNames || [])
            .map((n) => unitsByName.get(n))
            .filter((x): x is NonNullable<typeof x> => Boolean(x));

          return (
            <article
              key={tr.id}
              onClick={() => onInspectTrait(tr.name)}
              className="cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] transition hover:border-[var(--border-strong)] space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                    <TraitIcon trait={tr} className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{tr.name}</h3>
                      <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                        {tr.type}
                      </span>
                      {tr.breakpointsRaw && (
                        <span className="rounded bg-[var(--accent-blue-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-blue)]">
                          {tr.breakpointsRaw}
                        </span>
                      )}
                      {rewardTraitSet.has(tr.name) && (
                        <span className="rounded bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-amber)]">
                          含层数奖励
                        </span>
                      )}
                    </div>
                    {emblem && (
                      <div className="mt-0.5 text-[10px] text-[var(--accent-amber)]">
                        纹章：{emblem.category === 'spatula' ? `金铲铲+${emblem.recipePart}` : emblem.category === 'pan' ? `金锅锅+${emblem.recipePart}` : '不可合成'}
                      </div>
                    )}
                  </div>
                </div>
                <BookOpen className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              </div>

              <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                {tr.introduce || tr.desc}
              </p>

              {tr.levels && tr.levels.length > 0 && (
                <div className="space-y-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2">
                  {tr.levels.slice(0, 4).map((lv, idx) => (
                    <div key={`${lv.level}-${idx}`} className="flex items-start gap-1.5 text-[11px]">
                      <span className="shrink-0 rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-bold tabular-nums text-[var(--text-primary)]">
                        {lv.level}
                      </span>
                      <span className="text-[var(--text-secondary)]">{lv.desc}</span>
                    </div>
                  ))}
                  {tr.levels.length > 4 && (
                    <div className="text-[10px] font-medium text-[var(--accent-blue)]">
                      点击查看全部 {tr.levels.length} 个阶位效果 →
                    </div>
                  )}
                </div>
              )}

              {members.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {members.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspectUnit(u.name);
                      }}
                      title={`${u.name} (${u.cost}费)`}
                      className="rounded-lg transition hover:scale-105"
                    >
                      <UnitAvatar unit={u} size="xs" />
                    </button>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
