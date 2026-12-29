// Each block runs in an empty context with only the blocks it may need. A hidden dependency fails here.
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import vm from 'node:vm';
const load = name => vm.runInNewContext(fs.readFileSync(new URL(`../public/js/blocks/${name}.js`, import.meta.url), 'utf8') + `;${name[0].toUpperCase() + name.slice(1)}`, { setInterval, clearInterval });
const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const person = (id, want, ready = true, host = false) => ({ id, want, ready, host });

test('party: host keeps their hero, a clash moves the guest, ready players come first', () => {
  const { seating } = load('party');
  same(seating([person('g', 0), person('h', 0, false, true)]), [{ id: 'h', hero: 0 }, { id: 'g', hero: 1 }, null, null]);
  same(seating([person('late', 6, false), person('early', 6), person('h', 0, false, true)]), [{ id: 'h', hero: 0 }, { id: 'early', hero: 6 }, { id: 'late', hero: 1 }, null]);
  assert.equal(seating(['a', 'b', 'c', 'd', 'e'].map(id => person(id, 3))).filter(Boolean).length, 4);
});
test('party: bots keep their hero in a rematch unless a player takes it', () => {
  const { heroes } = load('party'), before = [{ id: 'h', hero: 0 }, { id: null, hero: 4 }, { id: null, hero: 5 }, { id: 'gone', hero: 6 }];
  same(heroes([{ id: 'h', hero: 4 }, null, null, null], before), [4, null, 5, null]);
  same(heroes([{ id: 'h', hero: 2 }, null, null, null], null), [2, null, null, null]);
});
test('party: last place opens the rematch, also after changing hero', () => {
  const { opener } = load('party');
  assert.equal(opener([90, 10, 40, 50], ['h', 'g', null, null], ['h', null, null, 'g']), 3);
  assert.equal(opener([90, 60, 5, 50], ['h', 'g', null, null], ['h', 'g', null, null]), 2);
  assert.equal(opener([90, 10, 40, 50], ['h', 'gone', null, null], ['h', null, null, null]), null);
});
test('party: wins add up and bots are not counted', () => {
  const s = load('party').series(); s.add('a'); s.add('a'); s.add(null);
  same(s.list(), [['a', 2]]);
});
const memory = () => { const m = {}; return { m, getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const match = { hero: 0, won: true, score: 90, crowns: 3, dealt: 7000, kills: 16, slain: 2, swats: 12, best: 45 };
test('progress: a match gives XP, a bounty pays once, and a new day brings new ones', () => {
  const P = load('progress'), store = memory(); let day = new Date(2026, 11, 29, 18); const p = P.create(store, () => day);
  const a = p.add(match), b = p.add(match);
  assert.equal(a.xp, a.matchXp + a.done.length * 100); assert.ok(a.to > 1);
  for (const d of a.done) assert.ok(!b.done.some(x => x.id === d.id));
  same(b.bests, []); assert.equal(p.view().matches, 2);
  day = new Date(2026, 11, 30, 9); assert.ok(p.view().bounties.every(x => x.value === 0)); assert.equal(p.view().matches, 2);
});
test('progress: every day has three different bounties, at most one about a hero, and all of them come up', () => {
  const P = load('progress'), seen = new Set();
  for (let i = 0; i < 400; i++) { const d = new Date(2026, 0, 1 + i), b = P.draw(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`); assert.equal(new Set(b).size, 3); assert.ok(b.filter(x => x.startsWith('hero')).length < 2); b.forEach(x => seen.add(x)); }
  assert.equal(seen.size, P.BOUNTIES.length);
});
test('progress: broken or missing storage never throws', () => {
  const P = load('progress'), bad = memory(); bad.m['throne-me'] = '{"xp":"lots","records":5';
  assert.equal(P.create(bad).view().level, 1);
  const none = P.create({ getItem() { throw Error('off'); }, setItem() { throw Error('off'); } }); assert.ok(none.add(match).xp > 0);
});
const shop = (raw) => { const m = memory(); if (raw !== undefined) m.m['throne-upgrades-v1'] = JSON.stringify(raw); return load('bank').create(m, { h: [2, 2, 2], b: [2, 1] }, () => 0); };
test('bank: a win always opens a pick and keeps savings, and lost matches add up', () => {
  const b = shop(); b.earn(40, false, 0, 0); assert.equal(b.view().picks, 0); b.earn(90, true, 0, 0); assert.equal(b.view().picks, 1); assert.equal(b.view().bank, 40);
  const c = shop(); c.earn(60, false, 0, 0); c.earn(45, false, 0, 0); assert.equal(c.view().picks, 1); assert.equal(c.view().bank, 15);
});
test('bank: the offer has the played hero, the boss and another hero; a pick is put on at once', () => {
  const b = shop(); b.earn(0, true, 2, 1); same(b.view().offer, ['h20', 'b10', 'h00']);
  assert.ok(b.pick('b10', 2, 1)); same(b.gear(), [-1, -1, -1, -1, 0]); assert.equal(b.pick('h20', 2, 1), false);
  b.use('b1', ''); same(b.gear(), [-1, -1, -1, -1, -1]); b.use('b1', 'h20'); same(b.gear(), [-1, -1, -1, -1, -1]);
});
test('bank: every upgrade can be unlocked, then picks stop', () => {
  const b = shop(); for (let i = 0; i < 30; i++) { b.earn(0, true, i % 3, i % 2); const o = b.view().offer; if (o.length) b.pick(o[0], 0, 0); }
  assert.equal(b.view().owned.length, 9); assert.equal(b.view().picks, 0); same(b.view().offer, []);
});
test('bank: damaged saves are repaired', () => {
  for (const raw of [null, 5, 'x', { owned: 'h00', bank: null, offer: [1], used: 3 }, { owned: ['h00', 'zz'], used: { h1: 'h00', h0: 'h01' }, bank: 1e9, picks: 1e9 }]) {
    const v = shop(raw).view(); assert.ok(v.bank >= 0 && v.bank <= 90); assert.ok(v.picks <= 9); same(v.used, {});
  }
});
test('cosmetics: unknown looks fall back, and each level opens what it should', () => {
  const C = load('cosmetics');
  for (const v of [null, 'x', [99, -1], [1.5, '2'], {}]) same(C.clean(v), [0, 0]);
  same(C.clean([1, 2]), [1, 2]); same(C.openedBetween(1, 3).map(x => x.name), ['Frost', 'Obsidian']); assert.equal(C.next(99), null);
});
