import { corsPreflight, jsonResponse, sanitizeCompInput, verifyAdmin } from './_shared.js';
import { snapshot, change, conflict } from './_records.js';

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestGet({ env }) {
  return jsonResponse({ ok: true, ...await snapshot(env) });
}

export async function onRequestPost({ request, env }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }
  if (!env?.JCC_CURATED_DB) {
    return jsonResponse({ ok: false, error: '阵容库尚未启用，当前只读' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: '请求格式错误（需 JSON）' }, 400);
  }

  const parsed = sanitizeCompInput(body);
  if (parsed.error) {
    return jsonResponse({ ok: false, error: parsed.error }, 400);
  }

  const store = await snapshot(env,true);
  const old = store.comps.find(c => c.id === parsed.value.id);
  if (old?.locked && body.quickImport) return jsonResponse({ok:false,error:'已锁定，无法快速覆盖'},409);
  if (body.id && !body.revision) return conflict();
  const now = new Date().toISOString();
  const record = { ...parsed.value,
    status: body.status === 'draft' ? 'draft' : 'live',
    publishAt: Number.isFinite(Date.parse(body.publishAt)) ? new Date(body.publishAt).toISOString() : '',
    pinUntil: Number.isFinite(Date.parse(body.pinUntil)) ? new Date(body.pinUntil).toISOString() : '',
    tags: String(body.tags||'').slice(0,80), locked: body.locked === true,
    order: old?.order,
    createdAt: old?.createdAt || now, updatedAt: now };
  if (!await change(env.JCC_CURATED_DB, 'comp', record.id, body.revision, record)) return conflict();
  const saved = await snapshot(env);
  return jsonResponse({ ok: true, savedId:record.id, comp: saved.comps.find(c => c.id === record.id) || record, ...saved });
}

export async function onRequestDelete({ request, env }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }
  if (!env?.JCC_CURATED_DB) {
    return jsonResponse({ ok: false, error: '阵容库尚未启用，当前只读' }, 503);
  }

  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  const revision = url.searchParams.get('revision');
  if (!id || !revision) return conflict();
  const current=(await snapshot(env,true)).comps.find(c=>c.id===id);
  if (!current || !await change(env.JCC_CURATED_DB, 'comp', id, revision,
    {...current, status:'trash', updatedAt:new Date().toISOString()})) return conflict();
  // Retain old images until a separate cleanup can verify all references.
  return jsonResponse({ ok: true, deletedId: id, ...await snapshot(env) });
}
