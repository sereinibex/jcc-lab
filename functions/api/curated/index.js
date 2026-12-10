import {
  corsPreflight,
  jsonResponse,
  readCuratedStore,
  readTierOverrides,
  sanitizeCompInput,
  verifyAdmin,
  writeCuratedStore,
} from './_shared.js';

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestGet({ env }) {
  const [store, tierOverrides] = await Promise.all([
    readCuratedStore(env),
    readTierOverrides(env),
  ]);
  return jsonResponse({ ok: true, ...store, tierOverrides });
}

export async function onRequestPost({ request, env }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }
  if (!env?.JCC_CURATED_KV) {
    return jsonResponse({ ok: false, error: 'KV 存储未绑定' }, 500);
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

  const store = await readCuratedStore(env);
  const now = new Date().toISOString();
  const existingIdx = store.comps.findIndex((c) => c.id === parsed.value.id);
  let oldImageId = '';

  const record = {
    ...parsed.value,
    createdAt: existingIdx >= 0 ? store.comps[existingIdx].createdAt || now : now,
    updatedAt: now,
  };

  const nextComps = [...store.comps];
  if (existingIdx >= 0) {
    oldImageId = store.comps[existingIdx].imageId || '';
    nextComps[existingIdx] = record;
  } else {
    nextComps.unshift(record);
  }

  // Keep pinned comps first, then newest updatedAt first
  nextComps.sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    return Date.parse(b.updatedAt || b.createdAt || '0') - Date.parse(a.updatedAt || a.createdAt || '0');
  });

  const saved = await writeCuratedStore(env, nextComps);

  // Clean up replaced image if changed
  if (oldImageId && oldImageId !== record.imageId) {
    try {
      await env.JCC_CURATED_KV.delete(`img:${oldImageId}`);
    } catch {
      // non-fatal
    }
  }

  const tierOverrides = await readTierOverrides(env);
  return jsonResponse({ ok: true, comp: record, ...saved, tierOverrides });
}

export async function onRequestDelete({ request, env }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }
  if (!env?.JCC_CURATED_KV) {
    return jsonResponse({ ok: false, error: 'KV 存储未绑定' }, 500);
  }

  const url = new URL(request.url);
  let id = (url.searchParams.get('id') || '').trim();
  if (!id) {
    try {
      const body = await request.json();
      id = String(body?.id || '').trim();
    } catch {
      // ignore
    }
  }
  if (!id) {
    return jsonResponse({ ok: false, error: '缺少阵容 ID' }, 400);
  }

  const store = await readCuratedStore(env);
  const target = store.comps.find((c) => c.id === id);
  if (!target) {
    return jsonResponse({ ok: false, error: '未找到该阵容' }, 404);
  }

  const nextComps = store.comps.filter((c) => c.id !== id);
  const saved = await writeCuratedStore(env, nextComps);

  if (target.imageId) {
    try {
      await env.JCC_CURATED_KV.delete(`img:${target.imageId}`);
    } catch {
      // non-fatal
    }
  }

  const tierOverrides = await readTierOverrides(env);
  return jsonResponse({ ok: true, deletedId: id, ...saved, tierOverrides });
}
