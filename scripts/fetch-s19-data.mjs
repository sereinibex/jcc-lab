import fs from 'node:fs';
import path from 'node:path';

const MAOMI_STATIC_URL = 'https://maomitft.com/tft_s19_static_data.json';
const DATATFT_JCC_URL = 'https://jcc.datatft.com/assets/h5-data-cn-19-BDFwoaet.json';
const DATATFT_FALLBACK_URL = 'https://www.datatft.com/assets/h5-data-cn-19-BDFwoaet.json';
const MAOMI_ORIGIN = 'https://maomitft.com';

const ROOT = process.cwd();
const OUT_DATA_PATH = path.join(ROOT, 'src/data/s19-data.json');
const ASSETS_DIR = path.join(ROOT, 'public/assets');
const UNITS_DIR = path.join(ASSETS_DIR, 'units');
const TRAITS_DIR = path.join(ASSETS_DIR, 'traits');
const EMBLEMS_DIR = path.join(ASSETS_DIR, 'emblems');
const EQUIPS_DIR = path.join(ASSETS_DIR, 'equips');

const SPATULA = ['摇滚恶魔', '心之钢', '大触打击乐', '离子火花', 'K/DA', '海之歌', '五杀乐队', '古典乐'];
const PAN = ['法师', '护卫', '主唱', '音乐制作人', '舞者', '天才', '非主流', '迅击鼓手'];
const ELUSIVE = ['编舞师', '高能流行', '爵士乐', '主宰', '经纪人', '真实伤害'];

const RECIPE_PART = {
  摇滚恶魔: '拳套',
  心之钢: '锁子甲',
  大触打击乐: '巨人腰带',
  离子火花: '负极斗篷',
  'K/DA': '无用大棒',
  海之歌: '女神之泪',
  五杀乐队: '暴风大剑',
  古典乐: '反曲之弓',
  法师: '无用大棒',
  护卫: '锁子甲',
  主唱: '巨人腰带',
  音乐制作人: '暴风大剑',
  舞者: '负极斗篷',
  天才: '女神之泪',
  非主流: '拳套',
  迅击鼓手: '反曲之弓',
};

const EMBLEM_API = {
  法师: 'Arcanist',
  护卫: 'Bodyguard',
  编舞师: 'Choreographer',
  摇滚恶魔: 'DemonVision',
  主唱: 'Frontman',
  高能流行: 'GlitterBomb',
  心之钢: 'Heartsteel',
  音乐制作人: 'Hitmaker',
  大触打击乐: 'IllBeats',
  离子火花: 'IonicSpark',
  爵士乐: 'Jazz',
  主宰: 'Juggernaut',
  'K/DA': 'KDA',
  经纪人: 'Manager',
  舞者: 'Mosher',
  天才: 'Prodigy',
  海之歌: 'Oceansong',
  五杀乐队: 'Pentakill',
  非主流: 'Renegade',
  迅击鼓手: 'Swiftstriker',
  真实伤害: 'TrueDamage',
  古典乐: 'Virtuosos',
};

const STAT_TOKEN_MAP = {
  '【AP】': '法强',
  '【AD】': '攻击力',
  '【HP】': '生命值',
  '【ARMOR】': '护甲',
  '【MR】': '魔抗',
  '【AS】': '攻速',
  '【DA】': '伤害增幅',
  '【MP】': '法力值',
  '【CRIT】': '暴击率',
  '【SV】': '全能吸血',
  '【DR】': '伤害减免',
  '【CRITMULT】': '暴击伤害',
  '【MANAREGEN】': '法力回复',
  '【DIST】': '距离',
  '【GOLD】': '金币',
};

function normTrait(name) {
  return String(name || '').replace(/K\|DA/g, 'K/DA').trim();
}

function normUnitName(name) {
  return String(name || '').replace(/K\|DA/g, 'K/DA').trim();
}

