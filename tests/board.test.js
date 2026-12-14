import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeJccTeamUrl, normalizeJccCode } from '../scripts/sync-jcc-meta.mjs';
import { reconcileCompBoard } from '../src/engine/boardPositioner';

const s19Data = JSON.parse(readFileSync('src/data/s19-data.json', 'utf8'));
const s19Meta = JSON.parse(readFileSync('public/data/s19-meta.json', 'utf8'));

const unitsByName = Object.fromEntries(s19Data.units.map((u) => [u.name, u]));
const equipsById = new Map((s19Data.equips || []).map((e) => [e.id, e]));

describe('sync-jcc-meta decoder & jccCode normalizer', () => {
  it('skips S19 placeable instrument tokens (zC/zD/zE) without dropping subsequent heroes', () => {
    const heroCodeMap = new Map();
    const chessIdMap = new Map();
    const unitByName = new Map();
    for (const u of s19Data.units) {
      if (u.jccCode && u.chessId) {
        heroCodeMap.set(u.jccCode, Number(u.chessId));
        chessIdMap.set(String(u.chessId), u.name);
      }
      unitByName.set(u.name, u);
    }
    const equipCodeMap = new Map();
    // Real teamUrl from strategyId 16402 (爵士乐凯尔) containing instrument token `OzC` right before 凯尔/梅尔/史密奇/巴德
    const url16402 =
      'https://jcc.datatft.com/team-builder/DVf3BwBtCCJUDKUCLjZMUyOzCVUK3BeBpBWWjU3BoBfBYXmWbcQ%7CpEEmshs19';
    const decoded = decodeJccTeamUrl(url16402, heroCodeMap, equipCodeMap, chessIdMap, unitByName);
    const names = decoded.map((u) => u.name);
    expect(decoded).toHaveLength(9);
    expect(names).toEqual(
      expect.arrayContaining(['约里克', '加里奥', '奥拉夫', '洛克', '斯维因', '凯尔', '梅尔', '史密奇', '巴德'])
    );
  });

  it('normalizes malformed jccCode missing opening bracket', () => {
    expect(normalizeJccCode('阵容码】##MjIwMDIzMzU0')).toBe('【阵容码】##MjIwMDIzMzU0');
    expect(normalizeJccCode(' 【阵容码】#测试#ABC ')).toBe('【阵容码】#测试#ABC');
    expect(normalizeJccCode('')).toBe('');
  });
});

describe('reconcileCompBoard smart positioning', () => {
  it('covers 100% of units on every comp in s19-meta.json with zero hex collisions', () => {
    for (const comp of s19Meta.comps) {
      const res = reconcileCompBoard(comp, unitsByName, equipsById);
      const uniqueNames = new Set(comp.units.map((u) => u.name));
      expect(res.units).toHaveLength(uniqueNames.size);
      const posSet = new Set(res.units.map((u) => u.pos));
      expect(posSet.size).toBe(res.units.length);
      for (const u of res.units) {
        expect(u.pos).toBeGreaterThanOrEqual(0);
        expect(u.pos).toBeLessThan(28);
      }
      if (comp.strategyId) {
        expect(res.mode).toBe('official');
      } else {
        expect(res.mode).toBe('auto');
      }
    }
  });

  it('preserves official positions, drops removed ghosts, and places newly added carries in an open backline corner', () => {
    const mockComp = {
      id: 'test_patched',
      name: '6护卫萨勒芬妮',
      source: 'jcc',
      tier: 'A',
      tierRank: 2,
      avgRank: 4.2,
      top4Rate: 0.55,
      top1Rate: 0.15,
      playRate: 0.01,
      playstyle: '6级追三星',
      difficulty: '简单',
      hasSmeech: false,
      unlockUnits: ['萨勒芬妮'],
      units: [
        { name: '内瑟斯', isCarry: true, isThreeStar: true },
        { name: '莉莉娅', isThreeStar: true },
        { name: '烈娜塔·戈拉斯克', isCarry: true, isThreeStar: true },
        { name: '萨勒芬妮', isCarry: true, isThreeStar: true, equipIds: [561, 525, 31008] },
      ],
      strategy: {
        finalUnits: [
          { name: '内瑟斯', pos: 3 },
          { name: '莉莉娅', pos: 9 },
          { name: '烈娜塔·戈拉斯克', pos: 21 },
          { name: '已被替换的老棋子', pos: 10 },
        ],
      },
    };

    const res = reconcileCompBoard(mockComp, unitsByName, equipsById);
    expect(res.mode).toBe('patched');
    expect(res.autoFilledNames).toEqual(['萨勒芬妮']);
    expect(res.units.map((u) => u.name)).not.toContain('已被替换的老棋子');
    expect(res.units.find((u) => u.name === '内瑟斯')?.pos).toBe(3);
    expect(res.units.find((u) => u.name === '烈娜塔·戈拉斯克')?.pos).toBe(21);
    // Corner 21 is occupied by 烈娜塔, so 萨勒芬妮 should smartly take opposite corner 27
    expect(res.units.find((u) => u.name === '萨勒芬妮')?.pos).toBe(27);
  });

  it('places tanks in front rows and ranged carries in backline corners when generating a full board', () => {
    const nonStrat = s19Meta.comps.find((c) => !c.strategyId);
    expect(nonStrat).toBeTruthy();
    const res = reconcileCompBoard(nonStrat, unitsByName, equipsById);
    expect(res.mode).toBe('auto');
    for (const u of res.units) {
      const info = unitsByName[u.name];
      if (!info) continue;
      if ((info.stats?.range || 1) >= 4 && u.isCarry) {
        // Ranged carry must be on row 3 (indices 21..27)
        expect(u.pos).toBeGreaterThanOrEqual(21);
      }
      if (info.role?.includes('坦克')) {
        // Tanks belong in front half (rows 0..1, indices 0..13)
        expect(u.pos).toBeLessThan(14);
      }
    }
  });
});
