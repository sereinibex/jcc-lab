import {
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  RefreshCw,
  Search
} from 'lucide-react';
import {
  COMP_TIERS,
  resolveDatajUnitsToS19
} from '../../engine/curatedSync';
import type { CompTier } from '../../types/s19';
import { TraitIcon, UnitAvatar } from './Common';
import { EquipIcon } from './DetailModals';
import { HexBoardView } from './HexBoardView';
import { adminTierBtnClass } from './AdminTypes';
import { type AdminModel } from './useAdmin';

export function AdminImports({ model }: { model: AdminModel }) {
  const {
    curatedComps, data, datajComps, datajDetailCache, datajError, datajLoading, datajSearch,
    equipsById, expandedDatajId, filteredDatajComps, handleImportDatajComp, handleQuickPublishDataj,
    handleToggleExpandDataj, importingDatajId, loadDatajList, loadingDetailId,
    quickPublishingId, setDatajSearch, traitsByName, unitsByName,
    unitsByNameRecord,
  } = model;
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
        仅 <b className="text-[var(--text-primary)]">1 次边缘缓存请求</b> 加载全部弈子头像与成装（均复用本地离线图标、0 外链图）；点击任意阵容再按需拉取其 <b className="text-[var(--text-primary)]">4×7 推荐站位与阵容码</b>（边缘缓存 15 分钟，不并发刷接口防风控），确认后可直接一键定级入库。
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={datajSearch}
            onChange={(e) => setDatajSearch(e.target.value)}
            placeholder="搜 DataJ 阵容名 / 核心棋子..."
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
          />
        </div>
        <button
          type="button"
          disabled={datajLoading}
          onClick={() => void loadDatajList(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
          title="强制刷新 DataJ 列表"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${datajLoading ? 'animate-spin' : ''}`} />
          刷新列表
        </button>
      </div>

      {datajError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
          {datajError}
        </div>
      )}

      {datajLoading && datajComps.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-blue)]" />
          <span>正在从 dataj.cc 拉取最新阵容列表...</span>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredDatajComps.map((dc) => {
            const existingCurated = curatedComps.find(
              (c) => c.sourceRef === `dataj:${dc.compId}`
            );
            const alreadyImported = Boolean(existingCurated);
            const isExpanded = expandedDatajId === dc.compId;
            const detail = datajDetailCache[dc.compId];
            const isLoadingDetail = loadingDetailId === dc.compId;
            const importing = importingDatajId === dc.compId;
            const quickPublishing = quickPublishingId === dc.compId;
            const resolvedPreviewUnits = resolveDatajUnitsToS19(dc.heroes, data);
            const resolvedDetailUnits = detail
              ? resolveDatajUnitsToS19(detail.units, data)
              : [];

            return (
              <div
                key={dc.compId}
                className={`rounded-xl border overflow-hidden transition ${
                  isExpanded
                    ? 'border-[var(--accent-blue)] bg-[var(--bg-surface)] shadow-xs'
                    : alreadyImported
                      ? 'border-emerald-500/35 bg-emerald-500/5'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                }`}
              >
                {/* Top Row: Title, Traits, Stats & Quick Buttons */}
                <div className="p-2.5 sm:p-3 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex h-5 min-w-6 items-center justify-center rounded px-1.5 text-[10px] font-bold ${adminTierBtnClass(
                            (COMP_TIERS.includes(dc.tier as CompTier)
                              ? dc.tier
                              : 'A') as CompTier,
                            true
                          )}`}
                        >
                          {dc.tier}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleToggleExpandDataj(dc.compId)}
                          className="truncate text-left text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
                        >
                          {dc.name}
                        </button>
                        {alreadyImported && existingCurated && (
                          <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            已入库 · {existingCurated.tier}
                          </span>
                        )}
                        {(dc.traits || []).slice(0, 4).map((tName) => {
                          const tr = traitsByName.get(tName);
                          return (
                            <span
                              key={tName}
                              className="inline-flex items-center gap-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                            >
                              {tr && <TraitIcon trait={tr} className="h-3 w-3" />}
                              {tName}
                            </span>
                          );
                        })}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
                        {dc.avgRank != null && (
                          <span>
                            均名 <b className="text-[var(--text-primary)]">{dc.avgRank.toFixed(2)}</b>
                          </span>
                        )}
                        {dc.top4Rate != null && (
                          <span className="text-[var(--accent-emerald)] font-medium">
                            前四 {(dc.top4Rate * 100).toFixed(1)}%
                          </span>
                        )}
                        {dc.top1Rate != null && (
                          <span className="text-[var(--accent-amber)] font-medium">
                            登顶 {(dc.top1Rate * 100).toFixed(1)}%
                          </span>
                        )}
                        {dc.sampleCount > 0 && <span>· {dc.sampleCount} 场</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleExpandDataj(dc.compId)}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                          isExpanded
                            ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {isLoadingDetail ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        {isExpanded ? '收起站位' : '看站位'}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(importingDatajId) || Boolean(quickPublishingId)}
                        onClick={() => void handleImportDatajComp(dc)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] hover:opacity-90 disabled:opacity-50"
                      >
                        {importing ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            拉取中
                          </>
                        ) : (
                          <>
                            <Download className="h-3.5 w-3.5" />
                            {alreadyImported ? '编辑更新' : '导入编辑'}
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Visual Hero Avatars + 3★ + Carry + Equipped Items (100% local offline icons!) */}
                  {resolvedPreviewUnits.length > 0 && (
                    <div className="flex flex-wrap items-start gap-1.5 pt-0.5">
                      {resolvedPreviewUnits.map((ru) => {
                        const u = unitsByName.get(ru.name);
                        if (!u) return null;
                        const eqIds = ru.equipIds || [];
                        return (
                          <div
                            key={ru.name}
                            className={`relative flex w-[50px] flex-col items-center rounded-lg border p-1 ${
                              ru.isCarry
                                ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                            }`}
                            title={ru.name}
                          >
                            {ru.isThreeStar && (
                              <span className="absolute -top-1.5 left-0.5 z-10 rounded bg-amber-500 px-1 text-[8px] font-bold text-white leading-tight">
                                ★★★
                              </span>
                            )}
                            {ru.isCarry && (
                              <span className="absolute -top-1.5 right-0.5 z-10 rounded bg-[var(--accent-amber)] px-1 text-[8px] font-bold text-white leading-tight">
                                C
                              </span>
                            )}
                            <UnitAvatar unit={u} size="sm" />
                            {eqIds.length > 0 && (
                              <div className="-mt-1.5 z-10 flex items-center justify-center gap-0.5">
                                {eqIds.map((eid, eIdx) => {
                                  const eq = equipsById.get(eid);
                                  return eq ? (
                                    <EquipIcon key={`${eid}-${eIdx}`} equip={eq} size="xs" />
                                  ) : null;
                                })}
                              </div>
                            )}
                            <span className="mt-0.5 w-full truncate text-center text-[10px] font-medium text-[var(--text-primary)]">
                              {u.name}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Lazy-Loaded Expanded Detail: Exact 4x7 Hex Board + Quick Tier Publish */}
                {isExpanded && (
                  <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3 space-y-2.5">
                    {isLoadingDetail && !detail ? (
                      <div className="flex items-center justify-center gap-2 py-6 text-xs text-[var(--text-muted)]">
                        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-blue)]" />
                        <span>按需加载 4×7 推荐站位与详情...</span>
                      </div>
                    ) : detail ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/5 px-2.5 py-2 text-[11px]">
                          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                            一键定级直出主榜：
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            {COMP_TIERS.map((t) => {
                              const active = existingCurated?.tier === t;
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  disabled={quickPublishing}
                                  onClick={() => void handleQuickPublishDataj(dc, t)}
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50 ${adminTierBtnClass(
                                    t,
                                    active
                                  )}`}
                                >
                                  {t}
                                </button>
                              );
                            })}
                            {quickPublishing && (
                              <Loader2 className="ml-1 h-3.5 w-3.5 animate-spin text-[var(--accent-blue)]" />
                            )}
                          </div>
                        </div>

                        {resolvedDetailUnits.some((u) => u.pos != null) ? (
                          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
                            <div className="mb-1 flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[var(--text-primary)]">
                                4×7 推荐站位（{resolvedDetailUnits.filter((u) => u.pos != null).length} 弈子已精准就位）
                              </span>
                              {detail.jccCode && (
                                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                  含官方阵容码
                                </span>
                              )}
                            </div>
                            <HexBoardView
                              units={resolvedDetailUnits}
                              unitsByName={unitsByNameRecord}
                              equipsById={equipsById}
                              compact
                            />
                          </div>
                        ) : (
                          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-muted)]">
                            源站该阵容暂无站位数据，可点「导入编辑」手动摆盘。
                          </div>
                        )}

                        {detail.notes && (
                          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                            {detail.notes}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="py-4 text-center text-xs text-rose-500">
                        未能读取到站位详情，请稍后重试
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {!datajLoading && filteredDatajComps.length === 0 && !datajError && (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              没有匹配的 DataJ 阵容
            </div>
          )}
        </div>
      )}
    </div>
  );
}