function cleanRichText(raw) {
  let s = String(raw || '');
  if (!s) return '';
  s = s
    .replace(/K\|DA/g, 'K/DA')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<div\s+class=['"]skill-divider['"][^>]*>\s*<\/div>/gi, '\n')
    .replace(/<\/div>\s*<div\s+class=['"]skill-text-white2['"][^>]*>/gi, ' ')
    .replace(/<div\s+class=['"]skill-flex['"][^>]*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  for (const [token, cn] of Object.entries(STAT_TOKEN_MAP)) {
    s = s.split(token).join(cn);
  }

  return s
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')
    .trim();
}

function safeSlug(raw, fallback) {
  const s = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return s || fallback;
}

function parseBreakpoints(raw) {
  const nums = [];
  const matches = String(raw || '').match(/\d+/g);
  if (matches) {
    for (const m of matches) {
      const n = Number(m);
      if (n > 0) nums.push(n);
    }
  }
  return nums;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

async function downloadFile(url, destPath) {
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
    return { status: 'skipped', destPath };
  }
  const encodedUrl = encodeURI(url);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(encodedUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${encodedUrl}`);
      }
      const arrBuf = await res.arrayBuffer();
      fs.writeFileSync(destPath, Buffer.from(arrBuf));
      return { status: 'downloaded', destPath };
    } catch (err) {
      if (attempt === 3) return { status: 'failed', destPath, error: String(err) };
      await new Promise((r) => setTimeout(r, 300 * attempt));
    }
  }
}

async function runPool(tasks, concurrency = 10) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const current = idx++;
      results[current] = await tasks[current]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker()));
  return results;
}

async function discoverLatestDatatftDataUrls() {
  const urls = [];
  try {
    const html = await fetch('https://jcc.datatft.com/').then((r) => (r.ok ? r.text() : ''));
    const direct = html.match(/assets\/h5-data-cn-19-[a-zA-Z0-9_-]+\.json/);
    if (direct) {
      urls.push(`https://jcc.datatft.com/${direct[0]}`);
      urls.push(`https://www.datatft.com/${direct[0]}`);
    } else {
      const jsMatches = [...new Set([...html.matchAll(/assets\/[a-zA-Z0-9_.-]+\.js/g)].map((m) => m[0]))];
      const prioritized = [
        ...jsMatches.filter((f) => f.includes('h5-data-cn-19') || f.includes('h5-standalone')),
        ...jsMatches.filter((f) => !f.includes('h5-data-cn-19') && !f.includes('h5-standalone')),
      ];
      for (const jf of prioritized.slice(0, 6)) {
        const js = await fetch(`https://jcc.datatft.com/${jf}`).then((r) => (r.ok ? r.text() : ''));
        const m = js.match(/h5-data-cn-19-[a-zA-Z0-9_-]+\.json/);
        if (m) {
          urls.push(`https://jcc.datatft.com/assets/${m[0]}`);
          urls.push(`https://www.datatft.com/assets/${m[0]}`);
          break;
        }
      }
    }
  } catch {
    // fall back to static URLs below
  }
  urls.push(DATATFT_JCC_URL, DATATFT_FALLBACK_URL);
  return [...new Set(urls)];
}

async function fetchDatatftData() {
  const candidates = await discoverLatestDatatftDataUrls();
  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        const fileName = path.basename(new URL(url).pathname);
        console.log(`Loaded S19 static data from ${url}`);
        return { data: json, fileName };
      }
    } catch {
      // try next URL
    }
  }
  throw new Error('Failed to fetch h5-data-cn-19 from both jcc.datatft.com and www.datatft.com');
}

function mapEquipCategory(type2) {
  switch (type2) {
    case 'part':
      return 'part';
    case 'common':
      return 'common';
    case 'aoen':
      return 'aoen';
    case 'guangming':
      return 'guangming';
    case 'zhuanzhi':
    case 'zhuanzhiJgg':
    case 'zhuanzhi2':
      return 'emblem';
    case 'remove':
      return 'consumable';
    default:
      return 'other';
  }
}

