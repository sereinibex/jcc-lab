import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { beforeEach, expect, it } from 'vitest';
import { onRequestGet, onRequestPost, onRequestDelete } from '../functions/api/curated/index.js';
import { onRequestPost as tier } from '../functions/api/curated/tiers.js';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

// Run the actual migration and SQL with a local D1-shaped adapter.
function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync('migrations/0001_curated.sql', 'utf8'));
  db.exec(readFileSync('migrations/0002_operations.sql', 'utf8'));
  return {
    prepare(sql, args = []) {
      const statement = db.prepare(sql);
      return {
        bind: (...params) => this.prepare(sql, params),
        first: () => statement.get(...args),
        all: () => ({ results: statement.all(...args) }),
        run: () => {
          const before = db.prepare('SELECT total_changes() AS n').get().n;
          statement.run(...args);
          return { meta: { changes: db.prepare('SELECT total_changes() AS n').get().n - before } };
        },
      };
    },
    batch(statements) {
      db.exec('BEGIN');
      try {
        const results = statements.map((s) => s.all());
        db.exec('COMMIT');
        return results;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

let env;
beforeEach(() => {
  env = {
    ADMIN_PASSCODE: 'test',
    JCC_CURATED_DB: database(),
    JCC_CURATED_KV: {
      get: async (key) =>
        key === 'curated:list' ? { comps: [{ id: 'legacy', name: '旧阵容', notes: 'a' }] } : null,
    },
  };
});

const read = async () => (await onRequestGet({ env })).json();
const post = (body, handler = onRequestPost) =>
  handler({
    env,
    request: new Request('https://example.org/', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'X-Admin-Token': 'test' },
    }),
  });
const remove = ({ id, revision }) =>
  onRequestDelete({
    env,
    request: new Request('https://example.org/?' + new URLSearchParams({ id, revision }), {
      method: 'DELETE',
      headers: { 'X-Admin-Token': 'test' },
    }),
  });

it('imports once and keeps both concurrent inserts', async () => {
  const responses = await Promise.all(['A', 'B'].map((name) => post({ name, notes: name })));
  expect(responses.map((r) => r.status)).toEqual([200, 200]);
  const { comps } = await read();
  expect(comps.map((c) => c.name).sort()).toEqual(['A', 'B', '旧阵容']);
  expect((await remove(comps.find((c) => c.id === 'legacy'))).status).toBe(200);
  expect((await read()).comps).toHaveLength(2);
});

it('accepts one concurrent edit and rejects stale deletes and blind overwrites', async () => {
  const [old] = (await read()).comps;
  const edits = await Promise.all(['A', 'B'].map((notes) => post({ ...old, notes })));
  expect(edits.map((r) => r.status).sort()).toEqual([200, 409]);
  expect((await remove(old)).status).toBe(409);
  expect((await post({ ...old, revision: undefined })).status).toBe(409);
});

it('rejects duplicate imported sources', async () => {
  const draft = { name: 'A', notes: 'A', sourceRef: 'dataj:1' };
  expect((await post(draft)).status).toBe(200);
  expect((await post(draft)).status).toBe(409);
});

it('protects individual ratings and bulk resets from stale snapshots', async () => {
  const set = (key, revision = null) => post({ key, revision, tier: 'S', rosterSig: 'a' }, tier);
  await Promise.all([set('a'), set('b')]);
  const old = (await read()).tierOverrides;
  const reset = (map) =>
    post(
      {
        action: 'replace',
        overrides: {},
        expected: Object.fromEntries(Object.entries(map).map(([k, v]) => [k, v.revision])),
      },
      tier,
    );
  expect((await set('a', old.a.revision)).status).toBe(200);
  expect((await set('a', old.a.revision)).status).toBe(409);
  expect((await reset(old)).status).toBe(409);
  const current = (await read()).tierOverrides;
  expect(Object.keys(current).sort()).toEqual(['a', 'b']);
  await set('c');
  expect((await reset(current)).status).toBe(200);
  expect(Object.keys((await read()).tierOverrides)).toEqual(['c']);
});

it('retains legacy reads without a D1 binding and blocks unsafe writes', async () => {
  delete env.JCC_CURATED_DB;
  expect((await read()).comps[0].id).toBe('legacy');
  expect((await post({ name: 'A', notes: 'B' })).status).toBe(503);
});

import { onRequestPost as operations } from '../functions/api/curated/operations.js';
import { onRequestPost as auth } from '../functions/api/curated/auth.js';
const op = (action, params = {}) => post({ action, ...params }, operations);
const dashboard = async () => (await op('read')).json();
it('keeps scheduled and draft entries private, rejects a stale batch atomically', async () => {
  await post({ name: 'draft', notes: 'one', status: 'draft' });
  await post({ name: 'scheduled', notes: 'two', publishAt: '2099-01-01' });
  expect((await read()).comps).toHaveLength(1);
  const changes = (await dashboard()).store.comps
    .filter((c) => c.id !== 'legacy')
    .map(({ id, revision }) => ({ id, revision, patch: { status: 'live' } }));
  expect((await op('batch', { changes: [changes[0], { ...changes[1], revision: 'old' }] })).status).toBe(409);
  expect((await read()).comps).toHaveLength(1);
  expect((await op('batch', { changes })).status).toBe(200);
  expect((await read()).comps).toHaveLength(3);
});
it('recovers a deletion and rejects stale backup restores', async () => {
  const [old] = (await read()).comps;
  const snapshot = await dashboard();
  await remove(old);
  expect((await dashboard()).store.comps[0].status).toBe('trash');
  const id = snapshot.backups[0].id;
  expect((await op('restore', { id, seq: snapshot.activity[0].seq })).status).toBe(409);
  expect((await read()).comps).toHaveLength(0);
  expect((await op('restore', { id, seq: (await dashboard()).activity[0].seq })).status).toBe(200);
  expect((await read()).comps[0].revision).not.toBe(old.revision);
});
it('invalidates revoked admin sessions', async () => {
  const { token } = await (await post({}, auth)).json();
  const check = (action) =>
    operations({
      env,
      request: new Request('https://example.org/', {
        method: 'POST',
        headers: { 'X-Admin-Token': token },
        body: JSON.stringify({ action }),
      }),
    });
  expect((await check('read')).status).toBe(200);
  await check('revoke');
  expect((await check('read')).status).toBe(401);
});

it('rejects stale restore without creating orphan backups or bypassing guard on unseeded DB', async () => {
  const freshEnv = {
    ADMIN_PASSCODE: 'test',
    JCC_CURATED_DB: database(),
    JCC_CURATED_KV: { get: async () => null, put: async () => {} },
  };
  const opFresh = (action, params = {}) =>
    operations({
      env: freshEnv,
      request: new Request('https://example.org/', {
        method: 'POST',
        body: JSON.stringify({ action, ...params }),
        headers: { 'X-Admin-Token': 'test' },
      }),
    });
  await opFresh('notice', { value: { title: 'n1', text: 'body', enabled: true, platform: 'all' } });
  await opFresh('backup');
  const dash1 = await (await opFresh('read')).json();
  const backupCountBefore = dash1.backups.length;
  const staleRes = await opFresh('restore', { id: dash1.backups[0].id, seq: 0 });
  expect(staleRes.status).toBe(409);
  const dash2 = await (await opFresh('read')).json();
  expect(dash2.backups.length).toBe(backupCountBefore);
});

import { onRequestPost as communityPost } from '../functions/api/curated/community.js';
it('invokes context.waitUntil with proper receiver when pushing feedback notifications', async () => {
  let waitPromise = null;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"code":200}');
  try {
    const ctx = {
      env: {
        ...env,
        JCC_CURATED_KV: { get: async () => null, put: async () => {} },
        BARK_URL: 'https://api.day.app/test-key',
      },
      request: new Request('https://example.org/api/curated/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit', category: '功能建议', text: '测试提交反馈正常返回', platform: 'web' }),
      }),
      waitUntil(p) {
        if (this !== ctx) throw new TypeError('Illegal invocation');
        waitPromise = p;
      },
    };
    const res = await communityPost(ctx);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.id).toBeTruthy();
    expect(waitPromise).toBeInstanceOf(Promise);
    await waitPromise;

    // Verify batch status query returns submitted text, category and status
    const stRes = await communityPost({
      env: ctx.env,
      request: new Request('https://example.org/api/curated/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'status', ids: [body.id] }),
      }),
    });
    expect(stRes.status).toBe(200);
    const stBody = await stRes.json();
    expect(stBody.items).toHaveLength(1);
    expect(stBody.items[0]).toMatchObject({
      id: body.id,
      category: '功能建议',
      text: '测试提交反馈正常返回',
      status: '待处理',
    });
  } finally {
    globalThis.fetch = origFetch;
  }
});

