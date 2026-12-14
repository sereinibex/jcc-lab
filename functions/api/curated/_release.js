import { digest, jsonResponse, PUBLIC_ORIGIN } from './_shared.js';
import { bad, put, docs, stale, cut, active, platforms } from './_ops.js';

export async function candidate(ctx) {
  const res = await ctx.env.ASSETS.fetch(new URL('/ota/manifest.json', ctx.request.url));
  return res.json();
}
export async function releaseAction(ctx, b) {
  const { JCC_CURATED_DB: db, JCC_CURATED_KV: kv } = ctx.env;
  if (!kv) return bad('缺少 KV');
  if (b.action === 'archive') {
    const m = await candidate(ctx);
    if (!/^[\w.-]{1,64}$/.test(m.version) || !/^[a-f0-9]{64}$/.test(m.sha256)) return bad('清单无效');
    const file = await ctx.env.ASSETS.fetch(new URL('/ota/bundle.zip', ctx.request.url));
    const bytes = await file.arrayBuffer();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('');
    if (hash !== m.sha256 || bytes.byteLength !== m.size) return bad('更新包校验失败');
    if ((await docs(db, 'package')).some((x) => x.id === m.version)) return bad('该版本已归档');
    await kv.put('release:' + hash, bytes);
    const ok = await put(db, 'package', m.version, null, {
      version: m.version,
      size: m.size,
      sha256: hash,
      builtAt: m.builtAt,
    });
    return ok ? jsonResponse({ ok: true }) : stale();
  }
  const v = b.value || {};
  const pkg = (await docs(db, 'package')).find((x) => x.id === v.version);
  if (!pkg || !(await kv.get('release:' + pkg.sha256, 'arrayBuffer'))) return bad('请先归档并等待资源可读取');
  const target = platforms.filter((p) => p !== 'web' && v.platforms?.includes(p));
  if (
    !target.length ||
    !['normal', 'silent', 'force'].includes(v.policy) ||
    ![0, 10, 25, 50, 100].includes(v.percent)
  )
    return bad('发布策略无效');
  if (v.minVersion && !/^\d+\.\d+\.\d+$/.test(v.minVersion)) return bad('版本格式无效');
  if (v.start && !Number.isFinite(Date.parse(v.start))) return bad('时间无效');
  const value = {
    version: pkg.version,
    sha256: pkg.sha256,
    size: pkg.size,
    builtAt: pkg.builtAt,
    url: PUBLIC_ORIGIN + '/ota/archive/' + pkg.sha256,
    platforms: target,
    percent: v.percent,
    policy: v.policy,
    start: v.start || '',
    notes: cut(v.notes, 800),
    testDevice: cut(v.testDevice, 80),
    minVersion: cut(v.minVersion, 30),
  };
  if (!value.percent && !value.testDevice) return bad('请输入测试设备编号');
  const ok = await put(db, 'release', crypto.randomUUID(), null, value);
  return ok ? jsonResponse({ ok: true }) : stale();
}
export async function selectRelease(list, platform, device, client = '') {
  const parts = (v) => v.split('.').map(Number);
  const compatible = (min) => {
    if (!min) return true;
    if (!/^\d+\.\d+\.\d+$/.test(client)) return false;
    const version = parts(client);
    for (const [i, x] of parts(min).entries()) if (version[i] !== x) return version[i] > x;
    return true;
  };
  const bucket = device ? parseInt((await digest(device)).slice(0, 8), 16) % 100 : 100;
  for (const r of [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))) {
    if (
      !compatible(r.minVersion) ||
      !active(r) ||
      !(r.platforms.includes('all') || r.platforms.includes(platform))
    )
      continue;
    if (r.percent !== 100 && bucket >= r.percent && (!device || r.testDevice !== device)) continue;
    const { version, sha256, url, size, builtAt, policy, notes, minVersion } = r;
    return { version, sha256, url, size, builtAt, policy, notes, minVersion };
  }
  return null;
}