const REWARD_TABLE_SPECS = [
  // 5 S19 Trait Reward Tables
  {
    rawKey: '超流行乐',
    id: 'glitterbomb',
    name: '高能流行（热力值奖励）',
    subtitle: '累计热力值解锁对应层数奖励（5 ~ 3750 热力值）',
    category: 'trait',
    traitName: '高能流行',
  },
  {
    rawKey: '真实伤害',
    id: 'truedamage',
    name: '真实伤害（珠光贵气奖励）',
    subtitle: '开启珠光贵气收菜奖励表（0 ~ 1000 层）',
    category: 'trait',
    traitName: '真实伤害',
  },
  {
    rawKey: '萨勒芬妮',
    id: 'seraphine',
    name: '独立音乐人 · 萨勒芬妮',
    subtitle: '累计升 3 星里程碑与各阶段战后赠送弈子概率',
    category: 'trait',
    traitName: '独立音乐人',
    heroName: '萨勒芬妮',
  },
  {
    rawKey: '8位电玩乐',
    id: '8bit',
    name: '8比特音乐 · 厄运小姐',
    subtitle: '累计高分奖励表（50,000 ~ 1,000,000 分）',
    category: 'trait',
    traitName: '8比特音乐',
    heroName: '厄运小姐',
  },
  {
    rawKey: '探戈灵魂',
    id: 'tango',
    name: '探戈 · 崔斯特',
    subtitle: '手牌 3 / 4 / 5 张同花或同名牌奖励表',
    category: 'trait',
    traitName: '探戈',
    heroName: '崔斯特',
  },
  // 1 Season Mechanic Table
  {
    rawKey: '节拍降临',
    id: 'beatdrop',
    name: '节拍降临（赛季机制）',
    subtitle: '普通奖励（82%）与高品质奖励（18%）掉落概率',
    category: 'mechanic',
  },
  // 15 Augment Reward Tables
  {
    rawKey: '羁绊天梯',
    id: 'traitladder',
    name: '羁绊天梯',
    subtitle: '激活不同数量羁绊（2 ~ 14 个）对应奖励',
    category: 'augment',
  },
  {
    rawKey: '挖掘宝藏',
    id: 'unearthed',
    name: '挖掘宝藏',
    subtitle: '选取奖励与阶段 2 ~ 6 普通 / 特殊奖励掉落',
    category: 'augment',
  },
  {
    rawKey: '秘籍口令',
    id: 'cheatcode',
    name: '作弊码（I / II / III）',
    subtitle: '各阶段白银「作弊码」/ 黄金「作弊码 II」/ 棱彩「作弊码 III」完成指令对应奖励',
    category: 'augment',
  },
  {
    rawKey: '金色星光秀',
    id: 'staroftheshow',
    name: '大明星（金色星光秀）',
    subtitle: '可选英雄 + 对应纹章组合奖励表',
    category: 'augment',
  },
  {
    rawKey: '水乳交融',
    id: 'westicktogether',
    name: '水乳交融',
    subtitle: '按对局可选转职纹章列表',
    category: 'augment',
  },
  {
    rawKey: '金蛋',
    id: 'goldenegg',
    name: '金蛋',
    subtitle: '金蛋孵化随机奖励组合概率表',
    category: 'augment',
  },
  {
    rawKey: '混沌召唤',
    id: 'calltochaos',
    name: '混沌召唤',
    subtitle: '混沌召唤全部 9 种随机奖励概率',
    category: 'augment',
  },
  {
    rawKey: '征战之路',
    id: 'warpath',
    name: '征战之路',
    subtitle: '选取奖励与造成 80 点玩家伤害宝箱奖励',
    category: 'augment',
  },
  {
    rawKey: '远征',
    id: 'expedition',
    name: '远征',
    subtitle: '远征宝箱奖励概率分布',
    category: 'augment',
  },
  {
    rawKey: '轻量魔法投掷jcc',
    id: 'slightlymagicroll',
    name: '轻量魔法投掷',
    subtitle: '骰子点数对应奖励表',
    category: 'augment',
  },
  {
    rawKey: '魔法投掷',
    id: 'magicroll',
    name: '魔法投掷',
    subtitle: '骰子点数对应奖励表',
    category: 'augment',
  },
  {
    rawKey: '意料之中的意外',
    id: 'expectedunexpectedness',
    name: '意料之中的意外',
    subtitle: '阶段 2 / 3 / 4 随机点数奖励表',
    category: 'augment',
  },
  {
    rawKey: '前线地基19',
    id: 'frontlinefoundation',
    name: '前线地基',
    subtitle: '完成条件奖励装备概率',
    category: 'augment',
  },
  {
    rawKey: '后排蓝图19',
    id: 'backlineblueprint',
    name: '后排蓝图',
    subtitle: '完成条件奖励装备概率',
    category: 'augment',
  },
  {
    rawKey: '扩展包',
    id: 'boosterpack',
    name: '扩展包',
    subtitle: '白银 / 黄金 / 棱彩扩展包开启奖励',
    category: 'augment',
  },
];

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeRewardLabel(rawLabel, tableId) {
  const s = String(rawLabel || '').trim();
  if (!s) {
    if (tableId === 'slightlymagicroll' || tableId === 'magicroll') {
      return '点数对应奖励';
    }
    return '奖励列表';
  }
  if (tableId === 'boosterpack') {
    if (s === '-') return '白银扩展包';
    if (s === '+') return '黄金扩展包';
    if (s === '++') return '棱彩扩展包';
  }
  if (tableId === 'truedamage' && /^\d+$/.test(s)) {
    return `${s} 层`;
  }
  if (tableId === '8bit' && /^\d+$/.test(s)) {
    return `${Number(s).toLocaleString('en-US')} 分`;
  }
  if (tableId === 'tango' && /^[A-Za-z][^·]*·\s*/.test(s)) {
    return s.replace(/^[A-Za-z][^·]*·\s*/, '彩蛋 · ');
  }
  if (tableId === 'cheatcode') {
    return s.replace(/秘籍口令/g, '作弊码');
  }
  if (/^\d+\s+Traits$/i.test(s)) {
    return s.replace(/Traits/i, '个羁绊');
  }
  return s;
}

