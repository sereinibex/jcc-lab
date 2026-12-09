import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import s19DataRaw from '../../data/s19-data.json';
import s19MetaRaw from '../../data/s19-meta.json';
import jccNoticesRaw from '../../data/jcc-notices.json';
import type { JccNoticesData, S19Data, S19MetaData } from '../../types/s19';
import {
  activeList,
  assignEmblems,
  buildSolverModel,
  buildStrengthContext,
  countTraits,
  decodeTeamCode,
  deriveEnsemble,
  encodeTeamCode,
  recommend,
  solveAdd,
  solvePivot,
} from '../smeechSolver';
import {
  classifyCompGear,
  computeCompActiveTraits,
  computeUnitsActiveTraits,
  hasOfficialStrategy,
} from '../compAnalyzer';
import { evaluateBoardUnlocks, getUnlockMetaList } from '../unlockEvaluator';
import { formatRewardDisplay } from '../../components/ui/RewardTableView';
import { calculateRollOdds } from '../rollOdds';

const data = s19DataRaw as S19Data;
const metaData = s19MetaRaw as S19MetaData;
const noticesData = jccNoticesRaw as JccNoticesData;
const model = buildSolverModel(data);
const strengthContext = buildStrengthContext(metaData);

describe('S19 Data & Solver Model', () => {
  it('loads 94 units, 32 unlockables, 48 traits, 40 ensemble lineups, 22 emblems', () => {
    expect(data.units.length).toBe(94);
    expect(data.units.filter((u) => u.needUnlock).length).toBe(32);
    expect(data.traits.length).toBe(48);
    expect(data.ensemble.lineups.length).toBe(40);
    expect(data.emblems.length).toBe(22);
    expect(model.self?.name).toBe('史密奇');
    expect(model.byName['史密奇']).toBeUndefined();
  });

  it('excludes unique traits and 神秘乐器 while keeping non-unique min=1 traits (心之钢, R&B)', () => {
    expect(model.traits['8比特音乐']).toBeUndefined();
    expect(model.traits['神秘乐器']).toBeUndefined();
    expect(model.traits['心之钢']?.min).toBe(1);
    expect(model.traits['R&B']?.min).toBe(1);
  });
});

