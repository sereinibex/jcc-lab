import { corsPreflight, jsonResponse, digest } from './_shared.js';
import { authorized, bad, stale, config, notice, batchComps, put, uid, cut, unpack, dashboard, now } from './_ops.js';
import { change, records } from './_records.js';
import { backup, restore } from './_backup.js';
import { releaseAction } from './_release.js';

export const onRequestOptions = () => corsPreflight();
export async function onRequestPost(ctx) {
  const denied = await authorized(ctx);
  if (denied) return denied;
  const { request, env } = ctx,
    db = env.JCC_CURATED_DB;
  const b = await request.json().catch(() => null);
  if (!b || typeof b.action !== 'string') return bad('缺少操作');
  const id = cut(b.id),
    revision = cut(b.revision),
    v = b.value || {};
  let ok = false;
  switch (b.action) {
    case 'read':
      if (!(await db.prepare("SELECT 1 FROM curated_records WHERE kind='seed'").first())) await records(env);
      try {
        await backup(db, true);
      } catch (error) {
        return dashboard(env, '自动备份失败，请检查 D1 空间和快照大小');
      }
      return dashboard(env);
    case 'batch':
      ok = await batchComps(db, b.changes);
      break;
    case 'config':
    case 'notice': {
      const clean = b.action === 'config' ? config(v) : notice(v);
      if (!clean) return bad('请检查必填内容、权重与起止时间');
      ok = await put(db, b.action, b.action === 'config' ? 'main' : id || uid(), revision, clean);
      break;
    }
    case 'review':
      if (!id || !['approved', 'ignored', 'pending'].includes(v.state)) return bad('审核标识无效');
      ok = await put(db, 'review', id, revision, {
        state: v.state,
        report: cut(v.report),
        signature: cut(v.signature, 400),
      });
      break;
    case 'image': {
      const raw = await env.JCC_CURATED_KV.get('feedback:' + id);
      if (!raw) return bad('截图已过期');
      let images = [raw];
      if (raw.startsWith('[')) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) images = parsed.filter((x) => typeof x === 'string');
        } catch {
          images = [raw];
        }
      }
      return jsonResponse({ ok: true, image: images[0] || '', images });
    }
    case 'approveAll': {
      if (!Array.isArray(b.changes) || b.changes.length > 150) return bad('无效的批次');
      const items = b.changes.map((c) => ({
        id: cut(c.id),
        revision: cut(c.revision),
        next: uid(),
        payload: JSON.stringify({
          state: 'approved',
          report: cut(c.value.report),
          signature: cut(c.value.signature, 400),
          updatedAt: new Date().toISOString(),
        }),
      }));
      if (!items.length || new Set(items.map((i) => i.id)).size !== items.length) return bad('空批次或重复记录');
      // Check every revision before changing any review decision.
      const result = await db
        .prepare(
          `WITH candidates AS MATERIALIZED (
          SELECT j.value AS item FROM json_each(?) j
          LEFT JOIN operations o ON o.kind='review' AND o.id=json_extract(j.value,'$.id')
          WHERE coalesce(o.revision,'')=json_extract(j.value,'$.revision')
        ) INSERT INTO operations(kind,id,revision,payload)
        SELECT 'review',json_extract(item,'$.id'),json_extract(item,'$.next'),json_extract(item,'$.payload')
        FROM candidates WHERE (SELECT count(*) FROM candidates)=?
        ON CONFLICT(kind,id) DO UPDATE SET revision=excluded.revision,payload=excluded.payload`,
        )
        .bind(JSON.stringify(items), items.length)
        .run();
      ok = result.meta.changes > 0;
      break;
    }
    case 'feedback': {
      const row = await db.prepare("SELECT * FROM operations WHERE kind='feedback' AND id=?").bind(id).first();
      if (!row || !['待处理', '处理中', '已解决', '已合并'].includes(v.status)) return bad('反馈不存在或状态错误');
      const old = unpack(row);
      const nextReply = cut(v.reply, 800);
      const nextStatus = v.status;
      const nextMerged = cut(v.merged);
      const changedForUser =
        nextReply !== String(old.reply || '') ||
        (nextStatus !== old.status && nextStatus !== '待处理');
      const replyUpdatedAt = changedForUser ? now() : old.replyUpdatedAt || '';
      const userReadAt = changedForUser ? '' : old.userReadAt || '';
      ok = await put(db, 'feedback', id, revision, {
        ...old,
        status: nextStatus,
        reply: nextReply,
        merged: nextMerged,
        ...(replyUpdatedAt ? { replyUpdatedAt } : {}),
        ...(userReadAt ? { userReadAt } : { userReadAt: '' }),
      });
      break;
    }
    case 'deleteFeedback': {
      const row = await db.prepare("SELECT * FROM operations WHERE kind='feedback' AND id=?").bind(id).first();
      if (!row) return bad('反馈不存在或已删除', 404);
      if (revision && row.revision !== revision) return stale();
      const del = await db
        .prepare("DELETE FROM operations WHERE kind='feedback' AND id=? AND revision=?")
        .bind(id, row.revision)
        .run();
      ok = (del.meta?.changes || 0) > 0;
      if (ok) {
        await db
          .prepare('INSERT INTO activity(kind,id,action,previous) VALUES(?,?,?,?)')
          .bind('feedback', id, 'delete', row.payload)
          .run();
        if (env.JCC_CURATED_KV) {
          try {
            await env.JCC_CURATED_KV.delete('feedback:' + id);
          } catch {
            /* ignore KV cleanup errors */
          }
        }
      }
      break;
    }
    case 'submission': {
      const row = await db.prepare("SELECT * FROM operations WHERE kind='submission' AND id=?").bind(id).first();
      if (!row || !['待审核', '已采纳', '未采纳'].includes(v.status)) return bad('投稿不存在或状态错误');
      const old = unpack(row);
      ok = await put(db, 'submission', id, revision, {
        ...old,
        status: v.status,
        reply: cut(v.reply, 400),
      });
      break;
    }
    case 'history': {
      const rows = await db
        .prepare(
          "SELECT seq,at,previous FROM activity WHERE kind='comp' AND id=? AND previous IS NOT NULL ORDER BY seq DESC LIMIT 40",
        )
        .bind(id)
        .all();
      return jsonResponse({
        ok: true,
        history: rows.results.map((r) => ({ ...r, previous: JSON.parse(r.previous) })),
      });
    }
    case 'rollback': {
      const row = await db
        .prepare("SELECT previous FROM activity WHERE kind='comp' AND id=? AND seq=?")
        .bind(id, b.seq)
        .first();
      if (!row?.previous) return bad('找不到历史版本');
      ok = await change(db, 'comp', id, revision, {
        ...JSON.parse(row.previous),
        updatedAt: new Date().toISOString(),
      });
      break;
    }
    case 'backup':
      await backup(db);
      ok = true;
      break;
    case 'export': {
      const row = await db.prepare('SELECT payload FROM backups WHERE id=?').bind(id).first();
      return row ? jsonResponse({ ok: true, backup: JSON.parse(row.payload) }) : bad('找不到备份');
    }
    case 'restore':
      ok = await restore(db, id, b.seq);
      break;
    case 'revoke': {
      const key =
        id || (await digest(env.ADMIN_PASSCODE.trim() + request.headers.get('X-Admin-Token'))).slice(0, 16);
      await db.prepare('DELETE FROM admin_sessions WHERE substr(digest,1,16)=?').bind(key).run();
      return jsonResponse({ ok: true });
    }
    case 'archive':
    case 'release':
      return releaseAction(ctx, b);
    default:
      return bad('未知操作');
  }
  return ok ? jsonResponse({ ok: true }) : stale();
}
