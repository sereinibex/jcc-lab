const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'zh-CN,zh;q=0.9',
};

const TIER_RANK_MAP = { S: 1, A: 2, B: 3, C: 4, D: 5 };

export const HERO_AUGMENT_RULES = [
  ['安妮', /举高点|提伯斯|看不到舞台|安妮专属|安妮强化/],
  ['凯南', /他是电|他是光|凯南专属|凯南强化/],
  ['奥拉夫', /狂斧渐强音|奥拉夫专属|奥拉夫强化/],
  ['瑟提', /爆梗重拳|瑟提专属|瑟提强化/],
  ['雷克顿', /救生员值班中|雷克顿专属|鳄鱼专属|雷克顿强化/],
  ['伊莉丝', /齿痕|蜘蛛专属|伊莉丝专属|伊利丝专属|伊莉丝强化|伊利丝强化/],
  ['莉莉娅', /我又蹦又唱|莉莉娅专属|莉莉娅强化/],
  ['卢锡安', /爵士专属卢锡安|卢锡安专属|卢锡安强化/],
  ['娑娜', /合奏十七|琴女17|十七琴女|合奏娑娜/],
];

const TITLE_NICKNAME_MAP = [
  [/天使/, '凯尔'],
  [/男枪/, '格雷福斯'],
  [/蚂蚱/, '玛尔扎哈'],
  [/月男/, '厄斐琉斯'],
  [/牛头|阿罗拉|阿萝拉/, '阿萝拉'],
  [/\bVN\b|vn|薇恩/i, '薇恩'],
  [/\bEZ\b|ez|伊泽瑞尔/i, '伊泽瑞尔'],
  [/塞纳|赛娜/, '赛娜'],
  [/琴女|娑娜/, '娑娜'],
  [/寒冰|艾希/, '艾希'],
  [/露露|璐璐/, '璐璐'],
  [/武器|贾克斯/, '贾克斯'],
  [/鳄鱼|雷克顿/, '雷克顿'],
  [/蜘蛛|伊莉丝|伊利丝/, '伊莉丝'],
  [/狗头|内瑟斯/, '内瑟斯'],
  [/猫咪|悠米/, '悠米'],
  [/霞/, '霞'],
];

const EQUIP_NAME_ALIAS = {
  暴风之剑: '暴风大剑',
  朔极之矛: '朔极之矛',
  蓝霸符: '蓝霸符',
  最后的轻语: '最后的轻语',
  锐利之刃: '死亡之刃',
  水银饰带: '水银',
  海克斯科技枪刃: '海克斯科技枪刃',
  灭世者的死亡之帽: '灭世者的死亡之帽',
  泰坦的坚决: '泰坦的坚决',
  适应性头盔: '适应性头盔',
};

