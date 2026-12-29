// Passes the WebRTC handshake between two browsers. Nothing is kept longer than a minute.
//   guest  POST {c, g, s}        leaves an offer for the host of room c
//   host   GET  ?c=ROOM          reads waiting offers
//   host   POST {c, g, s, a: 1}  leaves the answer for guest g
//   guest  GET  ?c=ROOM&g=GUEST  reads that answer
const ROOM = /^[a-z0-9]{5,12}$/, GUEST = /^[a-z0-9]{8,24}$/, SLOTS = 4, TTL = 60, MAX = 16000;
const out = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
// A guest keeps its slot between tries; two guests on one slot part ways because each new try uses a new id.
const slotOf = g => [...g].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % SLOTS;

export async function read(request, cache) {
  const q = new URL(request.url, 'http://x').searchParams, c = q.get('c') || '', g = q.get('g');
  if (!ROOM.test(c) || (g !== null && !GUEST.test(g))) return out({ error: 'bad request' }, 400);
  if (g !== null) return out({ s: (await cache.get(`ta:${c}:a:${g}`)) || null });
  const offers = await Promise.all(Array.from({ length: SLOTS }, (_, i) => cache.get(`ta:${c}:o:${i}`)));
  return out({ o: offers.filter(Boolean) });
}
export async function write(request, cache) {
  let b; try { const t = await request.text(); if (t.length > MAX) throw 0; b = JSON.parse(t); } catch { return out({ error: 'bad request' }, 400); }
  if (!b || !ROOM.test(b.c) || !GUEST.test(b.g) || typeof b.s !== 'string' || !b.s.startsWith('v=0')) return out({ error: 'bad request' }, 400);
  if (b.a) await cache.set(`ta:${b.c}:a:${b.g}`, b.s, { ttl: TTL });
  else await cache.set(`ta:${b.c}:o:${slotOf(b.g)}`, { g: b.g, s: b.s }, { ttl: TTL });
  return out({ ok: 1 });
}
