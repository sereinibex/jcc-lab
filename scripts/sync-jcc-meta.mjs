import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import {reviewFeed} from './meta-review.mjs';
import path from 'node:path';
import {
  buildDatatftUnitEquipProfiles,
  parseDatatftSuitEquips,
} from './sync-unit-equips.mjs';

const ROOT = process.cwd();
const S19_DATA_PATH = path.join(ROOT, 'src/data/s19-data.json');
const OUT_PUBLIC_PATH = path.join(ROOT, 'public/data/s19-meta.json');
const DATATFT_H5_URLS = [
  'https://jcc.datatft.com/assets/h5-data-cn-19-rH9ewLLv.json',
  'https://jcc.datatft.com/assets/h5-data-cn-19-BkIdjSVP.json',
  'https://www.datatft.com/assets/h5-data-cn-19-rH9ewLLv.json',
];
const JCC_COMPS_URL = 'https://jcc.datatft.com/comps';
const JCC_EQUIP_SUIT_URL = 'https://jcc.datatft.com/comps/equip-suit';

const SEED_JCC_COMPS = [
  {
    name: '合奏十七 娑娜',
    tier: 'S',
    playstyle: '速升8级',
    difficulty: '困难',
    avgRank: 1.81,
    top4Rate: 0.953,
    top1Rate: 0.582,
    playRate: 0.0047,
    units: ['斯维因', '奎桑提', '加里奥', '盖伦', '蕾欧娜', '阿狸', '梅尔', '蒙多医生', '史密奇', '娑娜'],
    carries: ['娑娜', '史密奇'],
  },
  {
    name: '爵士乐薇恩',
    tier: 'A',
    playstyle: '速升8级',
    difficulty: '适中',
    avgRank: 2.63,
    top4Rate: 0.87,
    top1Rate: 0.315,
    playRate: 0.0001,
    units: ['莎弥拉', '卡蜜尔', '加里奥', '斯维因', '薇恩', '芮尔', '派克', '弗拉基米尔', '史密奇'],
    carries: ['薇恩', '史密奇'],
  },
  {
    name: '七摇滚薇恩',
    tier: 'A',
    playstyle: '速升8级',
    difficulty: '适中',
    avgRank: 4.56,
    top4Rate: 0.515,
    top1Rate: 0.049,
    playRate: 0.0032,
    units: ['奥拉夫', '韦鲁斯', '卡蜜尔', '斯维因', '希瓦娜', '洛克', '薇恩', '派克', '崔斯特'],
    carries: ['薇恩', '派克'],
  },
  {
    name: '爵士乐泽丽',
    tier: 'A',
    playstyle: '速升8级',
    difficulty: '困难',
    avgRank: 2.71,
    top4Rate: 0.853,
    top1Rate: 0.284,
    playRate: 0.0049,
    units: ['奎桑提', '加里奥', '巴德', '蕾欧娜', '芮尔', '蒙多医生', '努努和威朗普', '泽丽', '史密奇'],
    carries: ['泽丽', '史密奇'],
  },
  {
    name: '拼多多阿狸梅尔',
    tier: 'A',
    playstyle: '速升8级',
    difficulty: '适中',
    avgRank: 3.0,
    top4Rate: 0.805,
    top1Rate: 0.211,
    playRate: 0.0009,
    units: ['奎桑提', '加里奥', '斯维因', '蕾欧娜', '盖伦', '梅尔', '阿狸', '蒙多医生', '史密奇'],
    carries: ['阿狸', '梅尔'],
  },
  {
    name: '高能流行吉格斯',
    tier: 'A',
    playstyle: '4/5级追三星',
    difficulty: '简单',
    avgRank: 2.33,
    top4Rate: 0.918,
    top1Rate: 0.326,
    playRate: 0.002,
    units: ['可酷伯', '吉格斯', '崔丝塔娜', '璐璐', '萨勒芬妮', '斯维因', '盖伦', '提莫'],
    carries: ['吉格斯', '提莫'],
  },
  {
    name: '德莱文佛耶戈',
    tier: 'A',
    playstyle: '7/8级追三星',
    difficulty: '适中',
    avgRank: 2.3,
    top4Rate: 0.934,
    top1Rate: 0.23,
    playRate: 0.0001,
    units: ['纳尔', '布隆', '德莱文', '佛耶戈', '盖伦', '约里克', '永恩'],
    carries: ['德莱文', '佛耶戈'],
  },
  {
    name: '艾克玛尔扎哈',
    tier: 'A',
    playstyle: '7/8级追三星',
    difficulty: '适中',
    avgRank: 4.86,
    top4Rate: 0.415,
    top1Rate: 0.065,
    playRate: 0.0031,
    units: ['妮蔻', '拉克丝', '艾克', '布隆', '玛尔扎哈', '蕾欧娜', '悠米', '拉露恩'],
    carries: ['艾克', '玛尔扎哈'],
  },
  {
    name: '古典乐 烬',
    tier: 'A',
    playstyle: '速升8级',
    difficulty: '适中',
    avgRank: 2.89,
    top4Rate: 0.852,
    top1Rate: 0.205,
    playRate: 0.0014,
    units: ['内瑟斯', '卢锡安', '加里奥', '奎桑提', '锤石', '烬', '梅尔', '弗拉基米尔', '史密奇'],
    carries: ['烬', '史密奇'],
  },
  {
    name: '爆梗重拳瑟提',
    tier: 'A',
    playstyle: '4/5级追三星',
    difficulty: '适中',
    avgRank: 2.94,
    top4Rate: 0.864,
    top1Rate: 0.121,
    playRate: 0.0001,
    units: ['伊莉丝', '瑟提', '凯隐', '奎桑提', '蕾欧娜', '永恩', '拉露恩'],
    carries: ['瑟提'],
  },
  {
    name: '牛头阿萝拉',
    tier: 'A',
    playstyle: '速升8级',
    difficulty: '适中',
    avgRank: 3.25,
    top4Rate: 0.797,
    top1Rate: 0.135,
    playRate: 0.0002,
    units: ['斯维因', '加里奥', '巴德', '洛克', '阿利斯塔', '梅尔', '阿萝拉', '派克'],
    carries: ['阿萝拉', '阿利斯塔'],
  },
  {
    name: '爵士乐猫咪金克丝',
    tier: 'A',
    playstyle: '速升8级',
    difficulty: '适中',
    avgRank: 2.79,
    top4Rate: 0.873,
    top1Rate: 0.165,
    playRate: 0.0004,
    units: ['安妮', '卢锡安', '加里奥', '布隆', '希瓦娜', '悠米', '梅尔', '金克丝', '史密奇'],
    carries: ['金克丝', '史密奇'],
  },
  {
    name: '四射德莱文',
    tier: 'B',
    playstyle: '7/8级追三星',
    difficulty: '适中',
    avgRank: 2.81,
    top4Rate: 0.825,
    top1Rate: 0.238,
    playRate: 0.0012,
    units: ['纳尔', '古拉加斯', '俄洛伊', '布隆', '阿木木', '德莱文', '卡莎', '崔斯特'],
    carries: ['德莱文'],
  },
  {
    name: '主宰格雷福斯',
    tier: 'B',
    playstyle: '速升8级',
    difficulty: '适中',
    avgRank: null,
    top4Rate: null,
    top1Rate: null,
    playRate: null,
    units: ['塔里克', '奥拉夫', '约里克', '扎克', '格雷福斯', '洛克', '凯尔', '派克'],
    carries: ['格雷福斯'],
  },
  {
    name: '6护卫烈娜塔',
    tier: 'B',
    playstyle: '6级追三星',
    difficulty: '简单',
    avgRank: 4.78,
    top4Rate: 0.434,
    top1Rate: 0.026,
    playRate: 0.0018,
    units: ['莉莉娅', '凯南', '内瑟斯', '烈娜塔·戈拉斯克', '贾克斯', '奎桑提', '蕾欧娜', '盖伦'],
    carries: ['烈娜塔·戈拉斯克'],
  },
  {
    name: '4安可伊泽瑞尔',
    tier: 'B',
    playstyle: '6级追三星',
    difficulty: '简单',
    avgRank: 5.9,
    top4Rate: 0.176,
    top1Rate: 0.005,
    playRate: 0.0018,
    units: ['瑟提', '妮蔻', '内瑟斯', '伊泽瑞尔', '卢锡安', '加里奥', '奎桑提', '烬'],
    carries: ['伊泽瑞尔'],
  },
  {
    name: '雷克顿专属强化',
    tier: 'B',
    playstyle: '6级追三星',
    difficulty: '适中',
    avgRank: 3.0,
    top4Rate: 1.0,
    top1Rate: null,
    playRate: null,
    units: ['佐伊', '雷克顿', '艾希', '斯维因', '加里奥', '巴德', '希瓦娜'],
    carries: ['雷克顿'],
  },
  {
    name: '凯南强化',
    tier: 'B',
    playstyle: '4/5级追三星',
    difficulty: '适中',
    avgRank: 4.33,
    top4Rate: 0.667,
    top1Rate: null,
    playRate: null,
    units: ['莉莉娅', '凯南', '内瑟斯', '贾克斯', '艾克', '奎桑提', '赛娜', '蕾欧娜'],
    carries: ['凯南'],
  },
  {
    name: '国风霞',
    tier: 'B',
    playstyle: '速升8级',
    difficulty: '适中',
    avgRank: 2.69,
    top4Rate: 0.869,
    top1Rate: 0.294,
    playRate: 0.0014,
    units: ['孙悟空', '蕾欧娜', '拉露恩', '霞', '芮尔', '蒙多医生', '厄运小姐', '李青', '迦娜'],
    carries: ['霞', '李青'],
  },
  {
    name: '狂斧渐强音 奥拉夫',
    tier: 'C',
    playstyle: '4/5级追三星',
    difficulty: '适中',
    avgRank: 3.67,
    top4Rate: 0.667,
    top1Rate: null,
    playRate: null,
    units: ['奥拉夫', '纳尔', '安妮', '艾克', '布隆', '约里克', '扎克'],
    carries: ['奥拉夫'],
  },
];