it('rejects a stale review decision without approving other items in the batch', async () => {
  const a = { id: 'a', value: { report: 'today', signature: 'one' } };
  const b = { id: 'b', value: { report: 'today', signature: 'two' } };
  expect((await op('approveAll', { changes: [a] })).status).toBe(200);
  expect((await op('approveAll', { changes: [a, b] })).status).toBe(409);
  expect((await dashboard()).groups.review).toHaveLength(1);
});

it('handles player comp submissions, Bark push, status lookup and admin adoption review', async () => {
  let waitPromise = null;
  let barkPayload = null;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    barkPayload = JSON.parse(init.body);
    return new Response('{"code":200}');
  };
  const kvStore = new Map();
  const subEnv = {
    ...env,
    BARK_URL: 'https://api.day.app/test-key',
    JCC_CURATED_KV: {
      get: async (k) => kvStore.get(k) || null,
      put: async (k, v) => kvStore.set(k, v),
    },
  };
  try {
    // Reject < 3 units
    const badRes = await communityPost({
      env: subEnv,
      request: new Request('https://example.org/api/curated/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submitComp',
          name: '太短的阵',
          units: [{ name: '内瑟斯', star: 2 }],
        }),
      }),
    });
    expect(badRes.status).toBe(400);

    // Valid submission triggers Bark via context.waitUntil
    const ctx = {
      env: subEnv,
      request: new Request('https://example.org/api/curated/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submitComp',
          name: '六护卫阿狸黑科技',
          author: '铲神小明',
          notes: '护卫转阿狸非常强',
          platform: 'web',
          units: [
            { name: '内瑟斯', star: 3, pos: 3, roleTag: 'mainTank' },
            { name: '阿狸', star: 3, pos: 21, equipIds: [33059], roleTag: 'mainCarry' },
            { name: '蕾欧娜', star: 2, pos: 16 },
          ],
        }),
      }),
      waitUntil(p) {
        if (this !== ctx) throw new TypeError('Illegal invocation');
        waitPromise = p;
      },
    };
    const subRes = await communityPost(ctx);
    expect(subRes.status).toBe(200);
    const { id } = await subRes.json();
    expect(id).toBeTruthy();
    expect(waitPromise).toBeInstanceOf(Promise);
    await waitPromise;
    expect(barkPayload.title).toContain('六护卫阿狸黑科技');
    expect(barkPayload.body).toContain('铲神小明');

    // Rate limit blocks immediate second submission
    const rateRes = await communityPost({
      env: subEnv,
      request: new Request('https://example.org/api/curated/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submitComp',
          name: '重复投稿',
          units: [
            { name: '内瑟斯', star: 2 },
            { name: '阿狸', star: 2 },
            { name: '蕾欧娜', star: 2 },
          ],
        }),
      }),
    });
    expect(rateRes.status).toBe(429);

    // Admin dashboard lists the submission and approves it
    const dashBefore = await (
      await operations({
        env: subEnv,
        request: new Request('https://example.org/', {
          method: 'POST',
          headers: { 'X-Admin-Token': 'test' },
          body: JSON.stringify({ action: 'read' }),
        }),
      })
    ).json();
    const record = dashBefore.groups.submission.find((s) => s.id === id);
    expect(record).toMatchObject({ name: '六护卫阿狸黑科技', author: '铲神小明', status: '待审核' });

    const approveRes = await operations({
      env: subEnv,
      request: new Request('https://example.org/', {
        method: 'POST',
        headers: { 'X-Admin-Token': 'test' },
        body: JSON.stringify({
          action: 'submission',
          id,
          revision: record.revision,
          value: { status: '已采纳', reply: '已定级 S 上架！' },
        }),
      }),
    });
    expect(approveRes.status).toBe(200);

    // Player status query reflects approved status and reply
    const statusRes = await communityPost({
      env: subEnv,
      request: new Request('https://example.org/api/curated/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submissionStatus', ids: [id] }),
      }),
    });
    const statusBody = await statusRes.json();
    expect(statusBody.items).toHaveLength(1);
    expect(statusBody.items[0]).toMatchObject({
      id,
      name: '六护卫阿狸黑科技',
      status: '已采纳',
      reply: '已定级 S 上架！',
    });
  } finally {
    globalThis.fetch = origFetch;
  }
});

