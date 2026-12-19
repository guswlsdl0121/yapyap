const { test } = require('node:test');
const assert = require('node:assert/strict');
const health = require('../web/api/health.js');

for (const [method, upstream, expected] of [
  ['GET', 200, 200], ['HEAD', 206, 200], ['GET', 401, 503], ['POST', 200, 405]
]) {
  test(`${method} with upstream ${upstream} returns ${expected}`, async t => {
    process.env.SUPABASE_URL = 'https://example.invalid';
    process.env.SUPABASE_PUBLISHABLE_KEY = 'test-only';
    const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({ ok: upstream < 300 }));
    const res = {
      setHeader() {}, end() {}, status(code) { this.code = code; return this; },
      json(body) { this.body = body; }
    };
    await health({ method }, res);
    assert.equal(res.code, expected);
    if (method === 'POST') return assert.equal(fetchMock.mock.callCount(), 0);
    assert.equal(fetchMock.mock.calls[0].arguments[1].method, 'HEAD');
    assert.equal(res.body.ok, expected === 200);
    assert.ok(!JSON.stringify(res.body).includes('test-only'));
  });
}
