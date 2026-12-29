import test from 'node:test'; import assert from 'node:assert'; import { read, write } from '../lib/signal.mjs';
const setup = () => { const m = new Map(); return { get: async k => m.get(k) ?? null, set: async (k, v) => void m.set(k, v) }; };
const post = (c, b) => write(new Request('http://x/api/signal', { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) }), c);
const get = async (c, q) => { const r = await read(new Request('http://x/api/signal?' + q), c); return { status: r.status, ...(await r.json()) }; };
test('an offer reaches the host and the answer reaches only that guest', async () => {
  const c = setup(); await post(c, { c: 'room23', g: 'guest1111', s: 'v=0 offer' });
  assert.deepEqual((await get(c, 'c=room23')).o, [{ g: 'guest1111', s: 'v=0 offer' }]);
  assert.deepEqual((await get(c, 'c=other2')).o, []);
  await post(c, { c: 'room23', g: 'guest1111', s: 'v=0 answer', a: 1 });
  assert.equal((await get(c, 'c=room23&g=guest1111')).s, 'v=0 answer');
  assert.equal((await get(c, 'c=room23&g=guest2222')).s, null);
});
test('malformed and oversized requests are refused', async () => {
  const c = setup();
  for (const b of ['nope', { c: 'x', g: 'guest1111', s: 'v=0' }, { c: 'room23', g: '../../../', s: 'v=0' }, { c: 'room23', g: 'guest1111', s: 'hello' }, { c: 'room23', g: 'guest1111', s: 'v=0' + 'a'.repeat(20000) }]) assert.equal((await post(c, b)).status, 400);
  assert.equal((await get(c, 'c=ROOM!')).status, 400);
});
