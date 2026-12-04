import type { S19Data, S19Unit } from '../types/s19';

export type UnlockCategory =
  | 'board'
  | 'equip'
  | 'xayah'
  | 'trait_progress'
  | 'special'
  | 'cost7';

export const UNLOCK_CATEGORY_LABELS: Record<UnlockCategory, string> = {
  board: '人数/星级',
  equip: '装备触发',
  xayah: '霞联动',
  trait_progress: '羁绊累计',
  special: '经济/特殊',
  cost7: '7费终极',
};

export interface UnlockHelperInfo {
  unit: S19Unit;
  category: UnlockCategory;
  minLevel?: number;
  tip: string;
  candidateTraits: string[];
  candidateNames: string[];
  boardCheckable: boolean;
}

export interface BoardUnlockProgress {
  unitName: string;
  cost: number;
  icon: string;
  unlockDesc: string;
  met: boolean;
  progressText: string;
  current: number;
  target: number;
}

const SPECIFIC_META: Record<
  string,
  {
    category: UnlockCategory;
    minLevel?: number;
    tip: string;
    candidateTraits?: string[];
    candidateNames?: string[];
    boardCheckable?: boolean;
  }
> = {
  可酷伯: {
    category: 'equip',
    tip: '2★ 吉格斯携带任意 1 件成装即可触发解锁。',
    candidateNames: ['吉格斯'],
  },
  崔丝塔娜: {
    category: 'trait_progress',
    tip: '保持【高能流行】激活状态下，全队累计达成 5 次击杀。',
    candidateTraits: ['高能流行'],
  },
  璐璐: {
    category: 'trait_progress',
    tip: '激活【高能流行】期间，高能流行弈子累计施放 10 次技能。',
    candidateTraits: ['高能流行'],
  },
  艾希: {
    category: 'equip',
    tip: '给场上任意 1 个【海之歌】弈子装上 2 件装备即可。',
    candidateTraits: ['海之歌'],
  },
  莎弥拉: {
    category: 'equip',
    tip: '给 1 个【古典乐】、【非主流】或【花式射手】弈子装备 2 件装备。',
    candidateTraits: ['古典乐', '非主流', '花式射手'],
  },
  萨勒芬妮: {
    category: 'special',
    tip: '在 2 阶段选秀（2-4）前累计刷新商店 4 次。',
  },
  伊芙琳: {
    category: 'board',
    tip: '场上同时拥有 3 个不同的【K/DA】或【非主流】弈子（任意星级）。',
    candidateTraits: ['K/DA', '非主流'],
    boardCheckable: true,
  },
  提伯斯: {
    category: 'equip',
    tip: '2★ 安妮携带任意 1 件装备即可解锁。',
    candidateNames: ['安妮'],
  },
  亚索: {
    category: 'board',
    minLevel: 7,
    tip: '7 级后，场上【真实伤害】或【舞者】弈子的总星级达到 6 星（例如 3 个 2★）。',
    candidateTraits: ['真实伤害', '舞者'],
    boardCheckable: true,
  },
  凯尔: {
    category: 'board',
    minLevel: 7,
    tip: '7 级后，场上同时上阵 4 个不同的【五杀乐队】或【迅击鼓手】弈子。',
    candidateTraits: ['五杀乐队', '迅击鼓手'],
    boardCheckable: true,
  },
  孙悟空: {
    category: 'xayah',
    tip: '上阵【霞】，友军累计造成 25000 伤害即可解锁（三个霞联动可同时刷）。',
    candidateNames: ['霞'],
  },
  扎克: {
    category: 'board',
    minLevel: 7,
    tip: '7 级后，场上同时上阵 5 个不同的【海之歌】或【主宰】弈子。',
    candidateTraits: ['海之歌', '主宰'],
    boardCheckable: true,
  },
  拉露恩: {
    category: 'board',
    minLevel: 7,
    tip: '7 级后，场上同时上阵 4 个不同的【心之钢】或【天才】弈子。',
    candidateTraits: ['心之钢', '天才'],
    boardCheckable: true,
  },
  薇恩: {
    category: 'board',
    minLevel: 7,
    tip: '7 级后，场上【摇滚恶魔】或【花式射手】弈子总星级达到 5 星。',
    candidateTraits: ['摇滚恶魔', '花式射手'],
    boardCheckable: true,
  },
  金克丝: {
    category: 'equip',
    minLevel: 7,
    tip: '7 级后，给 1 个【离子火花】或【音乐制作人】弈子戴满 3 件装备。',
    candidateTraits: ['离子火花', '音乐制作人'],
  },
  锤石: {
    category: 'trait_progress',
    tip: '激活【古典乐】或【主唱】让敌人在【古典乐】效果下累计沉醉 275 秒。',
    candidateTraits: ['古典乐', '主唱'],
  },
  阿利斯塔: {
    category: 'equip',
    minLevel: 7,
    tip: '7 级后，给 1 个法师或射手类弈子装备 1 件【锁子甲】散件即可。',
    candidateTraits: ['法师', '花式射手', '迅击鼓手'],
  },
  厄斐琉斯: {
    category: 'board',
    minLevel: 8,
    tip: '8 级后，场上上阵 2★【拉露恩】或 2★【永恩】。',
    candidateNames: ['拉露恩', '永恩'],
    boardCheckable: true,
  },
  塔莉垭: {
    category: 'board',
    tip: '1/2/3/4/5 费弈子各至少 1 个在开战时站在【海之歌】格子内。',
    candidateTraits: ['海之歌'],
    boardCheckable: true,
  },
  弗拉基米尔: {
    category: 'special',
    minLevel: 8,
    tip: '8 级后，将除 1 个坦克外的弈子全部放到后两排（前两排仅留 1 人）。',
  },
  提莫: {
    category: 'trait_progress',
    tip: '激活【高能流行】，通过击杀/技能累计收集 900 点【热度】。',
    candidateTraits: ['高能流行'],
  },
  李青: {
    category: 'xayah',
    tip: '在【霞】登场的状态下，对敌方小小英雄累计造成 40 点玩家伤害。',
    candidateNames: ['霞'],
  },
  格温: {
    category: 'trait_progress',
    tip: '激活【离子火花】，让离子火花粉丝在战斗中热情应援累计 250 次。',
    candidateTraits: ['离子火花'],
  },
  派克: {
    category: 'special',
    minLevel: 7,
    tip: '7 级后，在某场战斗结束时持有 85 金币及以上（注意留利息或卖多余牌）。',
  },
  莫德凯撒: {
    category: 'board',
    tip: '场上不同的【五杀乐队】弈子总星级达到 9 星（不含史密奇或复制体）。',
    candidateTraits: ['五杀乐队'],
    boardCheckable: true,
  },
  迦娜: {
    category: 'xayah',
    tip: '在【霞】登场的状态下，累计赚取 25 金币利息（大约 5 回合满利息）。',
    candidateNames: ['霞'],
  },
  '阿卡丽 (K/DA)': {
    category: 'board',
    tip: '尚未解锁【阿卡丽(真实伤害)】时，场上不同【K/DA】弈子总星级达到 12 星。',
    candidateTraits: ['K/DA'],
    boardCheckable: true,
  },
  '阿卡丽 (真实伤害)': {
    category: 'trait_progress',
    tip: '尚未解锁【阿卡丽(K/DA)】时，通过【真实伤害】累计赚取 320 点珠光贵气。',
    candidateTraits: ['真实伤害'],
  },
  史密奇: {
    category: 'cost7',
    minLevel: 9,
    tip: '达到 9 级并同时激活 ≥9 个非独占羁绊（可使用本工具 Tab 1 直接求解）。',
    boardCheckable: true,
  },
  洛: {
    category: 'cost7',
    minLevel: 8,
    tip: '达到 8 级后，完成 4 连胜且 3 连败（先后顺序不限）。',
  },
  纳什男爵: {
    category: 'cost7',
    tip: '集齐男爵乐团 5 人（玛尔扎哈/卡莎/科加斯/卡萨丁/维克兹）并用最强玛尔扎哈打满 60000 伤害。',
    candidateNames: ['玛尔扎哈', '卡莎', '科加斯', '卡萨丁', '维克兹'],
  },
  娑娜: {
    category: 'cost7',
    minLevel: 10,
    tip: '达到 10 级后，【合奏】弈子在玩家对战中灵光一闪达到对应次数（建议配合本局合奏组合）。',
    candidateTraits: ['合奏'],
  },
};

