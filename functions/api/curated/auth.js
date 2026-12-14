import { digest, corsPreflight, jsonResponse, verifyAdmin } from './_shared.js';

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestPost({ request, env }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }
  const db = env.JCC_CURATED_DB;
  const supplied = request.headers.get('X-Admin-Token')?.trim();
  if (!db || supplied?.startsWith('session.')) return jsonResponse({ ok: true });
  const token = 'session.' + crypto.randomUUID() + crypto.randomUUID();
  const expires = Date.now() + 365 * 86400000;
  await db.batch([
    db.prepare('DELETE FROM admin_sessions WHERE expires<=?').bind(Date.now()),
    db
      .prepare('INSERT INTO admin_sessions VALUES(?,?,?,?)')
      .bind(
        await digest(supplied + token),
        expires,
        Date.now(),
        (request.headers.get('User-Agent') || '').slice(0, 150),
      ),
  ]);
  return jsonResponse({ ok: true, token, expires });
}
