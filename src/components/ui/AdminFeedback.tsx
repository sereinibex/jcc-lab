import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { call, dateText, type Feedback } from '../../engine/operations';
import type { Console } from './useConsole';

const STATUSES = ['待处理', '处理中', '已解决', '已合并'] as const;

const PLATFORM_LABEL: Record<string, string> = {
  web: '网页版',
  pwa: '主屏幕 PWA',
  android: '安卓端',
  ios: 'iOS 端',
  windows: 'Windows',
};

const QUICK_REPLIES = [
  { label: '已热更修复', text: '已在线热更新修复，网页刷新或客户端重启一次即可生效，感谢反馈！' },
  { label: '已同步数据', text: '已核实并同步最新数据，刷新页面即可看到更新，感谢指正！' },
  { label: '已排期优化', text: '收到建议！已记录并排期在后续版本优化，感谢支持！' },
  { label: '无法复现追问', text: '收到反馈，麻烦补充一下具体设备型号或操作步骤，方便我快速定位修复～' },
];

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

function statusPillClass(st: string) {
  if (st === '已解决') return 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]';
  if (st === '处理中') return 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]';
  if (st === '已合并') return 'bg-[var(--bg-subtle)] text-[var(--text-muted)]';
  return 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]';
}

function platformText(plat?: string) {
  return (plat && PLATFORM_LABEL[plat]) || plat || '未知端';
}