const TIER_RANK_MAP = { 'S+':0, S: 1, A: 2, B: 3, C: 4, D: 5 };
const COST_BASE_POWER = { 1: 42, 2: 50, 3: 58, 4: 68, 5: 78, 7: 88 };

function parsePercent(raw, isPlayRate = false) {
  const s = String(raw || '').trim();
  if (!s || s === '-') return null;
  const num = parseFloat(s.replace('%', ''));
  if (!Number.isFinite(num)) return null;
  if (s.includes('%')) return Number((num / 100).toFixed(4));
  // Note: statictics-data-2 omits '%' on 出场率 (e.g. "0.47" means 0.47%)
  if (isPlayRate) return Number((num / 100).toFixed(4));
  return num > 1 ? Number((num / 100).toFixed(4)) : num;
}

function parseNumber(raw) {
  const s = String(raw || '').trim();
  if (!s || s === '-') return null;
  const num = parseFloat(s);
  return Number.isFinite(num) ? num : null;
}

function resolveCanonicalName(rawName, chessId, unitByName, chessIdMap) {
  if (chessId && chessIdMap.has(String(chessId))) {
    return chessIdMap.get(String(chessId));
  }
  const clean = String(rawName || '').trim();
  if (unitByName.has(clean)) return clean;
  if (clean === '努努') return '努努和威朗普';
  if (clean === '烈娜塔') return '烈娜塔·戈拉斯克';
  if (clean === '阿卡丽') return '阿卡丽 (K/DA)';
  for (const [name, u] of unitByName.entries()) {
    if (name.startsWith(clean) || (u.aliases && u.aliases.includes(clean))) {
      return name;
    }
  }
  return null;
}

function buildEquipCodeMaps(datatft) {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const byTftOrEquipId = new Map();
  const equipKeyToIdMap = new Map();
  const equipCodeMap = new Map();
  const rawList = datatft.equips19 || [];
  const excluded = new Set([612, 545, 573, 31004, 31005, 31006, 31007, 2252]);
  const tail = new Set([31004, 31005, 31006, 31007]);
  const ordered = [
    ...rawList.filter((e) => !excluded.has(Number(e.equipId))),
    ...rawList.filter((e) => tail.has(Number(e.equipId))),
  ];

  for (let i = 0; i < rawList.length; i++) {
    const e = rawList[i];
    const id = Number(e.equipId);
    if (!Number.isFinite(id)) continue;
    byTftOrEquipId.set(String(id), id);
    if (e.tftId != null) byTftOrEquipId.set(String(e.tftId), id);
    if (e.key) equipKeyToIdMap.set(String(e.key), id);
    if (e.enName) equipKeyToIdMap.set(String(e.enName), id);
  }

  for (let t = 0; t < ordered.length; t++) {
    const e = ordered[t];
    const id = Number(e.equipId);
    if (!Number.isFinite(id)) continue;
    const i = Math.trunc(t / alpha.length);
    const code = e.code || `${alpha[i] || ''}${alpha[t - i * alpha.length] || ''}`;
    if (code) equipCodeMap.set(String(code), id);
  }

  return { equipIdMap: byTftOrEquipId, equipCodeMap, equipKeyToIdMap };
}

