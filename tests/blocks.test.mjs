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
test('cosmetics: unknown looks fall back, and each level opens what it should', () => {
  const C = load('cosmetics');
  for (const v of [null, 'x', [99, -1], [1.5, '2'], {}]) same(C.clean(v), [0, 0]);
  same(C.clean([1, 2]), [1, 2]); same(C.openedBetween(1, 3).map(x => x.name), ['Frost', 'Obsidian']); assert.equal(C.next(99), null);
});