function cleanText(raw) {
  return String(raw || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractBalancedArray(src, startIdx) {
  if (startIdx < 0 || src[startIdx] !== '[') return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = startIdx; i < src.length; i++) {
    const ch = src[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (inStr) {
      if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) return src.slice(startIdx, i + 1);
    }
  }
  return null;
}

function extractBalancedObject(src, startIdx) {
  if (startIdx < 0 || src[startIdx] !== '{') return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = startIdx; i < src.length; i++) {
    const ch = src[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (inStr) {
      if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return src.slice(startIdx, i + 1);
    }
  }
  return null;
}

function parseBoardLocation(rawLoc) {
  if (rawLoc == null) return undefined;
  const m = String(rawLoc).match(/(\d+)\s*[,，]\s*(\d+)/);
  if (!m) return undefined;
  const row = Number(m[1]);
  const col = Number(m[2]);
  if (row >= 1 && row <= 4 && col >= 1 && col <= 7) {
    return (row - 1) * 7 + (col - 1);
  }
  return undefined;
}

export function getHeroAugmentKey(name) {
  const s = String(name || '');
  for (const [hero, re] of HERO_AUGMENT_RULES) {
    if (re.test(s)) return hero;
  }
  return null;
}

export function buildHeroNormalizer(s19Data) {
  const validNames = new Set(s19Data.units.map((u) => u.name));
  const aliasMap = new Map();
  for (const u of s19Data.units) {
    aliasMap.set(u.name, u.name);
    const shortBase = u.name.split('·')[0].trim();
    if (shortBase.length >= 2 && !aliasMap.has(shortBase)) {
      aliasMap.set(shortBase, u.name);
    }
    for (const a of u.aliases || []) {
      const k = String(a || '').trim();
      if (k && !aliasMap.has(k)) aliasMap.set(k, u.name);
    }
  }

  return function normalizeHeroName(rawName, contextTraits = []) {
    const s = String(rawName || '').trim();
    if (!s) return null;
    if (validNames.has(s)) return s;
    if (s === '阿卡丽') {
      const traitText = contextTraits.join(' ');
      if (/真实伤害|TrueDamage/i.test(traitText) && validNames.has('阿卡丽 (真实伤害)')) {
        return '阿卡丽 (真实伤害)';
      }
      if (validNames.has('阿卡丽 (K/DA)')) return '阿卡丽 (K/DA)';
    }
    if (aliasMap.has(s)) return aliasMap.get(s);
    const shortS = s.split('·')[0].trim();
    if (aliasMap.has(shortS)) return aliasMap.get(shortS);
    return null;
  };
}

function buildEquipNameLookup(s19Data) {
  const map = new Map();
  const add = (key, id) => {
    const k = String(key || '').trim();
    if (k && !map.has(k)) map.set(k, id);
  };
  for (const eq of s19Data.equips || []) {
    add(eq.name, eq.id);
    add(eq.tftName, eq.id);
    add(eq.nickname, eq.id);
    for (const a of eq.aliases || []) add(a, eq.id);
  }
  for (const [alias, canonical] of Object.entries(EQUIP_NAME_ALIAS)) {
    if (map.has(canonical)) add(alias, map.get(canonical));
  }
  return map;
}

function buildAugmentIdLookup(s19Data) {
  const norm = (s) =>
    String(s || '')
      .replace(/嘀嘀/g, 'DD')
      .replace(/[\s·\-_:：！!？?]+/g, '')
      .toLowerCase();
  const exactNameToId = new Map();
  const normalizedNameToId = new Map();
  for (const a of s19Data.augments || []) {
    if (!exactNameToId.has(a.name)) exactNameToId.set(a.name, a.id);
    const nk = norm(a.name);
    if (nk && !normalizedNameToId.has(nk)) normalizedNameToId.set(nk, a.id);
    for (const al of a.aliases || []) {
      const ak = norm(al);
      if (ak && !normalizedNameToId.has(ak)) normalizedNameToId.set(ak, a.id);
    }
  }
  return (raw) => {
    const s = String(raw || '').trim();
    if (!s) return null;
    return exactNameToId.get(s) || normalizedNameToId.get(norm(s)) || null;
  };
}

async function fetchTextWithRetry(url, timeoutMs = 15000) {
  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: DEFAULT_HEADERS,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw lastErr;
}

async function runPool(items, workerFn, concurrency = 6) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await workerFn(items[i], i);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
  );
  return results;
}

function inferTitleCarries(title, unitNames) {
  const unitSet = new Set(unitNames);
  const t = String(title || '');
  const found = [];
  // 1. Direct hero name mention in title (ordered by position in title, then longest)
  const matches = [];
  for (const u of unitNames) {
    const short = u.split('·')[0].split(' (')[0].trim();
    if (short.length >= 2) {
      const idx = t.indexOf(short);
      if (idx >= 0) matches.push({ u, idx, len: short.length });
    }
  }
  matches.sort((a, b) => a.idx - b.idx || b.len - a.len);
  for (const m of matches) {
    if (!found.includes(m.u)) found.push(m.u);
  }
  // 2. Common JCC nicknames in title
  for (const [re, heroName] of TITLE_NICKNAME_MAP) {
    if (re.test(t) && unitSet.has(heroName) && !found.includes(heroName)) {
      found.push(heroName);
    }
  }
  return found;
}

function inferTitleCarry(title, unitNames) {
  return inferTitleCarries(title, unitNames)[0] || null;
}