async function discoverH5DataUrls() {
  const urls = [...DATATFT_H5_URLS];
  try {
    const html = await (await fetch('https://jcc.datatft.com/')).text();
    const m = html.match(/assets\/h5-data-cn-19-[A-Za-z0-9_-]+\.json/);
    if (m) urls.unshift(`https://jcc.datatft.com/${m[0]}`);
  } catch {
    // ignore discovery error
  }
  return [...new Set(urls)];
}

async function buildDatatftMaps() {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const chessIdMap = new Map();
  const heroCodeMap = new Map();
  const hexCodeMap = new Map();
  let equipIdMap = new Map();
  let equipCodeMap = new Map();
  let equipKeyToIdMap = new Map();

  for (const url of await discoverH5DataUrls()) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      let c = 0;
      for (const h of data.heros19 || []) {
        const key = String(h.key || '');
        let name = String(h.displayName || '').trim();
        if (name === '阿卡丽') {
          if (key.includes('KDA')) name = '阿卡丽 (K/DA)';
          else if (key.includes('TrueDamage')) name = '阿卡丽 (真实伤害)';
        }
        if (h.chessId) {
          chessIdMap.set(String(h.chessId), name);
          const code = h.code || `z${alpha[c++] || ''}`;
          heroCodeMap.set(String(code), Number(h.chessId));
        }
      }
      const flatHexes = Array.isArray(data.hexs19) ? data.hexs19.flat() : [];
      flatHexes.forEach((h, i) => {
        if (!h?.hexId) return;
        const code =
          h.code ||
          `${alpha[Math.floor(i / alpha.length)] || ''}${alpha[i % alpha.length] || ''}`;
        if (code) hexCodeMap.set(String(code), String(h.hexId));
      });
      const eqMaps = buildEquipCodeMaps(data);
      equipIdMap = eqMaps.equipIdMap;
      equipCodeMap = eqMaps.equipCodeMap;
      equipKeyToIdMap = eqMaps.equipKeyToIdMap;
      return { chessIdMap, heroCodeMap, equipIdMap, equipCodeMap, equipKeyToIdMap, hexCodeMap };
    } catch {
      // try next URL
    }
  }
  return { chessIdMap, heroCodeMap, equipIdMap, equipCodeMap, equipKeyToIdMap, hexCodeMap };
}

const JCC_MAP_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!<>.';

export function normalizeJccCode(raw) {
  let code = String(raw || '').trim();
  if (!code) return '';
  if (code.startsWith('阵容码】')) {
    code = `【${code}`;
  }
  return code;
}

