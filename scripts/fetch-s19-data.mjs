import fs from 'node:fs';
import path from 'node:path';

const MAOMI_STATIC_URL = 'https://maomitft.com/tft_s19_static_data.json';
const DATATFT_URL = 'https://www.datatft.com/assets/h5-data-cn-19-BkIdjSVP.json';
const MAOMI_ORIGIN = 'https://maomitft.com';

const ROOT = process.cwd();
const OUT_DATA_PATH = path.join(ROOT, 'src/data/s19-data.json');
const ASSETS_DIR = path.join(ROOT, 'public/assets');
const UNITS_DIR = path.join(ASSETS_DIR, 'units');
const TRAITS_DIR = path.join(ASSETS_DIR, 'traits');
const EMBLEMS_DIR = path.join(ASSETS_DIR, 'emblems');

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

function normTrait(name) {
  return String(name || '').replace(/K\|DA/g, 'K/DA').trim();
}

function normUnitName(name) {
  return String(name || '').replace(/K\|DA/g, 'K/DA').trim();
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

async function runPool(tasks, concurrency = 8) {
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

async function main() {
  ensureDir(path.dirname(OUT_DATA_PATH));
  ensureDir(UNITS_DIR);
  ensureDir(TRAITS_DIR);
  ensureDir(EMBLEMS_DIR);

  console.log('Fetching S19 static datasets from maomitft & datatft...');
  const [maomi, datatft] = await Promise.all([
    fetch(MAOMI_STATIC_URL).then((r) => {
      if (!r.ok) throw new Error(`Failed maomitft fetch: ${r.status}`);
      return r.json();
    }),
    fetch(DATATFT_URL).then((r) => {
      if (!r.ok) throw new Error(`Failed datatft fetch: ${r.status}`);
      return r.json();
    }),
  ]);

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

  // Build datatft trait SVG icon lookup
  const dtTraitIconByName = new Map();
  const h5Icons = datatft.h5TraitIcons || {};
  for (const t of [...(datatft.races19 || []), ...(datatft.jobs19 || [])]) {
    const tName = normTrait(t.name);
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
    const ext = path.extname(remoteIconPath.split('?')[0]) || '.jpg';
    const localFileName = `${id}${ext}`;
    const localRelIcon = `./assets/units/${localFileName}`;
    if (remoteIconPath) {
      const remoteUrl = remoteIconPath.startsWith('http') ? remoteIconPath : `${MAOMI_ORIGIN}${remoteIconPath}`;
      downloadTasks.push(() => downloadFile(remoteUrl, path.join(UNITS_DIR, localFileName)));
    }

    const unlockDesc = normTrait((dt && dt.unlockDesc) || u.unlock || '');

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
      abilityName: String(u.abilityName || u.skill_name || ''),
      abilityDesc: normTrait(u.abilityDesc || u.skill_desc || ''),
      icon: localRelIcon,
    });
  }

  // Process traits
  const traits = [];
  let ensembleRaw = null;
  for (let i = 0; i < (maomi.traits || []).length; i++) {
    const t = maomi.traits[i];
    const name = normTrait(t.name);
    if (name === '合奏') ensembleRaw = t;

    const type = t.type === '独占' ? '独占' : t.type === '种族' ? '种族' : '职业';
    const breakpoints = parseBreakpoints(t.breakpoints);
    const min = breakpoints.length > 0 ? breakpoints[0] : 0;
    const isUnique = type === '独占';
    const isExcludedFromSmeech = isUnique || name === '神秘乐器';
    const isStarTrait = name === 'K/DA';

    const apiKey = EMBLEM_API[name] || safeSlug(t.api_name || name, `trait_${i}`);
    const remoteIconPath = t.icon || '';
    const ext = path.extname(remoteIconPath.split('?')[0]) || '.png';
    const localFileName = `${apiKey}${ext}`;
    const localRelIcon = `./assets/traits/${localFileName}`;
    if (remoteIconPath) {
      const remoteUrl = remoteIconPath.startsWith('http') ? remoteIconPath : `${MAOMI_ORIGIN}${remoteIconPath}`;
      downloadTasks.push(() => downloadFile(remoteUrl, path.join(TRAITS_DIR, localFileName)));
    }

    const svgObj = dtTraitIconByName.get(name);
    traits.push({
      id: apiKey,
      name,
      type,
      breakpoints,
      breakpointsRaw: String(t.breakpoints || ''),
      min,
      desc: normTrait(t.desc || ''),
      isUnique,
      isExcludedFromSmeech,
      isStarTrait,
      icon: localRelIcon,
      ...(svgObj ? { svgViewBox: svgObj.viewBox, svgBody: svgObj.body } : {}),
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

  const outData = {
    meta: {
      version: String((maomi.meta && maomi.meta.version) || 's19'),
      updatedAt: new Date().toISOString(),
      targetTraits: 9,
    },
    units,
    traits,
    ensemble,
    emblems,
  };

  fs.writeFileSync(OUT_DATA_PATH, JSON.stringify(outData, null, 2), 'utf-8');
  console.log(
    `Wrote ${OUT_DATA_PATH}: ${units.length} units (${units.filter((u) => u.needUnlock).length} unlockable), ${traits.length} traits, ${ensemble.lineups.length} ensemble lineups, ${emblems.length} emblems.`
  );

  console.log(`Downloading ${downloadTasks.length} offline image assets...`);
  const dlResults = await runPool(downloadTasks, 10);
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
