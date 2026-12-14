import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw, Search } from 'lucide-react';
import { recommendComps, situationKey, type Weights } from '../../engine/advisor';
import type { MetaComp, S19Data, S19MetaData } from '../../types/s19';
import { EquipIcon } from '../ui/EquipBadges';
import { matchesUnitSearch } from '../ui/Common';
import { tierBadgeStyle } from './CompsTypes';

interface Props {
  data: S19Data;
  meta: S19MetaData;
  owned: string[];
  unlocked: string[];
  onTrial?: (comp: MetaComp) => void;
  onInspect: (name: string) => void;
  onEquip: (id: number) => void;
  weights?: Weights;
  limit?: number;
}
const categories = { part: '散件', common: '成装', aoen: '神器', guangming: '光明', emblem: '纹章' };
const toggle = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);

export default function Advisor({
  data,
  meta,
  owned,
  unlocked,
  onTrial,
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
  const [category, setCategory] = useState('part');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [cost, setCost] = useState(0);
  const [aug, setAug] = useState('');
  const [order, setOrder] = useState('综合推荐');
  const [tier, setTier] = useState('全部');
  const equipment = useMemo(() => new Map(data.equips.map((e) => [e.id, e])), [data]);
  const heroes = useMemo(() => new Map(data.units.map((u) => [u.name, u])), [data]);
  const results = useMemo(
    () => recommendComps(data, meta, { gear, units, level, stage, augments, unlocked }, reverse, weights),
    [data, meta, gear, units, level, stage, augments, unlocked, reverse, weights],
  );
  const ranked = results.filter((r) => tier === '全部' || r.comp.tier === tier);
  if (order === '强度优先') ranked.sort((a, b) => a.comp.tierRank - b.comp.tierRank);
  if (order === '装备优先') ranked.sort((a, b) => b.gear - a.gear);
  const options = data.equips.filter((e) =>
    query
      ? [e.name, e.nickname, e.tftName, ...e.aliases].join(' ').toLowerCase().includes(query.toLowerCase())
      : e.category === category,
  );
  const close = (i: number) => setGear(gear.filter((_, j) => i !== j));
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
  };
  return (
    <div className="work-ui advisor">
      <div className="work-row">
        <h2>智能对局助手</h2>
        <button className="action" onClick={reset}>
          <RotateCcw size={14} />
          重置
        </button>
      </div>
      <div className="advisor-grid">
        <section className="work-panel grid gap-4">
          <div className="work-row">
            {['这把玩什么', '装备反查阵容'].map((x, i) => (
              <button
                key={x}
                className="action flex-1"
                aria-pressed={reverse === !!i}
                onClick={() => {
                  setReverse(!!i);
                  setTier('全部');
                }}
              >
                {x}
              </button>
            ))}
          </div>
          {!reverse && (
            <div className="work-row">
              <label className="flex-1">
                当前等级
                <select value={level} onChange={(e) => setLevel(+e.target.value)}>
                  {[3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                    <option value={n} key={n}>
                      {n} 级
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex-1">
                当前阶段
                <select value={stage} onChange={(e) => setStage(+e.target.value)}>
                  {[2, 3, 4, 5, 6, 7].map((n) => (
                    <option value={n} key={n}>
                      {n} 阶段
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <div>
            <b>已有装备 · {gear.length}/10</b> <small>可重复选择，点击已选移除</small>
            <div className="work-row mt-2">
              {gear.map((id, i) => (
                <button key={i} title={'移除' + equipment.get(id)?.name} onClick={() => close(i)}>
                  <EquipIcon equip={equipment.get(id)!} />
                </button>
              ))}
            </div>
            <div className="work-row my-2">
              {Object.entries(categories).map(([key, label]) => (
                <button
                  className="action"
                  aria-pressed={!query && category === key}
                  onClick={() => {
                    setCategory(key);
                    setQuery('');
                  }}
                  key={key}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="search"
              placeholder="搜索装备或别名"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="pick-grid">
              {options.map((e) => (
                <button
                  key={e.id}
                  title={e.name}
                  disabled={gear.length >= 10}
                  onClick={() => setGear([...gear, e.id])}
                >
                  <EquipIcon equip={e} />
                  <span>{e.nickname || e.name}</span>
                </button>
              ))}
            </div>
            {!options.length && <small>没有匹配的装备</small>}
          </div>
          {!reverse && (
            <>
              <div>
                <div className="work-row">
                  <b>已有弈子 · {units.length}</b>
                  <button className="action" onClick={() => setUnits(owned)}>
                    同步求解器
                  </button>
                </div>
                <div className="work-row my-2">
                  {units.map((n) => (
                    <button className="action" key={n} onClick={() => setUnits(toggle(units, n))}>
                      {n} ×
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  placeholder="搜索英雄、羁绊或拼音"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <div className="work-row mt-2">
                  {[0, 1, 2, 3, 4, 5, 7].map((n) => (
                    <button key={n} className="action" aria-pressed={cost === n} onClick={() => setCost(n)}>
                      {n ? n + '费' : '全部'}
                    </button>
                  ))}
                </div>
                <div className="pick-grid">
                  {data.units
                    .filter((u) => (!cost || u.cost === cost) && (!search || matchesUnitSearch(u, search)))
                    .map((u) => (
                      <button
                        key={u.name}
                        aria-pressed={units.includes(u.name)}
                        onClick={() => setUnits(toggle(units, u.name))}
                      >
                        <img src={u.icon} alt="" />
                        <span>{u.name}</span>
                      </button>
                    ))}
                </div>
              </div>
              <div>
                <b>强化符文 · {augments.length}/3</b>
                <div className="work-row my-2">
                  {augments.map((id) => (
                    <button className="action" key={id} onClick={() => setAugments(toggle(augments, id))}>
                      {data.augments.find((a) => a.id === id)?.name} ×
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  value={aug}
                  onChange={(e) => setAug(e.target.value)}
                  placeholder="输入符文名称"
                />
                {aug && (
                  <div className="work-row mt-2">
                    {data.augments
                      .filter((a) => [a.name, ...a.aliases].join(' ').includes(aug))
                      .slice(0, 15)
                      .map((a) => (
                        <button
                          key={a.id}
                          className="action"
                          disabled={augments.length >= 3}
                          onClick={() => {
                            setAugments(toggle(augments, a.id));
                            setAug('');
                          }}
                        >
                          {a.name}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
        <section className="work-panel">
          <div className="work-row">
            <h3 className="mr-auto">匹配结果 · {ranked.length}</h3>
            {['综合推荐', '强度优先', '装备优先'].map((x) => (
              <button key={x} className="action" aria-pressed={x === order} onClick={() => setOrder(x)}>
                {x}
              </button>
            ))}
          </div>
          <div className="work-row my-3">
            {['全部', 'S+', 'S', 'A', ...(!reverse ? ['B', 'C', 'D'] : [])].map((x) => (
              <button className="action" aria-pressed={tier === x} onClick={() => setTier(x)} key={x}>
                {x}
              </button>
            ))}
          </div>
          <small>
            {reverse
              ? '仅推荐 S+、S、A 阵容，优先考虑装备利用率。'
              : '按装备、已有弈子、强度、符文、解锁和转型成本排序。'}{' '}
            分数表示契合度，不能预测胜率。
          </small>
          {!ranked.length && (
            <div className="py-12 text-center">
              <Search className="mx-auto mb-3" size={25} />
              {reverse && !gear.length ? '先选择一件装备或散件' : '没有匹配的阵容，请调整条件'}
            </div>
          )}
          {ranked.slice(0, limit).map(({ comp: c, score, matches, owned: kept, locked, synergies, pop }) => (
            <article className="work-line" key={situationKey(c)}>
              <div className="work-row">
                <span className={'rounded-lg px-2 py-1 ' + tierBadgeStyle(c.tier)}>{c.tier}</span>
                <b>{c.name}</b>
                <small>{pop} 人口</small>
                <strong className="ml-auto text-[var(--accent-blue)]">{score} 分</strong>
                {onTrial && (
                  <button className="action" onClick={() => onTrial(c)}>
                    试算 <ArrowRight size={13} />
                  </button>
                )}
              </div>
              <div className="work-row my-3">
                {c.units.map((u) => (
                  <button key={u.name} title={u.name} onClick={() => onInspect(u.name)}>
                    <img
                      src={heroes.get(u.name)?.icon}
                      alt={u.name}
                      className={
                        'size-8 rounded-lg ' + (!reverse && kept.includes(u.name) ? 'ring-2 ring-blue-500' : '')
                      }
                    />
                  </button>
                ))}
              </div>
              <div className="work-row">
                {matches.map((m, i) => (
                  <button key={i} className="action" onClick={() => onEquip(m.id)}>
                    <EquipIcon size="xs" equip={equipment.get(m.id)!} />
                    {equipment.get(m.id)?.name} · {m.name} · {m.reason}
                  </button>
                ))}
              </div>
              {!reverse && (
                <small>
                  {kept.length ? '保留 ' + kept.join('、') + ' · ' : ''}
                  {synergies.length ? '命中 ' + synergies.length + ' 个强化 · ' : ''}
                  {locked.length ? '待解锁 ' + locked.join('、') : '无需额外解锁'}{' '}
                  {pop > level ? ' · 还差 ' + (pop - level) + ' 人口' : ''}
                </small>
              )}
              <details className="mt-2">
                <summary>核心装备与运营</summary>
                {c.units
                  .filter((u) => u.equipIds?.length)
                  .map((u) => (
                    <div key={u.name} className="work-row mt-2">
                      {u.name}{' '}
                      {u.equipIds?.map((id, i) => (
                        <button key={i} className="action" onClick={() => onEquip(id)}>
                          <EquipIcon size="xs" equip={equipment.get(id) || { id }} />
                          {equipment.get(id)?.name || id}
                        </button>
                      ))}
                    </div>
                  ))}
                <p className="mt-2">{c.strategy?.core || c.notes || c.playstyle || '暂无运营说明'}</p>
              </details>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