describe('Smeech Solver (Add & Pivot)', () => {
  it('solves 9 non-unique traits from an empty board within 9 slots', () => {
    const out = recommend(model, { maxSlots: 9, timeBudgetMs: 4000 });
    expect(out.picks.length).toBeGreaterThan(0);
    const top = out.picks[0];
    expect(top.active.length).toBeGreaterThanOrEqual(9);
    expect(top.slots).toBeLessThanOrEqual(9);
  });

  it('solves 9 traits with partial owned units', () => {
    const out = recommend(model, {
      owned: [{ name: '伊莉丝' }, { name: '俄洛伊' }],
      maxSlots: 9,
      timeBudgetMs: 4000,
    });
    expect(out.picks.length).toBeGreaterThan(0);
    const top = out.picks[0];
    expect(top.board.some((u) => u.name === '伊莉丝')).toBe(true);
    expect(top.board.some((u) => u.name === '俄洛伊')).toBe(true);
    expect(top.active.length).toBeGreaterThanOrEqual(9);
  });

  it('counts K/DA by star level sum', () => {
    const ahri = model.byName['阿狸'];
    const seraphine = model.byName['卡莎'];
    expect(ahri).toBeDefined();
    expect(seraphine).toBeDefined();
    // 2★ + 1★ K/DA = 3★ activates K/DA (min 3)
    const counts = countTraits(model, [
      { unit: ahri, star: 2 },
      { unit: seraphine, star: 1 },
    ]);
    const kdaIdx = model.traitIndex['K/DA'];
    expect(counts[kdaIdx]).toBe(3);
    expect(activeList(model, counts)).toContain(kdaIdx);

    // K/DA emblem on a 2★ non-K/DA unit + 1★ K/DA unit = 3★ activates K/DA
    const elise = model.byName['伊莉丝'];
    const holders = assignEmblems(
      [
        { unit: elise, star: 2 },
        { unit: seraphine, star: 1 },
      ],
      ['K/DA']
    );
    expect(holders).toEqual([{ emblem: 'K/DA', holder: '伊莉丝' }]);
    const emblemCounts = countTraits(
      model,
      [
        { unit: elise, star: 2 },
        { unit: seraphine, star: 1 },
      ],
      ['K/DA'],
      holders || undefined
    );
    expect(emblemCounts[kdaIdx]).toBe(3);
    expect(activeList(model, emblemCounts)).toContain(kdaIdx);
  });

  it('activates 合奏 when ensemble lineup + 娑娜 reach 3 units', () => {
    const lu = data.ensemble.lineups[0];
    const derived = deriveEnsemble(model, lu.units);
    expect(derived.ensembleDerived).toBe(true);
    expect(derived.traits['合奏']?.min).toBe(3);

    const sampleBoard = lu.units.slice(0, 2).map((name) => ({
      unit: derived.byName[name],
      star: 1,
    }));
    sampleBoard.push({ unit: derived.byName['娑娜'], star: 1 });
    const counts = countTraits(derived, sampleBoard);
    const ensIdx = derived.traitIndex['合奏'];
    expect(counts[ensIdx]).toBe(3);
    expect(activeList(derived, counts)).toContain(ensIdx);
  });

  it('validates emblem holder rules (no duplicate trait, max 3 items per unit)', () => {
    const elise = model.byName['伊莉丝']; // 离子火花, 主唱
    const zoe = model.byName['佐伊']; // 海之歌, 法师
    // Give 离子火花 emblem: Elise already has 离子火花, so Zoe must hold it
    const assigned = assignEmblems(
      [
        { unit: elise, star: 1 },
        { unit: zoe, star: 1 },
      ],
      ['离子火花']
    );
    expect(assigned).toEqual([{ emblem: '离子火花', holder: '佐伊' }]);

    // 7 emblems on 2 units exceeds 2*3=6 capacity -> impossible
    const impossible = assignEmblems(
      [
        { unit: elise, star: 1 },
        { unit: zoe, star: 1 },
      ],
      ['K/DA', '五杀乐队', '古典乐', '摇滚恶魔', '爵士乐', '护卫', '舞者']
    );
    expect(impossible).toBeNull();
  });

  it('accounts for 纳什男爵 taking 2 board slots', () => {
    const baron = model.byName['纳什男爵'];
    expect(baron.slots).toBe(2);
    const out = solveAdd(model, {
      owned: [{ name: '纳什男爵', core: true }],
      unlocked: ['纳什男爵'],
      maxSlots: 9,
      limit: 5,
      timeBudgetMs: 4000,
    });
    for (const r of out.results) {
      expect(r.slots).toBeLessThanOrEqual(9);
      const baronInBoard = r.board.find((b) => b.name === '纳什男爵');
      expect(baronInBoard?.slots).toBe(2);
    }
  });

  it('solvePivot preserves locked units and finds valid swaps', () => {
    // Give an inefficient single-trait heavy comp of 9 units and lock 1 unit
    const comp = [
      { name: '奥拉夫' },
      { name: '纳尔' },
      { name: '铁男' in model.byName ? '铁男' : '卡莎' },
      { name: '卡尔萨斯' },
      { name: '约里克' },
      { name: '凯隐' },
      { name: '佛耶戈' },
      { name: '波比' },
      { name: '妮蔻' },
    ].filter((c) => Boolean(model.byName[c.name]));

    const pivot = solvePivot(model, {
      comp,
      locked: ['奥拉夫'],
      maxSlots: 9,
      maxDepth: 3,
      timeBudgetMs: 4000,
    });
    expect(pivot.alreadyOk).toBe(false);
    expect(pivot.picks.length).toBeGreaterThan(0);
    for (const p of pivot.picks) {
      expect(p.drop).not.toContain('奥拉夫');
      expect(p.board.some((b) => b.name === '奥拉夫')).toBe(true);
      expect(p.active.length).toBeGreaterThanOrEqual(9);
      expect(p.slots).toBeLessThanOrEqual(9);
    }
  });

  it('supports strength-priority recommendation and pivot with JCC meta data', () => {
    expect(metaData.comps.length).toBeGreaterThanOrEqual(15);
    for (const c of metaData.comps) {
      for (const u of c.units) {
        expect(data.units.some((x) => x.name === u.name)).toBe(true);
      }
    }

    const strengthOut = recommend(model, {
      maxSlots: 9,
      sortBy: 'strength',
      strengthContext,
      timeBudgetMs: 4000,
    });
    expect(strengthOut.picks.length).toBeGreaterThan(0);
    expect(strengthOut.picks[0].label).toBe('强度最高');
    expect(strengthOut.picks[0].strengthScore).toBeGreaterThanOrEqual(70);
    expect(['S+', 'S', 'A', 'B']).toContain(strengthOut.picks[0].strengthGrade);

    const effortOut = recommend(model, {
      maxSlots: 9,
      sortBy: 'effort',
      strengthContext,
      timeBudgetMs: 4000,
    });
    expect(effortOut.picks[0].label).toBe('推荐');

    const comp = [
      { name: '奥拉夫' },
      { name: '纳尔' },
      { name: '卡尔萨斯' },
      { name: '约里克' },
      { name: '凯隐' },
      { name: '佛耶戈' },
      { name: '波比' },
      { name: '妮蔻' },
      { name: '卡莎' },
    ];
    const pivotStrength = solvePivot(model, {
      comp,
      locked: ['奥拉夫'],
      sortBy: 'strength',
      strengthContext,
      maxSlots: 9,
      maxDepth: 3,
      timeBudgetMs: 4000,
    });
    expect(pivotStrength.picks.length).toBeGreaterThan(0);
    expect(pivotStrength.picks[0].label).toBe('最强改阵');
    expect(pivotStrength.picks[0].strengthScore).toBeGreaterThanOrEqual(60);
  });

  it('round-trips TFTSet19 team planner codes with and without 史密奇', () => {
    const units = [model.byName['伊莉丝'], model.byName['安妮'], model.byName['佐伊']];
    const code = encodeTeamCode(units, true, model.self?.tftCode);
    expect(code).toMatch(/^02[0-9a-f]{30}TFTSet19$/i);

    const decoded = decodeTeamCode(code, model);
    expect(decoded.map((u) => u.name)).toEqual(['伊莉丝', '安妮', '佐伊', '史密奇']);
  });
});

