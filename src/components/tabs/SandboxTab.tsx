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
  onInspectUnit?: (name: string) => void;
  onInspectTrait?: (name: string) => void;
  onToast: (msg: string) => void;
}

const LEVELS = [6, 7, 8, 9, 10, 11];

export const SandboxTab: React.FC<SandboxTabProps> = ({
  data,
  state,
  setState,
  onSelectEnsemble,
  onSendToSmeech,
  onInspectUnit,
  onInspectTrait,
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

  const boardAnalysis = useMemo(() => {
    const entries = state.sandboxBoard
      .map((item) => {
        const u = unitsByName[item.name];
        return u ? { unit: u, star: item.star } : null;
      })
      .filter((x): x is { unit: S19Unit; star: number } => Boolean(x));

    const slotsUsed = entries.reduce((s, e) => s + e.unit.slots, 0);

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
      if (embCount <= 0) continue;
      if (traitsByName[embTrait]?.isStarTrait) {
        // Each K/DA emblem adds the highest-star eligible carrier's stars
        const eligibleStars = Array.from(distinctMap.values())
          .filter((e) => !e.unit.traits.includes(embTrait))
          .map((e) => e.star || 1)
          .sort((a, b) => b - a);
        for (let idx = 0; idx < embCount; idx++) {
          counts[embTrait] = (counts[embTrait] || 0) + (eligibleStars[idx] ?? 1);
        }
      } else {
        counts[embTrait] = (counts[embTrait] || 0) + embCount;
      }
    }

    const activeNonUnique: { trait: S19Trait; count: number }[] = [];
    const activeUnique: { trait: S19Trait; count: number }[] = [];
    const nearTraits: { trait: S19Trait; count: number; gap: number }[] = [];

    for (const tr of data.traits) {
      const c = counts[tr.name] || 0;
      if (c <= 0 || tr.min <= 0) continue;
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
    <div className="lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:gap-4 lg:items-start space-y-3 lg:space-y-0 pb-6">
      <div className="space-y-3">
        {/* Top HUD */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">等级</span>
            <div className="flex gap-1">
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, sandboxLevel: lv }))}
                  className={`h-7 w-7 rounded-lg text-xs font-semibold ${
                    state.sandboxLevel === lv
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span>
              人口{' '}
              <b
                className={
                  boardAnalysis.slotsUsed > state.sandboxLevel
                    ? 'text-[var(--accent-rose)]'
                    : 'text-[var(--text-primary)]'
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
                    ? 'text-[var(--accent-emerald)]'
                    : 'text-[var(--accent-blue)]'
                }
              >
                {boardAnalysis.activeNonUnique.length}/9
              </b>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5">
          <button
            type="button"
            onClick={() => setEnsembleOpen(true)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
              activeEnsembleUnits
                ? 'border-[var(--accent-purple)] bg-[var(--accent-purple-soft)] text-[var(--accent-purple)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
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
                ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            纹章 {totalSandboxEmblems > 0 ? `(${totalSandboxEmblems})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
          >
            <Upload className="h-3.5 w-3.5" />
            导入码
          </button>

          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
          >
            <Copy className="h-3.5 w-3.5" />
            复制码
          </button>

          <button
            type="button"
            onClick={() => onSendToSmeech('pivot')}
            disabled={state.sandboxBoard.length === 0}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] disabled:opacity-40"
          >
            <Send className="h-3 w-3" />
            去改阵求解
          </button>
        </div>
      </div>

      {/* Board Grid */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            当前棋盘（点星级切换 1~3★）
          </span>
          {state.sandboxBoard.length > 0 && (
            <button
              type="button"
              onClick={() => setState((s) => ({ ...s, sandboxBoard: [] }))}
              className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
            >
              <Trash2 className="h-3 w-3" />
              清空
            </button>
          )}
        </div>

        {boardAnalysis.entries.length === 0 ? (
          <p className="py-3 text-center text-xs text-[var(--text-muted)]">
            从下方点选任意 S19 弈子，实时试算激活羁绊与解锁进度
          </p>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {boardAnalysis.entries.map(({ unit, star }) => (
              <div
                key={unit.name}
                className="relative flex flex-col items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5"
              >
                <button
                  type="button"
                  onClick={() => handleToggleBoardUnit(unit)}
                  className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[9px] text-[var(--text-muted)] border border-[var(--border-hairline)]"
                  aria-label={`移除${unit.name}`}
                >
                  ✕
                </button>
                <button
                  type="button"
                  onClick={() => onInspectUnit?.(unit.name)}
                  className="flex flex-col items-center"
                >
                  <UnitAvatar
                    unit={unit}
                    size="sm"
                    isEnsemble={ensembleSet.has(unit.name) || unit.name === '娑娜'}
                  />
                  <span className="mt-1 w-full truncate text-center text-[11px] font-medium text-[var(--text-primary)]">
                    {unit.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCycleStar(unit.name)}
                  className={`mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    star === 3
                      ? 'bg-[var(--accent-amber)] text-white'
                      : star === 2
                        ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                  }`}
                >
                  ★{star}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Picker */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
        <UnitPicker
          units={data.units}
          selectedNames={selectedNames}
          unlockedNames={unlockedNames}
          ensembleSet={ensembleSet}
          onSelectUnit={handleToggleBoardUnit}
        />
      </div>
      </div>

      {/* Right Column: Live Trait Breakdown + Unlock Tracker */}
      <div className="space-y-3 lg:sticky lg:top-0">
      {/* Live Trait Breakdown */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-[var(--text-primary)]">实时羁绊面板</h3>
          {boardAnalysis.activeNonUnique.length >= 9 && (
            <span className="rounded-full bg-[var(--accent-emerald-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-emerald)]">
              ✓ 已满足史密奇 9 羁绊
            </span>
          )}
        </div>

        {boardAnalysis.activeNonUnique.length === 0 &&
        boardAnalysis.activeUnique.length === 0 &&
        boardAnalysis.nearTraits.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">暂无羁绊激活</p>
        ) : (
          <div className="space-y-2">
            {boardAnalysis.activeNonUnique.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {boardAnalysis.activeNonUnique.map(({ trait, count }) => (
                  <button
                    key={trait.name}
                    type="button"
                    onClick={() => onInspectTrait?.(trait.name)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] px-2 py-1 text-xs font-semibold text-[var(--accent-blue)] hover:opacity-85"
                  >
                    <TraitIcon trait={trait} className="h-3.5 w-3.5" />
                    <span>{trait.name}</span>
                    <span className="text-[10px] opacity-80">
                      {count}
                      {trait.isStarTrait ? '★' : ''}/{trait.min}
                      {trait.isStarTrait ? '★' : ''}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {boardAnalysis.activeUnique.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {boardAnalysis.activeUnique.map(({ trait, count }) => (
                  <button
                    key={trait.name}
                    type="button"
                    onClick={() => onInspectTrait?.(trait.name)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-purple)] bg-[var(--accent-purple-soft)] px-2 py-1 text-xs text-[var(--accent-purple)] hover:opacity-85"
                  >
                    <TraitIcon trait={trait} className="h-3.5 w-3.5" />
                    <span>{trait.name}</span>
                    <span className="text-[10px] opacity-80">
                      {count} · 独占不计史密奇
                    </span>
                  </button>
                ))}
              </div>
            )}

            {boardAnalysis.nearTraits.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {boardAnalysis.nearTraits.slice(0, 10).map(({ trait, count, gap }) => (
                  <button
                    key={trait.name}
                    type="button"
                    onClick={() => onInspectTrait?.(trait.name)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] hover:border-[var(--accent-blue)] ${
                      gap === 1
                        ? 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    <TraitIcon trait={trait} className="h-3 w-3 opacity-80" />
                    <span>{trait.name}</span>
                    <span>
                      {count}
                      {trait.isStarTrait ? '★' : ''}/{trait.min}
                      {trait.isStarTrait ? '★' : ''}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Unlock Tracker */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
        <button
          type="button"
          onClick={() => setTrackerOpen((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="text-xs font-bold text-[var(--text-primary)]">
            解锁进度监测（{boardAnalysis.unlocks.filter((u) => u.met).length} 项已达标）
          </span>
          {trackerOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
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
                      ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {u && <UnitAvatar unit={u} size="xs" />}
                    <span className="font-semibold truncate">{item.unitName}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                    <span className={item.met ? 'font-bold' : 'text-[var(--text-muted)]'}>
                      {item.progressText}
                    </span>
                    {item.met && <Check className="h-3.5 w-3.5" />}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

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
