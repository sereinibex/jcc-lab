import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_SRC_PATH = path.join(ROOT, 'src/data/jcc-notices.json');
const OUT_PUBLIC_PATH = path.join(ROOT, 'public/data/jcc-notices.json');

const LIST_URL =
  'https://apps.game.qq.com/cmc/cross?serviceId=283&source=JK_gw&tagids=116054&typeids=1&logic=and&start=0&limit=35';

const ENTITY_MAP = {
  nbsp: ' ',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  mdash: '—',
  ndash: '–',
  middot: '·',
  bull: '•',
  hellip: '…',
  rArr: '⇒',
  rarr: '→',
  larr: '←',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  times: '×',
  divide: '÷',
  plusmn: '±',
  deg: '°',
  ge: '≥',
  le: '≤',
};

function decodeHtmlEntities(input) {
  return String(input || '')
    .replace(/&([a-zA-Z]+);/g, (m, name) => ENTITY_MAP[name] ?? m)
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function isIncludedTitle(title) {
  const t = String(title || '').trim();
  if (!t) return false;
  const includeRe = /(更新|版本|平衡|修复|维护|热补丁|调整)/;
  if (!includeRe.test(t)) return false;
  const promoRe = /(全新商品|宝典内容|预下载|PC版.*上线公告|活动公告)/;
  if (promoRe.test(t) && !/(版本|修复|更新公告)/.test(t)) return false;
  return true;
}

function classifyKind(title) {
  const t = String(title || '');
  if (/(问题修复|热补丁|热修)/.test(t)) return 'hotfix';
  if (/停服维护/.test(t) && !/版本/.test(t)) return 'maintenance';
  if (/(版本|平衡|更新公告|更新)/.test(t)) return 'patch';
  return 'other';
}

function extractVersionTag(title, kind) {
  const t = String(title || '');
  const verMatch = t.match(/(\d+\.\d+[a-z]?)\s*版本/i);
  if (verMatch) return verMatch[1];
  if (kind === 'hotfix') {
    const dm = t.match(/(\d+月\d+日)/);
    if (dm) return `${dm[1]}热修`;
  }
  return undefined;
}

function extractShortTitle(title) {
  return String(title || '')
    .replace(/^《金铲铲之战》\s*/, '')
    .trim();
}

function isBoilerplateLine(line) {
  return (
    /^(亲爱的|各位)弈士[:：]?$/.test(line) ||
    /^给您带来的不便/.test(line) ||
    /^《金铲铲之战》运营团队$/.test(line) ||
    /^\d{4}年\d{1,2}月\d{1,2}日$/.test(line) ||
    /^感谢您的理解与支持/.test(line)
  );
}

function isHeadingLine(line) {
  if (/^【.+】$/.test(line)) return true;
  if (/^——.+$/.test(line)) return true;
  if (line.length <= 24 && /(调整|修复|更新信息|改动|内容|优化)$/.test(line) && !line.endsWith('。')) {
    return true;
  }
  return false;
}

function parseContentSections(html) {
  const raw = String(html || '')
    .replace(/<img[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<(li)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  const lines = decodeHtmlEntities(raw)
    .split(/\r?\n/)
    .map((line) => line.replace(/[\u00A0\s]+/g, ' ').trim())
    .filter((line) => line.length > 0 && !isBoilerplateLine(line));

  const sections = [];
  let current = { lines: [] };

  for (const line of lines) {
    if (isHeadingLine(line)) {
      if (current.heading || current.lines.length > 0) {
        sections.push(current);
      }
      current = { heading: line, lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.heading || current.lines.length > 0) {
    sections.push(current);
  }

  return sections.filter((s) => s.lines.length > 0 || Boolean(s.heading));
}

function buildSummary(sections) {
  const candidates = [];
  for (const sec of sections) {
    for (const line of sec.lines) {
      if (/^(感谢大家|亲爱的|各位|我们已针对以下问题)/.test(line)) continue;
      if (line.length < 4) continue;
      candidates.push(line);
      if (candidates.join(' ').length >= 90 || candidates.length >= 2) break;
    }
    if (candidates.join(' ').length >= 90 || candidates.length >= 2) break;
  }
  const joined = candidates.join(' ');
  if (joined.length <= 105) return joined;
  return `${joined.slice(0, 102).trim()}...`;
}

async function fetchDetail(docId) {
  const t = Math.floor(Date.now() / 1000);
  const sign = crypto
    .createHash('md5')
    .update(`JK_gwJK_gw283${t}`)
    .digest('hex')
    .toLowerCase();
  const url = `https://apps.game.qq.com/cmc/complexDetail?sign=${sign}&ibiz=283&source=JK_gw&subBiz=0&t=${t}&id=${encodeURIComponent(docId)}&detailFlag=1`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) throw new Error(`Detail HTTP ${res.status} for ${docId}`);
  const json = await res.json();
  return json?.data?.[0] || null;
}

async function main() {
  console.log('Fetching official JCC announcements from apps.game.qq.com...');
  const res = await fetch(LIST_URL, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) {
    throw new Error(`Notice list HTTP ${res.status}`);
  }
  const listJson = await res.json();
  const rawItems = Array.isArray(listJson?.data?.items) ? listJson.data.items : [];
  const filtered = rawItems.filter((it) => isIncludedTitle(it?.sTitle)).slice(0, 18);

  const notices = [];
  for (const item of filtered) {
    const id = String(item.iDocID || '').trim();
    if (!id) continue;
    let detail = null;
    try {
      detail = await fetchDetail(id);
    } catch (err) {
      console.warn(`Warning fetching detail ${id}:`, err.message);
    }

    const title = String(detail?.sTitle || item.sTitle || '').trim();
    const publishedAt = String(detail?.sIdxTime || item.sIdxTime || '').trim();
    const date = publishedAt.split(' ')[0] || '';
    const kind = classifyKind(title);
    const versionTag = extractVersionTag(title, kind);
    const shortTitle = extractShortTitle(title);
    const sections = parseContentSections(detail?.sContent || item.sDesc || '');
    const summary = buildSummary(sections) || shortTitle;

    notices.push({
      id,
      title,
      shortTitle,
      publishedAt,
      date,
      kind,
      ...(versionTag ? { versionTag } : {}),
      summary,
      sections,
      url: `https://jcc.qq.com/#/news/${id}`,
    });
  }

  let updatedAt = new Date().toISOString();
  if (fs.existsSync(OUT_SRC_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(OUT_SRC_PATH, 'utf-8'));
      if (JSON.stringify(prev?.notices) === JSON.stringify(notices) && prev?.meta?.updatedAt) {
        updatedAt = prev.meta.updatedAt;
      }
    } catch {
      // ignore parse errors on old file
    }
  }

  const payload = {
    meta: {
      updatedAt,
      source: 'jcc.qq.com',
      count: notices.length,
    },
    notices,
  };

  const jsonText = JSON.stringify(payload, null, 2) + '\n';
  fs.mkdirSync(path.dirname(OUT_PUBLIC_PATH), { recursive: true });
  fs.writeFileSync(OUT_SRC_PATH, jsonText, 'utf-8');
  fs.writeFileSync(OUT_PUBLIC_PATH, jsonText, 'utf-8');

  console.log(`Synced ${notices.length} official JCC notices to src/data and public/data.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
