import { corsPreflight, jsonResponse, PUBLIC_ORIGIN, verifyAdmin } from './_shared.js';

const MAX_IMAGE_BYTES = 4.5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/webp', 'image/jpeg', 'image/png', 'image/gif']);

export async function onRequestOptions() {
  return corsPreflight();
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
    return jsonResponse({ ok: false, error: '图片上传请求格式错误' }, 400);
  }

  const dataUrl = String(body?.dataUrl || '');
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return jsonResponse({ ok: false, error: '仅支持上传图片格式（WebP / JPG / PNG）' }, 400);
  }

  const contentType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  if (!ALLOWED_MIME.has(contentType)) {
    return jsonResponse({ ok: false, error: `不支持的图片格式：${contentType}` }, 400);
  }

  const base64 = match[2];
  let binaryStr;
  try {
    binaryStr = atob(base64);
  } catch {
    return jsonResponse({ ok: false, error: '图片编码解析失败' }, 400);
  }

  if (binaryStr.length === 0 || binaryStr.length > MAX_IMAGE_BYTES) {
    return jsonResponse(
      { ok: false, error: '图片体积需在 4.5 MB 以内，请压缩后重试' },
      413
    );
  }

  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }

  const imageId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  await env.JCC_CURATED_KV.put(`img:${imageId}`, bytes.buffer, {
    metadata: { contentType, size: bytes.byteLength, uploadedAt: new Date().toISOString() },
  });

  return jsonResponse({
    ok: true,
    imageId,
    imageUrl: `${PUBLIC_ORIGIN}/api/curated/image/${imageId}`,
    size: bytes.byteLength,
  });
}