describe('Unlock Evaluator', () => {
  it('returns all 32 unlockable heroes with tips', () => {
    const list = getUnlockMetaList(data);
    expect(list.length).toBe(32);
    expect(list.every((item) => item.tip.length > 0)).toBe(true);
  });

  it('evaluates live board unlock progress accurately', () => {
    const unitByName = Object.fromEntries(data.units.map((u) => [u.name, u]));
    const board = [
      { unit: unitByName['阿狸'], star: 2 },
      { unit: unitByName['伊莉丝'], star: 1 },
      { unit: unitByName['卡莎'], star: 1 },
      { unit: unitByName['萨勒芬妮'], star: 1 },
      { unit: unitByName['妮蔻'], star: 2 },
    ];
    const progress = evaluateBoardUnlocks(board, 9, 9);
    const smeech = progress.find((p) => p.unitName === '史密奇');
    const evelynn = progress.find((p) => p.unitName === '伊芙琳');
    expect(smeech?.met).toBe(true);
    expect(evelynn?.met).toBe(true);
  });
});

describe('Comp Analyzer (K/DA, Full Gear, Transitions)', () => {
  it('activates K/DA by star count and classifies 主C / 主坦 / 副C without truncating', () => {
    const unitsByName = Object.fromEntries(data.units.map((u) => [u.name, u]));
    const traitsByName = Object.fromEntries(data.traits.map((t) => [t.name, t]));
    const equipsById = new Map(data.equips.map((e) => [e.id, e]));

    const kdaComp = metaData.comps.find(
      (c) =>
        c.units.filter((u) => unitsByName[u.name]?.traits.includes('K/DA')).length >= 2 &&
        c.units.some((u) => (u.equipIds?.length || 0) >= 2)
    )!;
    expect(kdaComp).toBeDefined();
    const activeTraits = computeCompActiveTraits(kdaComp, unitsByName, traitsByName);
    const kda = activeTraits.find((t) => t.trait.name === 'K/DA');
    expect(kda).toBeDefined();
    expect(kda!.count).toBeGreaterThanOrEqual(4);
    expect(kda?.displayCount).toBe(`${kda!.count}★`);

    const geared = classifyCompGear(kdaComp, unitsByName, equipsById);
    expect(geared.some((g) => g.roleTag === '主C')).toBe(true);
    expect(geared.some((g) => g.roleTag === '主坦' || g.roleTag === '主坦推荐')).toBe(true);

    const kdaEarly = computeUnitsActiveTraits(
      [
        { name: '蕾欧娜', star: 2 },
        { name: '阿狸', star: 2 },
      ],
      unitsByName,
      traitsByName
    ).find((t) => t.trait.name === 'K/DA');
    expect(kdaEarly?.displayCount).toBe('4★');

    expect(hasOfficialStrategy(kdaComp)).toBe(
      Boolean(
        kdaComp.strategy &&
          (kdaComp.strategy.finalUnits?.length ||
            kdaComp.strategy.earlyUnits?.length ||
            kdaComp.strategy.open ||
            kdaComp.strategy.core ||
            kdaComp.strategy.earlyDesc ||
            kdaComp.strategy.midDesc ||
            kdaComp.strategy.finalDesc)
      )
    );
    expect(
      hasOfficialStrategy({
        ...kdaComp,
        strategy: { finalUnits: [{ name: '娑娜', pos: 24 }] },
      })
    ).toBe(true);
    expect(
      hasOfficialStrategy({
        ...kdaComp,
        strategy: { earlyDesc: '2-1 升4级，前期护卫过渡' },
      })
    ).toBe(true);

    for (const c of metaData.comps) {
      for (const u of c.strategy?.finalUnits || []) {
        if (u.pos != null) {
          expect(u.pos).toBeGreaterThanOrEqual(0);
          expect(u.pos).toBeLessThan(28);
        }
      }
      for (const u of c.strategy?.earlyUnits || []) {
        if (u.pos != null) {
          expect(u.pos).toBeGreaterThanOrEqual(0);
          expect(u.pos).toBeLessThan(28);
        }
      }
    }
  });

  it('includes all 21 official JCC S19 trait/augment reward tables', () => {
    const tables = data.rewardTables || [];
    expect(tables.length).toBe(21);
    const byTrait = new Map(tables.filter((t) => t.traitName).map((t) => [t.traitName!, t]));
    expect(byTrait.get('高能流行')?.tiers.length).toBeGreaterThanOrEqual(15);
    expect(byTrait.get('真实伤害')?.tiers.length).toBeGreaterThanOrEqual(10);
    expect(byTrait.get('独立音乐人')?.tiers.length).toBeGreaterThanOrEqual(5);
    expect(byTrait.get('8比特音乐')?.tiers.length).toBeGreaterThanOrEqual(7);
    expect(byTrait.get('探戈')?.tiers.length).toBeGreaterThanOrEqual(10);
  });

  it('preserves reward star, quantity, dice desc, and normalized tier labels across S19 tables', () => {
    const tables = data.rewardTables || [];
    const byId = new Map(tables.map((t) => [t.id, t]));

    const trueDamage = byId.get('truedamage')!;
    expect(trueDamage.tiers.some((t) => t.label === '30 层')).toBe(true);
    const tier30 = trueDamage.tiers.find((t) => t.label === '30 层')!;
    expect(tier30.options.some((o) => o.rewards.some((r) => r.title === '2费卡'))).toBe(true);
    const tier600 = trueDamage.tiers.find((t) => t.label === '600 层')!;
    expect(
      tier600.options.some((o) => o.rewards.some((r) => r.title === '5费卡' && r.star === 2))
    ).toBe(true);
    const tier800 = trueDamage.tiers.find((t) => t.label === '800 层')!;
    expect(
      tier800.options.some((o) => o.rewards.some((r) => r.title === '5费卡' && r.star === 2))
    ).toBe(true);
    const tier1000 = trueDamage.tiers.find((t) => t.label === '1000 层')!;
    expect(
      tier1000.options.some((o) => o.rewards.some((r) => r.title === '5费卡' && r.star === 3))
    ).toBe(true);

    const tango = byId.get('tango')!;
    const allTangoRewards = tango.tiers.flatMap((t) => t.options.flatMap((o) => o.rewards));
    expect(allTangoRewards.some((r) => r.heroName === '崔斯特' && r.count === 2)).toBe(true);
    expect(allTangoRewards.some((r) => r.heroName === '崔斯特' && r.count === 27)).toBe(true);
    expect(tango.tiers.some((t) => t.label.includes('Nothin’ But'))).toBe(false);

    const lightRoll = byId.get('slightlymagicroll')!;
    expect(lightRoll.tiers[0].options.every((o) => Boolean(o.desc))).toBe(true);
    const lightRewards = lightRoll.tiers.flatMap((t) => t.options.flatMap((o) => o.rewards));
    expect(lightRewards.some((r) => r.title === '+160')).toBe(false);
    expect(lightRewards.some((r) => r.title === '弈子们获得160生命值')).toBe(true);

    const magicRoll = byId.get('magicroll')!;
    expect(magicRoll.tiers[0].options.every((o) => Boolean(o.desc))).toBe(true);

    const booster = byId.get('boosterpack')!;
    expect(booster.tiers.map((t) => t.label)).toEqual([
      '白银扩展包',
      '黄金扩展包',
      '棱彩扩展包',
    ]);

    const callToChaos = byId.get('calltochaos')!;
    const radiantChest = callToChaos.tiers
      .flatMap((t) => t.options.flatMap((o) => o.rewards))
      .find((r) => r.equipId === 32312);
    expect(radiantChest).toBeDefined();
    expect(radiantChest?.count).toBe(1);
  });

  it('formats card/hero star & quantity and non-card rewards unambiguously', () => {
    expect(formatRewardDisplay({ title: '2费卡' })).toEqual({
      star: 1,
      label: '2费卡',
      qtyText: '×1张',
    });
    expect(formatRewardDisplay({ title: '5费卡', star: 2 })).toEqual({
      star: 2,
      label: '5费卡',
      qtyText: '×1张',
    });
    expect(formatRewardDisplay({ title: '5费卡', star: 3 })).toEqual({
      star: 3,
      label: '5费卡',
      qtyText: '×1张',
    });
    expect(formatRewardDisplay({ title: '1费卡', star: 2, count: '4' })).toEqual({
      star: 2,
      label: '1费卡',
      qtyText: '×4张',
    });
    expect(formatRewardDisplay({ title: '崔斯特', heroName: '崔斯特', count: 27 }, '崔斯特')).toEqual({
      star: 1,
      label: '崔斯特',
      qtyText: '×27张',
    });
    expect(formatRewardDisplay({ title: '50金币', count: '50' })).toEqual({
      label: '50金币',
    });
    expect(formatRewardDisplay({ title: '6次商店刷新', count: '6' })).toEqual({
      label: '6次商店刷新',
    });
    expect(formatRewardDisplay({ title: '散件' })).toEqual({
      label: '散件',
      qtyText: '×1',
    });
  });

  it('stores official JCC update and hotfix notices without residual HTML entities', () => {
    expect(noticesData.meta.source).toBe('jcc.qq.com');
    expect(noticesData.notices.length).toBeGreaterThanOrEqual(10);
    const raw = JSON.stringify(noticesData);
    expect(raw.match(/&[a-zA-Z0-9#]+;/)).toBeNull();
    for (const n of noticesData.notices) {
      expect(n.id.length).toBeGreaterThan(0);
      expect(n.shortTitle.length).toBeGreaterThan(0);
      expect(n.sections.length).toBeGreaterThan(0);
      expect(n.url.startsWith('https://jcc.qq.com/#/news/')).toBe(true);
    }
    expect(noticesData.notices.some((n) => n.date === '2026-12-08' && n.kind === 'hotfix')).toBe(
      true
    );
  });

  it('includes decoded S19 augment tier ratings in s19-meta.json', () => {
    const tierEntries = Object.values(metaData.augmentTiers || {});
    expect(tierEntries.length).toBeGreaterThanOrEqual(300);
    for (const entry of tierEntries) {
      expect(['S', 'A', 'B', 'C', 'D']).toContain(entry.tier);
    }
  });

  it('calculates exact S19 D-roll probabilities and pool depletion accurately', () => {
    // 5-cost at Lv.5 has 0% odds
    const impossibleLevel = calculateRollOdds(
      { level: 5, cost: 5, owned: 0, contested: 0, otherSameCostTaken: 0, gold: 50 },
      data
    );
    expect(impossibleLevel.shopCostProb).toBe(0);
    expect(impossibleLevel.probReachTarget).toBe(0);
    expect(impossibleLevel.expectedGoldForTarget).toBeNull();

    // Contested 4-cost leaving fewer than needed for 2★ (owned=1 -> need 2, pool=10, contested=8 -> 1 left)
    const insufficientPool = calculateRollOdds(
      { level: 8, cost: 4, owned: 1, contested: 8, otherSameCostTaken: 0, gold: 100 },
      data
    );
    expect(insufficientPool.remainingInPool).toBe(1);
    expect(insufficientPool.probReachTarget).toBe(0);
    expect(insufficientPool.probAtLeastOne).toBeGreaterThan(0.4);
    expect(insufficientPool.probAtLeastOne).toBeLessThan(0.6);
    expect(insufficientPool.expectedGoldForTarget).toBeNull();

    // Standard Lv.8 4-cost 2★ check: monotonic with gold
    const res30 = calculateRollOdds(
      { level: 8, cost: 4, owned: 1, contested: 0, otherSameCostTaken: 10, gold: 30 },
      data
    );
    const res50 = calculateRollOdds(
      { level: 8, cost: 4, owned: 1, contested: 0, otherSameCostTaken: 10, gold: 50 },
      data
    );
    expect(res30.shopCostProb).toBeCloseTo(0.3, 5);
    expect(res50.probReachTarget).toBeGreaterThan(res30.probReachTarget);
    expect(res30.expectedGoldForTarget!).toBeGreaterThan(0);
  });

  it('extracts stored and deflated OTA ZIP archives safely and blocks Zip-Slip traversal', () => {
    const req = createRequire(import.meta.url);
    const { extractZipBuffer } = req('../../../desktop/otaZip.cjs') as {
      extractZipBuffer: (buf: Buffer, destDir: string) => number;
    };

    const makeZip = (files: { name: string; content: Buffer; deflate?: boolean }[]) => {
      const locals: Buffer[] = [];
      const centrals: Buffer[] = [];
      let offset = 0;
      for (const f of files) {
        const nameBuf = Buffer.from(f.name, 'utf-8');
        const method = f.deflate ? 8 : 0;
        const payload = f.deflate ? zlib.deflateRawSync(f.content) : f.content;
        const lh = Buffer.alloc(30);
        lh.writeUInt32LE(0x04034b50, 0);
        lh.writeUInt16LE(20, 4);
        lh.writeUInt16LE(0x0800, 6);
        lh.writeUInt16LE(method, 8);
        lh.writeUInt32LE(payload.length >>> 0, 18);
        lh.writeUInt32LE(f.content.length >>> 0, 22);
        lh.writeUInt16LE(nameBuf.length, 26);
        locals.push(lh, nameBuf, payload);

        const ch = Buffer.alloc(46);
        ch.writeUInt32LE(0x02014b50, 0);
        ch.writeUInt16LE(20, 4);
        ch.writeUInt16LE(20, 6);
        ch.writeUInt16LE(0x0800, 8);
        ch.writeUInt16LE(method, 10);
        ch.writeUInt32LE(payload.length >>> 0, 20);
        ch.writeUInt32LE(f.content.length >>> 0, 24);
        ch.writeUInt16LE(nameBuf.length, 28);
        ch.writeUInt32LE(offset >>> 0, 42);
        centrals.push(ch, nameBuf);
        offset += lh.length + nameBuf.length + payload.length;
      }
      const cd = Buffer.concat(centrals);
      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(0x06054b50, 0);
      eocd.writeUInt16LE(files.length, 8);
      eocd.writeUInt16LE(files.length, 10);
      eocd.writeUInt32LE(cd.length >>> 0, 12);
      eocd.writeUInt32LE(offset >>> 0, 16);
      return Buffer.concat([...locals, cd, eocd]);
    };

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jcc-ota-test-'));
    try {
      const okZip = makeZip([
        { name: 'index.html', content: Buffer.from('<h1>ok</h1>'), deflate: true },
        { name: 'ota-version.json', content: Buffer.from('{"version":"1.6.0-test"}'), deflate: false },
      ]);
      const count = extractZipBuffer(okZip, tmpDir);
      expect(count).toBe(2);
      expect(fs.readFileSync(path.join(tmpDir, 'index.html'), 'utf-8')).toBe('<h1>ok</h1>');
      expect(fs.readFileSync(path.join(tmpDir, 'ota-version.json'), 'utf-8')).toContain('1.6.0-test');

      const slipZip = makeZip([{ name: '../evil.txt', content: Buffer.from('bad'), deflate: false }]);
      expect(() => extractZipBuffer(slipZip, tmpDir)).toThrow(/unsafe ZIP path/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('fuses multi-source comps (dataj + datatft + jinchanchan) without duplicate overlap or hero-augment collisions', async () => {
    const fusionModulePath = '../../../scripts/comp-fusion.mjs';
    const fusion = (await import(/* @vite-ignore */ fusionModulePath)) as {
      getHeroAugmentKey: (name: string) => string | null;
      fuseMultiSourceComps: (input: {
        datatftComps: unknown[];
        datajComps: unknown[];
        jinchanchanComps: unknown[];
        s19Data: S19Data;
      }) => Array<{
        name: string;
        tier: string;
        jccCode?: string;
        sources?: string[];
        author?: string;
        sampleCount?: number;
        strategy?: { recommendedAugments?: string[] };
      }>;
    };

    // 1. Live s19-meta.json has multi-source fused entries, zero duplicate hero-augment comps, and valid augment IDs
    const augIds = new Set(data.augments.map((a) => a.id));
    const seenHeroAugs = new Set<string>();
    let fusedMultiCount = 0;
    let recAugCompCount = 0;
    for (const c of metaData.comps) {
      if ((c.sources?.length || 0) >= 2) fusedMultiCount++;
      const augKey = fusion.getHeroAugmentKey(c.name);
      if (augKey) {
        expect(seenHeroAugs.has(augKey)).toBe(false);
        seenHeroAugs.add(augKey);
      }
      if (c.strategy?.recommendedAugments?.length) {
        recAugCompCount++;
        for (const id of c.strategy.recommendedAugments) {
          expect(augIds.has(id)).toBe(true);
        }
      }
    }
    expect(fusedMultiCount).toBeGreaterThanOrEqual(20);
    expect(recAugCompCount).toBeGreaterThanOrEqual(25);

    // 2. Unit test: same board with different names fuses into 1 comp preserving dataj stats + datatft jccCode + jinchanchan author
    // while a hero-augment comp sharing the same units stays strictly separate
    const baseUnits = ['凯尔', '约里克', '加里奥', '斯维因', '梅尔', '奥拉夫', '巴德', '洛克'].map(
      (name) => ({ name })
    );
    const fused = fusion.fuseMultiSourceComps({
      datatftComps: [
        {
          name: '爵士乐凯尔',
          tier: 'S',
          avgRank: 4.28,
          top4Rate: 0.55,
          jccCode: '【阵容码】#爵士乐凯尔#TESTCODE',
          units: baseUnits,
        },
      ],
      datajComps: [
        {
          name: '爵士天使',
          tier: 'B',
          avgRank: 4.46,
          top4Rate: 0.51,
          sampleCount: 3604,
          units: baseUnits,
        },
      ],
      jinchanchanComps: [
        {
          name: '爵士拼多多-天使凯尔',
          tier: 'S',
          author: '兔铲铲之战',
          units: baseUnits,
          strategy: { recommendedAugments: [data.augments[0].id] },
        },
        {
          name: '狂斧渐强音-奥拉夫专属',
          tier: 'A',
          author: '公众号北派解说',
          units: baseUnits,
        },
      ],
      s19Data: data,
    });
    expect(fused.length).toBe(2);
    const kayle = fused.find((c) => c.name === '爵士天使')!;
    expect(kayle).toBeDefined();
    expect(kayle.tier).toBe('B');
    expect(kayle.sampleCount).toBe(3604);
    expect(kayle.jccCode).toBe('【阵容码】#爵士乐凯尔#TESTCODE');
    expect(kayle.author).toBe('兔铲铲之战');
    expect(kayle.sources).toEqual(['dataj', 'datatft', 'jinchanchan']);
    expect(fused.some((c) => c.name.includes('狂斧渐强音'))).toBe(true);
  });
});
