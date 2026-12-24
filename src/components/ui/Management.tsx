import { useState } from 'react';
import { defaultWeights } from '../../engine/advisor';
import { call, iso, localDate, dateText, type Feedback, type Notice, type Config } from '../../engine/operations';
import type { AppTab } from '../../store/useAppStore';
import type { Console } from './useConsole';

const tabs: Record<AppTab, string> = {
  comps: '上分阵容',
  smeech: '史密奇',
  advisor: '智能对局助手',
  wiki: '资料图鉴',
  unlocks: '解锁速查',
  sandbox: '试算器',
};
const keys = Object.keys(tabs) as AppTab[];
const weightNames = {
  gear: '装备',
  units: '弈子',
  tier: '强度',
  augments: '强化',
  unlock: '解锁',
  transition: '转型',
};
function Settings({ ctx }: { ctx: Console }) {
  const saved = ctx.dash?.groups.config?.[0];
  const [v, set] = useState<Partial<Config>>(
    saved || { limit: 10, home: 'comps', refresh: 30, weights: defaultWeights },
  );
  const hidden = v.hidden || [];
  const weights = v.weights || defaultWeights;
  return (
    <form
      className="work-panel grid gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await ctx.run({ action: 'config', revision: v.revision, value: v }, '配置已保存，客户端下次刷新生效'))
          return;
      }}
    >
      <h3>导航与同步</h3>
      <div className="fields">
        <label>
          新设备默认页
          <select value={v.home} onChange={(e) => set({ ...v, home: e.target.value as AppTab })}>
            {keys.map((k) => (
              <option disabled={hidden.includes(k)} key={k} value={k}>
                {tabs[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          推荐数量
          <input
            type="number"
            min="1"
            max="40"
            required
            value={v.limit}
            onChange={(e) => set({ ...v, limit: +e.target.value })}
          />
        </label>
        <label>
          刷新间隔（分钟）
          <input
            type="number"
            min="5"
            max="1440"
            required
            value={v.refresh}
            onChange={(e) => set({ ...v, refresh: +e.target.value })}
          />
        </label>
      </div>
      <div className="work-row">
        显示功能{' '}
        {keys.map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={!hidden.includes(k)}
              disabled={k === v.home}
              onChange={(e) =>
                set({ ...v, hidden: e.target.checked ? hidden.filter((x) => x !== k) : [...hidden, k] })
              }
            />
            {tabs[k]}
          </label>
        ))}
      </div>
      <label>
        全局维护提示
        <input maxLength={150} value={v.message || ''} onChange={(e) => set({ ...v, message: e.target.value })} />
      </label>
      <label>
        客户端下载入口（HTTPS，留空使用默认下载页）
        <input
          type="url"
          pattern="https://.+"
          value={v.download || ''}
          onChange={(e) => set({ ...v, download: e.target.value })}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={!!v.reviewNew}
          onChange={(e) => set({ ...v, reviewNew: e.target.checked })}
        />
        外部采集阵容全部先审后上（仅在「采集审核」点上架后才对外展示）
      </label>
      <h3>这把玩什么 · 相对权重</h3>
      <div className="fields">
        {(Object.keys(weights) as (keyof typeof weights)[]).map((k) => (
          <label key={k}>
            {weightNames[k]}
            <input
              required
              type="number"
              min={0}
              max={100}
              value={weights[k]}
              onChange={(e) => set({ ...v, weights: { ...weights, [k]: +e.target.value } })}
            />
          </label>
        ))}
      </div>
      <div className="work-row">
        <button className="action primary" disabled={ctx.busy}>
          保存配置
        </button>
        <button type="button" className="action" onClick={() => set({ ...v, weights: defaultWeights })}>
          恢复默认权重
        </button>
      </div>
    </form>
  );
}
const blank = {
  title: '',
  text: '',
  platform: 'all',
  once: true,
  popup: false,
  enabled: true,
  start: '',
  end: '',
};
function Notices({ ctx }: { ctx: Console }) {
  const [v, set] = useState<Partial<Notice>>(blank);
  async function save(item: Partial<Notice>) {
    if (await ctx.run({ action: 'notice', id: item.id, revision: item.revision, value: item })) set(blank);
  }
  return (
    <div className="work-columns">
      <form
        className="work-panel grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save(v);
        }}
      >
        <h3>{v.id ? '编辑公告' : '新建公告'}</h3>
        <input
          required
          placeholder="公告标题"
          maxLength={64}
          value={v.title}
          onChange={(e) => set({ ...v, title: e.target.value })}
        />
        <textarea
          required
          rows={6}
          placeholder="公告正文"
          maxLength={1600}
          value={v.text}
          onChange={(e) => set({ ...v, text: e.target.value })}
        />
        <label>
          平台
          <select value={v.platform} onChange={(e) => set({ ...v, platform: e.target.value })}>
            {['all', 'web', 'pwa', 'android', 'ios', 'windows'].map((x) => (
              <option key={x} value={x}>
                {x === 'all' ? '全平台' : x === 'pwa' ? '主屏幕 (PWA)' : x}
              </option>
            ))}
          </select>
        </label>
        <label>
          开始时间
          <input
            type="datetime-local"
            value={localDate(v.start)}
            onChange={(e) => set({ ...v, start: iso(e.target.value) })}
          />
        </label>
        <label>
          结束时间
          <input
            type="datetime-local"
            value={localDate(v.end)}
            onChange={(e) => set({ ...v, end: iso(e.target.value) })}
          />
        </label>
        <div className="work-row">
          {(['enabled', 'popup', 'once'] as const).map((x, i) => (
            <label key={x}>
              <input type="checkbox" checked={!!v[x]} onChange={(e) => set({ ...v, [x]: e.target.checked })} />
              {['启用', '启动弹窗', '每台设备一次'][i]}
            </label>
          ))}
        </div>
        <div className="work-row">
          <button className="action primary" disabled={ctx.busy}>
            保存公告
          </button>
          <button className="action" type="button" onClick={() => set(blank)}>
            清空
          </button>
        </div>
      </form>
      <div className="work-panel">
        <h3>公告记录</h3>
        {!ctx.dash?.groups.notice?.length && <p>暂无公告</p>}
        {ctx.dash?.groups.notice?.map((n) => (
          <article key={n.id} className="work-line">
            <b>{n.title}</b>
            <p className="whitespace-pre-wrap">{n.text}</p>
            <small>
              {n.platform} · {dateText(n.start)} 至 {n.end ? dateText(n.end) : '长期'} ·{' '}
              {!n.enabled
                ? '已停用'
                : Date.parse(n.start) > Date.now()
                  ? '待发布'
                  : Date.parse(n.end) < Date.now()
                    ? '已过期'
                    : '展示中'}
            </small>
            <div className="work-row mt-2">
              <button className="action" onClick={() => set(n)}>
                编辑
              </button>
              <button className="action" onClick={() => save({ ...n, enabled: !n.enabled })}>
                {n.enabled ? '停用' : '启用'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
function isFeedbackReadByUser(f: Feedback): boolean {
  if (!f.userReadAt) return false;
  const readTs = Date.parse(f.userReadAt) || 0;
  if (!readTs) return false;
  const replyTs = Date.parse(f.replyUpdatedAt || '') || 0;
  return !replyTs || readTs >= replyTs;
}

function hasAdminHandled(f: Feedback): boolean {
  return Boolean((f.reply && f.reply.trim()) || (f.status && f.status !== '待处理'));
}

function Ticket({ f, ctx }: { f: Feedback; ctx: Console }) {
  const [reply, set] = useState(f.reply || '');
  const [status, change] = useState(f.status);
  const [images, showImages] = useState<string[]>([]);
  const [merged, merge] = useState(f.merged || '');
  const handled = hasAdminHandled(f);
  const userRead = handled && isFeedbackReadByUser(f);
  return (
    <article className="work-line">
      <div className="work-row">
        <b>
          {f.category} · {f.status}
        </b>
        {handled &&
          (userRead ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-emerald)]"
              title={`用户已于 ${dateText(f.userReadAt)} 查看回复`}
            >
              ✓ 用户已读 · {dateText(f.userReadAt).slice(5, 16)}
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-amber)]"
              title="用户尚未打开查看本次最新回复"
            >
              ● 用户未读
            </span>
          ))}
        <small>
          {f.platform} · {f.version} · {dateText(f.created)}
        </small>
      </div>
      <p className="my-2 whitespace-pre-wrap">{f.text}</p>
      {f.image && !images.length && (
        <button
          className="action mb-2"
          onClick={() =>
            call<{ image?: string; images?: string[] }>(ctx.model.token, { action: 'image', id: f.id })
              .then((x) => showImages(x.images?.length ? x.images : x.image ? [x.image] : []))
              .catch(ctx.fail)
          }
        >
          {f.imageCount && f.imageCount > 1 ? `查看 ${f.imageCount} 张截图` : '查看截图'}
        </button>
      )}
      {images.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-2">
          {images.map((src, idx) => (
            <a key={idx} href={src} target="_blank" rel="noopener noreferrer" title="点击查看大图">
              <img
                src={src}
                className="max-h-72 rounded-xl border border-[var(--border-hairline)] object-contain bg-[var(--bg-subtle)]"
                alt={`反馈截图 ${idx + 1}`}
              />
            </a>
          ))}
        </div>
      )}
      <textarea rows={2} value={reply} onChange={(e) => set(e.target.value)} placeholder="回复用户" />
      <div className="work-row mt-2">
        <label>
          <select value={status} onChange={(e) => change(e.target.value)}>
            {['待处理', '处理中', '已解决', '已合并'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {status === '已合并' && (
          <label>
            <select value={merged} onChange={(e) => merge(e.target.value)}>
              <option value="">选择原反馈</option>
              {ctx.dash?.groups.feedback
                ?.filter((x) => x.id !== f.id && x.status !== '已合并')
                .map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.text.slice(0, 20)}
                  </option>
                ))}
            </select>
          </label>
        )}
        <button
          disabled={ctx.busy || (status === '已合并' && !merged)}
          className="action primary"
          onClick={() =>
            ctx.run({ action: 'feedback', id: f.id, revision: f.revision, value: { reply, status, merged } })
          }
        >
          保存处理结果
        </button>
      </div>
    </article>
  );
}
export function Management({ ctx }: { ctx: Console }) {
  const [filter, set] = useState('全部');
  if (ctx.model.mode === 'config') return <Settings ctx={ctx} key={ctx.dash?.groups.config?.[0]?.revision} />;
  if (ctx.model.mode === 'notice') return <Notices ctx={ctx} />;
  const allFeedback = ctx.dash?.groups.feedback || [];
  const handledList = allFeedback.filter(hasAdminHandled);
  const readCount = handledList.filter(isFeedbackReadByUser).length;
  const unreadCount = handledList.length - readCount;
  const list = allFeedback.filter((f) => filter === '全部' || filter === f.status);
  return (
    <div className="work-panel">
      <div className="work-row mb-3 justify-between">
        <div className="work-row">
          {['全部', '待处理', '处理中', '已解决', '已合并'].map((x) => (
            <button className="action" key={x} aria-pressed={filter === x} onClick={() => set(x)}>
              {x}
            </button>
          ))}
        </div>
        {handledList.length > 0 && (
          <small className="tabular-nums">
            已处理 {handledList.length} 条 ·{' '}
            <span className="text-[var(--accent-emerald)] font-semibold">已读 {readCount}</span> /{' '}
            <span className="text-[var(--accent-amber)] font-semibold">未读 {unreadCount}</span>
          </small>
        )}
      </div>
      {!list.length && '暂无反馈'}
      {list.map((f) => (
        <Ticket key={`${f.revision}:${f.userReadAt || ''}`} f={f} ctx={ctx} />
      ))}
    </div>
  );
}
