import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  ExternalLink,
  FlaskConical,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { MetaComp, S19Data, S19MetaData, S19Unit } from '../../types/s19';
import type { SandboxEntry } from '../../store/useAppStore';
import { buildSolverModel, decodeTeamCode, encodeTeamCode } from '../../engine/smeechSolver';
import { BottomSheet, matchesUnitSearch, UnitAvatar } from '../ui/Common';

interface CompsTabProps {
  data: S19Data;
  metaData: S19MetaData;
  customComps: MetaComp[];
  refreshing: boolean;
  onRefreshMeta: () => void;
  onAddCustomComp: (comp: MetaComp) => void;
  onRemoveCustomComp: (id: string) => void;
  onSendCompToPivot: (unitNames: string[]) => void;
  onSendCompToSandbox: (entries: SandboxEntry[]) => void;
  onToast: (msg: string) => void;
}

type CompFilter = 'all' | 'strong' | 'smeech' | 'fast8' | 'reroll' | 'custom';

function tierBadgeStyle(tier: string): string {
  switch (tier.toUpperCase()) {
    case 'S':
      return 'bg-gradient-to-br from-rose-500 to-amber-500 text-slate-950 font-black';
    case 'A':
      return 'bg-amber-500/90 text-slate-950 font-extrabold';
    case 'B':
      return 'bg-sky-500/25 text-sky-200 border border-sky-500/40 font-bold';
    default:
      return 'bg-slate-800 text-slate-300 font-bold';
  }
}

