import type { JccNotice, MetaComp } from '../types/s19';

export interface CompNoticeMatch {
  notice: JccNotice;
  matchedEntities: string[];
  matchedLines: string[];
}

const SINGLE_CHAR_UNITS = new Set(['烬', '霞', '蔚', '洛']);

const UNIT_ALIAS_MAP: Record<string, string[]> = {
  '阿卡丽 (K/DA)': ['阿卡丽'],
  '阿卡丽 (真实伤害)': ['阿卡丽'],
  '努努和威朗普': ['努努'],
  '烈娜塔·戈拉斯克': ['烈娜塔'],
};

function isLineMatchingToken(line: string, token: string, requireQuotes: boolean): boolean {
  if (!line.includes(token)) return false;
  if (!requireQuotes) return true;
  if (line.trim() === token) return true;
  return (
    line.includes(`“${token}”`) ||
    line.includes(`"${token}"`) ||
    line.includes(`【${token}】`)
  );
}

/**
 * Matches a meta comp against recent patch/hotfix announcements based on its champions
 * and active traits so players see timely balance or bug-fix alerts per comp.
 */
export function matchCompNotices(
  comp: MetaComp,
  notices: JccNotice[],
  activeTraitNames: string[]
): CompNoticeMatch[] {
  if (!notices.length) return [];

  const newestTs = Date.parse(notices[0].publishedAt.replace(' ', 'T') + '+08:00') || Date.now();
  const maxAgeMs = 30 * 24 * 60 * 60 * 1000;

  const unitTokens: { token: string; display: string; requireQuotes: boolean }[] = [];
  const seenUnitTokens = new Set<string>();
  for (const cu of comp.units) {
    const aliases = UNIT_ALIAS_MAP[cu.name] || [];
    for (const tok of [cu.name, ...aliases]) {
      if (seenUnitTokens.has(tok)) continue;
      seenUnitTokens.add(tok);
      unitTokens.push({
        token: tok,
        display: tok,
        requireQuotes: SINGLE_CHAR_UNITS.has(tok) || tok.length <= 1,
      });
    }
  }

  const traitTokens: { token: string; display: string; requireQuotes: boolean }[] = [];
  const seenTraitTokens = new Set<string>();
  for (const tr of activeTraitNames) {
    if (seenTraitTokens.has(tr)) continue;
    seenTraitTokens.add(tr);
    traitTokens.push({
      token: tr,
      display: tr,
      requireQuotes: tr.length <= 2 && tr !== 'R&B',
    });
  }

  const allTokens = [...unitTokens, ...traitTokens];
  const matches: CompNoticeMatch[] = [];

  for (const notice of notices.slice(0, 8)) {
    if (notice.kind !== 'hotfix' && notice.kind !== 'patch') continue;
    const noticeTs = Date.parse(notice.publishedAt.replace(' ', 'T') + '+08:00') || newestTs;
    if (newestTs - noticeTs > maxAgeMs) continue;

    const matchedEntities: string[] = [];
    const matchedEntitySet = new Set<string>();
    const matchedLines: string[] = [];

    for (const sec of notice.sections) {
      for (const line of sec.lines) {
        if (/^(感谢大家|亲爱的|各位|我们已针对以下问题)/.test(line)) continue;
        let lineHit = false;
        for (const item of allTokens) {
          if (isLineMatchingToken(line, item.token, item.requireQuotes)) {
            lineHit = true;
            if (!matchedEntitySet.has(item.display)) {
              matchedEntitySet.add(item.display);
              matchedEntities.push(item.display);
            }
          }
        }
        if (lineHit) {
          matchedLines.push(line);
        }
      }
    }

    if (matchedEntities.length > 0) {
      matches.push({
        notice,
        matchedEntities,
        matchedLines,
      });
    }
  }

  return matches;
}
