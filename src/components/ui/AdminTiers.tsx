import {
  Eye,
  EyeOff,
  RotateCcw,
  Search
} from 'lucide-react';
import {
  COMP_TIERS,
  getCompOverrideKey,
  getCompRosterSignature
} from '../../engine/curatedSync';
import type { CompTier } from '../../types/s19';
import { adminTierBtnClass } from './AdminTypes';
import { type AdminModel } from './useAdmin';

export function AdminTiers({ model }: { model: AdminModel }) {
  const {
    filteredHiddenComps, filteredOfficialComps, handlePruneStaleOverrides,
    handleResetAllOverrides, handleSetOfficialTier, handleToggleHideOfficial, hiddenOfficialComps,
    overriddenCount, pruningTiers, savingTierKey, setTierSearch, staleOverrideCount,
    tierOverrides, tierSearch,
  } = model;
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
        在此给 <b className="text-[var(--text-primary)]">datatft</b> 官方阵容自定义 <b className="text-[var(--text-primary)]">S+ / S / A / B / C / D</b> 评级或直接 <b className="text-rose-500">下架</b>，全端秒级生效。后续自动抓取只要该阵容弈子未更换，始终保留你的定级或保持下架；若弈子调整则自动重置/重新放出，源站删除则同步移除。
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={tierSearch}
            onChange={(e) => setTierSearch(e.target.value)}
            placeholder="搜阵容名 / 弈子 / 评级..."
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {staleOverrideCount > 0 && (
            <button
              type="button"
              disabled={pruningTiers}
              onClick={() => void handlePruneStaleOverrides()}
              className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 disabled:opacity-50"
            >
              清理 {staleOverrideCount} 条失效记录
            </button>
          )}
          {(overriddenCount > 0 || hiddenOfficialComps.length > 0) && (
            <button
              type="button"
              disabled={pruningTiers}
              onClick={() => void handleResetAllOverrides()}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              全部恢复
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        {filteredOfficialComps.map((comp) => {
          const key = getCompOverrideKey(comp);
          const ov = tierOverrides[key];
          const currentSig = getCompRosterSignature(comp);
          const expired = Boolean(ov && ov.rosterSig !== currentSig);
          const busy = savingTierKey === key;

          return (
            <div
              key={comp.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                comp.tierOverridden
                  ? 'border-indigo-500/35 bg-indigo-500/5'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex h-5 min-w-6 items-center justify-center rounded px-1 text-[10px] font-bold ${adminTierBtnClass(
                      (comp.tier.toUpperCase() as CompTier) || 'B',
                      true
                    )}`}
                  >
                    {comp.tier}
                  </span>
                  <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                    {comp.name}
                  </span>
                  {comp.tierOverridden && comp.originalTier && (
                    <span className="shrink-0 rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                      原 {comp.originalTier}
                    </span>
                  )}
                  {expired && (
                    <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                      {ov?.hidden ? '弈子已变·已重新放出' : '弈子已变·已自动重置'}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                  {comp.avgRank != null ? `均名 ${comp.avgRank.toFixed(2)}` : '实时榜单'}
                  {comp.top4Rate != null ? ` · 前四 ${(comp.top4Rate * 100).toFixed(0)}%` : ''}
                  {comp.units.length > 0 ? ` · ${comp.units.map((u) => u.name).slice(0, 6).join('、')}` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 shrink-0">
                {COMP_TIERS.map((t) => {
                  const active = comp.tier.toUpperCase() === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSetOfficialTier(comp, t)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition disabled:opacity-50 ${adminTierBtnClass(
                        t,
                        active
                      )}`}
                    >
                      {t}
                    </button>
                  );
                })}
                {comp.tierOverridden && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSetOfficialTier(comp, null)}
                    title="恢复数据源默认评级"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleHideOfficial(comp, true)}
                  title="下架此源站阵容（弈子不变后续不再抓回）"
                  className="ml-0.5 inline-flex items-center gap-0.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <EyeOff className="h-3 w-3" />
                  下架
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Hidden Official Comps Section */}
      {filteredHiddenComps.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-600 dark:text-rose-400">
            <span className="inline-flex items-center gap-1">
              <EyeOff className="h-3.5 w-3.5" />
              已手动下架的源站阵容（{filteredHiddenComps.length}）
            </span>
            <span className="text-[10px] font-normal text-[var(--text-muted)]">
              弈子不变不会再出现 · 随时可一键恢复
            </span>
          </div>
          {filteredHiddenComps.map((comp) => {
            const key = getCompOverrideKey(comp);
            const busy = savingTierKey === key;
            return (
              <div
                key={comp.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/25 bg-rose-500/5 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                      原 {comp.originalTier || comp.tier}
                    </span>
                    <span className="truncate text-xs font-semibold text-[var(--text-secondary)] line-through">
                      {comp.name}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                    {comp.units.map((u) => u.name).slice(0, 7).join('、')}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleHideOfficial(comp, false)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                >
                  <Eye className="h-3 w-3" />
                  恢复显示
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