function formatUpdatedAt(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${mm}-${dd} ${hh}:${min}`;
  } catch {
    return iso;
  }
}

export const CompsTab: React.FC<CompsTabProps> = ({
  data,
  metaData,
  customComps,
  refreshing,
  onRefreshMeta,
  onAddCustomComp,
  onRemoveCustomComp,
  onSendCompToPivot,
  onSendCompToSandbox,
  onToast,
}) => {
  const [filter, setFilter] = useState<CompFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedUnlockKey, setExpandedUnlockKey] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveCode, setSaveCode] = useState('');
  const [saveErr, setSaveErr] = useState('');

  const model = useMemo(() => buildSolverModel(data), [data]);
  const unitsByName = useMemo(() => {
    const m: Record<string, S19Unit> = {};
    for (const u of data.units) m[u.name] = u;
    return m;
  }, [data.units]);

  const allComps = useMemo(() => {
    return [...customComps, ...metaData.comps];
  }, [customComps, metaData.comps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allComps.filter((c) => {
      if (filter === 'strong' && !['S', 'A'].includes(c.tier.toUpperCase())) return false;
      if (filter === 'smeech' && !c.hasSmeech) return false;
      if (filter === 'fast8' && !(c.playstyle || '').includes('8')) return false;
      if (filter === 'reroll' && !(c.playstyle || '').includes('三')) return false;
      if (filter === 'custom' && c.source !== 'custom') return false;
      if (!q) return true;
      if (c.name.toLowerCase().includes(q)) return true;
      return c.units.some((cu) => {
        const u = unitsByName[cu.name];
        return u ? matchesUnitSearch(u, q) : cu.name.toLowerCase().includes(q);
      });
    });
  }, [allComps, filter, search, unitsByName]);

  const handleCopyCode = async (comp: MetaComp) => {
    const codeUnits = comp.units
      .map((cu) => {
        const u = unitsByName[cu.name];
        return u ? { name: u.name, tftCode: u.tftCode } : null;
      })
      .filter((x): x is { name: string; tftCode: string } => Boolean(x));

    const code = encodeTeamCode(codeUnits, false);
    if (!code) {
      onToast('生成阵容码失败');
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      onToast(`已复制「${comp.name}」阵容码`);
    } catch {
      onToast(`阵容码：${code}`);
    }
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const decoded = decodeTeamCode(saveCode, model);
    if (!decoded.length) {
      setSaveErr('未识别到有效的 S19 阵容码（需 02...TFTSet19）');
      return;
    }
    const name = saveName.trim() || `自存阵容 ${customComps.length + 1}`;
    const unlockUnits = decoded.filter((u) => u.gated).map((u) => u.name);
    const newComp: MetaComp = {
      id: `custom_${Date.now()}`,
      name,
      source: 'custom',
      tier: 'S',
      tierRank: 0,
      avgRank: null,
      top4Rate: null,
      top1Rate: null,
      playRate: null,
      playstyle: '我的收藏',
      units: decoded.map((u) => ({ name: u.name })),
      hasSmeech: decoded.some((u) => u.name === '史密奇'),
      unlockUnits,
    };
    onAddCustomComp(newComp);
    setSaveName('');
    setSaveCode('');
    setSaveErr('');
    setSaveOpen(false);
    setFilter('all');
    onToast(`已收藏「${name}」`);
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Header & Live Sync Bar */}
      <div className="rounded-2xl border border-[#c8a45c]/30 bg-gradient-to-r from-[#171f33] to-[#121827] p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#f3d186]">金铲铲 S19 上分阵容</h2>
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                {metaData.meta.version}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              数据源：jcc.datatft.com · 同步时间 {formatUpdatedAt(metaData.meta.updatedAt)}
            </p>
          </div>

          <button
            type="button"
            onClick={onRefreshMeta}
            disabled={refreshing}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#c8a45c]/50 bg-[#c8a45c]/15 px-3 py-2 text-xs font-semibold text-[#f3d186] active:scale-95 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? '同步中' : '刷新最新'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSaveOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 active:scale-95"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-emerald-400" />
            导入收藏新阵容
          </button>
          <a
            href="https://jcc.datatft.com/comps"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-sky-300"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            前往原站查看
          </a>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜阵容名或核心棋子（如：娑娜、薇恩、泽丽、高能）"
          className="w-full rounded-xl border border-slate-700/80 bg-[#0d1322] py-2.5 pl-9 pr-9 text-slate-100 placeholder:text-slate-500 focus:border-[#c8a45c] focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400"
            aria-label="清除搜索"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            ['all', `全部 (${allComps.length})`],
            ['strong', 'S/A 强势'],
            ['smeech', '含史密奇'],
            ['fast8', '速升8级'],
            ['reroll', '追三星'],
            ['custom', `我的收藏 (${customComps.length})`],
          ] as [CompFilter, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === k
                ? 'bg-[#c8a45c] text-slate-950'
                : 'border border-slate-800 bg-slate-900 text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Comp Cards */}
      <div className="space-y-3">
        {filtered.map((comp) => {
          const unlockInfoOpenKey = expandedUnlockKey?.startsWith(`${comp.id}:`)
            ? expandedUnlockKey.slice(comp.id.length + 1)
            : null;
          const activeUnlockUnit = unlockInfoOpenKey ? unitsByName[unlockInfoOpenKey] : null;

          return (
            <article
              key={comp.id}
              className="rounded-2xl border border-slate-800 bg-[#131a2a] p-3.5 shadow-lg space-y-3"
            >
              {/* Title Row */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm ${tierBadgeStyle(
                      comp.tier
                    )}`}
                  >
                    {comp.source === 'custom' ? '藏' : comp.tier}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-100">{comp.name}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                      {comp.playstyle && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                          {comp.playstyle}
                        </span>
                      )}
                      {comp.difficulty && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-400">
                          {comp.difficulty}
                        </span>
                      )}
                      {comp.hasSmeech && (
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-semibold text-sky-300">
                          带史密奇
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {comp.source === 'custom' && (
                  <button
                    type="button"
                    onClick={() => onRemoveCustomComp(comp.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400"
                    aria-label="删除收藏"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* 4-Column Stats */}
              {(comp.avgRank != null || comp.top4Rate != null || comp.top1Rate != null) && (
                <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-slate-800/80 bg-slate-900/70 px-2 py-2 text-center">
                  <div>
                    <div className="text-[10px] text-slate-400">平均排名</div>
                    <div className="text-xs font-bold text-[#f3d186]">
                      {comp.avgRank != null ? comp.avgRank.toFixed(2) : '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">前四率</div>
                    <div className="text-xs font-bold text-emerald-400">
                      {comp.top4Rate != null ? `${(comp.top4Rate * 100).toFixed(1)}%` : '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">登顶率</div>
                    <div className="text-xs font-bold text-amber-300">
                      {comp.top1Rate != null ? `${(comp.top1Rate * 100).toFixed(1)}%` : '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">出场率</div>
                    <div className="text-xs font-semibold text-slate-200">
                      {comp.playRate != null ? `${(comp.playRate * 100).toFixed(2)}%` : '-'}
                    </div>
                  </div>
                </div>
              )}

              {/* Unit Grid */}
              <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                {comp.units.map((cu) => {
                  const u = unitsByName[cu.name];
                  if (!u) return null;
                  return (
                    <div
                      key={cu.name}
                      className={`relative flex flex-col items-center rounded-xl border p-1 ${
                        cu.isCarry
                          ? 'border-[#c8a45c]/70 bg-[#c8a45c]/10'
                          : 'border-slate-800/80 bg-slate-900/50'
                      }`}
                    >
                      {cu.isCarry && (
                        <span className="absolute -top-1.5 right-0.5 z-10 rounded bg-[#c8a45c] px-1 text-[8px] font-black text-slate-950">
                          C
                        </span>
                      )}
                      <UnitAvatar unit={u} size="sm" />
                      <span className="mt-1 w-full truncate text-center text-[10px] font-medium text-slate-200">
                        {cu.name}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Unlockable Units Inline Helper */}
              {comp.unlockUnits.length > 0 && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-2 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300">
                      <Lock className="h-3 w-3" />
                      含解锁卡（点击看条件）：
                    </span>
                    {comp.unlockUnits.map((uName) => {
                      const active = unlockInfoOpenKey === uName;
                      return (
                        <button
                          key={uName}
                          type="button"
                          onClick={() =>
                            setExpandedUnlockKey(active ? null : `${comp.id}:${uName}`)
                          }
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold transition ${
                            active
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-amber-200 border border-amber-500/30'
                          }`}
                        >
                          {uName}
                        </button>
                      );
                    })}
                  </div>
                  {activeUnlockUnit && (
                    <div className="rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-[11px] text-slate-200">
                      <b className="text-amber-300">{activeUnlockUnit.name}：</b>
                      {activeUnlockUnit.unlockDesc}
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-2.5">
                <button
                  type="button"
                  onClick={() => handleCopyCode(comp)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-medium text-slate-200 active:scale-95"
                >
                  <Copy className="h-3.5 w-3.5" />
                  复制阵容码
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendCompToPivot(comp.units.map((u) => u.name))
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#c8a45c]/50 bg-[#c8a45c]/15 px-2.5 py-2 text-xs font-semibold text-[#f3d186] active:scale-95"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  改阵解锁史密奇
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendCompToSandbox(
                      comp.units.map((u) => ({ name: u.name, star: 1 }))
                    )
                  }
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-300 active:scale-95"
                  title="带入试算器"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-10 text-center text-xs text-slate-500">
            没有符合条件的 S19 阵容
          </div>
        )}
      </div>

      {/* Save Custom Comp Modal */}
      <BottomSheet
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="导入收藏阵容码"
        subtitle="从 jcc.datatft.com 或游戏内复制阵容码，永久保存到「我的收藏」。"
      >
        <form onSubmit={handleSaveCustom} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              阵容名称（选填）
            </label>
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="例如：自用九五娑娜"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:border-[#c8a45c] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              阵容码（02...TFTSet19）
            </label>
            <textarea
              rows={3}
              value={saveCode}
              onChange={(e) => {
                setSaveCode(e.target.value);
                if (saveErr) setSaveErr('');
              }}
              placeholder="粘贴阵容码"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#c8a45c] focus:outline-none"
            />
          </div>
          {saveErr && <p className="text-xs text-rose-400">{saveErr}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  const txt = await navigator.clipboard.readText();
                  if (txt) setSaveCode(txt);
                } catch {
                  // ignore
                }
              }}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200"
            >
              读取剪贴板
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#c8a45c] px-5 py-2 text-xs font-bold text-slate-950"
            >
              保存收藏
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
