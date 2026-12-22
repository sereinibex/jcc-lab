import { jsonResponse, verifyAdmin, VALID_TIERS } from './_shared.js';
import { snapshot } from './_records.js';

export const bad = (error, status = 400) => jsonResponse({ ok: false, error }, status);
export const stale = () => bad('记录已变更，请刷新后再试', 409);
export const now = () => new Date().toISOString();
export const uid = () => crypto.randomUUID();
export const cut = (s, n = 100) =>
  String(s ?? '')
    .trim()
    .slice(0, n);
export const platforms = ['all', 'web', 'pwa', 'ios', 'android', 'windows'];
export const active = (x, t = Date.now()) =>
  (!x.start || Date.parse(x.start) <= t) && (!x.end || Date.parse(x.end) > t);
export async function authorized({ env, request }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) return bad(auth.error, auth.status);
  if (!env.JCC_CURATED_DB) return bad('尚未绑定运营数据库', 503);
}
export const unpack = (r) => ({ ...JSON.parse(r.payload), id: r.id, revision: r.revision });
export async function docs(db, kind) {
  return (await db.prepare('SELECT * FROM operations WHERE kind=?').bind(kind).all()).results.map(unpack);
}
export async function put(db, kind, id, revision, payload) {
  const value = JSON.stringify({ ...payload, updatedAt: now() });
  const statement = revision
    ? db
        .prepare('UPDATE operations SET revision=?,payload=? WHERE kind=? AND id=? AND revision=?')
        .bind(uid(), value, kind, id, revision)
    : db.prepare('INSERT OR IGNORE INTO operations VALUES(?,?,?,?)').bind(kind, id, uid(), value);
  return (await statement.run()).meta.changes > 0;
}
export async function batchComps(db, changes) {
  if (!Array.isArray(changes) || !changes.length || changes.length > 200) return false;
  const unique = new Set(changes.map((c) => c.id));
  if (unique.size !== changes.length) return false;
  const updates = changes.map(({ id, revision, patch }) => {
    const val = { updatedAt: now() };
    if (['live', 'draft', 'trash'].includes(patch.status)) {
      val.status = patch.status;
      val.publishAt = null;
    }
    if (VALID_TIERS.has(patch.tier)) val.tier = patch.tier;
    if (typeof patch.pinned === 'boolean') {
      val.pinned = patch.pinned;
      val.pinUntil = null;
    }
    if (Number.isInteger(patch.order)) val.order = patch.order;
    return { id, revision, next: uid(), patch: val };
  });
  const result = await db
    .prepare(
      `WITH items AS MATERIALIZED (
    SELECT r.id, json_extract(j.value,'$.next') AS next, json_extract(j.value,'$.patch') AS patch
    FROM curated_records r JOIN json_each(?) j ON r.id=json_extract(j.value,'$.id')
    AND r.revision=json_extract(j.value,'$.revision') WHERE r.kind='comp'
  ) UPDATE curated_records AS r SET payload=json_patch(r.payload,i.patch),revision=i.next
    FROM items i WHERE r.kind='comp' AND r.id=i.id AND (SELECT count(*) FROM items)=?`,
    )
    .bind(JSON.stringify(updates), updates.length)
    .run();
  return result.meta.changes > 0;
}
export function config(input) {
  const tabs = ['smeech', 'comps', 'advisor', 'wiki', 'unlocks', 'sandbox'];
  const hidden = tabs.filter((t) => input.hidden?.includes(t));
  const weights = Object.fromEntries(
    ['gear', 'units', 'tier', 'augments', 'unlock', 'transition'].map((k) => [
      k,
      Math.max(0, Math.min(100, Number(input.weights?.[k]) || 0)),
    ]),
  );
  if (!Object.values(weights).some(Boolean) || hidden.length === tabs.length) return null;
  const home = tabs.find((t) => t === input.home && !hidden.includes(t)) || tabs.find((t) => !hidden.includes(t));
  return {
    hidden,
    home,
    weights,
    limit: Math.min(40, Math.max(1, Math.round(+input.limit || 10))),
    refresh: Math.min(1440, Math.max(5, Math.round(+input.refresh || 30))),
    message: cut(input.message, 150),
    download: /^https:\/\//.test(input.download) ? cut(input.download, 400) : '',
    reviewNew: input.reviewNew === true,
  };
}
export function notice(input) {
  const title = cut(input.title, 64),
    text = cut(input.text, 1600);
  const start = input.start || '',
    end = input.end || '';
  if (
    !title ||
    !text ||
    [start, end].some((s) => s && !Number.isFinite(Date.parse(s))) ||
    (start && end && Date.parse(end) <= Date.parse(start))
  )
    return null;
  return {
    title,
    text,
    start,
    end,
    platform: platforms.includes(input.platform) ? input.platform : 'all',
    popup: !!input.popup,
    once: !!input.once,
    enabled: !!input.enabled,
  };
}

export async function dashboard(env, warning = '') {
  const db = env.JCC_CURATED_DB;
  const [store, all, activity, backups, metrics, sessions] = await Promise.all([
    snapshot(env, true),
    db
      .prepare("SELECT * FROM operations WHERE kind!='receipt' ORDER BY json_extract(payload,'$.updatedAt') DESC LIMIT 500")
      .all(),
    db.prepare('SELECT seq,kind,id,action,at FROM activity ORDER BY seq DESC LIMIT 100').all(),
    db.prepare('SELECT id,created FROM backups ORDER BY created DESC LIMIT 30').all(),
    db
      .prepare(
        "SELECT category,item,SUM(total) AS total FROM counters WHERE day>=date('now','+8 hours','-6 days') GROUP BY category,item ORDER BY total DESC LIMIT 300",
      )
      .all(),
    db
      .prepare('SELECT substr(digest,1,16) AS id,created,expires,agent FROM admin_sessions WHERE expires>?')
      .bind(Date.now())
      .all(),
  ]);
  const groups = {};
  for (const r of all.results) (groups[r.kind] ??= []).push(unpack(r));
  return jsonResponse({
    ok: true,
    warning,
    store,
    groups,
    activity: activity.results,
    backups: backups.results,
    metrics: metrics.results,
    sessions: sessions.results,
  });
}
