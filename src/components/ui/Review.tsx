import { useMemo, useState } from 'react';
import { dateText } from '../../engine/operations';
import { getCompOverrideKey, getCompRosterSignature } from '../../engine/curatedSync';
import type { Console } from './useConsole';

type FilterState = 'all' | 'pending' | 'approved' | 'ignored';

export function Review({ ctx }: { ctx: Console }) {
  const { model: m, run, busy, dash } = ctx;
  const [filter, setFilter] = useState<FilterState>('pending');
  const [search, setSearch] = useState('');

  const reviewGateEnabled = Boolean(dash?.groups.config?.[0]?.reviewNew);
  const auditById = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const a of m.audit || []) {
      map.set(a.id, a.changes || []);
    }
    return map;
  }, [m.audit]);

  const rows = useMemo(() => {
    const curatedSigs = new Set(
      m.curatedComps
        .filter((x) => x.status !== 'trash')
        .map((x) =>
          x.units
            .map((u) => u.name)
            .sort((a, b) => a.localeCompare(b, 'zh-CN'))
            .join('|')
        )
    );
    const reviewMap = new Map((dash?.groups.review || []).map((r) => [r.id, r]));

    return (m.rawComps || []).map((c) => {
      const id = getCompOverrideKey(c);
      const signature = getCompRosterSignature(c);
      const changes = [...(auditById.get(id) || [])];
      if (!c.units.some((u) => u.isCarry && u.equipIds?.length)) changes.push('缺少核心装备');
      if (!c.units.every((u) => u.pos != null)) changes.push('站位不完整');
      if (curatedSigs.has(signature)) changes.push('与版主阵容重复');

      const decision = reviewMap.get(id);
      const matched = decision && (!decision.signature || decision.signature === signature);
      const state: 'approved' | 'ignored' | 'pending' = matched
        ? decision.state === 'approved'
          ? 'approved'
          : decision.state === 'ignored'
            ? 'ignored'
            : 'pending'
        : 'pending';

      return {
        id,
        name: c.name,
        tier: c.tier,
        avgRank: c.avgRank,
        top4Rate: c.top4Rate,
        signature,
        unitNames: c.units.map((u) => u.name),
        changes: Array.from(new Set(changes)),
        state,
        revision: decision?.revision || '',
      };
    });
  }, [m.rawComps, m.curatedComps, dash?.groups.review, auditById]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let ignored = 0;
    for (const r of rows) {
      if (r.state === 'approved') approved++;
      else if (r.state === 'ignored') ignored++;
      else pending++;
    }
    return { all: rows.length, pending, approved, ignored };
  }, [rows]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== 'all' && r.state !== filter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.tier.toLowerCase().includes(q) ||
        r.unitNames.some((u) => u.toLowerCase().includes(q))
      );
    });
  }, [rows, filter, search]);

  const command = (r: (typeof rows)[number], state: 'approved' | 'ignored' | 'pending') => ({
    action: 'review',
    id: r.id,
    revision: r.revision,
    value: { state, signature: r.signature, report: m.metaUpdatedAt },
  });

  const pendingRows = rows.filter((r) => r.state === 'pending');

  return (
    <section className="work-panel space-y-3">
      <div className="work-row flex-wrap gap-2">
        <div className="mr-auto">
          <h3>外部采集审核池 · 共 {rows.length} 套</h3>
          <small>
            最近采集：{dateText(m.metaUpdatedAt)} · 当前模式：
            <strong className={reviewGateEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
              {reviewGateEnabled ? '先审后上（仅「已上架」对外展示）' : '自动放行（可在远程配置开启先审后上）'}
            </strong>
          </small>
        </div>
        <button className="action" disabled={busy} onClick={m.refreshFeed}>
          同步数据源
        </button>
        {pendingRows.length > 0 && (
          <button
            className="action"
            disabled={busy}
            onClick={() => {
              if (confirm(`确定将全部 ${pendingRows.length} 套待审核外部阵容一次性审核上架吗？`)) {
                void run({
                  action: 'approveAll',
                  changes: pendingRows.map((r) => command(r, 'approved')),
                });
              }
            }}
          >
            全部上架 · {pendingRows.length}
          </button>
        )}
      </div>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
        外部抓取（datatft）的所有阵容均会先留在此审核池，点 <b className="text-[var(--text-primary)]">审核上架</b> 后才会出现在前台「上分阵容」；随时可点 <b className="text-[var(--text-primary)]">下架</b> 撤回。你自己的阵容请在左侧「阵容管理 → 草稿」审核发布。
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索外部阵容名 / 弈子..."
          className="min-w-[180px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
        />
        {(
          [
            ['pending', `待审核 (${counts.pending})`],
            ['approved', `已上架 (${counts.approved})`],
            ['ignored', `已忽略 (${counts.ignored})`],
            ['all', `全部 (${counts.all})`],
          ] as [FilterState, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              filter === k
                ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!visibleRows.length && (
        <p className="py-8 text-center text-xs text-[var(--text-muted)]">当前筛选下没有外部阵容</p>
      )}

      <div className="divide-y divide-[var(--border-hairline)]">
        {visibleRows.map((r) => (
          <article key={r.id} className="py-2.5 space-y-1">
            <div className="work-row flex-wrap gap-2">
              <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--text-primary)]">
                {r.tier}
              </span>
              <b className="mr-auto text-sm text-[var(--text-primary)]">{r.name}</b>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  r.state === 'approved'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : r.state === 'ignored'
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                {r.state === 'approved' ? '已上架' : r.state === 'ignored' ? '已忽略' : '待审核'}
              </span>
              {r.state === 'approved' ? (
                <button
                  className="action"
                  disabled={busy}
                  onClick={() => void run(command(r, 'pending'))}
                >
                  下架撤回
                </button>
              ) : (
                <>
                  {r.state !== 'ignored' && (
                    <button
                      className="action"
                      disabled={busy}
                      onClick={() => void run(command(r, 'ignored'))}
                    >
                      忽略
                    </button>
                  )}
                  <button
                    className="action primary"
                    disabled={busy}
                    onClick={() => void run(command(r, 'approved'))}
                  >
                    审核上架
                  </button>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
              {r.avgRank != null && <span>均名 {r.avgRank.toFixed(2)}</span>}
              {r.top4Rate != null && <span>前四 {(r.top4Rate * 100).toFixed(1)}%</span>}
              {r.changes.length > 0 && (
                <span className="text-amber-600 dark:text-amber-400">{r.changes.join(' · ')}</span>
              )}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {r.unitNames.join('、')}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
