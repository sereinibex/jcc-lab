import React from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import type { S19Emblem } from '../../types/s19';
import { BottomSheet } from './Common';

interface EmblemSheetProps {
  open: boolean;
  onClose: () => void;
  allEmblems: S19Emblem[];
  emblems: Record<string, number>;
  onChangeEmblem: (trait: string, delta: number) => void;
  spatula?: number;
  pan?: number;
  onChangeSpatula?: (delta: number) => void;
  onChangePan?: (delta: number) => void;
  onClearAll: () => void;
  showWildcards?: boolean;
}

export const EmblemSheet: React.FC<EmblemSheetProps> = ({
  open,
  onClose,
  allEmblems,
  emblems,
  onChangeEmblem,
  spatula = 0,
  pan = 0,
  onChangeSpatula,
  onChangePan,
  onClearAll,
  showWildcards = true,
}) => {
  const groups: { key: S19Emblem['category']; title: string }[] = [
    { key: 'spatula', title: '金铲铲可合成纹章' },
    { key: 'pan', title: '金锅锅可合成纹章' },
    { key: 'elusive', title: '不可合成 / 强化掉落纹章' },
  ];

  const totalEmblems = Object.values(emblems).reduce((s, n) => s + n, 0);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="纹章与铲锅配置"
      subtitle="纯触控加减，无需右键。纹章只能给不自带该羁绊的弈子携带（每人最多3件）。"
    >
      <div className="space-y-4">
        {showWildcards && onChangeSpatula && onChangePan && (
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-amber-300">未合成 金铲铲</div>
                <div className="text-[11px] text-slate-400">自动补差1羁绊</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeSpatula(-1)}
                  disabled={spatula <= 0}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 disabled:opacity-35"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-5 text-center text-sm font-bold text-amber-200">{spatula}</span>
                <button
                  type="button"
                  onClick={() => onChangeSpatula(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/20 text-amber-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-amber-300">未合成 金锅锅</div>
                <div className="text-[11px] text-slate-400">自动补差1羁绊</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangePan(-1)}
                  disabled={pan <= 0}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 disabled:opacity-35"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-5 text-center text-sm font-bold text-amber-200">{pan}</span>
                <button
                  type="button"
                  onClick={() => onChangePan(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/20 text-amber-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {groups.map((grp) => {
          const items = allEmblems.filter((e) => e.category === grp.key);
          return (
            <div key={grp.key}>
              <h4 className="mb-2 text-xs font-semibold text-slate-400">{grp.title}</h4>
              <div className="grid grid-cols-2 gap-2">
                {items.map((emb) => {
                  const count = emblems[emb.trait] || 0;
                  return (
                    <div
                      key={emb.trait}
                      className={`flex items-center justify-between rounded-xl border px-2.5 py-2 transition ${
                        count > 0
                          ? 'border-[#c8a45c]/70 bg-[#c8a45c]/15'
                          : 'border-slate-800 bg-slate-900/70'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <img
                          src={emb.icon}
                          alt={emb.trait}
                          className="h-7 w-7 shrink-0 rounded-md object-contain"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-slate-100">
                            {emb.trait}
                          </div>
                          {emb.recipePart && (
                            <div className="truncate text-[10px] text-slate-400">
                              +{emb.recipePart}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {count > 0 && (
                          <button
                            type="button"
                            onClick={() => onChangeEmblem(emb.trait, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 active:scale-95"
                            aria-label={`减少${emb.trait}纹章`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {count > 0 && (
                          <span className="w-4 text-center text-xs font-bold text-[#f3d186]">
                            {count}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onChangeEmblem(emb.trait, 1)}
                          className={`flex h-7 w-7 items-center justify-center rounded-lg border active:scale-95 ${
                            count > 0
                              ? 'border-[#c8a45c]/60 bg-[#c8a45c]/25 text-[#f3d186]'
                              : 'border-slate-700 bg-slate-800 text-slate-300'
                          }`}
                          aria-label={`增加${emb.trait}纹章`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={onClearAll}
            disabled={totalEmblems === 0 && spatula === 0 && pan === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-300 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            清空纹章与铲锅
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#c8a45c] px-5 py-2 text-xs font-bold text-slate-950 active:scale-95"
          >
            完成
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
