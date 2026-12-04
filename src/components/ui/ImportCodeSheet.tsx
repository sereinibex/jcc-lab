import React, { useState } from 'react';
import { BottomSheet } from './Common';

interface ImportCodeSheetProps {
  open: boolean;
  onClose: () => void;
  onImport: (code: string) => { ok: boolean; message: string };
}

export const ImportCodeSheet: React.FC<ImportCodeSheetProps> = ({ open, onClose, onImport }) => {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onImport(code);
    if (!res.ok) {
      setErr(res.message);
      return;
    }
    setErr('');
    setCode('');
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="导入 S19 阵容码"
      subtitle="支持队伍规划器代码（02...TFTSet19），自动剔除史密奇。"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          rows={3}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (err) setErr('');
          }}
          placeholder="粘贴阵容码，例如：023fd40f...TFTSet19"
          className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
        />
        {err && <p className="text-xs text-[var(--accent-rose)]">{err}</p>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={async () => {
              try {
                const txt = await navigator.clipboard.readText();
                if (txt) setCode(txt);
              } catch {
                // ignore clipboard permission denied
              }
            }}
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)]"
          >
            读取剪贴板
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent-solid)] px-5 py-2 text-xs font-semibold text-[var(--accent-solid-fg)]"
          >
            解析导入
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
