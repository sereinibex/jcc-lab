import {
  ArrowRight,
  FlaskConical,
  Pin
} from 'lucide-react';
import {
  type PivotCard,
  type RecommendationCard
} from '../../engine/smeechSolver';
import type { SandboxEntry } from '../../store/useAppStore';
import { TraitIcon, UnitAvatar } from '../ui/Common';
import { type SmeechModel } from './useSmeech';

export const renderCard = (model: SmeechModel,
  card: RecommendationCard | PivotCard,
  idx: number,
  isPivotCard: boolean
) => {
  const {
    ensembleSet, isDesktop, maxSlots, onInspectTrait, onInspectUnit, onPinCard, onSendToSandbox,
    traitsByName, unitsByName,
  } = model;
  const pivotCard = isPivotCard ? (card as PivotCard) : null;
  const addCard = !isPivotCard ? (card as RecommendationCard) : null;
  const buySet = new Set(
    (pivotCard ? pivotCard.add : addCard?.buy || []).map((b) => b.name)
  );

  return (
    <article
      key={`${card.label}-${idx}`}
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)]"
    >
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${
                idx === 0
                  ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
              }`}
            >
              {card.label}
            </span>
            <span
              className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                card.strengthGrade === 'S+'
                  ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : card.strengthGrade === 'S'
                    ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                    : card.strengthGrade === 'A'
                      ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              战力 {card.strengthGrade} · {card.strengthScore}
            </span>
            <span className="text-xs font-medium text-[var(--accent-emerald)]">
              {card.active.length} 羁绊
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {card.slots}/{maxSlots} 人口
            </span>
            {card.buyCost > 0 && (
              <span className="text-xs text-[var(--text-secondary)]">补 {card.buyCost} 金</span>
            )}
          </div>
          {card.why && (
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{card.why}</p>
          )}
          {card.matchedMeta && (
            <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[var(--accent-blue-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-blue)]">
              <span>
                贴合 [{card.matchedMeta.tier}] {card.matchedMeta.name}（重合{' '}
                {card.matchedMeta.overlap}/{card.matchedMeta.total}
                {card.matchedMeta.avgRank != null
                  ? ` · 均名 ${card.matchedMeta.avgRank.toFixed(2)}`
                  : ''}
                ）
              </span>
            </div>
          )}
        </div>
        {isDesktop && onPinCard && (
          <button
            type="button"
            onClick={() => onPinCard(idx)}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <Pin className="h-3 w-3" />
            置顶
          </button>
        )}
      </div>

      {/* Pivot Diff Strip */}
      {pivotCard && (pivotCard.drop.length > 0 || pivotCard.add.length > 0) && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1">
            <span className="rounded bg-[var(--accent-rose-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-rose)]">
              下掉
            </span>
            {pivotCard.drop.map((name) => {
              const u = unitsByName[name];
              return (
                <span
                  key={name}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] line-through"
                >
                  {u && <UnitAvatar unit={u} size="xs" />}
                  {name}
                </span>
              );
            })}
          </div>
          <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <div className="flex flex-wrap items-center gap-1">
            <span className="rounded bg-[var(--accent-emerald-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-emerald)]">
              换上
            </span>
            {pivotCard.add.map((u) => (
              <span
                key={u.name}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
              >
                <UnitAvatar unit={u} size="xs" />
                {u.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Full Board Grid */}
      <div className="mb-3 grid grid-cols-5 gap-1.5 sm:grid-cols-9">
        {card.board.map((u) => {
          const isNew = buySet.has(u.name);
          return (
            <button
              key={u.name}
              type="button"
              onClick={() => onInspectUnit?.(u.name)}
              className={`relative flex flex-col items-center rounded-xl border p-1 transition hover:border-[var(--accent-blue)] ${
                isNew
                  ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
              }`}
            >
              {isNew && (
                <span className="absolute -top-1.5 right-0.5 z-10 rounded bg-[var(--accent-emerald)] px-1 text-[8px] font-bold text-white">
                  补
                </span>
              )}
              <UnitAvatar
                unit={u}
                size="sm"
                isEnsemble={ensembleSet.has(u.name) || u.name === '娑娜'}
              />
              <span className="mt-1 w-full truncate text-center text-[10px] font-medium text-[var(--text-primary)]">
                {u.name}
              </span>
              {u.star > 1 && (
                <span className="text-[9px] font-bold text-[var(--accent-amber)]">★{u.star}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Traits */}
      <div className="mb-2.5 flex flex-wrap gap-1.5">
        {card.active.map((t) => {
          const tr = traitsByName[t.name];
          return (
            <button
              key={t.name}
              type="button"
              onClick={() => onInspectTrait?.(t.name)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
            >
              {tr && <TraitIcon trait={tr} className="h-3.5 w-3.5" />}
              <span>{t.name}</span>
              <span className="text-[10px] text-[var(--text-muted)]">
                {t.count}
                {tr?.isStarTrait ? '★' : ''}/{t.min}
                {tr?.isStarTrait ? '★' : ''}
              </span>
            </button>
          );
        })}
      </div>

      {card.emblems.length > 0 && (
        <div className="mb-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-amber-soft)] px-2.5 py-2 text-[11px] text-[var(--accent-amber)]">
          <span className="font-semibold">纹章分配：</span>
          {card.emblems
            .map(
              (e) =>
                `${e.via ? `[${e.via}合成]` : ''}${e.emblem}纹章 → ${e.holder}`
            )
            .join('；')}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5">
        <button
          type="button"
          onClick={() => {
            const entries: SandboxEntry[] = card.board.map((b) => ({
              name: b.name,
              star: b.star || 1,
            }));
            const embMap: Record<string, number> = {};
            for (const e of card.emblems) {
              embMap[e.emblem] = (embMap[e.emblem] || 0) + 1;
            }
            onSendToSandbox(entries, embMap);
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-95"
          title="带入试算器"
        >
          <FlaskConical className="h-3.5 w-3.5" />
          带入自由试算器
        </button>
      </div>
    </article>
  );
};