function inferPrimaryCarry(comp, unitByName) {
  const unitNames = (comp.units || []).map((u) => (typeof u === 'string' ? u : u.name));
  const augKey = getHeroAugmentKey(comp.name);
  if (augKey && unitNames.includes(augKey)) return augKey;

  const titleCarry = inferTitleCarry(comp.name, unitNames);
  if (titleCarry) return titleCarry;

  const explicitCarries = (comp.units || [])
    .filter((u) => typeof u !== 'string' && u.isCarry)
    .map((u) => u.name);
  if (explicitCarries.length === 1) return explicitCarries[0];
  if (explicitCarries.length > 1) {
    // Prefer higher-cost or more-equipped non-tank carry
    const ranked = [...explicitCarries].sort((a, b) => {
      const ua = comp.units.find((x) => x.name === a);
      const ub = comp.units.find((x) => x.name === b);
      const eqDiff = (ub?.equipIds?.length || 0) - (ua?.equipIds?.length || 0);
      if (eqDiff !== 0) return eqDiff;
      return (unitByName.get(b)?.cost || 0) - (unitByName.get(a)?.cost || 0);
    });
    return ranked[0];
  }

  // Fallback: unit with most items, then highest cost
  const rankedAll = [...(comp.units || [])].sort((a, b) => {
    const eqDiff = (b.equipIds?.length || 0) - (a.equipIds?.length || 0);
    if (eqDiff !== 0) return eqDiff;
    return (unitByName.get(b.name)?.cost || 0) - (unitByName.get(a.name)?.cost || 0);
  });
  return rankedAll[0]?.name || '';
}

function normalizeCarrySet(comp, unitByName) {
  const primary = inferPrimaryCarry(comp, unitByName);
  const carries = new Set();
  if (primary) carries.add(primary);
  for (const u of comp.units || []) {
    if (u.isCarry) carries.add(u.name);
  }
  return { primary, carries };
}

/**
 * Fetch 37 official / top-author S19 lineups + Tencent hero/equip/hex dictionaries from jinchanchan.fun.
 */
