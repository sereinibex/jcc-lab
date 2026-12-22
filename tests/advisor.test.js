import { it, expect } from 'vitest';
import { recommendComps } from '../src/engine/advisor';
import { reviewFeed } from '../scripts/meta-review.mjs';
import { visibleFeed } from '../src/engine/useCommunity';
import { selectRelease } from '../functions/api/curated/_release';

const data = {
  units: [],
  equips: [
    { id: 1, name: '剑', category: 'part' },
    { id: 2, name: '弓', category: 'part' },
    { id: 3, category: 'common', formula: [1, 2] },
    { id: 4, category: 'common', formula: [1, 1] },
  ],
};
const comps = ['S+', 'S', 'A', 'B', 'C', 'D'].map((tier, tierRank) => ({
  name: tier,
  tier,
  tierRank,
  unlockUnits: [],
  units: [{ name: tier, isCarry: true, pos: 1, equipIds: [3, 4] }],
}));
const run = (gear, reverse = true) =>
  recommendComps(data, { comps }, { gear, stage: 4, level: 7, units: [], unlocked: [], augments: [] }, reverse);
it('restricts reverse search to S+, S and A even with exact gear matches', () => {
  expect(run([3]).map((r) => r.comp.tier)).toEqual(['S+', 'S', 'A']);
  expect(run([])).toEqual([]);
  expect(run([3], false)).toHaveLength(6);
});
it('never spends a component twice and distinguishes spare parts', () => {
  expect(run([1, 2])[0].matches).toHaveLength(1);
  expect(run([1])[0].needs).toEqual([2]);
  expect(run([1, 1])[0].matches[0]).toMatchObject({ id: 4, reason: '可合' });
  expect(run([1, 1, 1, 2])[0].matches).toHaveLength(2);
  expect(run([3, 3])[0].gear).toBe(0.5);
});
it('does not double-count duplicate artifacts on the same unit', () => {
  const artData = {
    units: [],
    equips: [{ id: 99, name: '虚空护手', category: 'aoen' }],
  };
  const artMeta = {
    comps: [{ name: '测试阵', tier: 'S', tierRank: 1, unlockUnits: [], units: [{ name: '可酷伯', equipIds: [] }] }],
    unitEquips: { 可酷伯: { common: [], artifacts: [{ equipId: 99 }], radiants: [] } },
  };
  const res = recommendComps(
    artData,
    artMeta,
    { gear: [99, 99], stage: 4, level: 7, units: [], unlocked: [], augments: [] },
    true,
  );
  expect(res[0].matches).toHaveLength(1);
  expect(res[0].gear).toBeCloseTo(0.4);
});

it('hides all unapproved external feed comps when reviewNew whitelist mode is enabled', () => {
  const audit = reviewFeed(comps, comps, reviewFeed(comps.slice(1), comps));
  const config = { reviewNew: true },
    meta = { comps, meta: { audit } };
  expect(visibleFeed(meta, { config, review: [] })).toEqual([]);
  expect(visibleFeed(meta, { config, review: [{ ...audit[0], state: 'approved' }] })).toEqual([comps[0]]);
  expect(() => reviewFeed(comps, comps.slice(3))).toThrow(/30%/);
});
it('keeps legacy and incompatible devices on the last eligible release', async () => {
  const stable = { version: 'stable', updatedAt: '2026-01-01', percent: 100, platforms: ['all'] };
  const next = {
    ...stable,
    updatedAt: '2026-01-02',
    version: 'next',
    percent: 0,
    testDevice: 'test',
    minVersion: '1.7.0',
    platforms: ['ios'],
  };
  const list = [next, stable];
  expect(await selectRelease(list, 'legacy', '')).toMatchObject({ version: 'stable' });
  expect(await selectRelease(list, 'ios', 'test', '1.6.2')).toMatchObject({ version: 'stable' });
  expect(await selectRelease(list, 'ios', 'test', '1.10.0')).toMatchObject({ version: 'next' });
  expect(await selectRelease(list, 'ios', 'other', '1.7.0')).toMatchObject({ version: 'stable' });
});

import { tabs, mobileEntries } from '../src/components/tabs/navigation';
import { computeCompActiveTraits, getCompRewardTables } from '../src/engine/compAnalyzer';
import s19Data from '../src/data/s19-data.json';

it('matches comp-specific reward tables from active traits without false positives', () => {
  const unitsByName = Object.fromEntries(s19Data.units.map((u) => [u.name, u]));
  const traitsByName = Object.fromEntries(s19Data.traits.map((t) => [t.name, t]));
  const equipsById = new Map(s19Data.equips.map((e) => [e.id, e]));
  const sampleComp = {
    id: 'test-tango-seraphine',
    name: '测试双收菜',
    tier: 'S+',
    tierRank: 0,
    unlockUnits: [],
    units: [{ name: '崔斯特' }, { name: '萨勒芬妮' }, { name: '盖伦' }],
  };
  const activeTraits = computeCompActiveTraits(sampleComp, unitsByName, traitsByName, equipsById);
  const tables = getCompRewardTables(sampleComp, activeTraits, s19Data.rewardTables);
  expect(tables.map((t) => t.id).sort()).toEqual(['seraphine', 'tango']);

  const plainComp = {
    ...sampleComp,
    id: 'test-plain',
    units: [{ name: '盖伦' }, { name: '蕾欧娜' }],
  };
  const plainTraits = computeCompActiveTraits(plainComp, unitsByName, traitsByName, equipsById);
  expect(getCompRewardTables(plainComp, plainTraits, s19Data.rewardTables)).toEqual([]);
});

it('groups unlocks under the mobile library without losing a standalone enabled feature', () => {
  expect(mobileEntries(tabs).map((t) => t.id)).toEqual(['comps', 'smeech', 'advisor', 'wiki', 'sandbox']);
  for (const hidden of ['wiki', 'unlocks']) {
    const visible = tabs.filter((t) => t.id !== hidden);
    expect(mobileEntries(visible)).toEqual(visible);
  }
  expect(tabs).toHaveLength(6);
});
