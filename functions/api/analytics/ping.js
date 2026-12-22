import { corsPreflight, jsonResponse } from '../curated/_shared.js';

const VALID_PLATFORMS = new Set(['web', 'pwa', 'ios', 'android', 'windows']);

function getBeijingDate(now = new Date()) {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  return bj.toISOString().slice(0, 10);
}

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestPost({ request, env }) {
  if (!env?.JCC_ANALYTICS_DB) {
    return jsonResponse({ ok: false, error: 'Analytics DB not bound' }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
  }

  const deviceId = String(body?.deviceId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  if (deviceId.length < 8) {
    return jsonResponse({ ok: false, error: 'Invalid deviceId' }, 400);
  }

  const rawPlatform = String(body?.platform || 'web')
    .trim()
    .toLowerCase();
  const platform = VALID_PLATFORMS.has(rawPlatform) ? rawPlatform : 'web';
  const version = String(body?.version || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 32);

  const now = new Date();
  const nowIso = now.toISOString();
  const day = getBeijingDate(now);

  try {
    const db = env.JCC_ANALYTICS_DB;
    await db.batch([
      db
        .prepare(
          `INSERT INTO daily_active (day, device_id, platform, version, first_seen_at, last_seen_at, hits)
           VALUES (?1, ?2, ?3, ?4, ?5, ?5, 1)
           ON CONFLICT(day, device_id) DO UPDATE SET
             platform = excluded.platform,
             version = CASE WHEN excluded.version != '' THEN excluded.version ELSE daily_active.version END,
             last_seen_at = excluded.last_seen_at,
             hits = daily_active.hits + 1`
        )
        .bind(day, deviceId, platform, version, nowIso),
      db
        .prepare(
          `INSERT INTO devices (device_id, platform, first_day, last_day, version)
           VALUES (?1, ?2, ?3, ?3, ?4)
           ON CONFLICT(device_id) DO UPDATE SET
             platform = excluded.platform,
             last_day = excluded.last_day,
             version = CASE WHEN excluded.version != '' THEN excluded.version ELSE devices.version END`
        )
        .bind(deviceId, platform, day, version),
    ]);

    return jsonResponse({ ok: true, day });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Write failed' },
      500
    );
  }
}