function TicketDetail({
  f,
  allFeedback,
  ctx,
}: {
  f: Feedback;
  allFeedback: Feedback[];
  ctx: Console;
}) {
  const [reply, setReply] = useState(f.reply || '');
  const [status, setStatus] = useState(f.status);
  const [merged, setMerged] = useState(f.merged || '');
  const [images, setImages] = useState<string[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setReply(f.reply || '');
    setStatus(f.status);
    setMerged(f.merged || '');
    setImages([]);
    setConfirmDelete(false);
  }, [f.id, f.revision, f.reply, f.status, f.merged]);

  const handled = hasAdminHandled(f);
  const userRead = handled && isFeedbackReadByUser(f);
  const dirty =
    reply !== (f.reply || '') || status !== f.status || (status === '已合并' && merged !== (f.merged || ''));

  const loadScreenshots = () => {
    setLoadingImages(true);
    void call<{ image?: string; images?: string[] }>(ctx.model.token, { action: 'image', id: f.id })
      .then((x) => setImages(x.images?.length ? x.images : x.image ? [x.image] : []))
      .catch(ctx.fail)
      .finally(() => setLoadingImages(false));
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    void ctx.run({ action: 'deleteFeedback', id: f.id, revision: f.revision });
  };

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header Metadata + Delete */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--text-primary)]">
              {f.category}
            </span>
            <span className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${statusPillClass(f.status)}`}>
              {f.status}
            </span>
            {handled &&
              (userRead ? (
                <span
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-emerald)]"
                  title={`用户已于 ${dateText(f.userReadAt)} 查看回复`}
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  用户已读 · {dateText(f.userReadAt).slice(5, 16)}
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-amber)]"
                  title="用户下次打开页面时将自动弹出回复提醒"
                >
                  <Clock className="h-3 w-3" />
                  用户未读
                </span>
              ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-[var(--text-muted)]">
            <span>来源：{platformText(f.platform)}</span>
            <span>版本：{f.version || '-'}</span>
            <span className="tabular-nums">提交：{dateText(f.created)}</span>
            {f.replyUpdatedAt && (
              <span className="tabular-nums">回复更新：{dateText(f.replyUpdatedAt).slice(5, 16)}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              取消
            </button>
          )}
          <button
            type="button"
            disabled={ctx.busy}
            onClick={handleDelete}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              confirmDelete
                ? 'border-[var(--accent-rose)] bg-[var(--accent-rose)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-rose)] hover:border-[var(--accent-rose)]/50 hover:bg-[var(--accent-rose-soft)]'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {confirmDelete ? '确认删除' : '删除反馈'}
          </button>
        </div>
      </div>

      {/* Original Feedback Content */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 p-4 space-y-3">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
          <span>用户反馈内容</span>
          <span className="font-mono text-[10.5px]">#{f.id.slice(0, 8)}</span>
        </div>
        <p className="whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-[var(--text-primary)]">
          {f.text}
        </p>

        {f.image && !images.length && (
          <button
            type="button"
            disabled={loadingImages}
            onClick={loadScreenshots}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)] disabled:opacity-50"
          >
            {loadingImages ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImageIcon className="h-3.5 w-3.5" />
            )}
            <span>
              {loadingImages
                ? '正在加载截图…'
                : f.imageCount && f.imageCount > 1
                  ? `加载全部 ${f.imageCount} 张截图`
                  : '加载附带截图'}
            </span>
          </button>
        )}

        {images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {images.map((src, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPreviewSrc(src)}
                className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-left"
                title="点击放大查看原图"
              >
                <img
                  src={src}
                  alt={`反馈截图 ${idx + 1}`}
                  className="h-full w-full object-cover transition group-hover:scale-[1.03]"
                />
                <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  图 {idx + 1} · 放大
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Status + Reply Composer */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--text-primary)]">处理状态</span>
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map((st) => {
              const active = status === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>

        {status === '已合并' && (
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)]">合并到哪条原反馈</div>
            <select
              value={merged}
              onChange={(e) => setMerged(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
            >
              <option value="">请选择原反馈…</option>
              {allFeedback
                .filter((x) => x.id !== f.id && x.status !== '已合并')
                .map((x) => (
                  <option value={x.id} key={x.id}>
                    [{x.category}] {x.text.slice(0, 36)}
                  </option>
                ))}
            </select>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">版主回复内容</span>
            <div className="flex flex-wrap gap-1">
              {QUICK_REPLIES.map((qr) => (
                <button
                  key={qr.label}
                  type="button"
                  onClick={() => setReply(qr.text)}
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                >
                  {qr.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={4}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="输入回复给用户的处理结果，例如：已在线修复，刷新或重启 App 即可生效…"
            className="w-full resize-y rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-[var(--text-muted)]">
            保存后用户下次打开页面将自动弹出回复提醒，已读后会在此显示回执
          </span>
          <button
            type="button"
            disabled={ctx.busy || (status === '已合并' && !merged)}
            onClick={() =>
              void ctx.run({
                action: 'feedback',
                id: f.id,
                revision: f.revision,
                value: { reply, status, merged },
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-solid)] px-4 py-2 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90 disabled:opacity-45"
          >
            {dirty ? <Send className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
            <span>{dirty ? '保存并通知用户' : '保存处理结果'}</span>
          </button>
        </div>
      </div>

      {/* Fullscreen Screenshot Lightbox */}
      {previewSrc && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setPreviewSrc(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewSrc(null)}
            aria-label="关闭大图"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={previewSrc}
            alt="反馈大图预览"
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

export function AdminFeedback({ ctx }: { ctx: Console }) {
  const [statusFilter, setStatusFilter] = useState<string>('全部');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const allFeedback = ctx.dash?.groups.feedback || [];

  const stats = useMemo(() => {
    const byStatus: Record<string, number> = { 全部: allFeedback.length };
    let handled = 0;
    let read = 0;
    let unread = 0;
    for (const f of allFeedback) {
      byStatus[f.status] = (byStatus[f.status] || 0) + 1;
      if (hasAdminHandled(f)) {
        handled++;
        if (isFeedbackReadByUser(f)) read++;
        else unread++;
      }
    }
    return { byStatus, handled, read, unread };
  }, [allFeedback]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFeedback.filter((f) => {
      if (statusFilter !== '全部' && f.status !== statusFilter) return false;
      if (unreadOnly && !(hasAdminHandled(f) && !isFeedbackReadByUser(f))) return false;
      if (!q) return true;
      return (
        f.text.toLowerCase().includes(q) ||
        (f.reply || '').toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        platformText(f.platform).toLowerCase().includes(q)
      );
    });
  }, [allFeedback, statusFilter, unreadOnly, query]);

  const activeFeedback = useMemo(() => {
    if (!filtered.length) return null;
    return filtered.find((x) => x.id === selectedId) || filtered[0];
  }, [filtered, selectedId]);

  useEffect(() => {
    if (activeFeedback && activeFeedback.id !== selectedId) {
      setSelectedId(activeFeedback.id);
    }
  }, [activeFeedback, selectedId]);

  return (
    <div className="space-y-3.5">
      {/* Filter & Search Toolbar */}
      <div className="work-panel flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['全部', ...STATUSES] as const).map((st) => {
              const count = stats.byStatus[st] || 0;
              const active = statusFilter === st && !unreadOnly;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setUnreadOnly(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{st}</span>
                  <span className="tabular-nums opacity-75">{count}</span>
                </button>
              );
            })}

            {stats.handled > 0 && (
              <button
                type="button"
                onClick={() => setUnreadOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  unreadOnly
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>仅看用户未读</span>
                <span className="tabular-nums">{stats.unread}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {stats.handled > 0 && (
              <div className="text-[11.5px] tabular-nums text-[var(--text-muted)]">
                已处理 {stats.handled} ·{' '}
                <span className="font-semibold text-[var(--accent-emerald)]">已读 {stats.read}</span> /{' '}
                <span className="font-semibold text-[var(--accent-amber)]">未读 {stats.unread}</span>
              </div>
            )}
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜反馈内容、回复或平台…"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {!filtered.length ? (
        <div className="work-panel flex flex-col items-center justify-center py-14 text-center">
          <MessageSquare className="mb-2.5 h-7 w-7 text-[var(--text-muted)] opacity-60" />
          <div className="text-sm font-semibold text-[var(--text-primary)]">暂无符合条件的反馈</div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">切换上方筛选条件或清空搜索词试试</p>
        </div>
      ) : (
        /* Master-Detail Workspace on Desktop, Stacked on Mobile */
        <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-4 items-start">
          {/* Left Ticket List */}
          <div className="work-panel !p-2.5 space-y-1.5 lg:max-h-[calc(100vh-220px)] lg:overflow-y-auto">
            {filtered.map((f) => {
              const selected = activeFeedback?.id === f.id;
              const handled = hasAdminHandled(f);
              const read = handled && isFeedbackReadByUser(f);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedId(f.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]/55'
                      : 'border-transparent bg-[var(--bg-subtle)]/55 hover:border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--text-primary)]">
                        {f.category}
                      </span>
                      <span className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${statusPillClass(f.status)}`}>
                        {f.status}
                      </span>
                      {handled && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            read
                              ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                              : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                          }`}
                        >
                          {read ? '✓ 已读' : '● 未读'}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-[10.5px] tabular-nums text-[var(--text-muted)]">
                      {dateText(f.created).slice(5, 16)}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-primary)]">
                    {f.text}
                  </p>

                  <div className="mt-2 flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
                    <span className="truncate">
                      {platformText(f.platform)} · {f.version || '-'}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {f.image && (
                        <span className="inline-flex items-center gap-0.5">
                          <ImageIcon className="h-3 w-3" />
                          {f.imageCount || 1}
                        </span>
                      )}
                      {f.reply && <span className="text-[var(--accent-blue)]">已回复</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detail & Reply Editor */}
          {activeFeedback && (
            <div className="work-panel lg:sticky lg:top-0">
              <TicketDetail
                key={`${activeFeedback.id}:${activeFeedback.revision}:${activeFeedback.userReadAt || ''}`}
                f={activeFeedback}
                allFeedback={allFeedback}
                ctx={ctx}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