export async function fetchJinchanchanComps(s19Data) {
  const html = await fetchTextWithRetry('https://jinchanchan.fun/lineup', 18000);
  const chunks = [...html.matchAll(/self\.__VINEXT_RSC_CHUNKS__\.push\("([\s\S]*?)"\)/g)]
    .map((m) => {
      try {
        return JSON.parse(`"${m[1]}"`);
      } catch {
        return '';
      }
    })
    .filter(Boolean);

  const joined = chunks.join('\n');
  const targetLine = joined.split('\n').find((l) => l.includes('"lineups":'));
  if (!targetLine) {
    throw new Error('Could not locate lineups payload in jinchanchan.fun/lineup');
  }

  const parsed = JSON.parse(targetLine.slice(targetLine.indexOf('[')));
  const props = parsed?.[3];
  if (!props || !Array.isArray(props.lineups)) {
    throw new Error('Unexpected jinchanchan.fun RSC props structure');
  }

  const normalizeHero = buildHeroNormalizer(s19Data);
  const equipByName = buildEquipNameLookup(s19Data);
  const resolveAugment = buildAugmentIdLookup(s19Data);

  const tencentEquipToS19Id = new Map();
  for (const [tid, eqObj] of Object.entries(props.equips || {})) {
    const eqName = String(eqObj?.name || '').trim();
    const s19Id = equipByName.get(eqName) || equipByName.get(eqName.replace(/的/g, ''));
    if (s19Id) tencentEquipToS19Id.set(String(tid), s19Id);
  }

  const hexNameById = new Map();
  for (const h of props.hexes || []) {
    if (h?.id != null && h?.name) hexNameById.set(String(h.id), String(h.name).trim());
  }

  const mapRawBoard = (rawList, title, threeStarIds) => {
    const out = [];
    const seen = new Set();
    for (const entry of rawList || []) {
      const hObj = props.heros?.[String(entry.hero_id)];
      if (!hObj) continue;
      const traitCtx = [
        title,
        ...(hObj.races || []).map((r) => r?.name || ''),
        ...(hObj.traits || []).map((t) => t?.name || ''),
      ];
      const name = normalizeHero(hObj.name, traitCtx);
      if (!name || seen.has(name)) continue;
      seen.add(name);

      const equipIds = String(entry.equipment_id || '')
        .split(',')
        .map((id) => tencentEquipToS19Id.get(id.trim()))
        .filter((n) => Number.isFinite(n) && n > 0)
        .slice(0, 3);
      const pos = parseBoardLocation(entry.location);
      const isThreeStar = threeStarIds.has(String(entry.hero_id));
      const isCarry = Boolean(entry.is_carry_hero);

      out.push({
        name,
        ...(isCarry ? { isCarry: true } : {}),
        ...(equipIds.length ? { equipIds } : {}),
        ...(isThreeStar ? { isThreeStar: true } : {}),
        ...(pos != null ? { pos } : {}),
      });
    }
    return out;
  };

  const comps = [];
  for (const l of props.lineups) {
    const d = l.detail || {};
    const rawTitle = String(d.line_name || '').trim();
    if (!rawTitle) continue;
    const cleanName = rawTitle.match(/【([^】]+)】/)?.[1]?.trim() || rawTitle;
    const threeStarIds = new Set(
      String(d.level_3_heros || '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
    );

    const lm = d.levelMap || {};
    const levelKeys = Object.keys(lm)
      .map(Number)
      .filter((lv) => Array.isArray(lm[lv]) && lm[lv].length > 0)
      .sort((a, b) => a - b);

    const rawFinal =
      Array.isArray(d.hero_location) && d.hero_location.length >= 6
        ? d.hero_location
        : [...levelKeys]
            .reverse()
            .map((lv) => lm[lv])
            .find((arr) => arr.length >= 6) ||
          lm[levelKeys[levelKeys.length - 1]] ||
          [];

    const finalUnits = mapRawBoard(rawFinal, rawTitle, threeStarIds);
    if (finalUnits.length < 5) continue;

    const rawEarly =
      Array.isArray(d.y21_early_heros) && d.y21_early_heros.length >= 3
        ? d.y21_early_heros
        : levelKeys
            .filter((lv) => lv <= 6)
            .map((lv) => lm[lv])
            .find((arr) => arr.length >= 4) || [];
    const earlyUnits = mapRawBoard(rawEarly, rawTitle, new Set());

    const recAugs = [];
    for (const rawId of String(d.hexbuff?.recomm || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)) {
      const resolved = resolveAugment(hexNameById.get(rawId));
      if (resolved && !recAugs.includes(resolved)) recAugs.push(resolved);
    }

    const open = cleanText(d.early_info);
    const core = cleanText([d.equipment_info, d.hex_info].filter(Boolean).join('\n'));
    const earlyDesc = cleanText(d.early_info);
    const midDesc = cleanText(d.d_time);
    const finalDesc = cleanText([d.location_info, d.enemy_info].filter(Boolean).join('\n'));

    const strategy =
      finalUnits.length || earlyUnits.length || recAugs.length || open || core || midDesc || finalDesc
        ? {
            ...(finalUnits.length ? { finalUnits } : {}),
            ...(earlyUnits.length ? { earlyUnits } : {}),
            ...(recAugs.length ? { recommendedAugments: recAugs } : {}),
            ...(open ? { open } : {}),
            ...(core ? { core } : {}),
            ...(earlyDesc ? { earlyDesc } : {}),
            ...(midDesc ? { midDesc } : {}),
            ...(finalDesc ? { finalDesc } : {}),
          }
        : undefined;

    const rawTier = String(l.quality || 'A').toUpperCase();
    const tier = ['S', 'A', 'B', 'C', 'D'].includes(rawTier) ? rawTier : 'A';
    const author = String(l.lineupauthor_data?.name || l.author || '').trim();

    comps.push({
      origin: 'jinchanchan',
      originId: `jf_${l.id}`,
      name: cleanName,
      rawName: rawTitle,
      author,
      tier,
      avgRank: null,
      top4Rate: null,
      top1Rate: null,
      playRate: null,
      playstyle: cleanName.includes('专属') ? '专属强化' : '大神攻略',
      difficulty: '',
      units: finalUnits,
      ...(strategy ? { strategy } : {}),
    });
  }

  return {
    versionId: String(props.versionId || ''),
    comps,
    tencentEquipToS19Id,
  };
}

/**
 * Fetch high-elo real match comps & 4x7 positions from dataj.cc.
 */
export async function fetchDatajComps(s19Data, tencentEquipToS19Id = new Map()) {
  const listHtml = await fetchTextWithRetry('https://dataj.cc/comp', 18000);
  const rsc = [...listHtml.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)]
    .map((m) => {
      try {
        return JSON.parse(`"${m[1]}"`);
      } catch {
        return '';
      }
    })
    .join('\n');

  const verMatch = listHtml.match(/版本\s*([0-9.]+(?:\s*\([^)]+\))?)/);
  const dataVersion = verMatch ? verMatch[1].trim() : '';

  const markerIdx = rsc.indexOf('"initialRows":[{"compId":');
  if (markerIdx < 0) {
    throw new Error('Could not locate initialRows in dataj.cc/comp');
  }
  const arrStart = rsc.indexOf('[', markerIdx);
  const arrLiteral = extractBalancedArray(rsc, arrStart);
  if (!arrLiteral) {
    throw new Error('Failed to extract dataj.cc initialRows array');
  }
  const rawRows = JSON.parse(arrLiteral);

  // Fetch /comp/<id> detail pages in parallel to obtain exact 4x7 board coordinates
  const detailPositionsByCompId = new Map();
  await runPool(
    rawRows,
    async (row) => {
      try {
        const dHtml = await fetchTextWithRetry(`https://dataj.cc/comp/${row.compId}`, 12000);
        const dRsc = [...dHtml.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)]
          .map((m) => {
            try {
              return JSON.parse(`"${m[1]}"`);
            } catch {
              return '';
            }
          })
          .join('\n');
        const icIdx = dRsc.indexOf('"initialComp":{');
        if (icIdx < 0) return;
        const objStart = dRsc.indexOf('{', icIdx);
        const objLiteral = extractBalancedObject(dRsc, objStart);
        if (!objLiteral) return;
        const ic = JSON.parse(objLiteral);
        const posByHeroId = new Map();
        for (const h of ic.heroes || []) {
          const pos = parseBoardLocation(h.position);
          if (pos != null && h.heroId != null) {
            posByHeroId.set(String(h.heroId), pos);
          }
        }
        detailPositionsByCompId.set(String(row.compId), {
          posByHeroId,
          gameCode: String(ic.gameCode || '').trim(),
        });
      } catch {
        // Detail page position fetch is best-effort
      }
    },
    6
  );

  const normalizeHero = buildHeroNormalizer(s19Data);
  const comps = [];

  for (const row of rawRows) {
    const traitNames = (row.traits || []).map((t) => t?.name || '');
    const detailInfo = detailPositionsByCompId.get(String(row.compId));
    const equipsByHeroId = new Map();
    for (const eq of row.equips || []) {
      const hid = String(eq.heroId || '');
      const s19EqId = tencentEquipToS19Id.get(String(eq.equipId || ''));
      if (!hid || !s19EqId) continue;
      if (!equipsByHeroId.has(hid)) equipsByHeroId.set(hid, []);
      const list = equipsByHeroId.get(hid);
      if (list.length < 3) list.push(s19EqId);
    }

    const units = [];
    const seen = new Set();
    for (const h of row.heroes || []) {
      const name = normalizeHero(h.heroName, [row.name, ...traitNames]);
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const hid = String(h.heroId || '');
      const equipIds = equipsByHeroId.get(hid) || [];
      const pos = detailInfo?.posByHeroId?.get(hid);
      units.push({
        name,
        ...(h.isCarry || h.isSubCarry ? { isCarry: true } : {}),
        ...(equipIds.length ? { equipIds } : {}),
        ...(h.heroStarNum === 3 ? { isThreeStar: true } : {}),
        ...(pos != null ? { pos } : {}),
      });
    }
    if (units.length < 5) continue;

    const rawTier = String(row.tier || '').toUpperCase();
    const tier = ['S', 'A', 'B', 'C', 'D'].includes(rawTier)
      ? rawTier
      : row.avgPlacement <= 4.15
        ? 'S'
        : row.avgPlacement <= 4.35
          ? 'A'
          : row.avgPlacement <= 4.6
            ? 'B'
            : row.avgPlacement <= 4.9
              ? 'C'
              : 'D';

    const finalUnits = units.some((u) => u.pos != null) ? units : undefined;

    comps.push({
      origin: 'dataj',
      originId: `dataj_${row.compId}`,
      name: String(row.name || '').trim(),
      tier,
      avgRank: Number.isFinite(Number(row.avgPlacement)) ? Number(row.avgPlacement) : null,
      top4Rate: Number.isFinite(Number(row.top4Rate))
        ? Number((Number(row.top4Rate) / 100).toFixed(4))
        : null,
      top1Rate: Number.isFinite(Number(row.topRate))
        ? Number((Number(row.topRate) / 100).toFixed(4))
        : null,
      playRate: Number.isFinite(Number(row.pickRate))
        ? Number((Number(row.pickRate) / 100).toFixed(4))
        : null,
      sampleCount: Number(row.sampleCount) || 0,
      ...(detailInfo?.gameCode ? { jccCode: detailInfo.gameCode } : {}),
      playstyle: getHeroAugmentKey(row.name) ? '专属强化' : '',
      difficulty: '',
      units,
      ...(finalUnits ? { strategy: { finalUnits } } : {}),
    });
  }

  return {
    dataVersion,
    comps,
  };
}