export function decodeJccTeamUrl(rawUrl, heroCodeMap, equipCodeMap, chessIdMap, unitByName) {
  let e = String(rawUrl || '')
    .trim()
    .replace(/^https?:\/\/(?:www|jcc)\.datatft\.com\/(?:team-builder|simulator)\//i, '')
    .replace('%7C', '|')
    .replace(' ', '');
  if (e.endsWith('.')) e = e.slice(0, -1);
  const seasonMatch = e.match(/s(\d{1,2})$/);
  if (seasonMatch) e = e.slice(0, -(seasonMatch[1].length + 1));
  if (!e) return [];
  try {
    e = decodeURIComponent(e);
  } catch {
    // keep raw string
  }

  const units = [];
  const seenNames = new Set();
  let s = 0;

  while (s < e.length) {
    if (e[s] === '|') break;
    const posChar = e[s++];
    const posIdx = JCC_MAP_CHARS.indexOf(posChar);
    if (posIdx < 0) break;
    if (s + 2 > e.length) break;

    const hCode = e.slice(s, s + 2);
    s += 2;
    const chessId = heroCodeMap.get(hCode);

    const equipIds = [];
    if (s < e.length && /^\d$/.test(e[s])) {
      const eqCount = parseInt(e[s++], 10);
      for (let u = 0; u < eqCount; u++) {
        const eqCode = e.slice(s, s + 2);
        s += 2;
        const eqId = equipCodeMap.get(eqCode);
        if (eqId != null) equipIds.push(eqId);
      }
    }

    if (e[s] === '~') {
      s++;
      const pCount = parseInt(e[s++], 10) || 0;
      s += pCount * 3;
    }

    let star;
    if (e[s] === '*') {
      s++;
      const parsedStar = parseInt(e[s++], 10);
      if (Number.isFinite(parsedStar) && parsedStar >= 1 && parsedStar <= 3) {
        star = parsedStar;
      }
    }

    if (e[s] === '_') {
      s += 3;
    }

    while (e[s] === '^') {
      s += 2;
    }

    let isMain = false;
    if (e[s] === '-') {
      s += 2;
      isMain = true;
    }

    // Non-hero tokens (e.g. S19 placeable instruments zC/zD/zE or summons) have no chessId:
    // skip them WITHOUT breaking so subsequent heroes on the board are still decoded!
    if (chessId != null && posIdx < 28) {
      const canonical = resolveCanonicalName('', chessId, unitByName, chessIdMap);
      if (canonical && !seenNames.has(canonical)) {
        seenNames.add(canonical);
        units.push({
          name: canonical,
          pos: posIdx,
          ...(isMain ? { isCarry: true } : {}),
          ...(equipIds.length ? { equipIds: equipIds.slice(0, 3) } : {}),
          ...(star === 3 ? { isThreeStar: true } : {}),
          ...(star != null ? { star } : {}),
        });
      }
    }
  }

  return units;
}

function decodeJccTeamUrlHexes(rawUrl, hexCodeMap) {
  let e = String(rawUrl || '')
    .trim()
    .replace(/^https?:\/\/(?:www|jcc)\.datatft\.com\/(?:team-builder|simulator)\//i, '')
    .replace('%7C', '|')
    .replace(' ', '');
  if (e.endsWith('.')) e = e.slice(0, -1);
  const seasonMatch = e.match(/s(\d{1,2})$/);
  if (seasonMatch) e = e.slice(0, -(seasonMatch[1].length + 1));
  if (!e) return [];
  try {
    e = decodeURIComponent(e);
  } catch {
    // keep raw string
  }
  const pipeIdx = e.indexOf('|');
  if (pipeIdx === -1) return [];
  const hexIds = [];
  const seen = new Set();
  for (let s = pipeIdx + 1; s + 1 < e.length; s += 2) {
    const code = e.slice(s, s + 2);
    const hexId = hexCodeMap.get(code);
    if (hexId && !seen.has(hexId)) {
      seen.add(hexId);
      hexIds.push(hexId);
    }
  }
  return hexIds;
}

function parseAugmentCodeSegment(seg) {
  const codes = [];
  let idx = 0;
  const skipBracket = (endChar) => {
    idx++;
    while (idx < seg.length && seg[idx] !== endChar) idx += 2;
    if (idx >= seg.length || seg[idx] !== endChar) return false;
    idx++;
    return true;
  };
  while (idx < seg.length) {
    const code = seg.slice(idx, idx + 2);
    if (!/^[A-Za-z0-9]{2}$/.test(code)) return codes;
    idx += 2;
    if (seg[idx] === '1' || seg[idx] === '(') {
      if (!skipBracket(seg[idx] === '1' ? '1' : ')')) return codes;
    }
    if (seg[idx] === '2' || seg[idx] === '[') {
      if (!skipBracket(seg[idx] === '2' ? '2' : ']')) return codes;
    }
    codes.push(code);
  }
  return codes;
}

async function fetchAugmentTiers(hexCodeMap) {
  const rankLetters = ['S', 'A', 'B', 'C', 'D'];
  const thresholds = [3.25, 2.5, 1.75, 1];
  for (const platform of ['jcc', 'tft']) {
    try {
      const res = await fetch(
        `https://api.datatft.com/augment-tier/config?platform=${platform}&season=19`,
        {
          headers: {
            Origin: 'https://jcc.datatft.com',
            Referer: 'https://jcc.datatft.com/',
          },
        }
      );
      if (!res.ok) continue;
      const json = await res.json();
      const cfg = json?.data;
      const authors = Array.isArray(cfg?.authors)
        ? cfg.authors.filter(
            (a) => a?.enabled && Number.isFinite(Number(a.weight)) && Number(a.weight) > 0
          )
        : [];
      if (!authors.length) continue;

      const scoreMap = new Map();
      for (const author of authors) {
        const w = Number(author.weight);
        for (const cat of ['silver', 'gold', 'prismatic']) {
          const raw = String(author[cat] || '').trim();
          const parts = raw.split('*');
          if (parts.length !== 6) continue;
          const seenForCat = new Set();
          parts.slice(0, 5).forEach((seg, d) => {
            for (const code of parseAugmentCodeSegment(seg)) {
              const hexId = hexCodeMap.get(code);
              if (!hexId || seenForCat.has(hexId)) continue;
              seenForCat.add(hexId);
              const cur = scoreMap.get(hexId) || { score: 0, weight: 0 };
              cur.score += (4 - d) * w;
              cur.weight += w;
              scoreMap.set(hexId, cur);
            }
          });
        }
      }

      if (scoreMap.size > 0) {
        const augmentTiers = {};
        for (const [hexId, { score, weight }] of scoreMap.entries()) {
          const avg = score / weight;
          const rankIdx = thresholds.findIndex((th) => avg >= th);
          augmentTiers[hexId] = {
            tier: rankLetters[rankIdx === -1 ? 4 : rankIdx],
            score: Number(avg.toFixed(2)),
          };
        }
        return {
          augmentTiers,
          augmentTierPlatform: platform,
          augmentTierVersion: String(cfg?.version || '19.1').trim(),
        };
      }
    } catch {
      // try next platform
    }
  }
  return { augmentTiers: undefined, augmentTierPlatform: undefined, augmentTierVersion: undefined };
}

function cleanStrategyText(raw) {
  return String(raw || '')
    .replace(/\r/g, '')
    .trim();
}

async function scrapeLiveJccComps(unitByName, maps, existingMeta = null, refreshStrategies = false) {
  const { chessIdMap, heroCodeMap, equipIdMap, equipCodeMap, hexCodeMap } = maps;
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      locale: 'zh-CN',
    });
    await page.addInitScript(() => {
      try {
        localStorage.setItem('language', 'CN');
      } catch {
        // ignore
      }
    });
    let apiTeamList = [];
    let suitTeamList = [];
    page.on('response', async (res) => {
      try {
        if (res.url().includes('/team/list') && res.status() === 200) {
          const json = await res.json();
          if (json?.code === 1 && Array.isArray(json?.data?.list)) {
            const list = json.data.list;
            if (list.some((t) => Array.isArray(t?.mainHeroSuitEquips) && t.mainHeroSuitEquips.length > 0)) {
              suitTeamList = list;
            }
            if (!apiTeamList.length) {
              apiTeamList = list;
            }
          }
        }
      } catch {
        // ignore non-json responses
      }
    });

    await page.goto(JCC_COMPS_URL, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForSelector('.comp-component', { timeout: 30000 });
    await page.waitForTimeout(1500);

    // Scroll once to ensure any lazy cards render
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);

    const rawComps = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.comp-component'));
      return cards.map((card) => {
        const tierEl = card.querySelector('.comp-avatar .map-item-level');
        let tier = tierEl ? tierEl.textContent.trim().toUpperCase() : '';
        if (!tier && tierEl) {
          const m = /tier-([a-z])/i.exec(tierEl.className || '');
          if (m) tier = m[1].toUpperCase();
        }
        const avatarImgSrc = card.querySelector('.comp-avatar img')?.getAttribute('src') || '';
        const avatarIdMatch = /\/(\d+)\.(?:jpg|png|webp)/i.exec(avatarImgSrc);
        const avatarHeroId = avatarIdMatch ? avatarIdMatch[1] : '';

        const name = (card.querySelector('.comp-details .comp-title')?.textContent || '').trim();
        const tags = Array.from(card.querySelectorAll('.comp-details .comp-tags .comp-tag')).map(
          (el) => el.textContent.trim()
        );
        const statsBox =
          card.querySelector('.statictics-data-2') ||
          card.querySelector('.statictics-data-1') ||
          card.querySelector('.statictics-data');
        const stats = {};
        if (statsBox) {
          for (const item of statsBox.querySelectorAll('.statictics-item')) {
            const label = (item.querySelector('.statictics-item-label')?.textContent || '').trim();
            const val = (item.querySelector('.statictics-item-num')?.textContent || '').trim();
            if (label) stats[label] = val;
          }
        }
        const heroes = Array.from(card.querySelectorAll('.hero-wrapper > .hero-item-wrapper')).map(
          (hw) => {
            const heroName = (hw.querySelector('.hero-name')?.textContent || '').trim();
            const imgSrc = hw.querySelector('img.hero-img')?.getAttribute('src') || '';
            const idMatch = /\/(\d+)\.(?:jpg|png|webp)/i.exec(imgSrc);
            const equipImgs = Array.from(hw.querySelectorAll('.equips-wrapper img.equip-img, .equips-wrapper img'));
            const equipIds = [];
            for (const eqImg of equipImgs) {
              const eqSrc = eqImg.getAttribute('src') || '';
              const eqMatch = /\/(\d+)x?\.(?:png|jpg|webp)/i.exec(eqSrc);
              if (eqMatch) {
                equipIds.push(eqMatch[1]);
              }
            }
            const isThreeStar = Boolean(hw.querySelector('.map-item-stars-wrapper'));
            return {
              name: heroName,
              chessId: idMatch ? idMatch[1] : '',
              equipIds: equipIds.slice(0, 3),
              isThreeStar,
            };
          }
        );
        return {
          name,
          tier: tier || 'B',
          playstyle: tags[0] || '',
          difficulty: tags[1] || '',
          avatarHeroId,
          stats,
          heroes,
        };
      });
    });

    if (rawComps.length < 5) {
      throw new Error(`Scraped only ${rawComps.length} comps from jcc.datatft.com`);
    }

    const apiByTitle = new Map();
    const apiByNormTitle = new Map();
    for (const item of apiTeamList) {
      const t = String(item.title || '').trim();
      if (t) {
        apiByTitle.set(t, item);
        apiByNormTitle.set(t.replace(/\s+/g, ''), item);
      }
    }

    const mapped = [];
    for (const rc of rawComps) {
      if (!rc.name || !rc.heroes.length) continue;
      const units = [];
      const unitEquips = {};
      const threeStarUnits = [];
      for (const h of rc.heroes) {
        const canonical = resolveCanonicalName(h.name, h.chessId, unitByName, chessIdMap);
        if (!canonical) {
          throw new Error(`Unknown hero in JCC comp "${rc.name}": ${h.name} (id=${h.chessId})`);
        }
        if (!units.includes(canonical)) units.push(canonical);
        if (h.equipIds && h.equipIds.length) {
          const resolvedIds = h.equipIds
            .map((rawId) => equipIdMap.get(String(rawId)) ?? Number(rawId))
            .filter((n) => Number.isFinite(n) && n > 0);
          if (resolvedIds.length) {
            unitEquips[canonical] = resolvedIds.slice(0, 3);
          }
        }
        if (h.isThreeStar && !threeStarUnits.includes(canonical)) {
          threeStarUnits.push(canonical);
        }
      }

      const carrySet = new Set();
      if (rc.avatarHeroId && chessIdMap.has(String(rc.avatarHeroId))) {
        const avName = chessIdMap.get(String(rc.avatarHeroId));
        if (units.includes(avName)) carrySet.add(avName);
      }
      for (const uName of units) {
        if (rc.name.includes(uName.replace(/\s*\(.*\)/, ''))) carrySet.add(uName);
        if ((unitEquips[uName] || []).length >= 2) carrySet.add(uName);
      }
      if (carrySet.size === 0 && units.length) {
        const sortedByCost = [...units].sort(
          (a, b) => (unitByName.get(b)?.cost || 0) - (unitByName.get(a)?.cost || 0)
        );
        carrySet.add(sortedByCost[0]);
      }

      const apiMatch =
        apiByTitle.get(rc.name) || apiByNormTitle.get(rc.name.replace(/\s+/g, ''));
      const jccCode = normalizeJccCode(apiMatch?.jccCode);
      const strategyId =
        apiMatch?.strategyId && Number(apiMatch.strategyId) > 0
          ? Number(apiMatch.strategyId)
          : undefined;

      mapped.push({
        name: rc.name,
        tier: ['S', 'A', 'B', 'C', 'D'].includes(rc.tier) ? rc.tier : 'B',
        playstyle: rc.playstyle,
        difficulty: rc.difficulty,
        avgRank: parseNumber(rc.stats['平均排名']),
        top4Rate: parsePercent(rc.stats['前四率'], false),
        top1Rate: parsePercent(rc.stats['登顶率'], false),
        playRate: parsePercent(rc.stats['出场率'], true),
        ...(jccCode ? { jccCode } : {}),
        ...(strategyId ? { strategyId } : {}),
        units,
        carries: Array.from(carrySet),
        unitEquips,
        threeStarUnits,
      });
    }

    // 1. Capture /comps/equip-suit FIRST while session is fresh (before any /team/strategy calls)
    if (!suitTeamList.length) {
      try {
        await page.goto(JCC_EQUIP_SUIT_URL, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(2000);
        console.log(`Captured jcc.datatft.com/comps/equip-suit teams: ${suitTeamList.length}`);
      } catch (err) {
        console.warn('Warning: failed to capture /comps/equip-suit:', err?.message || err);
      }
    }

    // 2. Build carry-over cache of known-good strategies from existing s19-meta.json
    const rosterSigOf = (list) =>
      [...(list || [])]
        .map((u) => (typeof u === 'string' ? u : u?.name || ''))
        .filter(Boolean)
        .sort()
        .join('|');
    const existingStrategyById = new Map();
    for (const oldComp of existingMeta?.comps || []) {
      const sid = Number(oldComp?.strategyId);
      const finalUnits = oldComp?.strategy?.finalUnits || [];
      const hasGoodPos = finalUnits.filter((u) => u.pos != null).length >= 2;
      if (Number.isFinite(sid) && sid > 0 && oldComp.strategy && hasGoodPos) {
        existingStrategyById.set(sid, {
          name: String(oldComp.name || ''),
          rosterSig: rosterSigOf(oldComp.units),
          finalUnitNames: new Set(finalUnits.filter((u) => u.pos != null).map((u) => u.name)),
          strategy: oldComp.strategy,
          jccCode: normalizeJccCode(oldComp.jccCode),
        });
      }
    }

    // Re-fetch strategy whenever a comp is new, renamed, changed units, or has missing board positions
    const uniqueStrategyIds = Array.from(
      new Set(mapped.map((m) => m.strategyId).filter((id) => Number.isFinite(id)))
    );
    const needsRefreshIds = new Set();
    for (const comp of mapped) {
      if (!comp.strategyId) continue;
      if (refreshStrategies) {
        needsRefreshIds.add(comp.strategyId);
        continue;
      }
      const cached = existingStrategyById.get(comp.strategyId);
      if (!cached) {
        needsRefreshIds.add(comp.strategyId);
        continue;
      }
      const currentSig = rosterSigOf(comp.units);
      const missingPosUnit = comp.units.some((uName) => !cached.finalUnitNames.has(uName));
      if (cached.rosterSig !== currentSig || cached.name !== comp.name || missingPosUnit) {
        needsRefreshIds.add(comp.strategyId);
      }
    }
    const idsToFetch = uniqueStrategyIds.filter((sid) => needsRefreshIds.has(sid));

    console.log(
      `Strategies total: ${uniqueStrategyIds.length}, cached: ${uniqueStrategyIds.length - idsToFetch.length}, to fetch live: ${idsToFetch.length}`
    );

    const strategyById = new Map();
    let rateLimited = false;

    // Fast path: direct POST https://api.datatft.com/team/strategy
    if (idsToFetch.length > 0) {
      for (const sid of idsToFetch) {
        if (rateLimited) break;
        try {
          const res = await fetch('https://api.datatft.com/team/strategy', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Origin: 'https://jcc.datatft.com',
              Referer: 'https://jcc.datatft.com/',
            },
            body: JSON.stringify({ id: sid, platform: 'jcc' }),
          });
          if (res.status === 429) {
            rateLimited = true;
            break;
          }
          if (res.ok) {
            const json = await res.json();
            if (json?.code === 42901) {
              rateLimited = true;
              break;
            }
            const id = Number(json?.data?.id);
            if (json?.code === 1 && Number.isFinite(id) && id > 0) {
              strategyById.set(id, json.data);
            }
          }
        } catch {
          // fall through to Playwright fallback for missed IDs
        }
        await new Promise((r) => setTimeout(r, 220));
      }
    }

    const remainingIds = idsToFetch.filter((sid) => !strategyById.has(sid));
    if (remainingIds.length > 0 && !rateLimited) {
      page.on('response', async (res) => {
        try {
          if (res.url().includes('/team/strategy')) {
            if (res.status() === 429) {
              rateLimited = true;
              return;
            }
            if (res.status() === 200) {
              const json = await res.json();
              if (json?.code === 42901) {
                rateLimited = true;
                return;
              }
              const id = Number(json?.data?.id);
              if (json?.code === 1 && Number.isFinite(id) && id > 0) {
                strategyById.set(id, json.data);
              }
            }
          }
        } catch {
          // ignore non-json responses
        }
      });

      const firstId = remainingIds[0];
      try {
        await page.goto(
          `https://jcc.datatft.com/service/tool/intent-wheel.html?season=19#/comps/a/${firstId}/detail`,
          { waitUntil: 'networkidle', timeout: 35000 }
        );
        const deadline0 = Date.now() + 6000;
        while (!strategyById.has(firstId) && !rateLimited && Date.now() < deadline0) {
          await page.waitForTimeout(150);
        }
      } catch {
        // continue to hash updates if initial networkidle timed out
      }

      for (const sid of remainingIds.slice(1)) {
        if (rateLimited) {
          console.warn('Warning: jcc.datatft.com rate-limited /team/strategy; stopping remaining live fetches and using cached strategies.');
          break;
        }
        if (strategyById.has(sid)) continue;
        try {
          await page.waitForTimeout(450);
          await page.evaluate((id) => {
            window.location.hash = `#/comps/a/${id}/detail`;
          }, sid);
          const deadline = Date.now() + 4500;
          while (!strategyById.has(sid) && !rateLimited && Date.now() < deadline) {
            await page.waitForTimeout(150);
          }
        } catch {
          // skip individual strategy failures
        }
      }
    }

    let carriedOverCount = 0;
    for (const comp of mapped) {
      if (!comp.strategyId) continue;
      const st = strategyById.get(comp.strategyId);
      if (st && Number(st.id) === comp.strategyId) {
        const freshCode = normalizeJccCode(st.jccCode);
        if (freshCode) {
          comp.jccCode = freshCode;
        } else if (comp.jccCode) {
          comp.jccCode = normalizeJccCode(comp.jccCode);
        }
        const finalUnits = st.teamUrl
          ? decodeJccTeamUrl(st.teamUrl, heroCodeMap, equipCodeMap, chessIdMap, unitByName)
          : [];
        const recommendedAugments = st.teamUrl
          ? decodeJccTeamUrlHexes(st.teamUrl, hexCodeMap)
          : [];
        const earlyUnits = st.earlyTeamUrl
          ? decodeJccTeamUrl(st.earlyTeamUrl, heroCodeMap, equipCodeMap, chessIdMap, unitByName)
          : [];
        const open = cleanStrategyText(st.open);
        const core = cleanStrategyText(st.core);
        const earlyDesc = cleanStrategyText(st.earlyDesc);
        const midDesc = cleanStrategyText(st.midDesc);
        const finalDesc = cleanStrategyText(st.finalDesc);
        if (
          finalUnits.length ||
          earlyUnits.length ||
          recommendedAugments.length ||
          open ||
          core ||
          earlyDesc ||
          midDesc ||
          finalDesc
        ) {
          comp.strategy = {
            ...(finalUnits.length ? { finalUnits } : {}),
            ...(earlyUnits.length ? { earlyUnits } : {}),
            ...(recommendedAugments.length ? { recommendedAugments } : {}),
            ...(open ? { open } : {}),
            ...(core ? { core } : {}),
            ...(earlyDesc ? { earlyDesc } : {}),
            ...(midDesc ? { midDesc } : {}),
            ...(finalDesc ? { finalDesc } : {}),
          };
          continue;
        }
      }

      // Carry over known-good cached strategy if live fetch was skipped or throttled
      const cached = existingStrategyById.get(comp.strategyId);
      if (cached) {
        comp.strategy = cached.strategy;
        if (!comp.jccCode && cached.jccCode) {
          comp.jccCode = cached.jccCode;
        }
        carriedOverCount++;
      }
    }

    const withCodeCnt = mapped.filter((c) => c.jccCode).length;
    const withStratCnt = mapped.filter((c) => c.strategy).length;
    const withFinalPosCnt = mapped.filter((c) =>
      c.strategy?.finalUnits?.some((u) => u.pos != null)
    ).length;
    const withEarlyPosCnt = mapped.filter((c) =>
      c.strategy?.earlyUnits?.some((u) => u.pos != null)
    ).length;
    console.log(
      `Matched jccCode: ${withCodeCnt}/${mapped.length}, strategies: ${withStratCnt}/${uniqueStrategyIds.length} (live=${strategyById.size}, carried=${carriedOverCount}), finalPos: ${withFinalPosCnt}, earlyPos: ${withEarlyPosCnt}`
    );

    // Hard anti-degradation guard: never overwrite good data with a rate-limited broken scrape
    if (uniqueStrategyIds.length >= 10 && withFinalPosCnt < Math.floor(uniqueStrategyIds.length * 0.5)) {
      throw new Error(
        `Aborting sync: too few board positions decoded (${withFinalPosCnt}/${uniqueStrategyIds.length}); refusing to overwrite s19-meta.json with degraded data.`
      );
    }

    return { comps: mapped, suitTeamList };
  } finally {
    await browser.close();
  }
}

