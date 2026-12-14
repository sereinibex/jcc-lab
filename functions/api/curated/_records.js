import { CURATED_LIST_KEY, TIER_OVERRIDES_KEY, jsonResponse, sanitizeTierOverrideMap } from './_shared.js';

export const conflict = () =>
  jsonResponse(
    {
      ok: false,
      error: '记录已变更或客户端版本过旧，请更新并刷新后重新编辑',
    },
    409,
  );

async function legacyRows(env) {
  const kv = env.JCC_CURATED_KV;
  if (!kv) throw new Error('缺少原始 KV 绑定');
  const [list, tiers] = await Promise.all(
    [CURATED_LIST_KEY, TIER_OVERRIDES_KEY].map((key) => kv.get(key, { type: 'json' })),
  );
  if (list && !Array.isArray(list.comps)) throw new Error('原始阵容格式异常');
  const overrides = sanitizeTierOverrideMap(tiers?.overrides ?? tiers ?? {});
  return [
    ...(list?.comps || []).map((comp) => ['comp', comp.id, comp]),
    ...Object.entries(overrides).map(([key, value]) => ['tier', key, value]),
  ].map(([kind, id, value]) => ({
    kind,
    id,
    revision: crypto.randomUUID(),
    payload: JSON.stringify(value),
  }));
}

// The marker and all imports commit in one D1 batch. A second cold start
// cannot overwrite edits or restore rows deleted after the first import.
export async function records(env) {
  const db = env.JCC_CURATED_DB;
  if (!db) return legacyRows(env);
  const select = db.prepare('SELECT kind,id,revision,payload FROM curated_records');
  let { results } = await select.all();
  if (!results.some((row) => row.kind === 'seed')) {
    const rows = await legacyRows(env);
    const marker = "SELECT 1 FROM curated_records WHERE kind='seed'";
    const batch = rows.map((row) =>
      db
        .prepare('INSERT INTO curated_records SELECT ?,?,?,? WHERE NOT EXISTS (' + marker + ')')
        .bind(row.kind, row.id, row.revision, row.payload),
    );
    batch.push(db.prepare("INSERT OR IGNORE INTO curated_records VALUES ('seed','v1','','{}')"));
    await db.batch(batch);
    results = (await select.all()).results;
  }
  return results.filter((row) => row.kind !== 'seed');
}

export async function snapshot(env, admin = false) {
  const comps = [];
  const tierOverrides = Object.create(null);
  let updatedAt = new Date(0).toISOString();
  for (const row of await records(env)) {
    const value = { ...JSON.parse(row.payload), revision: row.revision };
    if (value.updatedAt > updatedAt) updatedAt = value.updatedAt;
    if (row.kind === 'comp') {
      if (!admin) {
        if ((value.status && value.status !== 'live') || Date.parse(value.publishAt) > Date.now()) continue;
        if (Date.parse(value.pinUntil) <= Date.now()) value.pinned = false;
      }
      comps.push(value);
    }
    if (row.kind === 'tier') tierOverrides[row.id] = value;
  }
  comps.sort(
    (a, b) =>
      Number(!!b.pinned) - Number(!!a.pinned) ||
      (a.order ?? 100000) - (b.order ?? 100000) ||
      Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt),
  );
  return { updatedAt, comps, tierOverrides };
}

export async function change(db, kind, id, revision, value) {
  // Missing revisions are never allowed to overwrite an existing row.
  let statement;
  if (!value) {
    if (!revision) return false;
    statement = db
      .prepare('DELETE FROM curated_records WHERE kind=? AND id=? AND revision=?')
      .bind(kind, id, revision);
  } else if (revision) {
    statement = db
      .prepare('UPDATE curated_records SET revision=?,payload=? WHERE kind=? AND id=? AND revision=?')
      .bind(crypto.randomUUID(), JSON.stringify(value), kind, id, revision);
  } else {
    statement = db
      .prepare('INSERT OR IGNORE INTO curated_records VALUES (?,?,?,?)')
      .bind(kind, id, crypto.randomUUID(), JSON.stringify(value));
  }
  try {
    return (await statement.run()).meta.changes > 0;
  } catch (error) {
    if (String(error).includes('UNIQUE constraint failed')) return false;
    throw error;
  }
}

// Bulk prune/reset only removes records visible to the editor. Check all
// requested revisions in one statement before deleting any of them.
export async function prune(db, expected) {
  const count = Object.keys(expected).length;
  if (!count) return true;
  const result = await db
    .prepare(
      `
    WITH targets AS MATERIALIZED (
      SELECT r.id FROM curated_records r JOIN json_each(?) j
      ON r.id=j.key AND r.revision=j.value WHERE r.kind='tier'
    )
    DELETE FROM curated_records WHERE kind='tier' AND id IN (SELECT id FROM targets)
      AND (SELECT count(*) FROM targets)=?
  `,
    )
    .bind(JSON.stringify(expected), count)
    .run();
  return result.meta.changes > 0;
}
