import { useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Layers,
  PlusSquare,
  Trophy,
  Download,
  ShieldCheck,
  ChartColumn,
  Megaphone,
  MessageSquare,
  Inbox,
  Settings2,
  Package,
  Database,
  LogOut,
  X,
  RefreshCw,
  ChevronRight,
  Files,
  FilePenLine,
} from 'lucide-react';
import type { CuratedAdminModalProps } from './AdminTypes';
import { AdminEditor } from './AdminEditor';
import { AdminLineups } from './AdminLineups';
import { AdminImports } from './AdminImports';
import { AdminPopularMetrics } from './AdminPopularMetrics';
import { AdminStats } from './AdminStats';
import { AdminSubmissions } from './AdminSubmissions';
import { AdminTiers } from './AdminTiers';
import { useConsole, type Console } from './useConsole';
import { dateText, type Mode } from '../../engine/operations';
import { Management } from './Management';
import { Publishing } from './Publishing';
import { Review } from './Review';

const pages = [
  ['stats', '数据看板', ChartColumn],
  ['home', '运营概览', LayoutDashboard],
  ['list', '阵容管理', Layers],
  ['form', '发布阵容', PlusSquare],
  ['tiers', '官方榜管理', Trophy],
  ['dataj', 'DataJ 导入', Download],
  ['review', '采集审核', ShieldCheck],
  ['submissions', '阵容投稿', Inbox],
  ['notice', '公告管理', Megaphone],
  ['feedback', '用户反馈', MessageSquare],
  ['config', '远程配置', Settings2],
  ['release', '版本发布', Package],
  ['backup', '备份与日志', Database],
] as const;
const kinds: Record<string, string> = {
  comp: '阵容',
  tier: '官方榜',
  config: '配置',
  notice: '公告',
  feedback: '反馈',
  submission: '投稿',
  release: '发布',
  package: '归档',
  review: '采集审核',
  backup: '备份',
};
const verbs: Record<string, string> = { INSERT: '新增', UPDATE: '修改', DELETE: '移除', RESTORE: '恢复' };
export function ActivityLog({ ctx, limit = 100 }: { ctx: Console; limit?: number }) {
  const { dash } = ctx;
  return (
    <div className="work-panel">
      <h3 className="mb-3">近期操作</h3>
      <table>
        <thead>
          <tr>
            <th>时间</th>
            <th>操作</th>
            <th>对象</th>
          </tr>
        </thead>
        <tbody>
          {dash?.activity.slice(0, limit).map((a) => (
            <tr key={a.seq}>
              <td>{dateText(a.at)}</td>
              <td>
                {verbs[a.action]}
                {kinds[a.kind]}
              </td>
              <td>
                {dash.store.comps.find((c) => c.id === a.id)?.name ||
                  dash.groups.notice?.find((n) => n.id === a.id)?.title ||
                  a.id.slice(0, 18)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!dash?.activity.length && <p className="py-5">暂无操作记录</p>}
    </div>
  );
}
function Home({ ctx }: { ctx: Console }) {
  const { model: m, dash: d } = ctx;
  if (!d) return null;
  const records = d.store.comps;
  const pending = d.groups.feedback?.filter((x) => x.status === '待处理').length || 0;
  const pendingSubs = d.groups.submission?.filter((x) => x.status === '待审核').length || 0;
  const scheduled = records.filter(
    (x) => x.status === 'live' && Date.parse(x.publishAt || '') > Date.now(),
  ).length;
  const stats = [
    ['已发布', records.filter((x) => !x.status || x.status === 'live').length - scheduled, Files, 'list'],
    ['待审投稿', pendingSubs, Inbox, 'submissions'],
    ['待处理反馈', pending, MessageSquare, 'feedback'],
    ['草稿', records.filter((x) => x.status === 'draft').length, FilePenLine, 'list'],
  ] as const;
  const tasks: [Mode, string, string][] = [
    ['submissions', '审核玩家阵容投稿', pendingSubs + ' 套待审'],
    ['review', '查看采集变化与异常', dateText(m.metaUpdatedAt)],
    ['feedback', '处理用户反馈', pending + ' 条'],
    ['list', '检查定时发布', scheduled + ' 套'],
    ['notice', '管理运营公告', (d.groups.notice?.filter((n) => n.enabled).length || 0) + ' 条启用'],
    ['release', '检查更新包', d.groups.package?.[0]?.version || '待归档'],
  ];
  return (
    <>
      <div className="ops-stats">
        {stats.map(([label, n, Icon, mode]) => (
          <button key={label} className="work-panel" onClick={() => m.setMode(mode)}>
            <Icon />
            <span>
              {label}
              <strong>{n}</strong>
            </span>
          </button>
        ))}
      </div>
      <div className="work-columns">
        <div className="work-panel">
          <h3 className="mb-3">待办事项</h3>
          {tasks.map(([mode, label, info]) => (
            <button key={mode} className="work-row work-line w-full text-left" onClick={() => m.setMode(mode)}>
              <span className="mr-auto">{label}</span>
              <small>{info}</small>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
        <ActivityLog ctx={ctx} limit={6} />
      </div>
      <div className="space-y-3">
        <div className="work-row">
          <h3 className="mr-auto text-sm font-bold text-[var(--text-primary)]">近七天板块与阵容热度</h3>
          <button className="action" onClick={() => m.setMode('stats')}>
            用户数据看板
          </button>
        </div>
        <AdminPopularMetrics
          metrics={d.metrics}
          liveCompNames={[
            ...m.curatedComps.filter((c) => c.status !== 'draft' && c.status !== 'trash').map((c) => c.name),
            ...m.officialComps.map((c) => c.name),
          ]}
        />
      </div>
    </>
  );
}

export function CuratedAdminModal(props: CuratedAdminModalProps) {
  const ctx = useConsole(props);
  const { model: m, dash, error, busy } = ctx;
  const { mode, setMode } = m;
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [mode]);
  useEffect(() => {
    if (!m.open) return;
    const url = new URL(location.href);
    if (url.protocol.startsWith('http')) {
      url.searchParams.set('admin', '1');
      history.replaceState(null, '', url);
      return () => {
        url.searchParams.delete('admin');
        history.replaceState(null, '', url);
      };
    }
  }, [m.open]);
  if (!m.open) return null;
  return (
    <section className="ops work-ui safe-top safe-bottom" aria-label="管理后台">
      <header className="ops-head work-row drag-region">
        <img src="./icons/icon-192.png" className="size-7 rounded-lg" alt="" />
        <b className="mr-auto">铲研所 · 管理后台</b>
        {m.authed && (
          <>
            <button className="action no-drag" onClick={ctx.reload} title="刷新后台">
              <RefreshCw size={15} />
            </button>
            <button className="action no-drag" onClick={m.handleLogout}>
              <LogOut size={14} />
              退出
            </button>
          </>
        )}
        <button className="action no-drag" aria-label="返回应用" onClick={m.onClose}>
          <X size={16} />
        </button>
      </header>
      {!m.authed ? (
        <div className="flex flex-1 items-center justify-center p-4">
          <form
            className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xl space-y-4"
            onSubmit={m.handleLogin}
          >
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[var(--text-primary)]">管理员登录</h2>
              <p className="text-xs text-[var(--text-muted)]">
                输入版主口令进入运营控制台，本设备将长期保持登录（点右上角「退出」可注销）。
              </p>
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">管理口令</span>
              <input
                autoFocus
                type="password"
                autoComplete="current-password"
                value={m.passcodeInput}
                onChange={(e) => m.setPasscodeInput(e.target.value)}
                placeholder="输入版主口令..."
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
              />
            </label>
            {m.authError && (
              <p role="alert" className="rounded-xl bg-[var(--accent-rose-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-rose)]">
                {m.authError}
              </p>
            )}
            <button
              className="w-full rounded-xl bg-[var(--accent-solid)] py-2.5 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90 disabled:opacity-50"
              disabled={m.verifying}
            >
              {m.verifying ? '正在验证…' : '验证并进入管理'}
            </button>
          </form>
        </div>
      ) : (
        <div className="ops-main">
          <nav className="ops-nav">
            {pages.map(([id, label, Icon]) => {
              const badge =
                id === 'submissions'
                  ? dash?.groups.submission?.filter((x) => x.status === '待审核').length || 0
                  : id === 'feedback'
                    ? dash?.groups.feedback?.filter((x) => x.status === '待处理').length || 0
                    : 0;
              return (
                <button key={id} aria-current={mode === id} onClick={() => setMode(id)}>
                  <Icon size={17} />
                  <span className="mr-auto">{label}</span>
                  {badge > 0 && (
                    <span className="rounded-full bg-[var(--accent-rose)] px-1.5 py-0 text-[10px] font-bold text-white">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="ops-body" ref={body}>
            <div className="ops-inner">
              <div className="work-row">
                <h2 className="mr-auto">
                  {mode === 'form' && m.editingId ? '编辑阵容' : pages.find((x) => x[0] === mode)?.[1]}
                </h2>
                {mode === 'form' && (
                  <button
                    className="action"
                    onClick={() => {
                      if (confirm('清空当前编辑内容？')) m.resetForm();
                    }}
                  >
                    新建空白阵容
                  </button>
                )}
                {mode === 'list' && (
                  <button
                    className="action primary"
                    onClick={() => {
                      m.resetForm();
                      setMode('form');
                    }}
                  >
                    ＋ 发布阵容
                  </button>
                )}
                {busy && <small>正在保存…</small>}
              </div>
              {dash?.warning && <p role="alert">{dash.warning}</p>}
              {error && (
                <div className="work-panel text-red-500" role="alert">
                  {error} <button onClick={ctx.reload}>重试</button>
                </div>
              )}
              {!dash && !error && <p>正在读取运营数据…</p>}
              {mode === 'home' ? (
                <Home ctx={ctx} />
              ) : mode === 'form' ? (
                <div className="work-panel">
                  <AdminEditor model={m} />
                </div>
              ) : mode === 'tiers' ? (
                <AdminTiers model={m} />
              ) : mode === 'dataj' ? (
                <AdminImports model={m} />
              ) : mode === 'stats' ? (
                <>
                  <AdminStats model={m} />
                  {dash && (
                    <AdminPopularMetrics
                      metrics={dash.metrics}
                      liveCompNames={[
                        ...m.curatedComps
                          .filter((c) => c.status !== 'draft' && c.status !== 'trash')
                          .map((c) => c.name),
                        ...m.officialComps.map((c) => c.name),
                      ]}
                    />
                  )}
                </>
              ) : !dash ? null : mode === 'list' ? (
                <AdminLineups ctx={ctx} />
              ) : mode === 'review' ? (
                <Review ctx={ctx} />
              ) : mode === 'submissions' ? (
                <AdminSubmissions ctx={ctx} />
              ) : mode === 'release' || mode === 'backup' ? (
                <Publishing ctx={ctx} />
              ) : (
                <Management ctx={ctx} key={mode} />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