function consolidateRewards(rewards) {
  const result = [];
  const mergeableIdxByKey = new Map();

  for (const rw of rewards) {
    const canMerge =
      !/^\d/.test(rw.title) &&
      (rw.count == null || /^\d+$/.test(String(rw.count).trim()));
    if (!canMerge) {
      result.push(rw);
      continue;
    }

    const key = `${rw.title}|${rw.equipId ?? ''}|${rw.heroName ?? ''}|${rw.star ?? ''}`;
    const existingIdx = mergeableIdxByKey.get(key);
    const addCount = rw.count != null ? Number(String(rw.count).trim()) : 1;

    if (existingIdx != null) {
      const existing = result[existingIdx];
      const curCount = existing.count != null ? Number(String(existing.count).trim()) : 1;
      existing.count = curCount + addCount;
    } else {
      mergeableIdxByKey.set(key, result.length);
      result.push({
        ...rw,
        ...(rw.count != null ? { count: addCount } : {}),
      });
    }
  }

  return result;
}

function extractBalancedArray(source, startIdx) {
  let depth = 0;
  let inStr = null;
  let esc = false;
  for (let i = startIdx; i < source.length; i++) {
    const ch = source[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (inStr) {
      if (ch === '\\') esc = true;
      else if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return source.slice(startIdx, i + 1);
      }
    }
  }
  return null;
}

