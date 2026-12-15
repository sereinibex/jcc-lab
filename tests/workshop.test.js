import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  assignAutoPosForNewUnit,
  buildSandboxEntriesFromComp,
  buildWorkshopMetaFromComp,
  decodeWorkshopCode,
  encodeWorkshopCode,
  isOfficialCodeStale,
  workshopToMetaComp,
} from '../src/engine/workshopStorage';

const s19Data = JSON.parse(readFileSync('src/data/s19-data.json', 'utf8'));
const s19Meta = JSON.parse(readFileSync('public/data/s19-meta.json', 'utf8'));
const unitsByName = Object.fromEntries(s19Data.units.map((u) => [u.name, u]));
const equipsById = new Map((s19Data.equips || []).map((e) => [e.id, e]));

describe('workshopStorage share codes & comp conversion', () => {
  it('round-trips full workshop lineup through 【铲研所】 share code losslessly', () => {
    const sample = {
      name: '6护卫萨勒芬妮变阵',
      playstyle: '6级慢D',
      notes: '3-2 D干追萨勒芬妮与内瑟斯三星，护卫转给阿狸',
      jccCode: '【阵容码】#6护卫#MjIwTEST',
      level: 9,
      emblems: { 护卫: 1 },
      units: [
        { name: '内瑟斯', star: 3, pos: 3, equipIds: [581, 31012, 597], roleTag: 'mainTank' },
        { name: '萨勒芬妮', star: 3, pos: 21, equipIds: [561, 525, 31008], roleTag: 'mainCarry' },
        { name: '烈娜塔·戈拉斯克', star: 2, pos: 27, equipIds: [555, 567], roleTag: 'subCarry' },
      ],
    };

    const code = encodeWorkshopCode(sample, unitsByName);
    expect(code.startsWith('【铲研所】#6护卫萨勒芬妮变阵#')).toBe(true);

    const decoded = decodeWorkshopCode(`分享给你一套强阵：${code}\n快去试试！`, s19Data);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.value.name).toBe('6护卫萨勒芬妮变阵');
    expect(decoded.value.playstyle).toBe('6级慢D');
    expect(decoded.value.notes).toBe(sample.notes);
    expect(decoded.value.jccCode).toBe(sample.jccCode);
    expect(decoded.value.level).toBe(9);
    expect(decoded.value.emblems).toEqual({ 护卫: 1 });
    expect(decoded.value.units).toEqual(sample.units);
  });

  it('rejects malformed or corrupted 【铲研所】 codes cleanly', () => {
    expect(decodeWorkshopCode('', s19Data).ok).toBe(false);
    expect(decodeWorkshopCode('【阵容码】#测试#MjIw123', s19Data).ok).toBe(false);
    expect(decodeWorkshopCode('【铲研所】#坏码#NOT_VALID_JSON!!!', s19Data).ok).toBe(false);
  });

  it('imports official comp with positions/equips and flags official jccCode stale only when roster changes', () => {
    const serComp = s19Meta.comps.find((c) => c.name === '6护卫萨勒芬妮');
    expect(serComp).toBeTruthy();

    const entries = buildSandboxEntriesFromComp(serComp, unitsByName, equipsById);
    const meta = buildWorkshopMetaFromComp(serComp);

    expect(entries).toHaveLength(serComp.units.length);
    expect(entries.every((e) => e.pos != null && e.pos >= 0 && e.pos < 28)).toBe(true);
    expect(isOfficialCodeStale(meta, entries.map((e) => e.name))).toBe(false);

    // Modifying a unit should flag the inherited official code as stale
    const modifiedNames = [...entries.slice(0, -1).map((e) => e.name), '娑娜'];
    expect(isOfficialCodeStale(meta, modifiedNames)).toBe(true);
  });

  it('auto-places newly added unit on an unoccupied hex and converts workshop to MetaComp', () => {
    const existing = [
      { name: '内瑟斯', star: 2, pos: 3, roleTag: 'mainTank' },
      { name: '萨勒芬妮', star: 2, pos: 21, roleTag: 'mainCarry' },
    ];
    const newPos = assignAutoPosForNewUnit(existing, unitsByName['烈娜塔·戈拉斯克'], unitsByName, equipsById);
    expect(newPos).toBeGreaterThanOrEqual(0);
    expect(newPos).toBeLessThan(28);
    expect([3, 21]).not.toContain(newPos);

    const mc = workshopToMetaComp(
      {
        id: 'ws_1',
        name: '我的护卫阵',
        units: [...existing, { name: '烈娜塔·戈拉斯克', star: 3, pos: newPos }],
      },
      unitsByName
    );
    expect(mc.source).toBe('custom');
    expect(mc.strategy?.finalUnits).toHaveLength(3);
    expect(mc.unlockUnits).toContain('萨勒芬妮');
  });
});