it('tracks feedback reply read receipts and resets unread when admin sends a new reply', async () => {
  const fbEnv = {
    ...env,
    JCC_CURATED_KV: { get: async () => null, put: async () => {} },
  };
  const submitRes = await communityPost({
    env: fbEnv,
    request: new Request('https://example.org/api/curated/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'submit',
        category: '软件异常',
        text: '安卓端点击复制阵容码没反应',
        platform: 'android',
        version: '1.7.2',
      }),
    }),
  });
  expect(submitRes.status).toBe(200);
  const { id } = await submitRes.json();
  expect(id).toBeTruthy();

  // Admin replies & marks resolved
  const dash1 = await (await operations({
    env: fbEnv,
    request: new Request('https://example.org/api/curated/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': env.ADMIN_PASSCODE },
      body: JSON.stringify({ action: 'read' }),
    }),
  })).json();
  const ticket1 = dash1.groups.feedback.find((f) => f.id === id);
  expect(ticket1).toBeTruthy();

  const replyRes = await operations({
    env: fbEnv,
    request: new Request('https://example.org/api/curated/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': env.ADMIN_PASSCODE },
      body: JSON.stringify({
        action: 'feedback',
        id,
        revision: ticket1.revision,
        value: { status: '已解决', reply: '已热更新修复，刷新或重启 App 即可！', merged: '' },
      }),
    }),
  });
  expect(replyRes.status).toBe(200);

  // User queries status -> sees replyUpdatedAt and empty userReadAt
  const status1 = await (await communityPost({
    env: fbEnv,
    request: new Request('https://example.org/api/curated/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', ids: [id] }),
    }),
  })).json();
  expect(status1.items[0].reply).toContain('已热更新修复');
  expect(status1.items[0].replyUpdatedAt).toBeTruthy();
  expect(status1.items[0].userReadAt).toBe('');

  // User acknowledges reply -> userReadAt recorded without bumping revision
  const ackRes = await communityPost({
    env: fbEnv,
    request: new Request('https://example.org/api/curated/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ackFeedback', ids: [id] }),
    }),
  });
  const ackBody = await ackRes.json();
  expect(ackBody.ok).toBe(true);
  expect(ackBody.updatedCount).toBe(1);
  expect(ackBody.readAt).toBeTruthy();

  // Admin dashboard now sees userReadAt
  const dash2 = await (await operations({
    env: fbEnv,
    request: new Request('https://example.org/api/curated/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': env.ADMIN_PASSCODE },
      body: JSON.stringify({ action: 'read' }),
    }),
  })).json();
  const ticket2 = dash2.groups.feedback.find((f) => f.id === id);
  expect(ticket2.userReadAt).toBeTruthy();

  // Admin appends a follow-up reply -> userReadAt resets so user gets notified again
  const replyRes2 = await operations({
    env: fbEnv,
    request: new Request('https://example.org/api/curated/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': env.ADMIN_PASSCODE },
      body: JSON.stringify({
        action: 'feedback',
        id,
        revision: ticket2.revision,
        value: { status: '已解决', reply: '补充：如果还不行请告知手机型号', merged: '' },
      }),
    }),
  });
  expect(replyRes2.status).toBe(200);

  const status2 = await (await communityPost({
    env: fbEnv,
    request: new Request('https://example.org/api/curated/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', ids: [id] }),
    }),
  })).json();
  expect(status2.items[0].userReadAt).toBe('');

  // Admin deletes feedback -> removed from D1 and KV cleanup invoked
  const deletedKvKeys = [];
  const delEnv = {
    ...fbEnv,
    JCC_CURATED_KV: {
      get: async () => null,
      put: async () => {},
      delete: async (k) => {
        deletedKvKeys.push(k);
      },
    },
  };
  const dash3 = await (await operations({
    env: delEnv,
    request: new Request('https://example.org/api/curated/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': env.ADMIN_PASSCODE },
      body: JSON.stringify({ action: 'read' }),
    }),
  })).json();
  const ticket3 = dash3.groups.feedback.find((f) => f.id === id);
  const delRes = await operations({
    env: delEnv,
    request: new Request('https://example.org/api/curated/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': env.ADMIN_PASSCODE },
      body: JSON.stringify({ action: 'deleteFeedback', id, revision: ticket3.revision }),
    }),
  });
  expect(delRes.status).toBe(200);
  expect(deletedKvKeys).toContain(`feedback:${id}`);

  const statusAfterDel = await (await communityPost({
    env: delEnv,
    request: new Request('https://example.org/api/curated/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', ids: [id] }),
    }),
  })).json();
  expect(statusAfterDel.items).toHaveLength(0);
});
