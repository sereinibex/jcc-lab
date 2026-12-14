import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ImagePlus,
  Loader2,
  Megaphone,
  MessageSquare,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { compressFeedbackImage } from '../../engine/curatedSync';
import { call, count, type PublicData } from '../../engine/operations';
import { platform } from '../../engine/useCommunity';
import { getOrCreateAnonDeviceId } from '../../engine/analyticsPing';

const CATEGORIES = ['功能建议', '阵容错误', '数据错误', '软件异常', '其他'] as const;

export function CommunityBar({
  data,
  toast,
  feedback,
  show,
}: {
  feedback: boolean;
  show: (open: boolean) => void;
  data: PublicData;
  toast: (s: string) => void;
}) {
  const [text, set] = useState('');
  const [category, choose] = useState<string>('功能建议');
  const [file, attach] = useState<File>();
  const [previewUrl, setPreviewUrl] = useState('');
  const [busy, wait] = useState(false);
  const [checking, setChecking] = useState(false);
  const [closed, hide] = useState<string[]>([]);
  const [activeNoticeId, setActiveNoticeId] = useState<string | null>(null);
  const [reply, status] = useState<{ state: string; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [time, setTime] = useState(Date.now);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Allow Ctrl+V / Cmd+V screenshot paste while feedback modal is open
  useEffect(() => {
    if (!feedback) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            attach(blob);
            toast('已粘贴截图');
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [feedback, toast]);

  const notice = data.notices.find((n) => {
    if (
      (n.platform !== 'all' && n.platform !== platform()) ||
      closed.includes(n.id) ||
      closed.includes(n.revision) ||
      Date.parse(n.end) <= time
    )
      return false;
    if (activeNoticeId === n.id) return true;
    try {
      return (
        !n.once ||
        (!localStorage.getItem('notice-seen:' + n.id) &&
          !localStorage.getItem('notice:' + n.revision))
      );
    } catch {
      return true;
    }
  });

  // Immediately lock once-only notices in localStorage on first display so they NEVER appear twice
  useEffect(() => {
    if (!notice || !notice.once) return;
    if (activeNoticeId !== notice.id) setActiveNoticeId(notice.id);
    try {
      localStorage.setItem('notice-seen:' + notice.id, '1');
      localStorage.setItem('notice:' + notice.revision, '1');
    } catch {
      /* private mode */
    }
  }, [notice, activeNoticeId]);

  function dismiss() {
    if (!notice) return;
    hide((prev) => [...prev, notice.id, notice.revision]);
    setActiveNoticeId(null);
    count('公告已读', notice.title);
    try {
      localStorage.setItem('notice-seen:' + notice.id, '1');
      localStorage.setItem('notice:' + notice.revision, '1');
    } catch {
      /* private mode */
    }
  }

  async function submit() {
    if (text.trim().length < 3) {
      toast('请至少填写 3 个字描述');
      return;
    }
    wait(true);
    try {
      const image = file ? await compressFeedbackImage(file, 1400000) : '';
      if (image.length >= 1490000) throw new Error('图片过大，请换一张再试');
      const res = await call<{ id: string }>('', {
        action: 'submit',
        category,
        text: text.trim(),
        image,
        version: '1.7.0',
        platform: platform(),
      });
      try {
        localStorage.setItem('last-feedback', res.id);
      } catch {
        /* ignore private mode */
      }
      set('');
      attach(undefined);
      status(null);
      show(false);
      toast('反馈已收到，随时可在意见反馈中查询进度');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      wait(false);
    }
  }

  async function check() {
    setChecking(true);
    try {
      const id = localStorage.getItem('last-feedback');
      if (!id) {
        status({ state: '提示', text: '当前设备暂未提交过反馈' });
        return;
      }
      const r = await call<{ status: string; reply: string }>('', { action: 'status', id });
      status({ state: r.status || '处理中', text: r.reply || '已收到你的反馈，正在查看中，请稍后再来查看回复。' });
    } catch (e) {
      status({ state: '查询失败', text: (e as Error).message });
    } finally {
      setChecking(false);
    }
  }

  const deviceId = getOrCreateAnonDeviceId();

  const copyDeviceId = () => {
    void navigator.clipboard?.writeText(deviceId).then(() => {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    });
  };

  return (
    <>
      {data.config.message && (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--accent-amber-soft)] px-4 py-1.5 text-center text-xs font-medium text-[var(--accent-amber)]">
          {data.config.message}
        </div>
      )}

      {notice &&
        (notice.popup ? (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
            onClick={dismiss}
          >
            <div
              className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
                    <Megaphone className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">{notice.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={dismiss}
                  aria-label="关闭公告"
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-4 space-y-4">
                <p className="max-h-72 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-secondary)]">
                  {notice.text}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      dismiss();
                      show(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    去提意见
                  </button>
                  <button
                    type="button"
                    onClick={dismiss}
                    className="rounded-xl bg-[var(--accent-solid)] py-2 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
                  >
                    我知道了
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--accent-blue-soft)] px-4 py-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <Megaphone className="h-3.5 w-3.5 shrink-0 text-[var(--accent-blue)]" />
              <span className="font-semibold text-[var(--text-primary)] shrink-0">{notice.title}</span>
              <span className="truncate text-[var(--text-secondary)]">{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="关闭公告"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

      {feedback && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => show(false)}
        >
          <form
            className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                  <MessageSquare className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-[var(--text-primary)]">意见反馈</h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    功能建议、阵容或数据勘误，提交后可查回复进度
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="关闭反馈"
                onClick={() => show(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 space-y-4 overflow-y-auto">
              {/* Category Pills */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">反馈类型</div>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((c) => {
                    const active = category === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={active}
                        onClick={() => choose(c)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                          active
                            ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] font-semibold'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Description Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="jcc-fb-text" className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    问题描述或建议
                  </label>
                  <span className="text-[10.5px] tabular-nums text-[var(--text-muted)]">
                    {text.length} / 1500
                  </span>
                </div>
                <textarea
                  id="jcc-fb-text"
                  required
                  minLength={3}
                  maxLength={1500}
                  value={text}
                  onChange={(e) => set(e.target.value)}
                  rows={4}
                  placeholder="说说你遇到的问题、数据有误的地方，或者想要的新功能…"
                  className="w-full resize-none rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs leading-relaxed text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
                />
              </div>

              {/* Screenshot Dropzone */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    附带截图（选填）
                  </span>
                  <span className="text-[10.5px] text-[var(--text-muted)]">
                    支持点选或 Ctrl+V 粘贴，请遮盖个人隐私
                  </span>
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const picked = e.target.files?.[0];
                    if (picked) attach(picked);
                    e.target.value = '';
                  }}
                />

                {previewUrl ? (
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5">
                    <img
                      src={previewUrl}
                      alt="截图预览"
                      className="h-14 w-14 shrink-0 rounded-lg border border-[var(--border-hairline)] object-cover bg-[var(--bg-surface)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {file?.name || '已粘贴截图'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        发送时自动压缩 · 最多保留 30 天
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => attach(undefined)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-rose-500/40 hover:text-rose-500"
                      aria-label="移除截图"
                      title="移除截图"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/60 py-3.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-blue)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-blue)]"
                  >
                    <ImagePlus className="h-4 w-4" />
                    <span>选择图片或直接粘贴截图</span>
                  </button>
                )}
              </div>

              {/* Latest Feedback Status */}
              {reply && (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
                    <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                      最近反馈状态：{reply.state}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                    {reply.text}
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="grid grid-cols-[1fr_auto] gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busy || text.trim().length < 3}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] py-2.5 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90 disabled:opacity-45"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>{busy ? '正在提交…' : '提交反馈'}</span>
                </button>
                <button
                  type="button"
                  disabled={checking}
                  onClick={() => void check()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
                >
                  {checking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                  <span>查进度</span>
                </button>
              </div>

              {/* Subtle Footer Meta */}
              <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[10.5px] text-[var(--text-muted)]">
                <span>自动附带平台与版本号 · 截图保留 30 天</span>
                <button
                  type="button"
                  onClick={copyDeviceId}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-[var(--bg-subtle)] hover:text-[var(--text-secondary)]"
                  title={`本机匿名设备号：${deviceId}`}
                >
                  {copiedId ? (
                    <>
                      <Check className="h-3 w-3 text-[var(--accent-emerald)]" />
                      <span className="text-[var(--accent-emerald)]">已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span className="font-mono">{deviceId.slice(0, 8)}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