/**
 * Determine whether two normalized comps represent the same archetype/lineup
 * even when named differently across sources.
 */
export function evaluateCompSimilarity(a, b, unitByName) {
  const augA = getHeroAugmentKey(a.name);
  const augB = getHeroAugmentKey(b.name);
  if (augA || augB) {
    return augA === augB
      ? { match: true, score: 2.0, reason: `heroAugment:${augA}` }
      : { match: false, score: 0, reason: 'heroAugmentMismatch' };
  }

  const setA = new Set((a.units || []).map((u) => u.name));
  const setB = new Set((b.units || []).map((u) => u.name));
  let inter = 0;
  for (const x of setA) if (setB.has(x)) inter++;
  const union = setA.size + setB.size - inter;
  const minLen = Math.min(setA.size, setB.size);
  const jaccard = union > 0 ? inter / union : 0;
  const overlap = minLen > 0 ? inter / minLen : 0;

  const carryInfoA = normalizeCarrySet(a, unitByName);
  const carryInfoB = normalizeCarrySet(b, unitByName);
  const titleCarriesA = inferTitleCarries(a.name, [...setA]);
  const titleCarriesB = inferTitleCarries(b.name, [...setB]);
  const titleOverlap = titleCarriesA.some((c) => titleCarriesB.includes(c));

  const primaryMatch =
    titleOverlap ||
    (Boolean(carryInfoA.primary) && carryInfoA.primary === carryInfoB.primary);
  const sharedCarry =
    titleOverlap || [...carryInfoA.carries].some((c) => carryInfoB.carries.has(c));

  // Guard against merging two comps whose titles explicitly name DIFFERENT carries
  // unless the board is nearly identical (e.g. >= 85% Jaccard).
  const explicitTitleCarryConflict =
    titleCarriesA.length > 0 &&
    titleCarriesB.length > 0 &&
    !titleOverlap &&
    jaccard < 0.85;
  if (explicitTitleCarryConflict) {
    return {
      match: false,
      score: 0,
      reason: `titleCarryConflict:${titleCarriesA.join('/') }!=${titleCarriesB.join('/')}`,
    };
  }

  const match =
    (primaryMatch && (jaccard >= 0.48 || overlap >= 0.65)) ||
    (sharedCarry && jaccard >= 0.72) ||
    jaccard >= 0.82;

  return {
    match,
    score: jaccard + (primaryMatch ? 0.3 : sharedCarry ? 0.12 : 0),
    reason: `j=${jaccard.toFixed(2)},ov=${overlap.toFixed(2)},pC=${primaryMatch}`,
  };
}