async function fetchJccRewardTables(unitsByChessId) {
  const html = await fetch('https://jcc.datatft.com/').then((r) => {
    if (!r.ok) throw new Error(`Failed jcc root HTML: ${r.status}`);
    return r.text();
  });
  const indexMatch = html.match(/\/assets\/index-[^"']+\.js/);
  if (!indexMatch) throw new Error('Could not find JCC index bundle URL');
  const indexJs = await fetch(`https://jcc.datatft.com${indexMatch[0]}`).then((r) => {
    if (!r.ok) throw new Error(`Failed index JS: ${r.status}`);
    return r.text();
  });
  const bsMatch = indexJs.match(/assets\/bootstrap-[^"']+\.js/);
  if (!bsMatch) throw new Error('Could not find JCC bootstrap bundle URL');
  const bootstrapJs = await fetch(`https://jcc.datatft.com/${bsMatch[0]}`).then((r) => {
    if (!r.ok) throw new Error(`Failed bootstrap JS: ${r.status}`);
    return r.text();
  });

  const tables = [];
  for (const spec of REWARD_TABLE_SPECS) {
    const re = new RegExp(`(?:^|[,{])(?:"${escapeRegExp(spec.rawKey)}"|${escapeRegExp(spec.rawKey)}):\\[`);
    const m = bootstrapJs.match(re);
    if (!m) {
      throw new Error(`Missing S19 reward table in JCC bundle: ${spec.rawKey}`);
    }
    const arrStart = bootstrapJs.indexOf('[', m.index);
    const arrLiteral = extractBalancedArray(bootstrapJs, arrStart);
    if (!arrLiteral) {
      throw new Error(`Failed to parse array for reward table: ${spec.rawKey}`);
    }
    const rawTiers = new Function(`return ${arrLiteral}`)();
    const tiers = rawTiers.map((t) => ({
      label: normalizeRewardLabel(t.label, spec.id),
      options: (t.list || []).map((opt) => {
        const desc = opt.desc != null ? String(opt.desc).trim() : '';
        const mappedRewards = (opt.rewards || []).map((rw) => {
          const heroName =
            rw.heroId != null ? unitsByChessId.get(Number(rw.heroId)) : undefined;
          const rawTitle = String(rw.title || '').trim();
          const title =
            rw.icon === 'hp' && /^\+\d+$/.test(rawTitle)
              ? `弈子们获得${rawTitle.slice(1)}生命值`
              : rawTitle;
          // Fix upstream jcc.datatft.com typo: Call to Chaos gives 1 Radiant Lucky Item Chest (+8g + remover), not 3.
          let count = rw.count;
          if (spec.id === 'calltochaos' && Number(rw.equipId) === 32312 && Number(count) === 3) {
            count = 1;
          }
          return {
            title,
            ...(count != null ? { count } : {}),
            ...(rw.equipId != null ? { equipId: Number(rw.equipId) } : {}),
            ...(heroName ? { heroName } : {}),
            ...(rw.tier != null ? { star: Number(rw.tier) } : {}),
          };
        });
        return {
          ...(opt.percent ? { percent: String(opt.percent).trim() } : {}),
          ...(desc ? { desc } : {}),
          rewards: consolidateRewards(mappedRewards),
        };
      }),
    }));

    tables.push({
      id: spec.id,
      name: spec.name,
      subtitle: spec.subtitle,
      category: spec.category,
      ...(spec.traitName ? { traitName: spec.traitName } : {}),
      ...(spec.heroName ? { heroName: spec.heroName } : {}),
      tiers,
    });
  }
  return tables;
}

function buildMaomiSkeletonFromExisting(existing) {
  if (!existing || !Array.isArray(existing.units) || !Array.isArray(existing.traits)) {
    return null;
  }
  const ensemble = existing.ensemble || {};
  return {
    meta: { version: existing.meta?.version || 's19' },
    units: existing.units.map((u) => ({
      pbe_id: u.id,
      api_name: u.id,
      name: u.name,
      name_en: u.nameEn || '',
      cost: u.cost,
      traits: Array.isArray(u.races) ? u.races : u.traits || [],
      classes: Array.isArray(u.classes) ? u.classes : [],
      aliases: Array.isArray(u.aliases) ? u.aliases : [],
      need_unlock: Boolean(u.needUnlock),
      unlock: u.unlockDesc || '',
      abilityName: u.abilityName || '',
      abilityDesc: u.abilityDesc || '',
      _localIcon: u.icon || '',
    })),
    traits: existing.traits.map((t) => ({
      api_name: t.id,
      name: t.name,
      type: t.type,
      breakpoints: t.breakpointsRaw || (Array.isArray(t.breakpoints) ? t.breakpoints.join('/') : ''),
      desc: t.desc || '',
      _localIcon: t.icon || '',
      ...(t.name === '合奏'
        ? {
            pool: Array.isArray(ensemble.pool) ? ensemble.pool : [],
            lineups: Array.isArray(ensemble.lineups)
              ? ensemble.lineups.map((lu) => ({ n: lu.label, units: lu.units || [] }))
              : [],
          }
        : {}),
    })),
  };
}

async function fetchMaomiStaticData(existingData) {
  console.log('Fetching S19 static dataset from maomitft...');
  try {
    const res = await fetch(MAOMI_STATIC_URL, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
        Referer: 'https://maomitft.com/',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    const fallback = buildMaomiSkeletonFromExisting(existingData);
    if (fallback) {
      console.warn(
        `Warning: maomitft fetch failed (${err instanceof Error ? err.message : err}); falling back to existing local s19-data.json skeleton.`
      );
      return fallback;
    }
    throw new Error(`Failed maomitft fetch (${err instanceof Error ? err.message : err}) and no local skeleton available`);
  }
}

async function main() {
  const ifChangedOnly = process.argv.includes('--if-changed');
  ensureDir(path.dirname(OUT_DATA_PATH));
  ensureDir(UNITS_DIR);
  ensureDir(TRAITS_DIR);
  ensureDir(EMBLEMS_DIR);
  ensureDir(EQUIPS_DIR);

  let existingData = null;
  let existingMeta = null;
  if (fs.existsSync(OUT_DATA_PATH)) {
    try {
      existingData = JSON.parse(fs.readFileSync(OUT_DATA_PATH, 'utf-8'));
      existingMeta = existingData?.meta || null;
    } catch {
      existingData = null;
      existingMeta = null;
    }
  }

  console.log('Checking latest S19 static dataset from jcc.datatft.com...');
  const { data: datatft, fileName: datatftFile } = await fetchDatatftData();
  const datatftUpdateTime = String(datatft.databaseUpdateTime || '');

  if (
    ifChangedOnly &&
    existingMeta &&
    existingMeta.datatftFile === datatftFile &&
    existingMeta.datatftUpdateTime === datatftUpdateTime
  ) {
    console.log(
      `No S19 static data change (still ${datatftFile}, databaseUpdateTime=${datatftUpdateTime}). Skipping.`
    );
    return;
  }

  const maomi = await fetchMaomiStaticData(existingData);

  // Build datatft lookup by normalized name + disambiguation for Akali
  const dtByName = new Map();
  for (const h of datatft.heros19 || []) {
    const key = String(h.key || '');
    let name = normUnitName(h.displayName);
    if (name === '阿卡丽') {
      if (key.includes('KDA')) name = '阿卡丽 (K/DA)';
      else if (key.includes('TrueDamage')) name = '阿卡丽 (真实伤害)';
    }
    dtByName.set(name, h);
  }

  // Build datatft trait metadata + SVG icon lookup
  const dtTraitByName = new Map();
  const dtTraitIconByName = new Map();
  const h5Icons = datatft.h5TraitIcons || {};
  for (const t of [...(datatft.races19 || []), ...(datatft.jobs19 || [])]) {
    const tName = normTrait(t.name);
    dtTraitByName.set(tName, t);
    const svgObj = t.alias ? h5Icons[`custom-trait-${t.alias}`] || h5Icons[t.alias] : null;
    if (svgObj && svgObj.body) {
      dtTraitIconByName.set(tName, svgObj);
    }
  }

  const downloadTasks = [];

  // Process units
  const units = [];
  const usedIds = new Set();
  for (let i = 0; i < (maomi.units || []).length; i++) {
    const u = maomi.units[i];
    const name = normUnitName(u.name);
    const dt = dtByName.get(name);
    let id = safeSlug(u.pbe_id || u.api_name || (dt && dt.key), `unit_${i}`);
    if (usedIds.has(id)) id = `${id}_${i}`;
    usedIds.add(id);

    const races = (u.traits || []).map(normTrait);
    const classes = (u.classes || []).map(normTrait);
    const traits = Array.from(new Set([...races, ...classes]));

    const aliasSet = new Set();
    for (const a of u.aliases || []) if (a) aliasSet.add(String(a).trim());
    if (dt) {
      for (const a of dt.otherNames || []) if (a) aliasSet.add(String(a).trim());
      if (dt.nickname) aliasSet.add(String(dt.nickname).trim());
      if (dt.title) aliasSet.add(String(dt.title).trim());
      if (dt.namePinyin) aliasSet.add(String(dt.namePinyin).trim());
      if (dt.searchNames && Array.isArray(dt.searchNames.CN)) {
        for (const a of dt.searchNames.CN) if (a) aliasSet.add(String(a).trim());
      }
    }
    if (u.name_en) aliasSet.add(String(u.name_en).trim());
    aliasSet.delete(name);

    const tftCode = dt && dt.tftCode ? String(dt.tftCode).toLowerCase().padStart(3, '0') : '';
    const plannerDecimal = tftCode ? parseInt(tftCode, 16) : 0;
    const jccCode = dt && dt.code ? String(dt.code) : '';

    const remoteIconPath = u.squareIcon || u.icon || '';
    const ext = path.extname((u._localIcon || remoteIconPath).split('?')[0]) || '.jpg';
    const localFileName = `${id}${ext}`;
    const localRelIcon = u._localIcon || `./assets/units/${localFileName}`;
    if (remoteIconPath) {
      const remoteUrl = remoteIconPath.startsWith('http') ? remoteIconPath : `${MAOMI_ORIGIN}${remoteIconPath}`;
      downloadTasks.push(() => downloadFile(remoteUrl, path.join(UNITS_DIR, localFileName)));
    }

    const unlockDesc = cleanRichText((dt && dt.unlockDesc) || u.unlock || '');
    const abilityName = String((dt && dt.skillName) || u.abilityName || u.skill_name || '');
    const abilityDesc = cleanRichText((dt && dt.skillDetail2) || u.abilityDesc || u.skill_desc || '');

    const REC_EQUIP_OVERRIDES = {
      纳什男爵: [529, 618, 613], // 汲取剑、斯特拉克的挑战护手、泰坦的坚决
    };
    const recEquips = REC_EQUIP_OVERRIDES[name]
      ? REC_EQUIP_OVERRIDES[name]
      : dt && dt.recEquip
        ? String(dt.recEquip)
            .split(',')
            .map((x) => Number(x.trim()))
            .filter((n) => Number.isFinite(n) && n > 0)
        : [];

    const specialSkills =
      dt && Array.isArray(dt.specialSkills) && dt.specialSkills.length > 0
        ? dt.specialSkills.map((sk) => ({
            skillName: String(sk.skillName || ''),
            skillDetail: cleanRichText(sk.skillDetail || ''),
            ...(sk.role ? { role: String(sk.role) } : {}),
          }))
        : undefined;

    const stats = dt
      ? {
          hp: String(dt.lifeData || ''),
          ad: String(dt.attackData || ''),
          armor: Number(dt.armor) || 0,
          mr: Number(dt.spellBlock) || 0,
          as: String(dt.attackSpeed || ''),
          range: Number(dt.attackRange) || 1,
          startMana: Number(dt.startMagic) || 0,
          maxMana: Number(dt.magic) || 0,
        }
      : undefined;

    units.push({
      id,
      name,
      nameEn: String(u.name_en || ''),
      cost: Number(u.cost) || 1,
      traits,
      races,
      classes,
      aliases: Array.from(aliasSet),
      needUnlock: Boolean(u.need_unlock),
      unlockDesc,
      slots: name === '纳什男爵' ? 2 : 1,
      tftCode,
      plannerDecimal,
      jccCode,
      abilityName,
      abilityDesc,
      icon: localRelIcon,
      ...(dt && dt.chessId ? { chessId: Number(dt.chessId) } : {}),
      ...(dt && dt.title ? { title: String(dt.title) } : {}),
      ...(dt && dt.role ? { role: String(dt.role) } : {}),
      ...(dt && dt.roleKey ? { roleKey: String(dt.roleKey) } : {}),
      ...(stats ? { stats } : {}),
      ...(recEquips.length ? { recEquips } : {}),
      ...(specialSkills ? { specialSkills } : {}),
    });
  }

  // Map trait -> belonging units sorted by cost asc
  const unitsByTrait = new Map();
  for (const u of units) {
    for (const tr of u.traits) {
      if (!unitsByTrait.has(tr)) unitsByTrait.set(tr, []);
      unitsByTrait.get(tr).push(u);
    }
  }
  for (const list of unitsByTrait.values()) {
    list.sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));
  }

  // Process traits (preserving exact 48 traits for solver compatibility)
  const traits = [];
  let ensembleRaw = null;
  for (let i = 0; i < (maomi.traits || []).length; i++) {
    const t = maomi.traits[i];
    const name = normTrait(t.name);
    if (name === '合奏') ensembleRaw = t;

    const svgObj = dtTraitIconByName.get(name);
    const dtTrait = dtTraitByName.get(name);
    const unitNames = (unitsByTrait.get(name) || []).map((u) => u.name);

    const isMultiUnitNonUniqueInJcc =
      t.type === '独占' &&
      unitNames.length > 1 &&
      !/_UniqueTrait$/i.test(String(dtTrait?.key || t.api_name || ''));
    const type = isMultiUnitNonUniqueInJcc
      ? '种族'
      : t.type === '独占'
        ? '独占'
        : t.type === '种族'
          ? '种族'
          : '职业';
    const breakpoints = parseBreakpoints(t.breakpoints);
    const min = breakpoints.length > 0 ? breakpoints[0] : 0;
    const isUnique = type === '独占';
    // Follow JCC classification: multi-unit non-unique traits like R&B count toward Smeech (TFT had a bug)
    const isExcludedFromSmeech = isUnique || name === '神秘乐器';
    const isStarTrait = name === 'K/DA';

    const apiKey = EMBLEM_API[name] || safeSlug(t.api_name || name, `trait_${i}`);
    const remoteIconPath = t.icon || '';
    const ext = path.extname((t._localIcon || remoteIconPath).split('?')[0]) || '.png';
    const localFileName = `${apiKey}${ext}`;
    const localRelIcon = t._localIcon || `./assets/traits/${localFileName}`;
    if (remoteIconPath) {
      const remoteUrl = remoteIconPath.startsWith('http') ? remoteIconPath : `${MAOMI_ORIGIN}${remoteIconPath}`;
      downloadTasks.push(() => downloadFile(remoteUrl, path.join(TRAITS_DIR, localFileName)));
    }

    const introduce = dtTrait?.introduce ? cleanRichText(dtTrait.introduce) : cleanRichText(t.desc || '');
    const levels = Array.isArray(dtTrait?.level)
      ? dtTrait.level.map((lv) => ({
          level: Number(lv.level) || 0,
          style: Number(lv.levelStyle) || 1,
          desc: cleanRichText(lv.levelDesc || ''),
        }))
      : undefined;

    traits.push({
      id: apiKey,
      name,
      type,
      breakpoints,
      breakpointsRaw: String(t.breakpoints || ''),
      min,
      desc: introduce || normTrait(t.desc || ''),
      isUnique,
      isExcludedFromSmeech,
      isStarTrait,
      icon: localRelIcon,
      ...(svgObj ? { svgViewBox: svgObj.viewBox, svgBody: svgObj.body } : {}),
      ...(introduce ? { introduce } : {}),
      ...(levels && levels.length ? { levels } : {}),
      ...(unitNames.length ? { unitNames } : {}),
    });
  }

  // Process ensemble
  const ensembleTrait = traits.find((t) => t.name === '合奏');
  const ensemble = {
    name: '合奏',
    min: ensembleTrait ? ensembleTrait.min : 3,
    icon: ensembleTrait ? ensembleTrait.icon : './assets/traits/ensemble.png',
    pool: ((ensembleRaw && ensembleRaw.pool) || []).map(normUnitName),
    lineups: ((ensembleRaw && ensembleRaw.lineups) || []).map((lu, idx) => ({
      id: idx + 1,
      label: String(lu.n || `组合 ${idx + 1}`),
      units: (lu.units || []).map(normUnitName),
    })),
  };

  // Process emblems
  const emblems = [];
  const categories = [
    ['spatula', SPATULA],
    ['pan', PAN],
    ['elusive', ELUSIVE],
  ];
  for (const [category, list] of categories) {
    for (const trait of list) {
      const apiName = EMBLEM_API[trait];
      const localFileName = `DA_${apiName}19_Emblem.png`;
      const remoteUrl = `${MAOMI_ORIGIN}/s19_preview_assets/emblem_icons/${localFileName}`;
      downloadTasks.push(() => downloadFile(remoteUrl, path.join(EMBLEMS_DIR, localFileName)));
      emblems.push({
        trait,
        category,
        recipePart: RECIPE_PART[trait] || '',
        apiName,
        icon: `./assets/emblems/${localFileName}`,
      });
    }
  }

  // Process equips (156 items from datatft)
  const equips = [];
  for (const e of datatft.equips19 || []) {
    const id = Number(e.equipId);
    if (!Number.isFinite(id)) continue;
    const category = mapEquipCategory(e.type2);
    const name = String(e.jccname || e.name || '').trim();
    const tftName = String(e.name || name).trim();
    const nickname = String(e.nickname || '').trim();
    const aliasSet = new Set();
    for (const a of e.otherNames || []) if (a) aliasSet.add(String(a).trim());
    if (e.searchNames) {
      for (const list of Object.values(e.searchNames)) {
        if (Array.isArray(list)) {
          for (const a of list) if (a) aliasSet.add(String(a).trim());
        }
      }
    }
    aliasSet.delete(name);

    const formula = e.formula
      ? String(e.formula)
          .split(',')
          .map((x) => Number(x.trim()))
          .filter((n) => Number.isFinite(n) && n > 0)
      : [];

    const remoteId = id === 529 || id === 1529 ? `${id}x` : `${id}`;
    const localFileName = `${id}.png`;
    const localRelIcon = `./assets/equips/${localFileName}`;
    downloadTasks.push(() =>
      downloadFile(
        `https://static.datatft.com/images/equips/${remoteId}.png`,
        path.join(EQUIPS_DIR, localFileName)
      )
    );

    equips.push({
      id,
      name,
      tftName,
      nickname,
      aliases: Array.from(aliasSet),
      category,
      formula,
      effectAttr: cleanRichText(e.effectAttr || ''),
      effect: cleanRichText(e.effect || ''),
      icon: localRelIcon,
    });
  }

  // Process augments (hexs19: [silver, gold, prismatic])
  const augments = [];
  const tierNames = ['silver', 'gold', 'prismatic'];
  const hexsGroups = Array.isArray(datatft.hexs19) ? datatft.hexs19 : [];
  hexsGroups.forEach((group, tierIdx) => {
    const tier = tierNames[tierIdx] || 'silver';
    for (const h of group || []) {
      const name = String(h.name || '').trim();
      if (!name) continue;
      const aliasSet = new Set();
      if (h.searchNames) {
        for (const list of Object.values(h.searchNames)) {
          if (Array.isArray(list)) {
            for (const a of list) if (a) aliasSet.add(String(a).trim());
          }
        }
      }
      aliasSet.delete(name);
      augments.push({
        id: String(h.hexId || h.code || `${tier}_${name}`),
        name,
        tier,
        rounds: Array.isArray(h.round) ? h.round.map(String) : [],
        desc: cleanRichText(h.desc || ''),
        aliases: Array.from(aliasSet),
      });
    }
  });

  // Process reference data (shop odds, pool sizes, exp, roles)
  const rawRates = Array.isArray(datatft.rates19) ? datatft.rates19 : [];
  const shopRates = [];
  for (let lv = 2; lv <= 10; lv++) {
    const start = (lv - 2) * 5;
    const probs = rawRates.slice(start, start + 5).map(String);
    if (probs.length === 5) {
      shopRates.push({ level: lv, probs });
    }
  }

  const reference = {
    levelExps: Array.isArray(datatft.exps19) ? datatft.exps19.map(Number) : [],
    poolSizes: Array.isArray(datatft.quantitys19) ? datatft.quantitys19.map(Number) : [],
    shopRates,
    roles: Array.isArray(datatft.roles19)
      ? datatft.roles19.map((r) => ({
          key: String(r.key || ''),
          name: String(r.name || ''),
          desc: cleanRichText(r.desc || ''),
        }))
      : [],
  };

  const unitsByChessId = new Map();
  for (const u of units) {
    if (u.chessId) unitsByChessId.set(u.chessId, u.name);
  }
  const rewardTables = await fetchJccRewardTables(unitsByChessId);

  const outData = {
    meta: {
      version: String((maomi.meta && maomi.meta.version) || 's19'),
      updatedAt: new Date().toISOString(),
      targetTraits: 9,
      datatftFile,
      datatftUpdateTime,
    },
    units,
    traits,
    ensemble,
    emblems,
    equips,
    augments,
    reference,
    rewardTables,
  };

  fs.writeFileSync(OUT_DATA_PATH, JSON.stringify(outData, null, 2), 'utf-8');
  console.log(
    `Wrote ${OUT_DATA_PATH}: ${units.length} units (${units.filter((u) => u.needUnlock).length} unlockable), ${traits.length} traits, ${equips.length} equips, ${augments.length} augments, ${emblems.length} emblems, ${rewardTables.length} rewardTables.`
  );

  console.log(`Downloading/checking ${downloadTasks.length} offline image assets...`);
  const dlResults = await runPool(downloadTasks, 12);
  const downloaded = dlResults.filter((r) => r.status === 'downloaded').length;
  const skipped = dlResults.filter((r) => r.status === 'skipped').length;
  const failed = dlResults.filter((r) => r.status === 'failed');
  console.log(`Assets complete: ${downloaded} downloaded, ${skipped} cached, ${failed.length} failed.`);
  if (failed.length > 0) {
    console.warn('Failed downloads:', failed.slice(0, 10));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
