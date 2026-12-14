import { now, uid } from './_ops.js';

const content = "SELECT kind,id,revision,payload FROM curated_records WHERE kind IN ('comp','tier')";
const settings = "SELECT kind,id,revision,payload FROM operations WHERE kind IN ('notice','config','review')";
export async function backup(db, automatic = false) {
  const created = now(),
    id = automatic ? 'day-' + created.slice(0, 10) : uid();
  if (automatic && (await db.prepare('SELECT id FROM backups WHERE id=?').bind(id).first())) return id;
  const [a, b] = await db.batch([db.prepare(content), db.prepare(settings)]);
  const data = JSON.stringify({ format: 1, created, records: a.results, settings: b.results });
  if (new TextEncoder().encode(data).length > 1900000) throw new Error('快照过大，请导出 D1');
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO backups VALUES (?,?,?)').bind(id, created, data),
    db
      .prepare("DELETE FROM backups WHERE id LIKE 'day-%' AND created < ?")
      .bind(new Date(Date.now() - 30 * 86400000).toISOString()),
  ]);
  return id;
}
// A unique guard makes the entire D1 batch fail if another edit raced the restore.
export async function restore(db, id, seq) {
  const row = await db.prepare('SELECT payload FROM backups WHERE id=?').bind(id).first();
  if (!row) return false;
  const saved = JSON.parse(row.payload);
  if (saved.format !== 1) return false;
  const latest = await db.prepare('SELECT COALESCE(MAX(seq),0) AS s FROM activity').first();
  if ((latest?.s ?? 0) !== seq) return false;
  await db.prepare("INSERT OR IGNORE INTO curated_records VALUES('seed','v1','','{}')").run();
  await backup(db);
  const statements = [
    db
      .prepare(
        "INSERT INTO curated_records SELECT 'seed','v1','','{}' WHERE COALESCE((SELECT MAX(seq) FROM activity),0)<>?",
      )
      .bind(seq),
    db.prepare("DELETE FROM curated_records WHERE kind IN ('comp','tier')"),
    db.prepare("DELETE FROM operations WHERE kind IN ('notice','config','review')"),
  ];
  for (const [table, rows] of [
    ['curated_records', saved.records],
    ['operations', saved.settings],
  ]) {
    for (const r of rows)
      statements.push(
        db.prepare('INSERT INTO ' + table + ' VALUES(?,?,?,?)').bind(r.kind, r.id, uid(), r.payload),
      );
  }
  statements.push(db.prepare("INSERT INTO activity(kind,id,action) VALUES ('backup',?,'RESTORE')").bind(id));
  try {
    await db.batch(statements);
    return true;
  } catch {
    return false;
  }
}
