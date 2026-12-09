import { handleCachedJsonProxy, proxyCorsPreflight } from './_proxy.js';

export async function onRequestOptions() {
  return proxyCorsPreflight();
}

export async function onRequestGet(context) {
  return handleCachedJsonProxy(context, {
    cacheKeyUrl: 'https://jcc.74759809.xyz/api/notices',
    upstreamUrls: [
      'https://raw.githubusercontent.com/sereinibex/jcc-lab/main/public/data/jcc-notices.json',
      'https://cdn.jsdelivr.net/gh/sereinibex/jcc-lab@main/public/data/jcc-notices.json',
    ],
    ttlSeconds: 600,
  });
}