export function getUnlockMetaList(data: S19Data): UnlockHelperInfo[] {
  return data.units
    .filter((u) => u.needUnlock)
    .map((u) => {
      const m = SPECIFIC_META[u.name];
      return {
        unit: u,
        category: m?.category ?? (u.cost === 7 ? 'cost7' : 'special'),
        minLevel: m?.minLevel,
        tip: m?.tip ?? u.unlockDesc,
        candidateTraits: m?.candidateTraits ?? [],
        candidateNames: m?.candidateNames ?? [],
        boardCheckable: Boolean(m?.boardCheckable),
      };
    })
    .sort((a, b) => a.unit.cost - b.unit.cost || a.unit.name.localeCompare(b.unit.name, 'zh-CN'));
}

export function getCandidateUnitsForUnlock(
  info: UnlockHelperInfo,
  allUnits: S19Unit[],
  ensembleUnits?: string[] | null
): S19Unit[] {
  const nameSet = new Set(info.candidateNames);
  const traitSet = new Set(info.candidateTraits);
  const ensSet = new Set(ensembleUnits || []);
  const result: S19Unit[] = [];

  for (const u of allUnits) {
    if (u.name === info.unit.name) continue;
    const matchName = nameSet.has(u.name);
    const matchTrait = u.traits.some((t) => traitSet.has(t));
    const matchEns = traitSet.has('合奏') && (u.name === '娑娜' || ensSet.has(u.name));
    if (matchName || matchTrait || matchEns) {
      result.push(u);
    }
  }
  return result.sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));
}

