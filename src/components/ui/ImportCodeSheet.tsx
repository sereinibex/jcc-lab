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
      subtitle="支持金铲铲 / 云顶之弈队伍规划器代码（02...TFTSet19），自动剔除史密奇。"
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
          className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#c8a45c] focus:outline-none"
        />
        {err && <p className="text-xs text-rose-400">{err}</p>}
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
            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-medium text-slate-200"
          >
            读取剪贴板
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#c8a45c] px-5 py-2.5 text-xs font-bold text-slate-950"
          >
            解析导入
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
