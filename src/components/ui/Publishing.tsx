import { useState } from 'react';
import { call, dateText, localDate, iso, type Release } from '../../engine/operations';
import { getOrCreateAnonDeviceId } from '../../engine/analyticsPing';
import type { Console } from './useConsole';
import { ActivityLog } from './CuratedAdminModal';

function Versions({ ctx }: { ctx: Console }) {
  const { dash, run, busy } = ctx;
  const [v, set] = useState<Partial<Release>>({
    policy: 'normal',
    percent: 0,
    platforms: ['all'],
    testDevice: getOrCreateAnonDeviceId(),
  });
  const pkgs = dash?.groups.package || [];
  async function publish(value: Partial<Release>) {
    if (!value.version) return;
    if (
      confirm(
        '确认将 ' +
          value.version +
          ' 发布至 ' +
          value.platforms?.join('、') +
          ' · ' +
          (value.percent ? value.percent + '%' : '测试设备') +
          '？',
      )
    ) {
      await run({ action: 'release', value }, '发布规则已保存');
    }
  }
  return (
    <div className="work-columns">
      <form
        className="work-panel grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void publish(v);
        }}
      >
        <h3>发布计划</h3>
        <button
          type="button"
          className="action"
          disabled={busy}
          onClick={() => run({ action: 'archive' }, '已校验并归档当前部署包')}
        >
          校验并归档当前部署包
        </button>
        <label>
          归档版本
          <select required value={v.version || ''} onChange={(e) => set({ ...v, version: e.target.value })}>
            <option value="">选择更新包</option>
            {pkgs.map((p) => (
              <option key={p.id} value={p.version}>
                {p.version} · {(p.size / 1048576).toFixed(2)} MB
              </option>
            ))}
          </select>
        </label>
        <label>
          更新说明
          <textarea rows={3} value={v.notes || ''} onChange={(e) => set({ ...v, notes: e.target.value })} />
        </label>
        <div className="work-row">
          {['all', 'ios', 'android', 'windows'].map((x) => (
            <label key={x}>
              <input
                type="checkbox"
                checked={v.platforms?.includes(x) || false}
                onChange={(e) =>
                  set({
                    ...v,
                    platforms:
                      x === 'all'
                        ? ['all']
                        : e.target.checked
                          ? [...(v.platforms || []).filter((p) => p !== 'all'), x]
                          : v.platforms?.filter((p) => p !== x),
                  })
                }
              />
              {x === 'all' ? '全部' : x}
            </label>
          ))}
        </div>
        <label>
          更新策略
          <select value={v.policy} onChange={(e) => set({ ...v, policy: e.target.value })}>
            <option value="normal">提示更新</option>
            <option value="silent">静默，下次启动</option>
            <option value="force">强制应用</option>
          </select>
        </label>
        <label>
          范围
          <select value={v.percent} onChange={(e) => set({ ...v, percent: +e.target.value })}>
            {[0, 10, 25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n ? n + '%' : '仅测试设备'}
              </option>
            ))}
          </select>
        </label>
        <label>
          测试设备编号
          <input
            required={!v.percent}
            value={v.testDevice || ''}
            onChange={(e) => set({ ...v, testDevice: e.target.value })}
          />
        </label>
        <label>
          最低客户端版本
          <input
            placeholder="例如 1.7.0"
            pattern="[0-9]+[.][0-9]+[.][0-9]+"
            value={v.minVersion || ''}
            onChange={(e) => set({ ...v, minVersion: e.target.value })}
          />
        </label>
        <label>
          开始时间
          <input
            type="datetime-local"
            value={localDate(v.start)}
            onChange={(e) => set({ ...v, start: iso(e.target.value) })}
          />
        </label>
        <small>
          没有发布规则时沿用自动更新。首次灰度前请先归档并全量发布稳定版本。旧客户端只接收全平台 100%
          发布，仍使用原有提示方式。更新策略仅在支持该策略的客户端生效。
        </small>
        <button className="action primary" disabled={busy || !v.version}>
          确认发布计划
        </button>
      </form>
      <div className="work-panel">
        <h3>发布历史</h3>
        {!dash?.groups.release?.length && '尚未设置发布规则'}
        {dash?.groups.release?.map((r) => (
          <article className="work-line" key={r.id}>
            <b>
              {r.version} · {r.percent || '测试'}
              {r.percent ? '%' : ''}
            </b>
            <p>
              {r.platforms.join('、')} · {dateText(r.start || r.updatedAt)} · {r.policy}
            </p>
            <p>{r.notes}</p>
            <button className="action" onClick={() => set({ ...r, start: '' })}>
              载入规则
            </button>{' '}
            <button
              className="action"
              disabled={busy}
              onClick={() =>
                publish({
                  ...r,
                  start: '',
                  policy: 'normal',
                  platforms: ['all'],
                  percent: 100,
                  testDevice: '',
                  minVersion: '',
                })
              }
            >
              全量回滚至此版本
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

export function Publishing({ ctx }: { ctx: Console }) {
  if (ctx.model.mode === 'release') return <Versions ctx={ctx} />;
  const d = ctx.dash!;
  async function download(id: string) {
    try {
      const data = await call<{ backup: unknown }>(ctx.model.token, { action: 'export', id });
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data.backup, null, 2)], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'jcc-' + id + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      ctx.fail(e);
    }
  }
  return (
    <>
      <div className="work-panel">
        <div className="work-row">
          <h3 className="mr-auto">内容备份</h3>
          <button
            className="action primary"
            disabled={ctx.busy}
            onClick={() => ctx.run({ action: 'backup' }, '备份成功')}
          >
            立即备份
          </button>
        </div>
        <p className="my-3">
          每天首次访问后台时备份一次。包含阵容、评级、配置、公告和审核状态。图片保留原引用。恢复前自动备份当前内容。
        </p>
        {d.backups.map((b) => (
          <div key={b.id} className="work-row work-line">
            <span className="mr-auto">
              {dateText(b.created)} · {b.id.startsWith('day-') ? '自动' : '手动'}
            </span>
            <button className="action" onClick={() => download(b.id)}>
              导出 JSON
            </button>
            <button
              className="action"
              disabled={ctx.busy}
              onClick={() => {
                if (prompt('将覆盖当前内容。输入「恢复」确认') === '恢复')
                  void ctx.run(
                    { action: 'restore', id: b.id, seq: d.activity[0]?.seq || 0 },
                    '已恢复，请重新打开编辑页面',
                  );
              }}
            >
              恢复
            </button>
          </div>
        ))}
      </div>
      <div className="work-panel">
        <h3>登录会话</h3>
        {d.sessions.map((s) => (
          <div className="work-line work-row" key={s.id}>
            <small className="mr-auto">
              {s.agent} · 过期时间 {dateText(s.expires)}
            </small>
            <button className="action" onClick={() => ctx.run({ action: 'revoke', id: s.id })}>
              撤销
            </button>
          </div>
        ))}
      </div>
      <ActivityLog ctx={ctx} />
    </>
  );
}
