import {
  corsPreflight,
  jsonResponse,
  readTierOverrides,
  sanitizeTierOverrideEntry,
  sanitizeTierOverrideMap,
  verifyAdmin,
  writeTierOverrides,
} from './_shared.js';

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestGet({ env }) {
  const tierOverrides = await readTierOverrides(env);
  return jsonResponse({ ok: true, tierOverrides });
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

  const action = String(body?.action || 'set').trim();
  const current = await readTierOverrides(env);

  if (action === 'replace') {
    const next = sanitizeTierOverrideMap(body?.overrides || {});
    const saved = await writeTierOverrides(env, next);
    return jsonResponse({ ok: true, ...saved });
  }

  const key = String(body?.key || '').trim().slice(0, 100);
  if (!key) {
    return jsonResponse({ ok: false, error: '缺少阵容标识 key' }, 400);
  }

  const next = { ...current };
  if (action === 'reset' || action === 'delete') {
    delete next[key];
  } else if (action === 'hide') {
    const entry = sanitizeTierOverrideEntry({
      ...(current[key]?.tier ? { tier: current[key].tier } : {}),
      hidden: true,
      rosterSig: body?.rosterSig,
      compName: body?.compName,
      updatedAt: new Date().toISOString(),
    });
    if (!entry) {
      return jsonResponse({ ok: false, error: '缺少阵容弈子指纹' }, 400);
    }
    next[key] = entry;
  } else if (action === 'unhide') {
    if (next[key]?.tier) {
      const rest = { ...next[key] };
      delete rest.hidden;
      rest.updatedAt = new Date().toISOString();
      next[key] = rest;
    } else {
      delete next[key];
    }
  } else {
    const entry = sanitizeTierOverrideEntry({
      tier: body?.tier,
      rosterSig: body?.rosterSig,
      compName: body?.compName,
      updatedAt: new Date().toISOString(),
    });
    if (!entry) {
      return jsonResponse({ ok: false, error: '无效的评级或阵容弈子指纹' }, 400);
    }
    next[key] = entry;
  }

  const saved = await writeTierOverrides(env, next);
  return jsonResponse({ ok: true, ...saved });
}