function buildMetaPayload(rawList, unitByName, augmentTierBundle = {}, unitEquipsBundle = {}) {
  const comps = rawList.map((c, idx) => {
    const carrySet = new Set(c.carries || []);
    const equipMap = c.unitEquips || {};
    const threeStarSet = new Set(c.threeStarUnits || []);
    const finalPosByName = new Map(
      (c.strategy?.finalUnits || [])
        .filter((fu) => fu.pos != null)
        .map((fu) => [fu.name, fu.pos])
    );
    const units = c.units.map((uName) => {
      if (!unitByName.has(uName)) {
        throw new Error(`Invalid unit "${uName}" in comp "${c.name}"`);
      }
      const equipIds = Array.isArray(equipMap[uName]) ? equipMap[uName] : [];
      const pos = finalPosByName.get(uName);
      return {
        name: uName,
        ...(carrySet.has(uName) ? { isCarry: true } : {}),
        ...(equipIds.length ? { equipIds } : {}),
        ...(threeStarSet.has(uName) ? { isThreeStar: true } : {}),
        ...(pos != null ? { pos } : {}),
      };
    });
    const unlockUnits = c.units.filter((uName) => Boolean(unitByName.get(uName)?.needUnlock));
    return {
      id: `jcc_${idx + 1}`,
      name: c.name,
      source: 'jcc',
      tier: c.tier,
      tierRank: TIER_RANK_MAP[c.tier] ?? 4,
      avgRank: c.avgRank,
      top4Rate: c.top4Rate,
      top1Rate: c.top1Rate,
      playRate: c.playRate,
      playstyle: c.playstyle || '',
      difficulty: c.difficulty || '',
      ...(c.jccCode ? { jccCode: c.jccCode } : {}),
      ...(c.strategyId ? { strategyId: c.strategyId } : {}),
      ...(c.strategy ? { strategy: c.strategy } : {}),
      units,
      hasSmeech: c.units.includes('史密奇'),
      unlockUnits,
    };
  });

  // Sort by tierRank asc, then avgRank asc (null last)
  comps.sort(
    (a, b) =>
      a.tierRank - b.tierRank ||
      (a.avgRank ?? 9.9) - (b.avgRank ?? 9.9) ||
      (b.top4Rate ?? 0) - (a.top4Rate ?? 0)
  );

  // Compute unitStrength across all 94 units
  const unitStrength = {};
  for (const [uName, u] of unitByName.entries()) {
    const base = COST_BASE_POWER[u.cost] ?? 50;
    let bonus = 0;
    let metaCount = 0;
    let bestCompName;
    let bestScoreWeight = -1;

    for (const c of comps) {
      const entry = c.units.find((x) => x.name === uName);
      if (!entry) continue;
      metaCount++;
      const tierWeight = c.tier === 'S' ? 9 : c.tier === 'A' ? 5.5 : c.tier === 'B' ? 2.5 : 1;
      const rankBonus = c.avgRank != null ? Math.max(0, (4.5 - c.avgRank) * 4) : 1;
      const carryBonus = entry.isCarry ? 5 : 0;
      const compContrib = tierWeight + rankBonus * 0.5 + carryBonus;
      bonus += compContrib * 0.55;
      if (compContrib > bestScoreWeight) {
        bestScoreWeight = compContrib;
        bestCompName = c.name;
      }
    }

    const score = Math.min(99, Math.max(35, Math.round(base + Math.min(24, bonus))));
    const tier = score >= 82 ? 'S' : score >= 68 ? 'A' : score >= 54 ? 'B' : 'C';
    unitStrength[uName] = {
      score,
      tier,
      metaCount,
      ...(bestCompName ? { bestCompName } : {}),
    };
  }

  return {
    meta: {
      updatedAt: new Date().toISOString(),
      source: 'jcc.datatft.com',
      version: augmentTierBundle.augmentTierVersion || '19.1',
      compCount: comps.length,
      ...(augmentTierBundle.augmentTierPlatform
        ? { augmentTierPlatform: augmentTierBundle.augmentTierPlatform }
        : {}),
      ...(augmentTierBundle.augmentTierVersion
        ? { augmentTierVersion: augmentTierBundle.augmentTierVersion }
        : {}),
      ...(unitEquipsBundle.unitEquips
        ? {
            unitEquipsUpdatedAt: new Date().toISOString(),
            unitEquipsSource: unitEquipsBundle.unitEquipsSource || 'jcc.datatft.com',
          }
        : {}),
    },
    comps,
    unitStrength,
    ...(augmentTierBundle.augmentTiers
      ? { augmentTiers: augmentTierBundle.augmentTiers }
      : {}),
    ...(unitEquipsBundle.unitEquips
      ? { unitEquips: unitEquipsBundle.unitEquips }
      : {}),
  };
}

