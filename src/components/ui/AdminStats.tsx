import {
  Globe,
  Loader2,
  Monitor,
  RefreshCw,
  Smartphone,
  TabletSmartphone
} from 'lucide-react';
import React from 'react';
import { type AdminModel } from './useAdmin';

export function AdminStats({ model }: { model: AdminModel }) {
  const {
    loadStats, platformScope, selectedTrendDay, setPlatformScope, setSelectedTrendDay, statsData,
    statsError, statsLoading,
  } = model;
  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px]">
        <span className="text-[var(--text-secondary)]">
          全端匿名设备日活统计（北京时间自然日 · 网页 / 主屏幕PWA / iOS / 安卓 / Windows 自动上报）
        </span>
        <button
          type="button"
          disabled={statsLoading}
          onClick={() => void loadStats(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${statsLoading ? 'animate-spin' : ''}`} />
          刷新数据
        </button>
      </div>

      {statsError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
          {statsError}
        </div>
      )}

      {statsLoading && !statsData ? (
        <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-blue)]" />
          <span>正在加载全端统计看板...</span>
        </div>
      ) : statsData ? (
        (() => {
          const s = statsData.summary;
          const pMap =
            platformScope === 'today'
              ? statsData.todayByPlatform
              : statsData.totalByPlatform;
          const pTotal =
            (pMap.web || 0) + (pMap.pwa || 0) + (pMap.ios || 0) + (pMap.android || 0) + (pMap.windows || 0);
          const platformRows: Array<{
            key: 'web' | 'pwa' | 'ios' | 'android' | 'windows';
            label: string;
            color: string;
            icon: React.ReactNode;
          }> = [
            { key: 'web', label: '网页浏览器', color: 'bg-blue-500', icon: <Globe className="h-3.5 w-3.5 text-blue-500" /> },
            { key: 'pwa', label: '主屏幕 (PWA)', color: 'bg-cyan-500', icon: <TabletSmartphone className="h-3.5 w-3.5 text-cyan-500" /> },
            { key: 'ios', label: 'iOS 客户端 (IPA)', color: 'bg-indigo-500', icon: <Smartphone className="h-3.5 w-3.5 text-indigo-500" /> },
            { key: 'android', label: '安卓客户端 (APK)', color: 'bg-emerald-500', icon: <Smartphone className="h-3.5 w-3.5 text-emerald-500" /> },
            { key: 'windows', label: 'Windows 桌面端', color: 'bg-amber-500', icon: <Monitor className="h-3.5 w-3.5 text-amber-500" /> },
          ];
          const maxDau = Math.max(1, ...statsData.trend.map((t) => t.dau));
          const activeTrend =
            statsData.trend.find((t) => t.day === selectedTrendDay) ||
            statsData.trend[statsData.trend.length - 1];

          return (
            <div className="space-y-3.5">
              <div className="work-panel grid gap-2">
                <h3>今日回访与版本分布</h3>
                {statsData.retention?.map(r=><p key={r.day}>{r.days===1?'次日':'第 7 日'}留存 · {r.day} 新增 {r.cohort} 台，今日回访 {r.returned} 台（{(100*r.returned/r.cohort).toFixed(1)}%）</p>)}
                {!statsData.retention?.length&&<small>暂无可计算留存的新设备</small>}
                <div className="work-row">{statsData.versions?.map(v=><span key={v.version}>{v.version||'版本未知'} · {v.total} 台</span>)}</div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                    今日活跃设备 (DAU)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                    {s.todayDau}
                  </div>
                  <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                    新增 +{s.todayNew} · 打开 {s.todayHits} 次
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                    昨日活跃设备
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[var(--text-primary)]">
                    {s.yesterdayDau}
                  </div>
                  <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                    {s.yesterdayDau > 0
                      ? `今日对比 ${s.todayDau >= s.yesterdayDau ? '+' : ''}${Math.round(((s.todayDau - s.yesterdayDau) / s.yesterdayDau) * 100)}%`
                      : '按北京时间 0 点结算'}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                    近 7 日活跃 (WAU)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[var(--accent-emerald)]">
                    {s.wau7d}
                  </div>
                  <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                    近 30 日去重 {s.mau30d}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                    历史累计设备
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[var(--text-primary)]">
                    {s.totalDevices}
                  </div>
                  <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                    统计截止 {statsData.today}
                  </div>
                </div>
              </div>

              {/* 14-Day DAU Trend Chart */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    近 14 天日活趋势（点击柱子看当天明细）
                  </span>
                  {activeTrend && (
                    <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                      <b>{activeTrend.day}</b>：DAU <b>{activeTrend.dau}</b> · 新增 +{activeTrend.newUsers} · 网页 {activeTrend.byPlatform.web} / PWA {activeTrend.byPlatform.pwa || 0} / iOS {activeTrend.byPlatform.ios} / 安卓 {activeTrend.byPlatform.android} / Win {activeTrend.byPlatform.windows}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-14 gap-1 items-end h-32 pt-4">
                  {statsData.trend.map((pt) => {
                    const heightPct = pt.dau > 0 ? Math.max(8, Math.round((pt.dau / maxDau) * 100)) : 3;
                    const isSelected = activeTrend?.day === pt.day;
                    return (
                      <button
                        key={pt.day}
                        type="button"
                        onClick={() => setSelectedTrendDay(pt.day)}
                        className="group flex h-full flex-col items-center justify-end gap-1"
                        title={`${pt.day}：DAU ${pt.dau}（新增 +${pt.newUsers}）`}
                      >
                        <span className="text-[9px] font-semibold tabular-nums text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                          {pt.dau > 0 ? pt.dau : ''}
                        </span>
                        <div className="flex w-full flex-1 items-end">
                          <div
                            className={`w-full rounded-t-md transition-all ${
                              pt.dau === 0
                                ? 'bg-[var(--border-hairline)]'
                                : isSelected
                                  ? 'bg-indigo-500'
                                  : 'bg-indigo-500/60 group-hover:bg-indigo-500/85'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span
                          className={`text-[9px] tabular-nums ${
                            isSelected
                              ? 'font-bold text-indigo-600 dark:text-indigo-400'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {pt.day.slice(8)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Platform Breakdown + GitHub Release Downloads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Platform Breakdown */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      各端活跃分布
                    </span>
                    <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setPlatformScope('today')}
                        className={`rounded-md px-2 py-0.5 font-medium ${
                          platformScope === 'today'
                            ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        今日
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlatformScope('total')}
                        className={`rounded-md px-2 py-0.5 font-medium ${
                          platformScope === 'total'
                            ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        累计
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {platformRows.map((row) => {
                      const val = pMap[row.key] || 0;
                      const pct = pTotal > 0 ? Math.round((val / pTotal) * 100) : 0;
                      return (
                        <div key={row.key} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] tabular-nums">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                              {row.icon}
                              {row.label}
                            </span>
                            <span className="text-[var(--text-secondary)]">
                              <b className="text-[var(--text-primary)]">{val}</b> ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                            <div
                              className={`h-full rounded-full transition-all ${row.color}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* GitHub Release Client Downloads */}
                {(() => {
                  const packageAssets = (statsData.releases?.assets || []).filter((a) =>
                    /\.(apk|ipa|exe|zip)$/i.test(a.name)
                  );
                  const totalPkgDownloads = packageAssets.reduce((sum, a) => sum + a.downloadCount, 0);
                  return (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          客户端包体下载量 {statsData.releases?.tag ? `(${statsData.releases.tag})` : ''}
                        </span>
                        {statsData.releases && (
                          <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            合计 {totalPkgDownloads} 次
                          </span>
                        )}
                      </div>

                      {packageAssets.length > 0 ? (
                        <div className="space-y-1.5">
                          {packageAssets.map((asset) => (
                            <div
                              key={asset.name}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] tabular-nums"
                            >
                              <span className="truncate font-medium text-[var(--text-primary)]">
                                {asset.name}
                              </span>
                              <span className="shrink-0 font-bold text-[var(--accent-blue)]">
                                {asset.downloadCount} 次
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="py-6 text-center text-[11px] text-[var(--text-muted)]">
                          暂未获取到 GitHub Release 下载记录
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          );
        })()
      ) : null}
    </div>
  );
}
