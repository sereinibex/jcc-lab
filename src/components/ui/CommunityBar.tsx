import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { compressImageToDataUrl } from '../../engine/curatedSync';
import { call, count, type PublicData } from '../../engine/operations';
import { platform } from '../../engine/useCommunity';
import { getOrCreateAnonDeviceId } from '../../engine/analyticsPing';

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
  const [category, choose] = useState('功能建议');
  const [file, attach] = useState<File>();
  const [busy, wait] = useState(false);
  const [closed, hide] = useState<string[]>([]);
  const [reply, status] = useState('');
  const [time, setTime] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setTime(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const notice = data.notices.find((n) => {
    if (
      (n.platform !== 'all' && n.platform !== platform()) ||
      closed.includes(n.revision) ||
      Date.parse(n.end) <= time
    )
      return false;
    try {
      return !n.once || !localStorage.getItem('notice:' + n.revision);
    } catch {
      return true;
    }
  });
  function dismiss() {
    if (!notice) return;
    hide([...closed, notice.revision]);
    count('公告已读', notice.title);
    try {
      localStorage.setItem('notice:' + notice.revision, '1');
    } catch {
      /* private mode */
    }
  }
  async function submit() {
    wait(true);
    try {
      const image = file ? await compressImageToDataUrl(file, 720, 1200) : '';
      if (image.length >= 320000) throw new Error('截图较大，请裁剪后再试');
      const res = await call<{ id: string }>('', {
        action: 'submit',
        category,
        text,
        image,
        version: '1.7.0',
        platform: platform(),
      });
      localStorage.setItem('last-feedback', res.id);
      set('');
      attach(undefined);
      show(false);
      toast('反馈已提交，可在反馈页查询进度');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function check() {
    try {
      const id = localStorage.getItem('last-feedback');
      if (!id) {
        status('本机暂无反馈');
        return;
      }
      const r = await call<{ status: string; reply: string }>('', { action: 'status', id });
      status(r.status + ' ' + (r.reply || ''));
    } catch (e) {
      status((e as Error).message);
    }
  }
  return (
    <div className="work-ui">
      {data.config.message && (
        <div className="p-2 bg-[var(--accent-amber-soft)] text-center">{data.config.message}</div>
      )}
      {notice && (
        <div
          className={
            notice.popup
              ? 'fixed inset-0 z-40 grid place-items-center bg-black/40 p-5'
              : 'bg-[var(--accent-blue-soft)] px-4 py-2'
          }
        >
          <div className={notice.popup ? 'work-panel w-full max-w-md' : 'work-row'}>
            <button className="float-right" aria-label="关闭公告" onClick={dismiss}>
              <X size={16} />
            </button>
            <b>{notice.title}</b>
            <p className="whitespace-pre-wrap max-h-36 overflow-auto">{notice.text}</p>
          </div>
        </div>
      )}
      {feedback && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4">
          <form
            className="work-panel grid gap-3 w-full max-w-md max-h-[90dvh] overflow-auto"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="work-row">
              <h3 className="mr-auto">意见反馈</h3>
              <button type="button" aria-label="关闭反馈" onClick={() => show(false)}>
                <X size={16} />
              </button>
            </div>
            <select aria-label="反馈类别" value={category} onChange={(e) => choose(e.target.value)}>
              {['功能建议', '阵容错误', '数据错误', '软件异常', '其他'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <textarea
              required
              minLength={3}
              maxLength={1500}
              value={text}
              onChange={(e) => set(e.target.value)}
              rows={5}
              placeholder="描述问题或建议"
            />
            <label>
              可选截图（请遮盖个人信息）
              <input type="file" accept="image/*" onChange={(e) => attach(e.target.files?.[0])} />
            </label>
            <small>同时发送平台和应用版本。截图最多保存 30 天。</small>
            <div className="work-row">
              <button className="action primary" disabled={busy}>
                提交反馈
              </button>
              <button className="action" type="button" onClick={check}>
                最近反馈进度
              </button>
            </div>
            {reply && <p>{reply}</p>}
            <details>
              <summary>设备编号</summary>
              <small>{getOrCreateAnonDeviceId()}</small>
            </details>
          </form>
        </div>
      )}
    </div>
  );
}