function buildUnitEquipsBundle(s19Data, maps, suitTeamList = [], comps = [], existingMeta = null) {
  let datatftMap = suitTeamList.length
    ? parseDatatftSuitEquips(
        suitTeamList,
        s19Data,
        maps.chessIdMap,
        maps.equipIdMap,
        maps.equipKeyToIdMap
      )
    : new Map();

  // Carry over previous datatft suit ratings/artifacts/radiants if /comps/equip-suit was throttled
  if (datatftMap.size === 0 && existingMeta?.unitEquips) {
    for (const [uName, prof] of Object.entries(existingMeta.unitEquips)) {
      const m = new Map();
      for (const r of [
        ...(prof.common || []),
        ...(prof.artifacts || []),
        ...(prof.radiants || []),
        ...(prof.emblems || []),
      ]) {
        if (!r.tier) continue;
        m.set(r.equipId, {
          equipId: r.equipId,
          category: r.category,
          tier: r.tier,
          required: Boolean(r.required),
          delta: r.delta ?? null,
          avgRank: r.avgRank ?? null,
          sampleCount: r.sampleCount || 0,
          source: 'datatft',
        });
      }
      if (m.size) datatftMap.set(uName, m);
    }
    if (datatftMap.size > 0) {
      console.warn(
        `Warning: /comps/equip-suit returned 0 teams; carried over ${datatftMap.size} hero suit profiles from existing s19-meta.json.`
      );
    }
  }

  const unitEquips = buildDatatftUnitEquipProfiles(s19Data, datatftMap, comps);
  console.log(
    `Built pure jcc.datatft.com unitEquips: ${Object.keys(unitEquips).length} heroes (${
      Object.values(unitEquips).filter((p) => p.artifacts.length > 0).length
    } with artifacts, ${
      Object.values(unitEquips).filter((p) => p.radiants.length > 0).length
    } with radiants)`
  );
  return { unitEquips, unitEquipsSource: 'jcc.datatft.com' };
}