function mergeStrategy(base, incoming) {
  if (!base && !incoming) return undefined;
  if (!base) return incoming;
  if (!incoming) return base;

  const recAugs = Array.from(
    new Set([...(base.recommendedAugments || []), ...(incoming.recommendedAugments || [])])
  );

  const pickLonger = (a, b) => {
    const sa = String(a || '').trim();
    const sb = String(b || '').trim();
    if (!sa) return sb;
    if (!sb) return sa;
    return sb.length > sa.length * 1.4 ? sb : sa;
  };

  const merged = {
    ...(base.finalUnits?.length
      ? { finalUnits: base.finalUnits }
      : incoming.finalUnits?.length
        ? { finalUnits: incoming.finalUnits }
        : {}),
    ...(base.earlyUnits?.length
      ? { earlyUnits: base.earlyUnits }
      : incoming.earlyUnits?.length
        ? { earlyUnits: incoming.earlyUnits }
        : {}),
    ...(recAugs.length ? { recommendedAugments: recAugs } : {}),
    ...(pickLonger(base.open, incoming.open) ? { open: pickLonger(base.open, incoming.open) } : {}),
    ...(pickLonger(base.core, incoming.core) ? { core: pickLonger(base.core, incoming.core) } : {}),
    ...(pickLonger(base.earlyDesc, incoming.earlyDesc)
      ? { earlyDesc: pickLonger(base.earlyDesc, incoming.earlyDesc) }
      : {}),
    ...(pickLonger(base.midDesc, incoming.midDesc)
      ? { midDesc: pickLonger(base.midDesc, incoming.midDesc) }
      : {}),
    ...(pickLonger(base.finalDesc, incoming.finalDesc)
      ? { finalDesc: pickLonger(base.finalDesc, incoming.finalDesc) }
      : {}),
  };

  return Object.keys(merged).length ? merged : undefined;
}

