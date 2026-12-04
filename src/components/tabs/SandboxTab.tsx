import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Music,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import type { S19Data, S19Trait, S19Unit } from '../../types/s19';
import type { PersistedState } from '../../store/useAppStore';
import {
  buildSolverModel,
  decodeTeamCode,
  deriveEnsemble,
  encodeTeamCode,
} from '../../engine/smeechSolver';
import { evaluateBoardUnlocks } from '../../engine/unlockEvaluator';
import { TraitIcon, UnitAvatar } from '../ui/Common';
import { UnitPicker } from '../ui/UnitPicker';
import { EmblemSheet } from '../ui/EmblemSheet';
import { EnsembleSheet } from '../ui/EnsembleSheet';
import { ImportCodeSheet } from '../ui/ImportCodeSheet';

interface SandboxTabProps {
  data: S19Data;
  state: PersistedState;
  setState: React.Dispatch<React.SetStateAction<PersistedState>>;
  onSelectEnsemble: (units: string[] | null) => void;
  onSendToSmeech: (mode: 'add' | 'pivot') => void;
  onToast: (msg: string) => void;
}

const LEVELS = [6, 7, 8, 9, 10, 11];

export const SandboxTab: React.FC<SandboxTabProps> = ({
  data,
  state,
  setState,
  onSelectEnsemble,
  onSendToSmeech,
  onToast,
}) => {
  const [emblemOpen, setEmblemOpen] = useState(false);
  const [ensembleOpen, setEnsembleOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(true);

  const baseModel = useMemo(() => buildSolverModel(data), [data]);
  const unitsByName = useMemo(() => {
    const m: Record<string, S19Unit> = {};
    for (const u of data.units) m[u.name] = u;
    return m;
  }, [data.units]);
  const traitsByName = useMemo(() => {
    const m: Record<string, S19Trait> = {};
    for (const t of data.traits) m[t.name] = t;
    return m;
  }, [data.traits]);

  const activeEnsembleUnits =
    state.ensemble && state.ensembleOn ? state.ensemble : null;
  const ensembleSet = useMemo(
    () => new Set(activeEnsembleUnits || []),
    [activeEnsembleUnits]
  );

  // Compute live traits across ALL 48 traits (including unique traits)
  const boardAnalysis = useMemo(() => {
    const entries = state.sandboxBoard
      .map((item) => {
        const u = unitsByName[item.name];
        return u ? { unit: u, star: item.star } : null;
      })
      .filter((x): x is { unit: S19Unit; star: number } => Boolean(x));

    const slotsUsed = entries.reduce((s, e) => s + e.unit.slots, 0);

    // Distinct units count toward traits (TFT rule: duplicates don't double-count)
    const distinctMap = new Map<string, { unit: S19Unit; star: number }>();
    for (const e of entries) {
      const prev = distinctMap.get(e.unit.name);
      if (!prev || e.star > prev.star) distinctMap.set(e.unit.name, e);
    }

    const counts: Record<string, number> = {};
    for (const { unit, star } of distinctMap.values()) {
      const effectiveTraits = [...unit.traits];
      if (
        activeEnsembleUnits &&
        (ensembleSet.has(unit.name) || unit.name === '娑娜') &&
        !effectiveTraits.includes('合奏')
      ) {
        effectiveTraits.push('合奏');
      }
      for (const tName of effectiveTraits) {
        const tr = traitsByName[tName];
        if (!tr) continue;
        counts[tName] = (counts[tName] || 0) + (tr.isStarTrait ? star : 1);
      }
    }

    for (const [embTrait, embCount] of Object.entries(state.sandboxEmblems)) {
      if (embCount > 0) {
        counts[embTrait] = (counts[embTrait] || 0) + embCount;
      }
    }

    const activeNonUnique: { trait: S19Trait; count: number }[] = [];
    const activeUnique: { trait: S19Trait; count: number }[] = [];
    const nearTraits: { trait: S19Trait; count: number; gap: number }[] = [];

    for (const tr of data.traits) {
      const c = counts[tr.name] || 0;
      if (c <= 0 || tr.min <= 0) continue;
      if (tr.name === '合奏' && !activeEnsembleUnits && !distinctMap.has('娑娜')) {
        // 即使未开启合奏组合，仅娑娜有合奏（无法凑3）
      }
      if (c >= tr.min) {
        if (tr.isUnique || tr.name === '神秘乐器') {
          activeUnique.push({ trait: tr, count: c });
        } else {
          activeNonUnique.push({ trait: tr, count: c });
        }
      } else {
        nearTraits.push({ trait: tr, count: c, gap: tr.min - c });
      }
    }

    activeNonUnique.sort((a, b) => b.count - a.count || a.trait.min - b.trait.min);
    nearTraits.sort((a, b) => a.gap - b.gap || b.count - a.count);

    const unlocks = evaluateBoardUnlocks(
      entries,
      activeNonUnique.length,
      state.sandboxLevel
    );

    return {
      entries,
      slotsUsed,
      activeNonUnique,
      activeUnique,
      nearTraits,
      unlocks,
    };
  }, [
    state.sandboxBoard,
    state.sandboxEmblems,
    state.sandboxLevel,
    unitsByName,
    traitsByName,
    data.traits,
    activeEnsembleUnits,
    ensembleSet,
  ]);

  const selectedNames = useMemo(
    () => new Set(state.sandboxBoard.map((b) => b.name)),
    [state.sandboxBoard]
  );
  const unlockedNames = useMemo(() => new Set(state.unlocked), [state.unlocked]);

  const handleToggleBoardUnit = (u: S19Unit) => {
    setState((s) => {
      const exists = s.sandboxBoard.some((b) => b.name === u.name);
      if (exists) {
        return {
          ...s,
          sandboxBoard: s.sandboxBoard.filter((b) => b.name !== u.name),
        };
      }
      return {
        ...s,
        sandboxBoard: [...s.sandboxBoard, { name: u.name, star: 1 }],
      };
    });
  };

  const handleCycleStar = (name: string) => {
    setState((s) => ({
      ...s,
      sandboxBoard: s.sandboxBoard.map((b) =>
        b.name === name ? { ...b, star: b.star >= 3 ? 1 : b.star + 1 } : b
      ),
    }));
  };

  const handleImportCode = (raw: string) => {
    const model = deriveEnsemble(baseModel, activeEnsembleUnits);
    const decoded = decodeTeamCode(raw, model);
    if (!decoded.length) {
      return { ok: false, message: '未识别到有效的 S19 阵容码' };
    }
    setState((s) => ({
      ...s,
      sandboxBoard: decoded.map((u) => ({ name: u.name, star: 1 })),
    }));
    onToast(`已导入 ${decoded.length} 个弈子到试算器`);
    return { ok: true, message: 'ok' };
  };

  const handleCopyCode = async () => {
    const code = encodeTeamCode(
      boardAnalysis.entries.map((e) => ({ name: e.unit.name, tftCode: e.unit.tftCode })),
      false
    );
    if (!code) {
      onToast('请先添加棋子');
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      onToast('已复制试算器阵容码');
    } catch {
      onToast(`阵容码：${code}`);
    }
  };

  const totalSandboxEmblems = Object.values(state.sandboxEmblems).reduce(
    (s, n) => s + n,
    0
  );

  return (
    <div className="space-y-3 pb-6">
      {/* Top HUD */}
      <div className="rounded-2xl border border-slate-800 bg-[#131a2a] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">等级</span>
            <div className="flex gap-1">
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, sandboxLevel: lv }))}
                  className={`h-7 w-7 rounded-lg text-xs font-bold ${
                    state.sandboxLevel === lv
                      ? 'bg-[#c8a45c] text-slate-950'
                      : 'border border-slate-800 bg-slate-900 text-slate-400'
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span>
              人口{' '}
              <b
                className={
                  boardAnalysis.slotsUsed > state.sandboxLevel
                    ? 'text-rose-400'
                    : 'text-slate-100'
                }
              >
                {boardAnalysis.slotsUsed}/{state.sandboxLevel}
              </b>
            </span>
            <span>
              非单人羁绊{' '}
              <b
                className={
                  boardAnalysis.activeNonUnique.length >= 9
                    ? 'text-emerald-400'
                    : 'text-[#f3d186]'
                }
              >
                {boardAnalysis.activeNonUnique.length}/9
              </b>
            </span>
          </div>
        </div>

        {/* Action Strip */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setEnsembleOpen(true)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
              activeEnsembleUnits
                ? 'border-fuchsia-500/70 bg-fuchsia-500/20 text-fuchsia-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            合奏
          </button>

          <button
            type="button"
            onClick={() => setEmblemOpen(true)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
              totalSandboxEmblems > 0
                ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            纹章 {totalSandboxEmblems > 0 ? `(${totalSandboxEmblems})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300"
          >
            <Upload className="h-3.5 w-3.5" />
            导入码
          </button>

          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300"
          >
            <Copy className="h-3.5 w-3.5" />
            复制码
          </button>

          <button
            type="button"
            onClick={() => onSendToSmeech('pivot')}
            disabled={state.sandboxBoard.length === 0}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#c8a45c]/20 border border-[#c8a45c]/50 px-2.5 py-1.5 text-xs font-semibold text-[#f3d186] disabled:opacity-40"
          >
            <Send className="h-3 w-3" />
            去改阵求解
          </button>
        </div>
      </div>

      {/* Board Grid */}
      <div className="rounded-2xl border border-slate-800 bg-[#131a2a] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            当前棋盘（点星级切换 1~3★）
          </span>
          {state.sandboxBoard.length > 0 && (
            <button
              type="button"
              onClick={() => setState((s) => ({ ...s, sandboxBoard: [] }))}
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-400"
            >
              <Trash2 className="h-3 w-3" />
              清空
            </button>
          )}
        </div>

        {boardAnalysis.entries.length === 0 ? (
          <p className="py-3 text-center text-xs text-slate-500">
            从下方点选任意 S19 弈子，实时试算激活羁绊与解锁条件
          </p>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {boardAnalysis.entries.map(({ unit, star }) => (
              <div
                key={unit.name}
                className="relative flex flex-col items-center rounded-xl border border-slate-800 bg-slate-900/70 p-1.5"
              >
                <button
                  type="button"
                  onClick={() => handleToggleBoardUnit(unit)}
                  className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-800 text-[9px] text-slate-400"
                  aria-label={`移除${unit.name}`}
                >
                  ✕
                </button>
                <UnitAvatar
                  unit={unit}
                  size="sm"
                  isEnsemble={ensembleSet.has(unit.name) || unit.name === '娑娜'}
                />
                <span className="mt-1 w-full truncate text-center text-[11px] font-medium text-slate-100">
                  {unit.name}
                </span>
                <button
                  type="button"
                  onClick={() => handleCycleStar(unit.name)}
                  className={`mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    star === 3
                      ? 'bg-amber-400 text-slate-950'
                      : star === 2
                        ? 'bg-sky-500/25 text-sky-200'
                        : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  ★{star}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Trait Breakdown */}
      <div className="rounded-2xl border border-slate-800 bg-[#131a2a] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-200">实时羁绊面板</h3>
          {boardAnalysis.activeNonUnique.length >= 9 && (
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              ✓ 已满足史密奇 9 羁绊！
            </span>
          )}
        </div>

        {boardAnalysis.activeNonUnique.length === 0 &&
        boardAnalysis.activeUnique.length === 0 &&
        boardAnalysis.nearTraits.length === 0 ? (
          <p className="text-xs text-slate-500">暂无羁绊激活</p>
        ) : (
          <div className="space-y-2">
            {boardAnalysis.activeNonUnique.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {boardAnalysis.activeNonUnique.map(({ trait, count }) => (
                  <span
                    key={trait.name}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#c8a45c]/50 bg-[#c8a45c]/15 px-2 py-1 text-xs font-semibold text-[#f3d186]"
                  >
                    <TraitIcon trait={trait} className="h-3.5 w-3.5" />
                    <span>{trait.name}</span>
                    <span className="text-[10px] text-amber-200">
                      {count}/{trait.min}
                    </span>
                  </span>
                ))}
              </div>
            )}

            {boardAnalysis.activeUnique.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {boardAnalysis.activeUnique.map(({ trait, count }) => (
                  <span
                    key={trait.name}
                    className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/10 px-2 py-1 text-xs text-fuchsia-200"
                  >
                    <TraitIcon trait={trait} className="h-3.5 w-3.5" />
                    <span>{trait.name}</span>
                    <span className="text-[10px] text-fuchsia-300/80">
                      {count} · 独占不计史密奇
                    </span>
                  </span>
                ))}
              </div>
            )}

            {boardAnalysis.nearTraits.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {boardAnalysis.nearTraits.slice(0, 10).map(({ trait, count, gap }) => (
                  <span
                    key={trait.name}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] ${
                      gap === 1
                        ? 'border-sky-500/40 bg-sky-500/10 text-sky-200'
                        : 'border-slate-800 bg-slate-900/70 text-slate-400'
                    }`}
                  >
                    <TraitIcon trait={trait} className="h-3 w-3 opacity-80" />
                    <span>{trait.name}</span>
                    <span>
                      {count}/{trait.min}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Unlock Tracker */}
      <div className="rounded-2xl border border-slate-800 bg-[#131a2a] p-3">
        <button
          type="button"
          onClick={() => setTrackerOpen((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="text-xs font-bold text-slate-200">
            阵容实时解锁进度监测（{boardAnalysis.unlocks.filter((u) => u.met).length} 项已达标）
          </span>
          {trackerOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {trackerOpen && (
          <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {boardAnalysis.unlocks.map((item) => {
              const u = unitsByName[item.unitName];
              return (
                <div
                  key={item.unitName}
                  className={`flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-xs ${
                    item.met
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200'
                      : 'border-slate-800/80 bg-slate-900/60 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {u && <UnitAvatar unit={u} size="xs" />}
                    <span className="font-semibold truncate">{item.unitName}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                    <span className={item.met ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                      {item.progressText}
                    </span>
                    {item.met && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Picker */}
      <div className="rounded-2xl border border-slate-800 bg-[#111726] p-3">
        <UnitPicker
          units={data.units}
          selectedNames={selectedNames}
          unlockedNames={unlockedNames}
          ensembleSet={ensembleSet}
          onSelectUnit={handleToggleBoardUnit}
        />
      </div>

      <EmblemSheet
        open={emblemOpen}
        onClose={() => setEmblemOpen(false)}
        allEmblems={data.emblems}
        emblems={state.sandboxEmblems}
        showWildcards={false}
        onChangeEmblem={(trait, delta) => {
          setState((s) => {
            const next = Math.max(0, (s.sandboxEmblems[trait] || 0) + delta);
            const copy = { ...s.sandboxEmblems };
            if (next === 0) delete copy[trait];
            else copy[trait] = next;
            return { ...s, sandboxEmblems: copy };
          });
        }}
        onClearAll={() => setState((s) => ({ ...s, sandboxEmblems: {} }))}
      />

      <EnsembleSheet
        open={ensembleOpen}
        onClose={() => setEnsembleOpen(false)}
        ensemble={data.ensemble}
        unitsByName={unitsByName}
        selectedUnits={activeEnsembleUnits}
        onSelect={onSelectEnsemble}
      />

      <ImportCodeSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleImportCode}
      />
    </div>
  );
};
