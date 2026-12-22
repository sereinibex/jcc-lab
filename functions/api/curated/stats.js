import { corsPreflight, jsonResponse, verifyAdmin } from './_shared.js';

const GITHUB_RELEASE_URL = 'https://api.github.com/repos/sereinibex/jcc-lab/releases/latest';
const RELEASE_CACHE_TTL = 300; // 5 minutes
const KV_RELEASES_CACHE_KEY = 'stats:releases_cache_v1';

function getBeijingDayOffset(offsetDays = 0, now = new Date()) {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000 + offsetDays * 86400 * 1000);
  return bj.toISOString().slice(0, 10);
}

function emptyPlatforms() {
  return { web: 0, pwa: 0, ios: 0, android: 0, windows: 0 };
}

async function fetchGithubReleaseStats(env, forceRefresh = false) {
  const cacheKey = new Request('https://jcc-github-release-cache.internal/latest', { method: 'GET' });
  let cache = null;
  try {
    cache = caches?.default || null;
  } catch {
    cache = null;
  }

  if (cache && !forceRefresh) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return await hit.json();
    } catch {
      // ignore cache read error
    }
  }

  try {
    const headers = {
      'User-Agent': 'JCC-Lab-Stats/1.0',
      Accept: 'application/vnd.github+json',
    };
    const ghToken = String(env?.GITHUB_TOKEN || '').trim();
    if (ghToken) headers.Authorization = `Bearer ${ghToken}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    let res;
    try {
      res = await fetch(GITHUB_RELEASE_URL, { headers, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    if (res.ok) {
      const raw = await res.json();
      const assets = Array.isArray(raw.assets)
        ? raw.assets
            .map((a) => ({
              name: String(a.name || ''),
              downloadCount: Number(a.download_count) || 0,
              size: Number(a.size) || 0,
              updatedAt: String(a.updated_at || ''),
            }))
            .filter((a) => /\.(apk|ipa|exe|zip)$/i.test(a.name))
        : [];
      const payload = {
        tag: String(raw.tag_name || ''),
        totalDownloads: assets.reduce((sum, a) => sum + a.downloadCount, 0),
        assets,
        fetchedAt: new Date().toISOString(),
        stale: false,
      };
      if (cache) {
        try {
          await cache.put(
            cacheKey,
            new Response(JSON.stringify(payload), {
              status: 200,
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': `public, max-age=${RELEASE_CACHE_TTL}`,
              },
            })
          );
        } catch {
          // ignore cache write error
        }
      }
      if (env?.JCC_CURATED_KV) {
        try {
          await env.JCC_CURATED_KV.put(KV_RELEASES_CACHE_KEY, JSON.stringify(payload));
        } catch {
          // ignore KV write error
        }
      }
      return payload;
    }
  } catch {
    // fall through to stale KV cache
  }

  if (env?.JCC_CURATED_KV) {
    try {
      const stale = await env.JCC_CURATED_KV.get(KV_RELEASES_CACHE_KEY, { type: 'json' });
      if (stale && Array.isArray(stale.assets)) return { ...stale, stale: true };
    } catch {
      // ignore
    }
  }
  return null;
}

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestGet({ request, env }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }
  if (!env?.JCC_ANALYTICS_DB) {
    return jsonResponse({ ok: false, error: '统计数据库未绑定' }, 500);
  }

  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get('force') === '1';

  const now = new Date();
  const today = getBeijingDayOffset(0, now);
  const yesterday = getBeijingDayOffset(-1, now);
  const start7d = getBeijingDayOffset(-6, now);
  const start14d = getBeijingDayOffset(-13, now);
  const start30d = getBeijingDayOffset(-29, now);

  try {
    const db = env.JCC_ANALYTICS_DB;
    const [batchResults, releases] = await Promise.all([
      db.batch([
        // 0: today / yesterday / total summary counts
        db
          .prepare(
            `SELECT
               (SELECT COUNT(*) FROM daily_active WHERE day = ?1) AS today_dau,
               (SELECT COALESCE(SUM(hits), 0) FROM daily_active WHERE day = ?1) AS today_hits,
               (SELECT COUNT(*) FROM devices WHERE first_day = ?1) AS today_new,
               (SELECT COUNT(*) FROM daily_active WHERE day = ?2) AS yesterday_dau,
               (SELECT COUNT(DISTINCT device_id) FROM daily_active WHERE day >= ?3) AS wau_7d,
               (SELECT COUNT(DISTINCT device_id) FROM daily_active WHERE day >= ?4) AS mau_30d,
               (SELECT COUNT(*) FROM devices) AS total_devices`
          )
          .bind(today, yesterday, start7d, start30d),
        // 1: today platform breakdown
        db
          .prepare(
            `SELECT platform, COUNT(*) AS cnt
             FROM daily_active
             WHERE day = ?1
             GROUP BY platform`
          )
          .bind(today),
        // 2: cumulative platform breakdown
        db.prepare(
          `SELECT platform, COUNT(*) AS cnt
           FROM devices
           GROUP BY platform`
        ),
        // 3: 14-day daily trend by platform
        db
          .prepare(
            `SELECT day, platform, COUNT(*) AS cnt, COALESCE(SUM(hits), 0) AS hits
             FROM daily_active
             WHERE day >= ?1
             GROUP BY day, platform
             ORDER BY day ASC`
          )
          .bind(start14d),
        // 4: 14-day new devices per day
        db
          .prepare(
            `SELECT first_day AS day, COUNT(*) AS cnt
             FROM devices
             WHERE first_day >= ?1
             GROUP BY first_day`
          )
          .bind(start14d),
        db.prepare(`SELECT d.first_day AS day, COUNT(*) AS cohort, COUNT(a.device_id) AS returned
          FROM devices d LEFT JOIN daily_active a ON a.device_id=d.device_id AND a.day=?
          WHERE d.first_day IN (?,?) GROUP BY d.first_day ORDER BY d.first_day DESC`)
          .bind(today,yesterday,getBeijingDayOffset(-7,now)),
        db.prepare("SELECT version, COUNT(*) AS total FROM daily_active WHERE day=? GROUP BY version ORDER BY total DESC").bind(today),
      ]),
      fetchGithubReleaseStats(env, forceRefresh),
    ]);

    const summaryRow = batchResults[0]?.results?.[0] || {};
    const todayByPlatform = emptyPlatforms();
    for (const r of batchResults[1]?.results || []) {
      const p = String(r.platform || 'web');
      if (p in todayByPlatform) todayByPlatform[p] = Number(r.cnt) || 0;
    }

    const totalByPlatform = emptyPlatforms();
    for (const r of batchResults[2]?.results || []) {
      const p = String(r.platform || 'web');
      if (p in totalByPlatform) totalByPlatform[p] = Number(r.cnt) || 0;
    }

    const newByDay = new Map();
    for (const r of batchResults[4]?.results || []) {
      newByDay.set(String(r.day), Number(r.cnt) || 0);
    }

    const trendMap = new Map();
    for (let offset = -13; offset <= 0; offset++) {
      const d = getBeijingDayOffset(offset, now);
      trendMap.set(d, {
        day: d,
        dau: 0,
        newUsers: newByDay.get(d) || 0,
        hits: 0,
        byPlatform: emptyPlatforms(),
      });
    }
    for (const r of batchResults[3]?.results || []) {
      const entry = trendMap.get(String(r.day));
      if (!entry) continue;
      const cnt = Number(r.cnt) || 0;
      const hits = Number(r.hits) || 0;
      const p = String(r.platform || 'web');
      entry.dau += cnt;
      entry.hits += hits;
      if (p in entry.byPlatform) entry.byPlatform[p] = cnt;
    }

    return jsonResponse({
      ok: true,
      generatedAt: now.toISOString(),
      today,
      summary: {
        todayDau: Number(summaryRow.today_dau) || 0,
        todayHits: Number(summaryRow.today_hits) || 0,
        todayNew: Number(summaryRow.today_new) || 0,
        yesterdayDau: Number(summaryRow.yesterday_dau) || 0,
        wau7d: Number(summaryRow.wau_7d) || 0,
        mau30d: Number(summaryRow.mau_30d) || 0,
        totalDevices: Number(summaryRow.total_devices) || 0,
      },
      retention: batchResults[5].results.map(r=>({...r,days:r.day===yesterday?1:7})),
      versions: batchResults[6].results,
      todayByPlatform,
      totalByPlatform,
      trend: Array.from(trendMap.values()),
      releases,
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : '读取统计失败' },
      500
    );
  }
}