export function evaluateBoardUnlocks(
  board: { unit: S19Unit; star: number }[],
  activeNonUniqueTraitCount: number,
  level: number
): BoardUnlockProgress[] {
  const distinctByName = new Map<string, { unit: S19Unit; star: number }>();
  for (const entry of board) {
    const prev = distinctByName.get(entry.unit.name);
    if (!prev || entry.star > prev.star) {
      distinctByName.set(entry.unit.name, entry);
    }
  }
  const uniqueEntries = Array.from(distinctByName.values());

  const countDistinctTraits = (traits: string[]) =>
    uniqueEntries.filter((e) => e.unit.traits.some((t) => traits.includes(t))).length;

  const sumStarsTraits = (traits: string[]) =>
    uniqueEntries
      .filter((e) => e.unit.traits.some((t) => traits.includes(t)))
      .reduce((s, e) => s + e.star, 0);

  const checks: Omit<BoardUnlockProgress, 'cost' | 'icon' | 'unlockDesc'>[] = [];

  // 史密奇
  checks.push({
    unitName: '史密奇',
    current: activeNonUniqueTraitCount,
    target: 9,
    met: level >= 9 && activeNonUniqueTraitCount >= 9,
    progressText:
      level < 9
        ? `当前 ${level} 级（需 9 级）· 羁绊 ${activeNonUniqueTraitCount}/9`
        : `非单人羁绊 ${activeNonUniqueTraitCount}/9`,
  });

  // 伊芙琳
  const eveCount = countDistinctTraits(['K/DA', '非主流']);
  checks.push({
    unitName: '伊芙琳',
    current: eveCount,
    target: 3,
    met: eveCount >= 3,
    progressText: `${eveCount}/3 个 K/DA 或非主流弈子`,
  });

  // 亚索
  const yasuoStars = sumStarsTraits(['真实伤害', '舞者']);
  checks.push({
    unitName: '亚索',
    current: yasuoStars,
    target: 6,
    met: level >= 7 && yasuoStars >= 6,
    progressText:
      level < 7
        ? `需 7 级 · 当前 ${yasuoStars}/6 星`
        : `${yasuoStars}/6 星（真实伤害/舞者）`,
  });

  // 凯尔
  const kayleCount = countDistinctTraits(['五杀乐队', '迅击鼓手']);
  checks.push({
    unitName: '凯尔',
    current: kayleCount,
    target: 4,
    met: level >= 7 && kayleCount >= 4,
    progressText:
      level < 7
        ? `需 7 级 · 当前 ${kayleCount}/4 人`
        : `${kayleCount}/4 个五杀/迅击弈子`,
  });

  // 扎克
  const zacCount = countDistinctTraits(['海之歌', '主宰']);
  checks.push({
    unitName: '扎克',
    current: zacCount,
    target: 5,
    met: level >= 7 && zacCount >= 5,
    progressText:
      level < 7
        ? `需 7 级 · 当前 ${zacCount}/5 人`
        : `${zacCount}/5 个海之歌/主宰弈子`,
  });

  // 拉露恩
  const aluneCount = countDistinctTraits(['心之钢', '天才']);
  checks.push({
    unitName: '拉露恩',
    current: aluneCount,
    target: 4,
    met: level >= 7 && aluneCount >= 4,
    progressText:
      level < 7
        ? `需 7 级 · 当前 ${aluneCount}/4 人`
        : `${aluneCount}/4 个心之钢/天才弈子`,
  });

  // 薇恩
  const vayneStars = sumStarsTraits(['摇滚恶魔', '花式射手']);
  checks.push({
    unitName: '薇恩',
    current: vayneStars,
    target: 5,
    met: level >= 7 && vayneStars >= 5,
    progressText:
      level < 7
        ? `需 7 级 · 当前 ${vayneStars}/5 星`
        : `${vayneStars}/5 星（摇滚/花式射手）`,
  });

  // 厄斐琉斯
  const has2StarAluneOrYone = uniqueEntries.some(
    (e) => (e.unit.name === '拉露恩' || e.unit.name === '永恩') && e.star >= 2
  );
  checks.push({
    unitName: '厄斐琉斯',
    current: has2StarAluneOrYone ? 1 : 0,
    target: 1,
    met: level >= 8 && has2StarAluneOrYone,
    progressText:
      level < 8
        ? `需 8 级 · ${has2StarAluneOrYone ? '已有2★拉露恩/永恩' : '缺2★拉露恩或永恩'}`
        : has2StarAluneOrYone
          ? '已达成（2★拉露恩/永恩在场）'
          : '需上阵 2★拉露恩或永恩',
  });

  // 莫德凯撒
  const mordeStars = sumStarsTraits(['五杀乐队']);
  checks.push({
    unitName: '莫德凯撒',
    current: mordeStars,
    target: 9,
    met: mordeStars >= 9,
    progressText: `${mordeStars}/9 星（五杀乐队）`,
  });

  // 阿卡丽 (K/DA)
  const kdaStars = sumStarsTraits(['K/DA']);
  checks.push({
    unitName: '阿卡丽 (K/DA)',
    current: kdaStars,
    target: 12,
    met: kdaStars >= 12,
    progressText: `${kdaStars}/12 星（K/DA）`,
  });

  // 塔莉垭：1~5费各至少1个（且需配合海之歌格子）
  const costsPresent = new Set(
    uniqueEntries.map((e) => e.unit.cost).filter((c) => c >= 1 && c <= 5)
  );
  checks.push({
    unitName: '塔莉垭',
    current: costsPresent.size,
    target: 5,
    met: costsPresent.size === 5,
    progressText: `1~5费覆盖 ${costsPresent.size}/5 档（需站海之歌格）`,
  });

  // Attach unit display metadata dynamically from board or fallback empty
  return checks.map((c) => ({
    ...c,
    cost: 0,
    icon: '',
    unlockDesc: SPECIFIC_META[c.unitName]?.tip ?? '',
  }));
}