function enrichUnitsFromSources(primaryUnits, secondaryList, primaryCarryName) {
  const secPos = new Map();
  const secEquips = new Map();
  const secThreeStar = new Set();
  const secCarries = new Set();

  for (const sec of secondaryList) {
    for (const u of sec.units || []) {
      if (u.pos != null && !secPos.has(u.name)) secPos.set(u.name, u.pos);
      if (u.equipIds?.length && !secEquips.has(u.name)) secEquips.set(u.name, u.equipIds);
      if (u.isThreeStar) secThreeStar.add(u.name);
      if (u.isCarry) secCarries.add(u.name);
    }
  }

  return primaryUnits.map((u) => {
    const pos = u.pos ?? secPos.get(u.name);
    const equipIds = u.equipIds?.length ? u.equipIds : secEquips.get(u.name);
    const isThreeStar = Boolean(u.isThreeStar || secThreeStar.has(u.name));
    const isCarry = Boolean(u.isCarry || u.name === primaryCarryName || secCarries.has(u.name));
    return {
      name: u.name,
      ...(isCarry ? { isCarry: true } : {}),
      ...(equipIds?.length ? { equipIds } : {}),
      ...(isThreeStar ? { isThreeStar: true } : {}),
      ...(pos != null ? { pos } : {}),
    };
  });
}

function pickCanonicalName(dt, dj, jf) {
  if (dj?.name) return dj.name;
  if (dt?.name) return dt.name;
  if (jf?.name) return jf.name;
  return '未知阵容';
}

/**
 * Fuse comps from jcc.datatft.com, dataj.cc, and jinchanchan.fun with zero duplicate overlap.
 */
