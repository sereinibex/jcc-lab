import { useState } from 'react';
import { GripVertical } from 'lucide-react';
import type { CuratedCompRecord } from '../../types/s19';
import { call, dateText, type History } from '../../engine/operations';
import { TIERS } from './AdminTypes';
import { UnitAvatar } from './Common';
import { tierBadgeStyle } from '../tabs/CompsTypes';
import type { Console } from './useConsole';

function state(c: CuratedCompRecord) {
  if (c.status === 'trash') return '回收站';
  if (c.status === 'draft') return '草稿';
  return Date.parse(c.publishAt || '') > Date.now() ? '定时发布' : '已发布';
}
export function AdminLineups({ ctx }: { ctx: Console }) {
  const { model: m, busy, run } = ctx;
  const [selected, select] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('全部');
  const [past, setPast] = useState<{ id: string; rows: History[] }>();
  const [grade, setGrade] = useState('S');
  const records = m.curatedComps;
  const filtered = records.filter(
    (c) =>
      (section === '全部' ? state(c) !== '回收站' : section === state(c)) &&
      [c.name, c.tags, c.tier, ...c.units.map((u) => u.name)]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const picked = filtered.filter((c) => selected.includes(c.id));
  const batch = async (rows: CuratedCompRecord[], patch: Partial<CuratedCompRecord>) => {
    if (!rows.length || !confirm('确认修改 ' + rows.length + ' 套阵容？')) return;
    if (await run({ action: 'batch', changes: rows.map((c) => ({ id: c.id, revision: c.revision, patch })) }))
      select([]);
  };
  async function loadHistory(id: string) {
    try {
      const { history } = await call<{ history: History[] }>(m.token, { action: 'history', id });
      setPast({ id, rows: history });
    } catch (e) {
      ctx.fail(e);
    }
  }
  function reorder(id: string, target: CuratedCompRecord) {
    const pins = records.filter((c) => c.pinned && state(c) === '已发布');
    const i = pins.findIndex((c) => c.id === id),
      j = pins.indexOf(target);
    if (i < 0 || j < 0 || i === j) return;
    pins.splice(j, 0, pins.splice(i, 1)[0]);
    void run(
      { action: 'batch', changes: pins.map((c, order) => ({ id: c.id, revision: c.revision, patch: { order } })) },
      '已更新置顶顺序',
    );
  }
  return (
    <section className="work-panel">
      <div className="work-row mb-3">
        {['全部', '已发布', '草稿', '定时发布', '回收站'].map((x) => (
          <button
            key={x}
            className="action"
            aria-pressed={section === x}
            onClick={() => {
              setSection(x);
              select([]);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <input
        type="search"
        placeholder="搜索阵容、英雄、标签或评级"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="work-row my-3">
        <label>
          <input
            type="checkbox"
            checked={!!filtered.length && picked.length === filtered.length}
            onChange={(e) => select(e.target.checked ? filtered.map((c) => c.id) : [])}
          />
          全选 · {picked.length}/{filtered.length}
        </label>
        {picked.length > 0 && (
          <>
            <label>
              <select aria-label="批量评级" value={grade} onChange={(e) => setGrade(e.target.value)}>
                {TIERS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <button className="action" onClick={() => batch(picked, { tier: grade as CuratedCompRecord['tier'] })}>
              改评级
            </button>
            {section !== '回收站' && (
              <>
                <button className="action" onClick={() => batch(picked, { status: 'live' })}>
                  立即上架
                </button>
                <button className="action" onClick={() => batch(picked, { pinned: true })}>
                  置顶
                </button>
                <button className="action" onClick={() => batch(picked, { pinned: false })}>
                  取消置顶
                </button>
                <button className="action" onClick={() => batch(picked, { status: 'trash' })}>
                  移入回收站
                </button>
              </>
            )}
            <button className="action" onClick={() => batch(picked, { status: 'draft' })}>
              {section === '回收站' ? '恢复为草稿' : '下架至草稿'}
            </button>
          </>
        )}
      </div>
      {!filtered.length && <p className="py-10 text-center">没有符合条件的阵容</p>}
      {filtered.map((c) => (
        <article
          key={c.id}
          className="work-line"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => reorder(e.dataTransfer.getData('text/plain'), c)}
        >
          <div className="work-row">
            <input
              type="checkbox"
              aria-label={'选择' + c.name}
              checked={selected.includes(c.id)}
              onChange={(e) => select(e.target.checked ? [...selected, c.id] : selected.filter((x) => x !== c.id))}
            />
            {c.pinned && state(c) === '已发布' && (
              <span
                draggable
                title="拖动调整置顶排序"
                onDragStart={(e) => e.dataTransfer.setData('text/plain', c.id)}
              >
                <GripVertical size={17} />
              </span>
            )}
            <span
              className={`inline-flex h-6 min-w-[26px] items-center justify-center rounded-lg px-1.5 text-[11px] font-bold ${tierBadgeStyle(
                c.tier,
              )}`}
            >
              {c.tier}
            </span>
            <b className="text-[13px] text-[var(--text-primary)]">{c.name}</b>
            <small className="mr-auto flex items-center gap-1.5">
              <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--text-secondary)]">
                {state(c)}
              </span>
              {state(c) === '定时发布' && <span>{dateText(c.publishAt)}</span>}
              {c.locked && (
                <span className="rounded-md bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--accent-amber)]">
                  已锁定
                </span>
              )}
              {c.tags && <span>{c.tags}</span>}
            </small>
            {c.status === 'trash' ? (
              <button className="action" onClick={() => batch([c], { status: 'draft' })}>
                恢复为草稿
              </button>
            ) : (
              <>
                <button className="action" onClick={() => m.loadForEdit(c)}>
                  编辑
                </button>
                <button
                  className="action"
                  onClick={() =>
                    m.loadForEdit({
                      ...c,
                      id: '',
                      revision: undefined,
                      name: c.name + ' 副本',
                      sourceRef: undefined,
                      publishAt: '',
                      pinUntil: '',
                    })
                  }
                >
                  复制
                </button>
                <button className="action" disabled={!!m.deletingId} onClick={() => m.handleDelete(c.id, c.name)}>
                  移入回收站
                </button>
              </>
            )}
            <button
              className="action"
              onClick={() => (past?.id === c.id ? setPast(undefined) : loadHistory(c.id))}
            >
              历史
            </button>
          </div>
          <div className="work-row mt-2.5">
            {c.units.map((u) => {
              const unit = m.unitsByName.get(u.name);
              return unit ? (
                <UnitAvatar key={u.name} unit={unit} size="xs" />
              ) : (
                <span
                  key={u.name}
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px]"
                >
                  {u.name}
                </span>
              );
            })}
            <small className="ml-1">更新于 {dateText(c.updatedAt)}</small>
          </div>
          {past?.id === c.id && (
            <div className="mt-3">
              {!past.rows.length && '暂无旧版本'}
              {past.rows.map((r) => (
                <div key={r.seq} className="work-row work-line">
                  <span className="mr-auto">
                    {dateText(r.at)} 前 · {r.previous.name} · {r.previous.tier} · {state(r.previous)}
                  </span>
                  <details>
                    <summary>内容</summary>
                    {r.previous.units.map((u) => u.name).join('、')} {r.previous.notes}
                  </details>
                  <button
                    className="action"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        confirm('恢复至该版本及当时的发布状态？') &&
                        (await run({ action: 'rollback', id: c.id, revision: c.revision, seq: r.seq }))
                      )
                        setPast(undefined);
                    }}
                  >
                    恢复此版
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
