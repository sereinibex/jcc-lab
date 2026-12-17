import { snapshot, conflict, change, prune } from './_records.js';
import {
  corsPreflight,
  jsonResponse,
  sanitizeTierOverrideEntry,
  verifyAdmin,
} from './_shared.js';

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestGet({ env }) {
  const tierOverrides = (await snapshot(env)).tierOverrides;
  return jsonResponse({ ok: true, tierOverrides });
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

  const action = String(body?.action || 'set').trim();
  const current = (await snapshot(env)).tierOverrides;

  if (action === 'replace') {
    if (!body.expected || typeof body.expected !== 'object') return conflict();
    const targets = Object.fromEntries(Object.entries(body.expected)
      .filter(([key]) => !Object.hasOwn(body.overrides || {}, key)));
    if (!await prune(env.JCC_CURATED_DB, targets)) return conflict();
    return onRequestGet({ env });
  }

  const key = String(body?.key || '').trim().slice(0, 100);
  if (!key) {
    return jsonResponse({ ok: false, error: '缺少阵容标识 key' }, 400);
  }

  if (body.revision !== (current[key]?.revision ?? null)) return conflict();
  const next = Object.assign(Object.create(null), current);
  if (action === 'reset' || action === 'delete') {
    if (action === 'reset' && next[key]?.recommended) {
      const rest = { ...next[key] };
      delete rest.tier;
      delete rest.revision;
      rest.updatedAt = new Date().toISOString();
      next[key] = rest;
    } else {
      delete next[key];
    }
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
    if (next[key]?.tier || next[key]?.recommended) {
      const rest = { ...next[key] };
      delete rest.hidden;
      delete rest.revision;
      rest.updatedAt = new Date().toISOString();
      next[key] = rest;
    } else {
      delete next[key];
    }
  } else if (action === 'recommend') {
    const entry = sanitizeTierOverrideEntry({
      ...(current[key]?.tier ? { tier: current[key].tier } : {}),
      recommended: true,
      rosterSig: body?.rosterSig,
      compName: body?.compName,
      updatedAt: new Date().toISOString(),
    });
    if (!entry) {
      return jsonResponse({ ok: false, error: '缺少阵容弈子指纹' }, 400);
    }
    next[key] = entry;
  } else if (action === 'unrecommend') {
    if (next[key]?.tier || next[key]?.hidden) {
      const rest = { ...next[key] };
      delete rest.recommended;
      delete rest.revision;
      rest.updatedAt = new Date().toISOString();
      next[key] = rest;
    } else {
      delete next[key];
    }
  } else {
    const entry = sanitizeTierOverrideEntry({
      tier: body?.tier,
      ...(current[key]?.recommended ? { recommended: true } : {}),
      rosterSig: body?.rosterSig,
      compName: body?.compName,
      updatedAt: new Date().toISOString(),
    });
    if (!entry) {
      return jsonResponse({ ok: false, error: '无效的评级或阵容弈子指纹' }, 400);
    }
    next[key] = entry;
  }

  if (!await change(env.JCC_CURATED_DB, 'tier', key, body.revision, next[key])) return conflict();
  return onRequestGet({ env });
}
