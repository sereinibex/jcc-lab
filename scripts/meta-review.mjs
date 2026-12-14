const key = (c) => (+c.strategyId > 0 ? 'strategy:' + +c.strategyId : 'name:' + c.name.trim());
const roster = (c) =>
  c.units
    .map((u) => u.name)
    .sort()
    .join('|');
const gear = (c) =>
  c.units
    .filter((u) => u.equipIds?.length)
    .map((u) => u.name + ':' + [...u.equipIds].sort().join(','))
    .sort()
    .join('|');
export function reviewFeed(before, after, previousAudit = []) {
  const gated = new Set(previousAudit.filter((row) => row.changes.includes('新增')).map((row) => row.id));
  if (!after.length || after.length < before.length * 0.7)
    throw new Error('阵容数下降超过 30%，已中止写入，请人工复核');
  const old = new Map(before.map((c) => [key(c), c]));
  const rows = [];
  const seen = new Map();
  for (const c of after) {
    const id = key(c),
      prev = old.get(id),
      signature = roster(c);
    const changes = [];
    if (!prev || gated.has(id)) changes.push('新增');
    if (prev) {
      if (prev.tier !== c.tier) changes.push('评级 ' + prev.tier + ' → ' + c.tier);
      if (roster(prev) !== signature) changes.push('成员变化 · 原阵容 ' + roster(prev));
      if (gear(prev) !== gear(c)) changes.push('装备变化');
    }
    if (!c.units.some((u) => u.isCarry && u.equipIds?.length)) changes.push('缺少核心装备');
    if (!c.units.every((u) => u.pos != null) && !c.strategy?.finalUnits?.every((u) => u.pos != null))
      changes.push('站位不完整');
    if (seen.has(signature)) changes.push('与 ' + seen.get(signature) + ' 阵容相同');
    seen.set(signature, c.name);
    if (changes.length) rows.push({ id, signature, name: c.name, changes });
    old.delete(id);
  }
  for (const [id, c] of old) rows.push({ id, signature: roster(c), name: c.name, changes: ['已从数据源移除'] });
  return rows;
}
