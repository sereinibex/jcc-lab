import { candidate, selectRelease } from '../api/curated/_release.js';
import { docs } from '../api/curated/_ops.js';
import { jsonResponse, corsPreflight } from '../api/curated/_shared.js';

export const onRequestOptions = () => corsPreflight();
export async function onRequestGet(ctx) {
  const db = ctx.env.JCC_CURATED_DB;
  const list = db ? await docs(db, 'release') : [];
  if (!list.length) return jsonResponse(await candidate(ctx));
  const q = new URL(ctx.request.url).searchParams;
  const selected = await selectRelease(
    list,
    q.get('platform') || 'legacy',
    q.get('device') || '',
    q.get('client') || '',
  );
  return jsonResponse(selected || {});
}