export function fuseMultiSourceComps({
  datatftComps = [],
  datajComps = [],
  jinchanchanComps = [],
  s19Data,
}) {
  const unitByName = new Map(s19Data.units.map((u) => [u.name, u]));

  const normalizeOriginTag = (list, origin) =>
    list.map((c) => ({
      ...c,
      origin: c.origin || origin,
    }));

  const dtList = normalizeOriginTag(datatftComps, 'datatft');
  const djList = normalizeOriginTag(datajComps, 'dataj');
  const jfList = normalizeOriginTag(jinchanchanComps, 'jinchanchan');

  // Seed clusters from dataj (freshest real match archetypes) -> datatft -> jinchanchan
  const clusters = [];

  const insertIntoClusters = (incoming) => {
    let bestCluster = null;
    let bestScore = 0;
    for (const cluster of clusters) {
      for (const member of cluster.members) {
        // Avoid merging two distinct comps from the SAME statistical source (dataj or datatft)
        // unless they are jinchanchan author variants of the same comp.
        if (
          incoming.origin === member.origin &&
          incoming.origin !== 'jinchanchan'
        ) {
          continue;
        }
        const sim = evaluateCompSimilarity(incoming, member, unitByName);
        if (sim.match && sim.score > bestScore) {
          bestScore = sim.score;
          bestCluster = cluster;
        }
      }
    }
    if (bestCluster) {
      bestCluster.members.push(incoming);
    } else {
      clusters.push({ members: [incoming] });
    }
  };

  for (const c of djList) insertIntoClusters(c);
  for (const c of dtList) insertIntoClusters(c);
  for (const c of jfList) insertIntoClusters(c);

  const fused = clusters.map((cluster, idx) => {
    const dj = cluster.members.find((m) => m.origin === 'dataj') || null;
    const dt = cluster.members.find((m) => m.origin === 'datatft') || null;
    const jfs = cluster.members.filter((m) => m.origin === 'jinchanchan');
    // Prefer jinchanchan entry with richest strategy / S-tier
    const jf =
      [...jfs].sort(
        (a, b) =>
          (TIER_RANK_MAP[a.tier] || 5) - (TIER_RANK_MAP[b.tier] || 5) ||
          (b.strategy?.recommendedAugments?.length || 0) -
            (a.strategy?.recommendedAugments?.length || 0)
      )[0] || null;

    const sources = [];
    if (dj) sources.push('dataj');
    if (dt) sources.push('datatft');
    if (jf) sources.push('jinchanchan');

    // Stats & Tier priority:
    // 1) dataj.cc when sampleCount >= 30, or when datatft is absent / lacks avgRank
    // 2) datatft stats
    // 3) dataj.cc even with small sampleCount
    // 4) jinchanchan author guide tier (avgRank = null)
    const useDatajStats = Boolean(
      dj && (dj.sampleCount >= 30 || !dt || dt.avgRank == null)
    );
    const statsPrimary = useDatajStats ? dj : dt || dj || jf;
    const statsSource = useDatajStats ? 'dataj' : dt ? 'datatft' : dj ? 'dataj' : undefined;

    let tier = statsPrimary?.tier || 'B';
    const avgRank = statsPrimary?.avgRank ?? null;
    const top4Rate = statsPrimary?.top4Rate ?? null;
    const top1Rate = statsPrimary?.top1Rate ?? null;
    const playRate = statsPrimary?.playRate ?? null;

    // Demote stale datatft-only low-winrate drafts so broken 3-6% top4 boards don't sit in B tier
    if (
      statsSource === 'datatft' &&
      avgRank != null &&
      avgRank >= 5.5 &&
      top4Rate != null &&
      top4Rate < 0.25 &&
      !jf
    ) {
      tier = 'D';
    }

    // Pick richest base board (prefer board with 4x7 positions & most equipped units)
    const boardCandidates = [dt, jf, dj].filter(Boolean);
    const boardScore = (c) => {
      const posCnt = (c.units || []).filter((u) => u.pos != null).length;
      const eqCnt = (c.units || []).reduce((acc, u) => acc + (u.equipIds?.length || 0), 0);
      return (posCnt >= 6 ? 100 : posCnt * 10) + eqCnt * 4 + (c.origin === 'datatft' ? 5 : 0);
    };
    boardCandidates.sort((a, b) => boardScore(b) - boardScore(a));
    const boardPrimary = boardCandidates[0];
    const boardSecondaries = boardCandidates.slice(1);

    const name = pickCanonicalName(dt, dj, jf);
    const primaryCarryName = inferPrimaryCarry(
      { name, units: (dj || jf || dt).units },
      unitByName
    );

    const units = enrichUnitsFromSources(
      boardPrimary.units || [],
      boardSecondaries,
      primaryCarryName
    );

    let strategy = mergeStrategy(dt?.strategy, jf?.strategy);
    strategy = mergeStrategy(strategy, dj?.strategy);
    if (strategy && units.some((u) => u.pos != null)) {
      strategy = {
        ...strategy,
        finalUnits: units,
      };
    }

    const jccCode = dt?.jccCode || dj?.jccCode || undefined;
    const strategyId = dt?.strategyId;
    const playstyle = dt?.playstyle || dj?.playstyle || jf?.playstyle || '';
    const difficulty = dt?.difficulty || '';
    const author = jf?.author || undefined;
    const sampleCount = dj?.sampleCount || undefined;
    const unlockUnits = units
      .map((u) => u.name)
      .filter((uName) => Boolean(unitByName.get(uName)?.needUnlock));

    return {
      id: `jcc_${idx + 1}`,
      name,
      source: 'jcc',
      sources,
      ...(statsSource ? { statsSource } : {}),
      ...(author ? { author } : {}),
      ...(sampleCount ? { sampleCount } : {}),
      tier,
      tierRank: TIER_RANK_MAP[tier] || 4,
      avgRank,
      top4Rate,
      top1Rate,
      playRate,
      playstyle,
      difficulty,
      ...(jccCode ? { jccCode } : {}),
      ...(strategyId ? { strategyId } : {}),
      ...(strategy ? { strategy } : {}),
      units,
      hasSmeech: units.some((u) => u.name === '史密奇'),
      unlockUnits,
    };
  });

  // Sort by tierRank asc, then stat-backed before guide-only, then avgRank asc, then top4Rate desc
  fused.sort(
    (a, b) =>
      a.tierRank - b.tierRank ||
      (a.avgRank == null ? 1 : 0) - (b.avgRank == null ? 1 : 0) ||
      (a.avgRank ?? 9.9) - (b.avgRank ?? 9.9) ||
      (b.top4Rate ?? 0) - (a.top4Rate ?? 0) ||
      (b.sampleCount ?? 0) - (a.sampleCount ?? 0)
  );

  // Re-index clean stable sequential IDs after sort
  fused.forEach((c, i) => {
    c.id = `jcc_${i + 1}`;
  });

  return fused;
}
