import {
  Search,
  X
} from 'lucide-react';
import type {
  S19Data,
  S19Equip,
  S19RewardTable,
  S19Trait,
  S19Unit
} from '../../types/s19';
import { TraitIcon, UnitAvatar } from '../ui/Common';
import { EquipIcon } from '../ui/DetailModals';
import { RewardTableView } from '../ui/RewardTableView';
import { COST_FILTERS, OverlayWikiSection, WIKI_AUG_TIERS, WIKI_EQUIP_CATS } from './OverlayTypes';
import { type OverlayModel } from './useOverlay';

export function OverlayWiki({ model }: { model: OverlayModel }) {
  const {
    baseParts, data, equipsById, isTwoColWiki, onInspectEquip, onInspectTrait, onInspectUnit,
    pickedParts, setPickedParts, setWikiAugRound, setWikiAugTier, setWikiCostFilter, setWikiEquipCat,
    setWikiRewardId, setWikiSearch, setWikiSection, setWikiTraitType, wikiAugRound, wikiAugTier,
    wikiCostFilter, wikiEquipCat, wikiItems, wikiRewardId, wikiSearch, wikiSearchRef, wikiSection,
    wikiTraitType,
  } = model;
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Sticky Wiki Header & Filters */}
      <div className="shrink-0 space-y-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['units', `单卡(${data.units.length})`],
                ['traits', `羁绊(${data.traits.length})`],
                ['rewards', `奖励(${(data.rewardTables || []).length})`],
                ['equips', `装备(${(data.equips || []).length})`],
                ['augments', `符文(${(data.augments || []).length})`],
                ['rates', '概率'],
              ] as [OverlayWikiSection, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setWikiSection(k);
                  setWikiSearch('');
                }}
                className={`rounded-md px-2 py-1 text-xs font-medium ${
                  wikiSection === k
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {wikiSection !== 'rates' && (
            <span className="text-[11px] text-[var(--text-muted)]">
              当前 {wikiItems.length} 项
            </span>
          )}
        </div>

        {wikiSection !== 'rates' && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              ref={wikiSearchRef}
              type="search"
              value={wikiSearch}
              onChange={(e) => setWikiSearch(e.target.value)}
              placeholder="输入名称、俗称或效果速查 (Ctrl+K)..."
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            {wikiSearch && (
              <button
                type="button"
                onClick={() => setWikiSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {wikiSection === 'units' && (
          <div className="flex flex-wrap gap-1">
            {COST_FILTERS.map((c) => (
              <button
                key={String(c)}
                type="button"
                onClick={() => setWikiCostFilter(c)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                  wikiCostFilter === c
                    ? 'bg-[var(--accent-blue)] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {c === 'all' ? '全部费用' : `${c}费`}
              </button>
            ))}
          </div>
        )}

        {wikiSection === 'traits' && (
          <div className="flex flex-wrap gap-1">
            {(['all', '种族', '职业', '独占'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setWikiTraitType(tp)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                  wikiTraitType === tp
                    ? 'bg-[var(--accent-blue)] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {tp === 'all' ? '全部类型' : tp}
              </button>
            ))}
          </div>
        )}

        {wikiSection === 'equips' && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {baseParts.map((part) => {
                const cnt = pickedParts.filter((id) => id === part.id).length;
                return (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() =>
                      setPickedParts((prev) =>
                        prev.length === 1 ? [prev[0], part.id] : [part.id]
                      )
                    }
                    className={`relative rounded border p-0.5 ${
                      cnt > 0
                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                    }`}
                    title={part.name}
                  >
                    <EquipIcon equip={part} size="sm" />
                    {cnt === 2 && (
                      <span className="absolute -right-1 -top-1 rounded bg-[var(--accent-blue)] px-1 text-[8px] font-bold text-white">
                        2
                      </span>
                    )}
                  </button>
                );
              })}
              {pickedParts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPickedParts([])}
                  className="ml-auto text-[11px] text-[var(--accent-blue)] px-1"
                >
                  重置散件
                </button>
              )}
            </div>
            {pickedParts.length === 0 && (
              <div className="flex flex-wrap gap-1">
                {WIKI_EQUIP_CATS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setWikiEquipCat(c.id)}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      wikiEquipCat === c.id
                        ? 'bg-[var(--accent-blue)] text-white'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {wikiSection === 'augments' && (
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className="flex flex-wrap gap-1">
              {WIKI_AUG_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setWikiAugTier(t.id)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    wikiAugTier === t.id
                      ? 'bg-[var(--accent-blue)] text-white'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {(['all', '2-1', '3-2', '4-2'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setWikiAugRound(r)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    wikiAugRound === r
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {r === 'all' ? '全阶段' : r}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Wiki Body (ALL items rendered!) */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
        {wikiSection === 'units' && (
          <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {(wikiItems as S19Unit[]).map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onInspectUnit(u.name)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-left hover:border-[var(--accent-blue)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <UnitAvatar unit={u} size="sm" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {u.name} · {u.cost}费
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-muted)]">
                      {u.traits.join(' / ')}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  {(u.recEquips || []).map((eid) => {
                    const eq = equipsById.get(eid);
                    return eq ? <EquipIcon key={eid} equip={eq} size="xs" /> : null;
                  })}
                </div>
              </button>
            ))}
          </div>
        )}

        {wikiSection === 'traits' && (
          <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {(wikiItems as S19Trait[]).map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => onInspectTrait(tr.name)}
                className="flex w-full items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-left hover:border-[var(--accent-blue)]"
              >
                <TraitIcon trait={tr} className="mt-0.5 h-5 w-5" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {tr.name} ({tr.breakpointsRaw || tr.type})
                  </div>
                  <p className="line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                    {tr.introduce || tr.desc}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        {wikiSection === 'rewards' && (() => {
          const list = wikiItems as S19RewardTable[];
          const active = list.find((r) => r.id === wikiRewardId) || list[0] || null;
          return (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1">
                {list.map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setWikiRewardId(rt.id)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                      active?.id === rt.id
                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {rt.name}
                  </button>
                ))}
              </div>
              {active && (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 space-y-2">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {active.name}
                  </div>
                  <RewardTableView
                    table={active}
                    data={data}
                    compact
                    onOpenEquip={onInspectEquip}
                    onOpenUnit={onInspectUnit}
                  />
                </div>
              )}
            </div>
          );
        })()}

        {wikiSection === 'equips' && (
          <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {(wikiItems as S19Equip[]).map((eq) => (
              <button
                key={eq.id}
                type="button"
                onClick={() => onInspectEquip(eq.id)}
                className="flex w-full items-start gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-left hover:border-[var(--accent-blue)]"
              >
                <EquipIcon equip={eq} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {eq.name}
                    </span>
                    {eq.formula.length > 0 && (
                      <span className="flex shrink-0 gap-0.5">
                        {eq.formula.map((pid, idx) => {
                          const p = equipsById.get(pid);
                          return p ? <EquipIcon key={`${pid}-${idx}`} equip={p} size="xs" /> : null;
                        })}
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                    {eq.effectAttr ? `${eq.effectAttr} · ` : ''}
                    {eq.effect}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        {wikiSection === 'augments' && (
          <div className={`grid gap-1.5 ${isTwoColWiki ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {(wikiItems as S19Data['augments']).map((aug) => (
              <div
                key={aug.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">{aug.name}</span>
                  <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                    {aug.rounds.join('/')}{' '}
                    {aug.tier === 'silver' ? '白银' : aug.tier === 'gold' ? '黄金' : '棱彩'}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-[var(--text-secondary)]">{aug.desc}</p>
              </div>
            ))}
          </div>
        )}

        {wikiSection === 'rates' && (
          <div className="space-y-2">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
              <table className="w-full text-center text-[11px] tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                    <th className="py-1">等级</th>
                    <th className="py-1">1费</th>
                    <th className="py-1">2费</th>
                    <th className="py-1">3费</th>
                    <th className="py-1">4费</th>
                    <th className="py-1">5费</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.reference?.shopRates || []).map((r) => (
                    <tr key={r.level} className="border-b border-[var(--border-hairline)] last:border-none">
                      <td className="py-1 font-semibold">Lv.{r.level}</td>
                      {r.probs.map((p, idx) => (
                        <td key={idx} className="py-1">
                          {p}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[11px] text-[var(--text-secondary)]">
              卡池张数：
              {(data.reference?.poolSizes || [])
                .map((n, i) => `${i + 1}费${n}张`)
                .join(' / ')}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
