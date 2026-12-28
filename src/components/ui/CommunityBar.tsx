import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { compressFeedbackImage } from '../../engine/curatedSync';
import { call, count, dateText, type Notice, type PublicData } from '../../engine/operations';
import { platform } from '../../engine/useCommunity';
import { getOrCreateAnonDeviceId } from '../../engine/analyticsPing';
import { copyTextToClipboard } from '../../engine/clipboard';

const CATEGORIES = ['功能建议', '阵容错误', '数据错误', '软件异常', '其他'] as const;
const MAX_IMAGES = 3;
const MY_FEEDBACK_IDS_KEY = 'jcc_my_feedback_ids_v1';
const MY_FEEDBACK_ACK_KEY = 'jcc_my_feedback_ack_v1';

interface FeedbackHistoryItem {
  id: string;
  category: string;
  text: string;
  status: string;
  reply: string;
  created: string;
  replyUpdatedAt?: string;
  userReadAt?: string;
  image: boolean;
  imageCount: number;
}

function loadAckMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(MY_FEEDBACK_ACK_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function feedbackReplyFingerprint(item: FeedbackHistoryItem): string {
  return `${item.status}|${item.replyUpdatedAt || ''}|${(item.reply || '').slice(0, 40)}`;
}

function saveLocalAcks(items: FeedbackHistoryItem[]) {
  if (!items.length) return;
  try {
    const map = loadAckMap();
    for (const item of items) {
      map[item.id] = feedbackReplyFingerprint(item);
    }
    localStorage.setItem(MY_FEEDBACK_ACK_KEY, JSON.stringify(map));
  } catch {
    /* private mode */
  }
}

function isItemUnread(item: FeedbackHistoryItem, localAckMap: Record<string, string>): boolean {
  const hasUpdate = Boolean((item.reply && item.reply.trim()) || (item.status && item.status !== '待处理'));
  if (!hasUpdate) return false;
  if (item.userReadAt) {
    const readTs = Date.parse(item.userReadAt) || 0;
    const replyTs = Date.parse(item.replyUpdatedAt || '') || 0;
    if (readTs > 0 && (!replyTs || readTs >= replyTs)) return false;
  }
  if (localAckMap[item.id] === feedbackReplyFingerprint(item)) return false;
  return true;
}

function loadMyFeedbackIds(): string[] {
  try {
    const listRaw = localStorage.getItem(MY_FEEDBACK_IDS_KEY);
    const list: string[] = listRaw ? JSON.parse(listRaw) : [];
    const legacy = localStorage.getItem('last-feedback');
    const merged = Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x) : [];
    if (legacy && !merged.includes(legacy)) merged.unshift(legacy);
    return merged.slice(0, 20);
  } catch {
    return [];
  }
}

function saveMyFeedbackId(id: string): string[] {
  const next = [id, ...loadMyFeedbackIds().filter((x) => x !== id)].slice(0, 20);
  try {
    localStorage.setItem(MY_FEEDBACK_IDS_KEY, JSON.stringify(next));
    localStorage.setItem('last-feedback', id);
  } catch {
    /* private mode */
  }
  return next;
}

function statusBadgeClass(st: string) {
  if (st === '已解决') return 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]';
  if (st === '处理中') return 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]';
  if (st === '已合并') return 'bg-[var(--bg-subtle)] text-[var(--text-muted)]';
  return 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]';
}

