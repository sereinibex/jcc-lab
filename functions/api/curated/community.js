import { corsPreflight, jsonResponse, digest } from './_shared.js';
import { active, cut, bad, docs, uid, put, platforms, now } from './_ops.js';

export const onRequestOptions = () => corsPreflight();
export async function onRequestGet({ env }) {
  const db = env.JCC_CURATED_DB;
  if (!db) return bad('服务未配置', 503);
  const [settings, notices, review] = await Promise.all(['config', 'notice', 'review'].map((k) => docs(db, k)));
  return jsonResponse({
    ok: true,
    config: settings[0] || {},
    notices: notices.filter((n) => n.enabled && active(n)),
    review,
  });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  const db = env.JCC_CURATED_DB;
  if (!db) return bad('服务未配置', 503);
  if (Number(request.headers.get('Content-Length')) > 4600000) return bad('内容过大');
  const raw = await request.text().catch(() => null);
  if (raw === null || raw.length > 4600000) return bad('内容过大');
  let b = null;
  try {
    b = JSON.parse(raw);
  } catch {
    b = null;
  }
  if (!b || typeof b !== 'object') return bad('格式错误');
  if (b.action === 'status') {
    if (Array.isArray(b.ids)) {
      const ids = b.ids
        .map((x) => cut(x, 64))
        .filter(Boolean)
        .slice(0, 20);
      if (!ids.length) return jsonResponse({ ok: true, items: [] });
      const placeholders = ids.map(() => '?').join(',');
      const res = await db
        .prepare(`SELECT id, payload FROM operations WHERE kind='feedback' AND id IN (${placeholders})`)
        .bind(...ids)
        .all();
      const map = new Map();
      for (const r of res.results || []) {
        const p = JSON.parse(r.payload);
        map.set(r.id, {
          id: r.id,
          category: p.category || '反馈',
          text: p.text || '',
          status: p.status || '待处理',
          reply: p.reply || '',
          created: p.created || '',
          image: !!p.image,
          imageCount: Number(p.imageCount) || (p.image ? 1 : 0),
        });
      }
      const items = ids.map((k) => map.get(k)).filter(Boolean);
      return jsonResponse({ ok: true, items });
    }
    const row = await db
      .prepare("SELECT id, payload FROM operations WHERE kind='feedback' AND id=?")
      .bind(cut(b.id))
      .first();
    if (!row) return bad('未找到反馈');
    const p = JSON.parse(row.payload);
    return jsonResponse({
      ok: true,
      id: row.id,
      category: p.category || '反馈',
      text: p.text || '',
      reply: p.reply || '',
      status: p.status || '待处理',
      created: p.created || '',
      image: !!p.image,
      imageCount: Number(p.imageCount) || (p.image ? 1 : 0),
    });
  }
  const day = new Date(Date.now() + 28800000).toISOString().slice(0, 10);
  if (b.action === 'count') {
    const events = Object.entries(b.events || {})
      .slice(0, 30)
      .flatMap(([key, count]) => {
        const [category, item] = key.split('|');
        if (
          !['页面', '详情', '复制', '分享', '更新下载', '更新启用', '公告已读'].includes(category) ||
          !item ||
          !Number.isInteger(count) ||
          count < 1
        )
          return [];
        return [
          db
            .prepare(
              'INSERT INTO counters VALUES(?,?,?,?) ON CONFLICT(day,category,item) DO UPDATE SET total=total+excluded.total',
            )
            .bind(day, category, cut(item, 60), Math.min(count, 100)),
        ];
      });
    if (events.length) await db.batch(events);
    return jsonResponse({ ok: true });
  }
  const text = cut(b.text, 1500);
  if (b.action !== 'submit' || text.length < 3) return bad('请至少填写 3 个字');
  const kv = env.JCC_CURATED_KV;
  const key = 'feedback-rate:' + (await digest(day + (request.headers.get('cf-connecting-ip') || 'dev')));
  if (kv && (await kv.get(key))) return bad('提交过于频繁，请一分钟后再试', 429);
  const id = uid();
  const rawImages = Array.isArray(b.images) ? b.images : typeof b.image === 'string' && b.image ? [b.image] : [];
  const validImages = rawImages
    .filter(
      (img) =>
        typeof img === 'string' &&
        /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(img) &&
        img.length < 1500000,
    )
    .slice(0, 3);
  let imageCount = 0;
  if (kv) {
    await kv.put(key, '1', { expirationTtl: 60 });
    if (validImages.length === 1) {
      await kv.put('feedback:' + id, validImages[0], { expirationTtl: 2592000 });
      imageCount = 1;
    } else if (validImages.length > 1) {
      await kv.put('feedback:' + id, JSON.stringify(validImages), { expirationTtl: 2592000 });
      imageCount = validImages.length;
    }
  }
  const hasImage = imageCount > 0;
  const category = cut(b.category, 16) || '反馈';
  const platform = platforms.includes(b.platform) ? b.platform : 'web';
  await put(db, 'feedback', id, null, {
    text,
    category,
    version: cut(b.version, 32),
    platform,
    status: '待处理',
    created: now(),
    image: hasImage,
    ...(imageCount > 0 ? { imageCount } : {}),
  });
  const barkUrl = typeof env.BARK_URL === 'string' ? env.BARK_URL.trim().replace(/\/+$/, '') : '';
  if (barkUrl) {
    const platName = { web: '网页', ios: 'iOS', android: '安卓', windows: 'Win' }[platform] || platform;
    const summary = text.length > 120 ? text.slice(0, 120) + '…' : text;
    const imgTag = imageCount > 1 ? ` · 含 ${imageCount} 张截图` : hasImage ? ' · 含截图' : '';
    const notify = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        await fetch(barkUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body: JSON.stringify({
            title: `铲研所新反馈 · ${category}`,
            body: `[${platName}${imgTag}] ${summary}`,
            group: '铲研所反馈',
            icon: 'https://jcc.74759809.xyz/icons/icon-192.png',
            url: 'https://jcc.74759809.xyz/?admin=1',
          }),
          signal: controller.signal,
        });
      } catch {
        /* Never block or fail feedback submission if Bark is unreachable. */
      } finally {
        clearTimeout(timer);
      }
    })();
    if (typeof context.waitUntil === 'function') {
      try {
        context.waitUntil(notify);
      } catch {
        /* ignore waitUntil failure */
      }
    } else {
      void notify;
    }
  }
  return jsonResponse({ ok: true, id });
}
