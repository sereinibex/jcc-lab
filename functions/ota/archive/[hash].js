export async function onRequestGet({ params, env }) {
  const data =
    /^[a-f0-9]{64}$/.test(params.hash) && (await env.JCC_CURATED_KV.get('release:' + params.hash, 'stream'));
  if (!data) return new Response('Not found', { status: 404 });
  return new Response(data, {
    headers: {
      'Content-Type': 'application/zip',
      'Cache-Control': 'public,max-age=31536000,immutable',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
