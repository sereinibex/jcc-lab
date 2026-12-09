import { CORS_HEADERS, corsPreflight } from '../_shared.js';

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestGet({ params, env }) {
  const id = String(params?.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!id || !env?.JCC_CURATED_KV) {
    return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
  }

  const { value, metadata } = await env.JCC_CURATED_KV.getWithMetadata(`img:${id}`, {
    type: 'arrayBuffer',
  });
  if (!value) {
    return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
  }

  const contentType =
    metadata && typeof metadata.contentType === 'string'
      ? metadata.contentType
      : 'image/webp';

  return new Response(value, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      ...CORS_HEADERS,
    },
  });
}