async function main() {
  const useSeed = process.argv.includes('--seed');
  const augmentTiersOnly = process.argv.includes('--augment-tiers-only');
  const refreshStrategies = process.argv.includes('--refresh-strategies');
  const repairStrategies = process.argv.includes('--repair-strategies');
  const s19Data = JSON.parse(fs.readFileSync(S19_DATA_PATH, 'utf-8'));
  const existingMeta = fs.existsSync(OUT_PUBLIC_PATH)
    ? JSON.parse(fs.readFileSync(OUT_PUBLIC_PATH, 'utf-8'))
    : null;
  const unitByName = new Map(s19Data.units.map((u) => [u.name, u]));

  const maps = await buildDatatftMaps();

  if (repairStrategies && existingMeta) {
    let repaired = 0;
    for (const comp of existingMeta.comps || []) {
      if (comp.jccCode) {
        comp.jccCode = normalizeJccCode(comp.jccCode);
      }
      if (!comp.strategyId) continue;
      const finalNames = new Set((comp.strategy?.finalUnits || []).filter((u) => u.pos != null).map((u) => u.name));
      const missingPos = (comp.units || []).some((u) => !finalNames.has(u.name));
      if (!missingPos && !refreshStrategies) continue;
      const res = await fetch('https://api.datatft.com/team/strategy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://jcc.datatft.com',
          Referer: 'https://jcc.datatft.com/',
        },
        body: JSON.stringify({ id: comp.strategyId, platform: 'jcc' }),
      });
      if (!res.ok) continue;
      const json = await res.json();
      const st = json?.data;
      if (json?.code !== 1 || Number(st?.id) !== comp.strategyId) continue;
      const freshCode = normalizeJccCode(st.jccCode);
      if (freshCode) comp.jccCode = freshCode;
      const finalUnits = st.teamUrl
        ? decodeJccTeamUrl(st.teamUrl, maps.heroCodeMap, maps.equipCodeMap, maps.chessIdMap, unitByName)
        : [];
      const recommendedAugments = st.teamUrl
        ? decodeJccTeamUrlHexes(st.teamUrl, maps.hexCodeMap)
        : [];
      const earlyUnits = st.earlyTeamUrl
        ? decodeJccTeamUrl(st.earlyTeamUrl, maps.heroCodeMap, maps.equipCodeMap, maps.chessIdMap, unitByName)
        : [];
      const open = cleanStrategyText(st.open);
      const core = cleanStrategyText(st.core);
      const earlyDesc = cleanStrategyText(st.earlyDesc);
      const midDesc = cleanStrategyText(st.midDesc);
      const finalDesc = cleanStrategyText(st.finalDesc);
      comp.strategy = {
        ...(finalUnits.length ? { finalUnits } : {}),
        ...(earlyUnits.length ? { earlyUnits } : {}),
        ...(recommendedAugments.length ? { recommendedAugments } : {}),
        ...(open ? { open } : {}),
        ...(core ? { core } : {}),
        ...(earlyDesc ? { earlyDesc } : {}),
        ...(midDesc ? { midDesc } : {}),
        ...(finalDesc ? { finalDesc } : {}),
      };
      const posMap = new Map(finalUnits.filter((u) => u.pos != null).map((u) => [u.name, u.pos]));
      comp.units = comp.units.map((u) => {
        const pos = posMap.get(u.name);
        if (pos != null) return { ...u, pos };
        const { pos: _drop, ...rest } = u;
        return rest;
      });
      repaired++;
      await new Promise((r) => setTimeout(r, 220));
    }
    existingMeta.meta = { ...existingMeta.meta, updatedAt: new Date().toISOString() };
    const jsonText = JSON.stringify(existingMeta, null, 2) + '\n';
    fs.writeFileSync(OUT_PUBLIC_PATH, jsonText, 'utf-8');
    const srcMetaPath = path.join(ROOT, 'src/data/s19-meta.json');
    if (fs.existsSync(srcMetaPath)) fs.writeFileSync(srcMetaPath, jsonText, 'utf-8');
    console.log(`Repaired ${repaired} strategies and synced public/data & src/data s19-meta.json.`);
    return;
  }

  const augmentTierBundle = await fetchAugmentTiers(maps.hexCodeMap);
  const tierCount = augmentTierBundle.augmentTiers
    ? Object.keys(augmentTierBundle.augmentTiers).length
    : 0;
  console.log(
    `Fetched ${tierCount} augment tiers (platform=${augmentTierBundle.augmentTierPlatform || 'none'}, ver=${augmentTierBundle.augmentTierVersion || '-'})`
  );

  if (augmentTiersOnly && fs.existsSync(OUT_PUBLIC_PATH)) {
    const existing = JSON.parse(fs.readFileSync(OUT_PUBLIC_PATH, 'utf-8'));
    existing.meta = {
      ...existing.meta,
      updatedAt: new Date().toISOString(),
      ...(augmentTierBundle.augmentTierPlatform
        ? { augmentTierPlatform: augmentTierBundle.augmentTierPlatform }
        : {}),
      ...(augmentTierBundle.augmentTierVersion
        ? { augmentTierVersion: augmentTierBundle.augmentTierVersion }
        : {}),
    };
    if (augmentTierBundle.augmentTiers) {
      existing.augmentTiers = augmentTierBundle.augmentTiers;
    }
    const jsonText = JSON.stringify(existing, null, 2) + '\n';
    fs.mkdirSync(path.dirname(OUT_PUBLIC_PATH), { recursive: true });
    fs.writeFileSync(OUT_PUBLIC_PATH, jsonText, 'utf-8');
    console.log('Updated augmentTiers on existing s19-meta.json.');
    return;
  }

  let rawList;
  let suitTeamList = [];
  if (useSeed) {
    rawList = SEED_JCC_COMPS;
    console.log(`Using verified JCC seed list (${rawList.length} comps)...`);
  } else {
    console.log('Fetching live JCC S19 comps from https://jcc.datatft.com/comps ...');
    const scraped = await scrapeLiveJccComps(unitByName, maps, existingMeta, refreshStrategies);
    rawList = scraped.comps;
    suitTeamList = scraped.suitTeamList || [];
    console.log(`Scraped ${rawList.length} live JCC S19 comps.`);
  }

  const basePayload = buildMetaPayload(rawList, unitByName, augmentTierBundle);
  const unitEquipsBundle = buildUnitEquipsBundle(
    s19Data,
    maps,
    suitTeamList,
    basePayload.comps,
    existingMeta
  );
  const payload = {
    ...basePayload,
    meta: {
      ...basePayload.meta,
      audit: reviewFeed(existingMeta?.comps||[],basePayload.comps,existingMeta?.meta?.audit),
      ...(unitEquipsBundle.unitEquips
        ? {
            unitEquipsUpdatedAt: new Date().toISOString(),
            unitEquipsSource: unitEquipsBundle.unitEquipsSource || 'jcc.datatft.com',
          }
        : {}),
    },
    ...(unitEquipsBundle.unitEquips ? { unitEquips: unitEquipsBundle.unitEquips } : {}),
  };
  const jsonText = JSON.stringify(payload, null, 2) + '\n';

  fs.mkdirSync(path.dirname(OUT_PUBLIC_PATH), { recursive: true });
  fs.writeFileSync(OUT_PUBLIC_PATH, jsonText, 'utf-8');
  const eqUnitCount = payload.unitEquips ? Object.keys(payload.unitEquips).length : 0;
  console.log(
    `Wrote s19-meta.json (${payload.comps.length} comps, ${Object.keys(payload.unitStrength).length} units scored, ${tierCount} augment tiers, ${eqUnitCount} unit equip profiles) to public/data.`
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