export function CommunityBar({
  data,
  toast,
  feedback,
  show,
  onUnreadFeedbackChange,
  manualNotice,
  onCloseManualNotice,
}: {
  feedback: boolean;
  show: (open: boolean) => void;
  data: PublicData;
  toast: (s: string) => void;
  onUnreadFeedbackChange?: (count: number) => void;
  manualNotice?: Notice | null;
  onCloseManualNotice?: () => void;
}) {
  const [view, setView] = useState<'form' | 'history'>('form');
  const [text, set] = useState('');
  const [category, choose] = useState<string>('功能建议');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, wait] = useState(false);
  const [myIds, setMyIds] = useState<string[]>(loadMyFeedbackIds);
  const [history, setHistory] = useState<FeedbackHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [closed, hide] = useState<string[]>([]);
  const [activeNoticeId, setActiveNoticeId] = useState<string | null>(null);
  const [unreadItems, setUnreadItems] = useState<FeedbackHistoryItem[]>([]);
  const [replyPopupDismissed, setReplyPopupDismissed] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [time, setTime] = useState(Date.now);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastCheckAtRef = useRef(0);
  const ackingIdsRef = useRef(new Set<string>());

  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [files]);

  const appendFiles = useCallback(
    (incoming: File[]) => {
      if (!incoming.length) return;
      setFiles((prev) => {
        const room = MAX_IMAGES - prev.length;
        if (room <= 0) {
          toast(`最多上传 ${MAX_IMAGES} 张截图`);
          return prev;
        }
        const added = incoming.slice(0, room);
        if (incoming.length > room) {
          toast(`最多上传 ${MAX_IMAGES} 张截图，已保留前 ${MAX_IMAGES} 张`);
        }
        return [...prev, ...added];
      });
    },
    [toast],
  );

  // Allow Ctrl+V / Cmd+V screenshot paste while feedback modal is open on form view
  useEffect(() => {
    if (!feedback || view !== 'form') return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pasted: File[] = [];
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) pasted.push(blob);
        }
      }
      if (pasted.length) {
        e.preventDefault();
        appendFiles(pasted);
        toast(`已粘贴 ${pasted.length} 张截图`);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [feedback, view, appendFiles, toast]);

  const acknowledgeItems = useCallback(async (items: FeedbackHistoryItem[]) => {
    const fresh = items.filter((item) => !ackingIdsRef.current.has(item.id));
    if (!fresh.length) return;
    fresh.forEach((item) => ackingIdsRef.current.add(item.id));
    saveLocalAcks(fresh);
    const ackedIds = new Set(fresh.map((x) => x.id));
    const readNow = new Date().toISOString();
    setUnreadItems((prev) => prev.filter((x) => !ackedIds.has(x.id)));
    setHistory((prev) =>
      prev.map((x) => (ackedIds.has(x.id) ? { ...x, userReadAt: x.userReadAt || readNow } : x)),
    );
    try {
      await call('', { action: 'ackFeedback', ids: fresh.map((x) => x.id) });
    } catch {
      /* local ack still prevents duplicate popup */
    } finally {
      fresh.forEach((item) => ackingIdsRef.current.delete(item.id));
    }
  }, []);

  const loadHistory = useCallback(async (idsToLoad?: string[], silent = false) => {
    const ids = idsToLoad ?? loadMyFeedbackIds();
    setMyIds(ids);
    if (!ids.length) {
      setHistory([]);
      setUnreadItems([]);
      setHistoryError('');
      return;
    }
    lastCheckAtRef.current = Date.now();
    if (!silent) {
      setLoadingHistory(true);
      setHistoryError('');
    }
    try {
      const r = await call<{ items?: FeedbackHistoryItem[] }>('', { action: 'status', ids });
      const items = Array.isArray(r.items) ? r.items : [];
      setHistory(items);
      const localAcks = loadAckMap();
      const nextUnread = items.filter((it) => isItemUnread(it, localAcks));
      setUnreadItems(nextUnread);
      if (nextUnread.length > 0) {
        setReplyPopupDismissed(false);
      }
    } catch (e) {
      if (!silent) setHistoryError((e as Error).message || '查询失败');
    } finally {
      if (!silent) setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    onUnreadFeedbackChange?.(unreadItems.length);
  }, [unreadItems.length, onUnreadFeedbackChange]);

  // Silently check if admin replied to any feedback submitted from this device (0 requests if user never submitted)
  useEffect(() => {
    const ids = loadMyFeedbackIds();
    if (!ids.length) return;
    void loadHistory(ids, true);
    const onResume = () => {
      if (document.hidden) return;
      if (Date.now() - lastCheckAtRef.current < 2 * 60 * 1000) return;
      const latestIds = loadMyFeedbackIds();
      if (latestIds.length) void loadHistory(latestIds, true);
    };
    const onForceRefresh = () => {
      const latestIds = loadMyFeedbackIds();
      if (latestIds.length) void loadHistory(latestIds, true);
    };
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('jcc:refresh', onForceRefresh);
    return () => {
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('jcc:refresh', onForceRefresh);
    };
  }, [loadHistory]);

  // Opening feedback modal when there are unread replies automatically switches to "我的反馈"
  useEffect(() => {
    if (feedback && unreadItems.length > 0) {
      setView('history');
    }
  }, [feedback, unreadItems.length]);

  useEffect(() => {
    if (feedback && (view === 'history' || window.innerWidth >= 768)) {
      void loadHistory();
    }
  }, [feedback, view, loadHistory]);

  // Auto-mark unread items as read once the user is viewing "我的反馈" (or desktop side-by-side modal)
  useEffect(() => {
    if (feedback && unreadItems.length > 0 && (view === 'history' || window.innerWidth >= 768)) {
      void acknowledgeItems(unreadItems);
    }
  }, [feedback, view, unreadItems, acknowledgeItems]);

  const curPlatform = platform();
  const notice = data.notices.find((n) => {
    const platMatches =
      n.platform === 'all' ||
      n.platform === curPlatform ||
      (n.platform === 'web' && curPlatform === 'pwa');
    if (
      !platMatches ||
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

  const displayedNotice = manualNotice || notice;
  const isPopupNotice = Boolean(manualNotice || displayedNotice?.popup);

  function dismiss() {
    if (manualNotice) {
      onCloseManualNotice?.();
      try {
        localStorage.setItem('notice-seen:' + manualNotice.id, '1');
        localStorage.setItem('notice:' + manualNotice.revision, '1');
      } catch {
        /* private mode */
      }
      return;
    }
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
      const perImgBudget = files.length > 1 ? 1050000 : 1400000;
      const images: string[] = [];
      for (const f of files.slice(0, MAX_IMAGES)) {
        const compressed = await compressFeedbackImage(f, perImgBudget);
        if (compressed.length >= 1490000) throw new Error('单张图片过大，请换一张再试');
        images.push(compressed);
      }
      const res = await call<{ id: string }>('', {
        action: 'submit',
        category,
        text: text.trim(),
        images,
        version: '1.7.2',
        platform: platform(),
      });
      const updatedIds = saveMyFeedbackId(res.id);
      setMyIds(updatedIds);
      set('');
      setFiles([]);
      setView('history');
      void loadHistory(updatedIds);
      toast('反馈已提交，可在「我的反馈」查看回复进度');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      wait(false);
    }
  }

  const deviceId = getOrCreateAnonDeviceId();

  const copyDeviceId = () => {
    void copyTextToClipboard(deviceId).then((ok) => {
      if (!ok) return;
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    });
  };

  const dismissReplyPopup = (openHistory = false) => {
    setReplyPopupDismissed(true);
    const snapshot = unreadItems;
    if (snapshot.length > 0) {
      void acknowledgeItems(snapshot);
    }
    if (openHistory) {
      setView('history');
      show(true);
    }
  };

  const showReplyPopup = !displayedNotice && !feedback && !replyPopupDismissed && unreadItems.length > 0;

  return (
    <>
      {data.config.message && (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--accent-amber-soft)] px-4 py-1.5 text-center text-xs font-medium text-[var(--accent-amber)]">
          {data.config.message}
        </div>
      )}

      {displayedNotice &&
        (isPopupNotice ? (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs pt-12 sm:p-4"
            onClick={dismiss}
          >
            <div
              className="flex max-h-full sm:max-h-[92dvh] w-full max-w-md sm:max-w-2xl md:max-w-3xl flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 sm:px-6 py-3 sm:py-3.5 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-purple-soft)] text-[var(--accent-purple)]">
                    <Megaphone className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="truncate text-sm sm:text-[15px] font-bold text-[var(--text-primary)]">{displayedNotice.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={dismiss}
                  aria-label="关闭公告"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:px-6 sm:py-5">
                <p className="whitespace-pre-wrap text-xs sm:text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                  {displayedNotice.text}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--border-hairline)] px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    dismiss();
                    setView('form');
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
        ) : (
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--accent-blue-soft)] px-4 py-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <Megaphone className="h-3.5 w-3.5 shrink-0 text-[var(--accent-blue)]" />
              <span className="font-semibold text-[var(--text-primary)] shrink-0">{displayedNotice.title}</span>
              <span className="truncate text-[var(--text-secondary)]">{displayedNotice.text}</span>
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

      {showReplyPopup && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs pt-12 sm:p-4"
          onClick={() => dismissReplyPopup(false)}
        >
          <div
            className="flex max-h-full sm:max-h-[85dvh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]">
                  <MessageSquare className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                    {unreadItems.length > 1
                      ? `收到 ${unreadItems.length} 条版主回复`
                      : '版主回复了你的反馈'}
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">感谢你的反馈，处理进度已更新</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissReplyPopup(false)}
                aria-label="关闭提醒"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-2.5">
              {unreadItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--text-primary)]">
                        {item.category}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${statusBadgeClass(
                          item.status,
                        )}`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <span className="text-[10.5px] tabular-nums text-[var(--text-muted)]">
                      {dateText(item.replyUpdatedAt || item.created).slice(5, 16)}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                    「{item.text}」
                  </p>
                  {item.reply ? (
                    <div className="rounded-lg border border-[var(--accent-blue)]/25 bg-[var(--accent-blue-soft)] px-2.5 py-2 space-y-0.5">
                      <div className="text-[10.5px] font-semibold text-[var(--accent-blue)]">版主回复</div>
                      <p className="text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words">
                        {item.reply}
                      </p>
                    </div>
                  ) : (
                    <div className="text-xs font-medium text-[var(--accent-emerald)]">
                      该反馈状态已更新为「{item.status}」
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shrink-0">
              <button
                type="button"
                onClick={() => dismissReplyPopup(true)}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
              >
                查看全部反馈
              </button>
              <button
                type="button"
                onClick={() => dismissReplyPopup(false)}
                className="rounded-xl bg-[var(--accent-solid)] py-2 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
              >
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs pt-12 sm:p-4"
          onClick={() => show(false)}
        >
          <div
            className="w-full max-w-md md:max-w-4xl max-h-full sm:max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 md:px-6 py-3.5 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                  <MessageSquare className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-[var(--text-primary)]">意见反馈</h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    功能建议、阵容或数据勘误，版主回复后将自动弹窗提醒
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="关闭反馈"
                onClick={() => show(false)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mobile Mode Switch (Desktop shows both panes side-by-side) */}
            <div className="px-4 pt-3 shrink-0 md:hidden">
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => setView('form')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    view === 'form'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  提交反馈
                </button>
                <button
                  type="button"
                  onClick={() => setView('history')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    view === 'history'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  我的反馈{myIds.length > 0 ? ` (${myIds.length})` : ''}
                </button>
              </div>
            </div>

            {/* Body: Responsive 2-column workspace on md+, tab-switched on mobile */}
            <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[1.1fr_0.9fr] md:divide-x md:divide-[var(--border-hairline)] overflow-hidden">
              {/* Left Pane: Feedback Form */}
              <form
                className={`${
                  view === 'form' ? 'flex' : 'hidden md:flex'
                } flex-1 min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-4 md:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-6`}
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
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
                    rows={5}
                    placeholder="说说你遇到的问题、数据有误的地方，或者想要的新功能…"
                    className="w-full resize-none rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs md:text-[13px] leading-relaxed text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
                  />
                </div>

                {/* Multi-Screenshot Uploader (up to 3) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      附带截图（选填 · 最多 {MAX_IMAGES} 张）
                    </span>
                    <span className="text-[10.5px] text-[var(--text-muted)]">
                      支持多选或 Ctrl+V 粘贴
                    </span>
                  </div>

                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const picked = Array.from(e.target.files || []);
                      if (picked.length) appendFiles(picked);
                      e.target.value = '';
                    }}
                  />

                  {previews.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2">
                      {previews.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="relative aspect-square overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
                        >
                          <img
                            src={url}
                            alt={`截图 ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setFiles((prev) => prev.filter((_, j) => j !== idx))}
                            aria-label={`移除第 ${idx + 1} 张截图`}
                            className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/85"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      {files.length < MAX_IMAGES && (
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/60 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                        >
                          <ImagePlus className="h-4 w-4" />
                          <span>
                            {files.length}/{MAX_IMAGES}
                          </span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/60 py-3.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-blue)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-blue)]"
                    >
                      <ImagePlus className="h-4 w-4" />
                      <span>选择图片（最多 3 张）或直接粘贴截图</span>
                    </button>
                  )}
                </div>

                {/* Submit Action */}
                <button
                  type="submit"
                  disabled={busy || text.trim().length < 3}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] py-2.5 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90 disabled:opacity-45"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>{busy ? '正在压缩并提交…' : '提交反馈'}</span>
                </button>

                {/* Subtle Footer Meta */}
                <div className="mt-auto flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[10.5px] text-[var(--text-muted)]">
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
              </form>

              {/* Right Pane: My Feedback History */}
              <div
                className={`${
                  view === 'history' ? 'flex' : 'hidden md:flex'
                } flex-1 min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain bg-[var(--bg-canvas)]/45 p-4 md:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      我的反馈{myIds.length > 0 ? ` (${myIds.length})` : ''}
                    </div>
                    <span className="text-[10.5px] text-[var(--text-muted)]">
                      展示本机提交记录与版主回复进度
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={loadingHistory}
                    onClick={() => void loadHistory()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingHistory ? 'animate-spin' : ''}`} />
                    刷新
                  </button>
                </div>

                {historyError && (
                  <div className="rounded-xl bg-[var(--accent-rose-soft)] px-3 py-2 text-xs text-[var(--accent-rose)]">
                    {historyError}
                  </div>
                )}

                {loadingHistory && !history.length ? (
                  <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                    <Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin" />
                    正在查询反馈进度…
                  </div>
                ) : !history.length ? (
                  <div className="my-auto rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/50 py-10 px-4 text-center space-y-2">
                    <Clock className="mx-auto h-5 w-5 text-[var(--text-muted)]" />
                    <p className="text-xs font-medium text-[var(--text-secondary)]">本机暂未提交过反馈</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      提交后可在这里实时查看处理状态与版主回复
                    </p>
                    <button
                      type="button"
                      onClick={() => setView('form')}
                      className="md:hidden rounded-lg bg-[var(--accent-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)]"
                    >
                      去提一条
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {history.map((item) => (
                      <article
                        key={item.id}
                        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-2 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--text-primary)]">
                              {item.category}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${statusBadgeClass(
                                item.status,
                              )}`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <span className="text-[10.5px] tabular-nums text-[var(--text-muted)]">
                            {dateText(item.created).slice(5, 16)}
                          </span>
                        </div>

                        <p className="text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words">
                          {item.text}
                        </p>

                        {item.image && (
                          <div className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[10.5px] text-[var(--text-muted)] border border-[var(--border-hairline)]">
                            <ImageIcon className="h-3 w-3" />
                            <span>已附带 {item.imageCount || 1} 张截图</span>
                          </div>
                        )}

                        {item.reply ? (
                          <div className="rounded-lg border border-[var(--accent-blue)]/25 bg-[var(--accent-blue-soft)] px-2.5 py-2 space-y-0.5">
                            <div className="text-[10.5px] font-semibold text-[var(--accent-blue)]">
                              版主回复
                            </div>
                            <p className="text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words">
                              {item.reply}
                            </p>
                          </div>
                        ) : (
                          <div className="text-[11px] text-[var(--text-muted)]">
                            已收到，正在查看处理中…
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
