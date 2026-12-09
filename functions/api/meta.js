import { handleCachedJsonProxy, proxyCorsPreflight } from './_proxy.js';

export async function onRequestOptions() {
  return proxyCorsPreflight();
}

export async function onRequestGet(context) {
  return handleCachedJsonProxy(context, {
    cacheKeyUrl: 'https://jcc.74759809.xyz/api/meta',
    upstreamUrls: [
      'https://raw.githubusercontent.com/sereinibex/jcc-lab/main/public/data/s19-meta.json',
      'https://cdn.jsdelivr.net/gh/sereinibex/jcc-lab@main/public/data/s19-meta.json',
    ],
    ttlSeconds: 600,
  });
}
