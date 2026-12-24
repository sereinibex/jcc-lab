import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  ExternalLink,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { recommendComps, situationKey, type Weights } from '../../engine/advisor';
import { reconcileCompBoard } from '../../engine/boardPositioner';
import { count } from '../../engine/operations';
import { copyTextToClipboard } from '../../engine/clipboard';
import type { MetaComp, S19Data, S19MetaData } from '../../types/s19';
import { EquipIcon } from '../ui/EquipBadges';
import { HexBoardView } from '../ui/HexBoardView';
import { UnitAvatar, matchesUnitSearch } from '../ui/Common';
import { tierBadgeStyle } from './CompsTypes';

interface Props {
  data: S19Data;
  meta: S19MetaData;
  owned: string[];
  unlocked: string[];
  onTrial?: (comp: MetaComp) => void;
  onViewComp?: (comp: MetaComp) => void;
  onToast?: (msg: string) => void;
  onInspect: (name: string) => void;
  onEquip: (id: number) => void;
  weights?: Weights;
  limit?: number;
}

const categories = {
  part: '散件',
  common: '成装',
  aoen: '神器',
  guangming: '光明',
  emblem: '纹章',
} as const;

const toggle = (arr: string[], id: string) =>
  arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

export default function Advisor({
  data,
  meta,
  owned,
  unlocked,
  onTrial,
  onViewComp,
  onToast,
  onInspect,
  onEquip,
  weights,
  limit = 10,
}: Props) {
  const [reverse, setReverse] = useState(false);
  const [gear, setGear] = useState<number[]>([]);
  const [units, setUnits] = useState(owned);
  const [level, setLevel] = useState(7);
  const [stage, setStage] = useState(4);
  const [augments, setAugments] = useState<string[]>([]);
  const [category, setCategory] = useState<string>('part');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [cost, setCost] = useState(0);
  const [aug, setAug] = useState('');
  const [order, setOrder] = useState('综合推荐');
  const [tier, setTier] = useState('全部');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  const equipment = useMemo(() => new Map(data.equips.map((e) => [e.id, e])), [data]);
  const heroes = useMemo(() => new Map(data.units.map((u) => [u.name, u])), [data]);
  const unitsByName = useMemo(
    () => Object.fromEntries(data.units.map((u) => [u.name, u])),
    [data.units],
  );

  const handleCopyCode = async (comp: MetaComp) => {
    const code = (comp.jccCode || '').trim();
    if (!code) {
      onToast?.('该阵容暂无官方阵容码');
      return;
    }
    const ok = await copyTextToClipboard(code);
    if (ok) {
      count('复制', comp.name);
      onToast?.(`已复制「${comp.name}」金铲铲阵容码`);
      return;
    }
    try {
      window.prompt('当前设备限制了自动写入剪贴板，请长按全选复制阵容码：', code);
    } catch {
      // ignore
    }
    onToast?.(`阵容码：${code}`);
  };

  const results = useMemo(
    () =>
      recommendComps(
        data,
        meta,
        { gear, units, level, stage, augments, unlocked },
        reverse,
        weights,
      ),
    [data, meta, gear, units, level, stage, augments, unlocked, reverse, weights],
  );

  const ranked = useMemo(() => {
    const list = results.filter((r) => tier === '全部' || r.comp.tier === tier);
    if (order === '强度优先') {
      return [...list].sort(
        (a, b) => a.comp.tierRank - b.comp.tierRank || b.score - a.score,
      );
    }
    if (order === '装备优先') {
      return [...list].sort(
        (a, b) => b.gear - a.gear || b.score - a.score || a.comp.tierRank - b.comp.tierRank,
      );
    }
    return list;
  }, [results, tier, order]);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.equips.filter((e) =>
      q
        ? [e.name, e.nickname, e.tftName, ...e.aliases]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        : e.category === category,
    );
  }, [data.equips, query, category]);

  const filteredUnits = useMemo(() => {
    const q = search.trim();
    return data.units
      .filter((u) => (!cost || u.cost === cost) && (!q || matchesUnitSearch(u, q)))
      .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));
  }, [data.units, cost, search]);

  const filteredAugments = useMemo(() => {
    const q = aug.trim().toLowerCase();
    return data.augments
      .filter((a) => !q || [a.name, ...a.aliases].join(' ').toLowerCase().includes(q))
      .slice(0, 24);
  }, [data.augments, aug]);

  const removeGearAt = (idx: number) => setGear(gear.filter((_, j) => j !== idx));

  const reset = () => {
    setGear([]);
    setUnits([]);
    setAugments([]);
    setQuery('');
    setSearch('');
    setAug('');
    setTier('全部');
    setCost(0);
    setLevel(7);
    setStage(4);
    setCategory('part');
    setOrder('综合推荐');
    setExpandedKeys({});
  };

  const toggleExpand = (k: string) =>
    setExpandedKeys((prev) => ({ ...prev, [k]: !prev[k] }));

  return (
    <div className="space-y-3 pb-6">
      <div className="lg:grid lg:grid-cols-[minmax(370px,450px)_1fr] xl:grid-cols-[minmax(400px,490px)_1fr] lg:gap-4 lg:items-start space-y-3 lg:space-y-0">
        {/* Left: Input Controls */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)] space-y-4">
          {/* Mode Toggle + Reset */}
          <div className="flex items-center gap-2">
            <div className="grid flex-1 grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
              {[
                { label: '这把玩什么', isRev: false },
                { label: '装备反查阵容', isRev: true },
              ].map((m) => {
                const active = reverse === m.isRev;
                return (
                  <button
                    key={m.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setReverse(m.isRev);
                      setTier('全部');
                    }}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="清空全部条件"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>重置</span>
            </button>
          </div>

          {/* Level & Stage */}
          {!reverse && (
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">当前等级</span>
                <select
                  value={level}
                  onChange={(e) => setLevel(+e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                >
                  {[3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                    <option value={n} key={n}>
                      {n} 级
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">当前阶段</span>
                <select
                  value={stage}
                  onChange={(e) => setStage(+e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                >
                  {[2, 3, 4, 5, 6, 7].map((n) => (
                    <option value={n} key={n}>
                      {n} 阶段
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {/* Equipment Picker */}
          <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Package className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <span>已有装备</span>
                <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] tabular-nums text-[var(--text-secondary)]">
                  {gear.length}/10
                </span>
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">
                可重复点选，点已选图标移除
              </span>
            </div>

            {gear.length > 0 && (
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-2">
                {gear.map((id, i) => {
                  const eq = equipment.get(id);
                  return (
                    <button
                      key={`${id}-${i}`}
                      type="button"
                      title={`移除 ${eq?.name || id}`}
                      onClick={() => removeGearAt(i)}
                      className="group relative inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-1 pl-1.5 pr-1.5 text-[11px] font-medium text-[var(--text-primary)] transition hover:border-rose-500/40 hover:bg-rose-500/8"
                    >
                      <EquipIcon size="xs" equip={eq || { id }} />
                      <span className="max-w-[72px] truncate">{eq?.nickname || eq?.name || id}</span>
                      <X className="h-3 w-3 text-[var(--text-muted)] group-hover:text-rose-500" />
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap gap-1">
              {Object.entries(categories).map(([key, label]) => {
                const active = !query.trim() && category === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCategory(key);
                      setQuery('');
                    }}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                placeholder="搜装备名或简称（如 羊刀、青龙刀、无尽）"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
              />
            </div>

            <div className="grid max-h-[210px] grid-cols-5 sm:grid-cols-6 gap-1.5 overflow-y-auto pr-0.5">
              {options.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  title={e.name}
                  disabled={gear.length >= 10}
                  onClick={() => setGear([...gear, e.id])}
                  className="flex flex-col items-center gap-1 rounded-xl border border-transparent bg-[var(--bg-subtle)]/60 p-1.5 text-center transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                >
                  <EquipIcon size="sm" equip={e} />
                  <span className="w-full truncate text-[10px] font-medium text-[var(--text-secondary)]">
                    {e.nickname || e.name}
                  </span>
                </button>
              ))}
            </div>
            {!options.length && (
              <p className="py-3 text-center text-xs text-[var(--text-muted)]">没有匹配的装备</p>
            )}
          </div>

          {/* Owned Units & Augments (only in full mode) */}
          {!reverse && (
            <>
              <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <span>已有弈子</span>
                    <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] tabular-nums text-[var(--text-secondary)]">
                      {units.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUnits(owned)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    同步求解器
                  </button>
                </div>

                {units.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {units.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setUnits(toggle(units, n))}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-blue)]/30 bg-[var(--accent-blue-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-blue)] transition hover:opacity-80"
                      >
                        <span>{n}</span>
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="search"
                    placeholder="搜弈子、羁绊或拼音"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
                  />
                </div>

                <div className="flex flex-wrap gap-1">
                  {[0, 1, 2, 3, 4, 5, 7].map((n) => {
                    const active = cost === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCost(n)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                          active
                            ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {n ? `${n}费` : '全部'}
                      </button>
                    );
                  })}
                </div>

                <div className="grid max-h-[208px] grid-cols-5 sm:grid-cols-6 gap-1.5 overflow-y-auto pr-0.5">
                  {filteredUnits.map((u) => {
                    const picked = units.includes(u.name);
                    return (
                      <button
                        key={u.name}
                        type="button"
                        aria-pressed={picked}
                        title={`${u.name}（${u.cost}费 · ${u.traits.join('/')}）`}
                        onClick={() => setUnits(toggle(units, u.name))}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 text-center transition ${
                          picked
                            ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                            : 'border-transparent bg-[var(--bg-subtle)]/50 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <UnitAvatar unit={u} size="sm" />
                        <span
                          className={`w-full truncate text-[10px] font-medium ${
                            picked ? 'text-[var(--accent-blue)] font-semibold' : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {u.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Augments */}
              <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <span>已有强化符文</span>
                    <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] tabular-nums text-[var(--text-secondary)]">
                      {augments.length}/3
                    </span>
                  </div>
                </div>

                {augments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {augments.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setAugments(toggle(augments, n))}
                        className="inline-flex items-center gap-1 rounded-full border border-purple-500/30 bg-[var(--accent-purple-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-purple)]"
                      >
                        <span>{n}</span>
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="search"
                    placeholder="搜强化符文名称或关键字"
                    value={aug}
                    onChange={(e) => setAug(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
                  />
                </div>

                <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto pr-0.5">
                  {filteredAugments.map((a) => {
                    const picked = augments.includes(a.name);
                    return (
                      <button
                        key={a.name}
                        type="button"
                        aria-pressed={picked}
                        disabled={!picked && augments.length >= 3}
                        onClick={() => setAugments(toggle(augments, a.name))}
                        className={`rounded-lg border px-2 py-1 text-[11px] transition disabled:opacity-40 ${
                          picked
                            ? 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] font-semibold'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {a.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>

        {/* Right: Recommended Comps */}
        <section className="space-y-3 min-w-0">
          {/* Toolbar */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-[var(--text-secondary)]" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {reverse ? '装备反查强阵' : '推荐阵容'}
                </h2>
                <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
                  {Math.min(ranked.length, limit)} / {ranked.length} 套
                </span>
              </div>

              <div className="flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5">
                {['综合推荐', '强度优先', '装备优先'].map((x) => {
                  const active = order === x;
                  return (
                    <button
                      key={x}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setOrder(x)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {x}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {['全部', 'S+', 'S', 'A'].map((x) => {
                  const active = tier === x;
                  return (
                    <button
                      key={x}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTier(x)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                        active
                          ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {x}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">
                {reverse
                  ? '仅筛 S+ / S / A 梯队，优先最大化装备利用率'
                  : '综合装备、已有弈子、版本强度、符文与转型成本计算'}
              </span>
            </div>
          </div>

          {/* Empty state */}
          {!ranked.length && (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-14 text-center">
              <Search className="mx-auto mb-2.5 h-6 w-6 text-[var(--text-muted)]" />
              <p className="text-xs leading-relaxed font-medium text-[var(--text-secondary)]">
                {reverse && !gear.length ? (
                  <>
                    请在
                    <span className="lg:hidden">上方</span>
                    <span className="hidden lg:inline">左侧</span>
                    先选择至少一件散件或成装，系统将自动反查最优上分阵容
                  </>
                ) : (
                  '当前筛选条件下没有匹配的阵容，试试放宽梯度或调整条件'
                )}
              </p>
            </div>
          )}

          {/* Recommendation Cards */}
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3">
            {ranked.slice(0, limit).map((item) => {
              const { comp: c, score, matches, owned: kept, locked, synergies, pop } = item;
              const k = situationKey(c);
              const openDetail = Boolean(expandedKeys[k]);
              return (
                <article
                  key={k}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)] transition hover:border-[var(--border-strong)] flex flex-col gap-3"
                >
                  {/* Card Header */}
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`inline-flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-lg px-1.5 text-xs font-bold ${tierBadgeStyle(
                            c.tier,
                          )}`}
                        >
                          {c.tier}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                            {c.name}
                          </h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                            <span className="whitespace-nowrap">{pop} 人口</span>
                            {c.playstyle && <span className="whitespace-nowrap">· {c.playstyle}</span>}
                            {c.avgRank != null && (
                              <span className="whitespace-nowrap tabular-nums">
                                · 均名 {c.avgRank.toFixed(2)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 rounded-xl border border-[var(--accent-blue)]/25 bg-[var(--accent-blue-soft)] px-2.5 py-1 text-right">
                        <div className="whitespace-nowrap text-xs font-bold tabular-nums text-[var(--accent-blue)]">
                          {score} 分
                        </div>
                      </div>
                    </div>

                    {(c.jccCode || onViewComp || onTrial) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {c.jccCode && (
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(c)}
                            className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
                            title="一键复制金铲铲阵容码"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>复制阵容码</span>
                          </button>
                        )}
                        {onViewComp && (
                          <button
                            type="button"
                            onClick={() => onViewComp(c)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
                            title="前往上分阵容查看完整站位与攻略"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>详情</span>
                          </button>
                        )}
                        {onTrial && (
                          <button
                            type="button"
                            onClick={() => onTrial(c)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
                          >
                            <span>带入工坊</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Unit Avatars */}
                  <div className="flex flex-wrap gap-2">
                    {c.units.map((u) => {
                      const info = heroes.get(u.name);
                      const isOwned = !reverse && kept.includes(u.name);
                      return (
                        <button
                          key={u.name}
                          type="button"
                          title={u.name}
                          onClick={() => onInspect(u.name)}
                          className="group flex flex-col items-center gap-0.5 w-10"
                        >
                          <div
                            className={`rounded-lg p-0.5 transition ${
                              isOwned
                                ? 'ring-2 ring-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                                : 'group-hover:bg-[var(--bg-subtle)]'
                            }`}
                          >
                            {info ? (
                              <UnitAvatar unit={info} size="sm" />
                            ) : (
                              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[10px] font-bold">
                                {u.name.slice(0, 2)}
                              </div>
                            )}
                          </div>
                          <span
                            className={`w-full truncate text-center text-[10px] ${
                              isOwned
                                ? 'font-semibold text-[var(--accent-blue)]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {u.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Matched Gear Chips */}
                  {matches.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {matches.map((m, i) => {
                        const eq = equipment.get(m.id);
                        return (
                          <button
                            key={`${m.id}-${m.name}-${i}`}
                            type="button"
                            onClick={() => onEquip(m.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
                          >
                            <EquipIcon size="xs" equip={eq || { id: m.id }} />
                            <span className="font-medium">{eq?.nickname || eq?.name || m.id}</span>
                            <span className="text-[var(--text-muted)]">· {m.name}</span>
                            <span className="rounded bg-[var(--bg-surface)] px-1 py-0.2 text-[10px] font-semibold text-[var(--accent-blue)]">
                              {m.reason}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Summary Pills */}
                  {!reverse && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      {kept.length > 0 && (
                        <span className="rounded-md bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-[var(--accent-emerald)] font-medium">
                          已留 {kept.join('、')}
                        </span>
                      )}
                      {synergies.length > 0 && (
                        <span className="rounded-md bg-[var(--accent-purple-soft)] px-2 py-0.5 text-[var(--accent-purple)] font-medium">
                          命中 {synergies.length} 个强化
                        </span>
                      )}
                      {locked.length > 0 ? (
                        <span className="rounded-md bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[var(--accent-amber)] font-medium">
                          待解锁 {locked.join('、')}
                        </span>
                      ) : (
                        <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5">
                          无需额外解锁
                        </span>
                      )}
                      {pop > level && (
                        <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 tabular-nums">
                          还差 {pop - level} 人口
                        </span>
                      )}
                    </div>
                  )}

                  {/* Expandable Board, Gear & Strategy Notes */}
                  <div className="border-t border-[var(--border-hairline)] pt-2.5">
                    <button
                      type="button"
                      onClick={() => toggleExpand(k)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {openDetail ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      <span>推荐站位、核心装备与运营要点</span>
                    </button>

                    {openDetail && (() => {
                      const board = reconcileCompBoard(c, unitsByName, equipment);
                      const fallbackEquips = new Map(
                        c.units
                          .filter((u) => u.equipIds && u.equipIds.length > 0)
                          .map((u) => [u.name, u.equipIds!]),
                      );
                      return (
                        <div className="mt-2.5 space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3">
                          {board.units.length > 0 && (
                            <HexBoardView
                              units={board.units}
                              unitsByName={unitsByName}
                              equipsById={equipment}
                              fallbackEquipsByUnit={fallbackEquips}
                              onInspectUnit={onInspect}
                              onInspectEquip={onEquip}
                            />
                          )}
                          <div className="flex flex-wrap gap-2">
                            {c.units
                              .filter((u) => u.equipIds?.length)
                              .map((u) => (
                                <div
                                  key={u.name}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px]"
                                >
                                  <span className="font-semibold text-[var(--text-primary)]">
                                    {u.name}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    {u.equipIds?.map((id, idx) => (
                                      <button
                                        key={`${id}-${idx}`}
                                        type="button"
                                        title={equipment.get(id)?.name || String(id)}
                                        onClick={() => onEquip(id)}
                                        className="inline-flex items-center gap-0.5 rounded bg-[var(--bg-subtle)] px-1 py-0.5 hover:bg-[var(--bg-hover)]"
                                      >
                                        <EquipIcon size="xs" equip={equipment.get(id) || { id }} />
                                        <span className="text-[10px] text-[var(--text-secondary)]">
                                          {equipment.get(id)?.nickname || equipment.get(id)?.name || id}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ))}
                          </div>
                          <p className="text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                            {c.strategy?.core || c.notes || c.playstyle || '暂无运营说明'}
                          </p>
                        </div>
                      );
                    })()}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
