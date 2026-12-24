const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

export function proxyCorsPreflight() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * Edge-cached JSON proxy for GitHub-hosted static data files.
 * Uses Cloudflare Cache API (10 min edge TTL) with Raw -> jsDelivr automatic fallback.
 */
export async function handleCachedJsonProxy(context, { cacheKeyUrl, upstreamUrls, ttlSeconds = 600 }) {
  const reqUrl = new URL(context.request.url);
  const bypassCache = reqUrl.searchParams.get('fresh') === '1';
  const cache = caches.default;
  const cacheKey = new Request(cacheKeyUrl, { method: 'GET' });

  if (!bypassCache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set('X-Cache-Status', 'HIT');
      return new Response(cached.body, { status: cached.status, headers });
    }
  }

  let lastStatus = 502;
  let lastError = 'Upstream fetch failed';
  for (const upstream of upstreamUrls) {
    try {
      const targetUrl = bypassCache
        ? `${upstream}${upstream.includes('?') ? '&' : '?'}t=${Date.now()}`
        : upstream;
      const res = await fetch(targetUrl, {
        headers: {
          'User-Agent': 'JccLab-EdgeProxy/1.0',
          Accept: 'application/json',
          ...(bypassCache ? { 'Cache-Control': 'no-cache' } : {}),
        },
        cf: {
          cacheTtl: bypassCache ? 0 : ttlSeconds,
          cacheEverything: !bypassCache,
        },
      });
      if (!res.ok) {
        lastStatus = res.status;
        lastError = `Upstream HTTP ${res.status}`;
        continue;
      }
      const text = await res.text();
      // Validate JSON before caching so corrupted error pages never poison the cache
      JSON.parse(text);

      const response = new Response(text, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=0, s-maxage=${ttlSeconds}, must-revalidate`,
          'X-Cache-Status': bypassCache ? 'BYPASS' : 'MISS',
          ...CORS_HEADERS,
        },
      });
      context.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  return new Response(JSON.stringify({ ok: false, error: lastError }), {
    status: lastStatus >= 400 && lastStatus < 600 ? lastStatus : 502,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
    },
  });
}
