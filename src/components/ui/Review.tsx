import { useState } from 'react';
import { dateText } from '../../engine/operations';
import { getCompOverrideKey } from '../../engine/curatedSync';
import type { Console } from './useConsole';

export function Review({ ctx }: { ctx: Console }) {
  const { model: m, run, busy, dash } = ctx;
  const [pending, set] = useState(false);
  const list = [...(m.audit || [])];
  const current = m.rawComps || [];
  for (const c of current) {
    const id = getCompOverrideKey(c),
      signature = c.units
        .map((u) => u.name)
        .sort()
        .join('|');
    const changes: string[] = [];
    if (!c.units.some((u) => u.isCarry && u.equipIds?.length)) changes.push('缺少核心装备');
    if (!c.units.every((u) => u.pos != null)) changes.push('站位不完整');
    if (
      m.curatedComps.some(
        (x) =>
          x.status !== 'trash' &&
          x.units
            .map((u) => u.name)
            .sort()
            .join('|') === signature,
      )
    )
      changes.push('与版主阵容重复');
    if (changes.length && !list.some((r) => r.id === id)) list.push({ id, signature, name: c.name, changes });
  }
  const rows = list.map((row) => {
    const decision = dash?.groups.review?.find((r) => r.id === row.id);
    const state =
      decision?.signature === row.signature &&
      (decision.report === m.metaUpdatedAt || (row.changes.length === 1 && row.changes.includes('新增')))
        ? decision.state
        : 'pending';
    return { ...row, state, revision: decision?.revision };
  });
  const command = (r: (typeof rows)[number], state: string) => ({
    action: 'review',
    id: r.id,
    revision: r.revision,
    value: { state, signature: r.signature, report: m.metaUpdatedAt },
  });
  const todo = rows.filter((r) => r.state === 'pending');
  return (
    <section className="work-panel">
      <div className="work-row">
        <h3 className="mr-auto">采集于 {dateText(m.metaUpdatedAt)}</h3>
        <button className="action" disabled={busy} onClick={m.refreshFeed}>
          同步数据源
        </button>
        <label>
          <input type="checkbox" checked={pending} onChange={(e) => set(e.target.checked)} />
          仅待审核
        </label>
        <button
          className="action"
          disabled={busy || !todo.length}
          onClick={() => {
            if (confirm('确认全部 ' + todo.length + ' 条记录？'))
              void run({ action: 'approveAll', changes: todo.map((r) => command(r, 'approved')) });
          }}
        >
          全部确认 · {todo.length}
        </button>
      </div>
      <p className="my-3">报告包含新增、消失、评级、装备与成员变化。忽略仅处理提醒，需要下架请使用官方榜管理。</p>
      {!m.audit && <p>本次数据没有附带历史差异，当前仅检查完整性及重复。</p>}
      {!rows.length && <p>没有待关注的变化</p>}
      {(pending ? todo : rows).map((r) => (
        <article key={r.id} className="work-line">
          <div className="work-row">
            <b className="mr-auto">{r.name}</b>
            <small>{{ approved: '已确认', ignored: '已忽略', pending: '待审核' }[r.state]}</small>
            <button className="action" disabled={busy} onClick={() => run(command(r, 'ignored'))}>
              忽略
            </button>
            <button className="action" disabled={busy} onClick={() => run(command(r, 'approved'))}>
              确认
            </button>
          </div>
          <p>{r.changes.join(' · ')}</p>
          <small>{r.signature.split('|').join('、')}</small>
        </article>
      ))}
    </section>
  );
}
