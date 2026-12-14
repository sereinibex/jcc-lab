import type { MetaComp, S19Data, S19MetaData } from '../types/s19';

export const defaultWeights = { gear: 30, units: 25, tier: 20, augments: 10, unlock: 10, transition: 5 };
export type Weights = typeof defaultWeights;
export interface Situation {
  gear: number[];
  units: string[];
  augments: string[];
  unlocked: string[];
  stage: number;
  level: number;
}

export function recommendComps(
  data: S19Data,
  meta: S19MetaData,
  input: Situation,
  reverse: boolean,
  weights = defaultWeights,
) {
  const items = new Map(data.equips.map((x) => [x.id, x]));
  const units = new Map(data.units.map((x) => [x.name, x]));
  const selected = input.gear.map((id) => items.get(id)).filter((x) => !!x);
  const parts = selected.filter((x) => x.category === 'part').map((x) => x.id);
  const finished = selected.filter((x) => x.category !== 'part');
  const augments = new Set(input.augments);
  const candidates = meta.comps.filter((c) => c.units.length && (!reverse || ['S+', 'S', 'A'].includes(c.tier)));
  return candidates
    .map((comp) => {
      const slots = comp.units.flatMap((u) => (u.equipIds || []).map((id) => ({ id, name: u.name })));
      const names = new Set(comp.units.map((u) => u.name));
      const matches: { id: number; name: string; reason: string }[] = [];
      const missing = [...slots];
      const usedSpecial = new Set<string>();
      let hit = 0;
      for (const item of finished) {
        const index = missing.findIndex((x) => x.id === item.id);
        if (index >= 0) {
          matches.push({ ...missing.splice(index, 1)[0], reason: '成装' });
          hit++;
        } else if (item.category === 'emblem') {
          const trait = item.name.replace(/纹章$/, '');
          if (comp.units.some((u) => units.get(u.name)?.traits.includes(trait))) {
            matches.push({ id: item.id, name: trait, reason: '羁绊' });
            hit += 0.75;
          }
        } else if (item.category === 'aoen' || item.category === 'guangming') {
          const target = comp.units.find((u) => {
            if (usedSpecial.has(u.name + ':' + item.id)) return false;
            const profile = meta.unitEquips?.[u.name];
            return (item.category === 'aoen' ? profile?.artifacts : profile?.radiants)?.some(
              (r) => r.equipId === item.id,
            );
          });
          if (target) {
            usedSpecial.add(target.name + ':' + item.id);
            matches.push({ id: item.id, name: target.name, reason: '弈子推荐' });
            hit += 0.8;
          }
        }
      }
      // A bit per component, so a single sword cannot satisfy two recipes.
      const recipes = missing.map((x) => items.get(x.id)?.formula || []);
      const memo = new Map<string, number[]>();
      function craft(i: number, mask: number): number[] {
        if (i === recipes.length || !mask) return [];
        const key = i + '-' + mask;
        const found = memo.get(key);
        if (found) return found;
        let best = craft(i + 1, mask);
        const recipe = recipes[i];
        if (recipe.length === 2) {
          let next = mask;
          for (const id of recipe) {
            const at = parts.findIndex((p, j) => p === id && !!(next & (1 << j)));
            if (at < 0) {
              next = -1;
              break;
            }
            next &= ~(1 << at);
          }
          if (next >= 0) {
            const option = [i, ...craft(i + 1, next)];
            if (option.length >= best.length) best = option;
          }
        }
        memo.set(key, best);
        return best;
      }
      const crafted = craft(0, (1 << parts.length) - 1);
      const spare = [...parts];
      for (const i of crafted) {
        for (const id of recipes[i]) spare.splice(spare.indexOf(id), 1);
        matches.push({ ...missing[i], reason: '可合' });
        hit += 2;
      }
      const needs: number[] = [];
      recipes.forEach((recipe, i) => {
        if (crafted.includes(i) || recipe.length !== 2) return;
        const j = recipe.findIndex((id) => spare.includes(id));
        if (j < 0) return;
        spare.splice(spare.indexOf(recipe[j]), 1);
        needs.push(recipe[1 - j]);
        matches.push({ ...missing[i], reason: '缺' + (items.get(recipe[1 - j])?.name || '散件') });
        hit += 0.4;
      });
      const owned = input.units.filter((n) => names.has(n));
      const locked = comp.unlockUnits.filter((n) => !input.unlocked.includes(n) && !input.units.includes(n));
      const synergies = comp.strategy?.recommendedAugments?.filter((a) => augments.has(a)) || [];
      const strength = [1, 0.92, 0.8, 0.62, 0.45, 0.3][comp.tierRank] ?? 0.3;
      const early = new Set(comp.strategy?.earlyUnits?.map((u) => u.name));
      const retained = input.units.filter((n) => names.has(n) || (input.stage <= 3 && early.has(n))).length;
      const pop = comp.units.reduce((sum, u) => sum + (units.get(u.name)?.slots || 1), 0);
      const gap = Math.max(0, pop - input.level - Math.max(0, 5 - input.stage));
      const gear = hit / Math.max(1, selected.length);
      const factors: Partial<Weights> = reverse
        ? { gear, tier: strength }
        : {
            ...(selected.length ? { gear } : {}),
            ...(input.units.length ? { units: owned.length / input.units.length } : {}),
            ...(augments.size ? { augments: synergies.length / augments.size } : {}),
            tier: strength,
            unlock: 1 / (1 + locked.length),
            transition: (input.units.length ? retained / input.units.length : 1) / (1 + gap * 0.5),
          };
      let value = 0,
        total = 0;
      for (const k of Object.keys(factors) as (keyof Weights)[]) {
        const weight = reverse ? (k === 'gear' ? 85 : 15) : weights[k];
        value += weight * factors[k]!;
        total += weight;
      }
      return {
        comp,
        gear,
        score: Math.round(100 * (total ? value / total : strength)),
        matches,
        needs,
        owned,
        locked,
        synergies,
        pop,
      };
    })
    .filter((r) => !reverse || r.matches.length > 0)
    .sort((a, b) => b.score - a.score || a.comp.tierRank - b.comp.tierRank);
}

export function situationKey(c: MetaComp) {
  return c.source + '-' + c.id;
}
