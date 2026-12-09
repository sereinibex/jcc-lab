import { corsPreflight, jsonResponse, verifyAdmin } from './_shared.js';

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestPost({ request, env }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }
  return jsonResponse({ ok: true });
}
