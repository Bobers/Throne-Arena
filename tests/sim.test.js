const test = require('node:test'), assert = require('node:assert'), load = require('./load-sim');
const arena = (form = 0) => { const S = load(), G = S.newGame(0, -1, { heroes: [0, 1, 2, 3], bosses: [form, 0, 0, 0] }); G.grace = 0; return { S, G, boss: G.P[0], hero: G.P[1] }; };

test('a hit across the rage line cannot kill the boss, and rage happens once per reign', () => {
  const { S, G, boss, hero } = arena();
  S.hurt(boss, 99999, hero);
  assert.ok(boss.hp > 0 && boss.rage);
  boss.inv = 0; S.hurt(boss, 99999, hero);
  assert.equal(G.phase, 'throne');
});
test('killing a hero heals the boss', () => {
  const { S, boss, hero } = arena();
  hero.inv = 0; boss.hp = 700; S.hurt(hero, 999, boss);
  assert.ok(hero.dead > 0);
  assert.equal(boss.hp, 700 + boss.max * S.BOSSES[0].feed);
});
test('standing alone at the throne makes that hero the boss', () => {
  const { S, G, boss, hero } = arena();
  boss.rage = true; S.hurt(boss, 99999, hero);
  const still = p => ({ mx: 0, mz: 0, yaw: p.yaw, pitch: 0, aim: { x: 0, y: 0, z: 0 } });
  for (let i = 0; i < 60 * 4 && G.phase === 'throne'; i++) {
    G.P.forEach((p, k) => { p.x = k === 1 ? 0 : 70; p.z = k === 1 ? 0 : k * 5; p.y = S.H(p.x, p.z); });
    S.step(1 / 60, Object.fromEntries(G.P.map((p, k) => [k, still(p)])));
  }
  assert.equal(G.P.findIndex(p => p.boss), 1);
});
test('bot matches always finish and the boss changes hands', () => {
  const r = require('./balance')(12);
  assert.equal(r.stuck, 0);
  assert.ok(r.bossChangesPerMatch >= 1, JSON.stringify(r));
});

const input = (p, o = {}) => ({ mx: 0, mz: 0, yaw: p.yaw, pitch: 0, aim: { x: 0, y: 11, z: 0 }, ...o });
// one hero with a clear view of the boss, everybody else far away and idle
function duel(hero, form, seconds, press) {
  const S = load(), G = S.newGame(0, -1, { heroes: [hero === 0 ? 1 : 0, hero, hero === 2 ? 3 : 2, hero === 6 ? 5 : 6].map((k, i, a) => a.indexOf(k) === i ? k : null), bosses: [form] }), b = G.P[0], p = G.P[1]; G.grace = 0;
  const log = []; let hp = b.hp;
  for (let i = 0; i < seconds * 60; i++) {
    G.P.forEach((q, k) => { if (k) { q.inv = 0; q.x = k === 1 ? 0 : 60; q.z = k === 1 ? 24.5 : -30 - k; q.y = S.H(q.x, q.z); q.vx = q.vy = q.vz = 0; } }); b.x = b.z = 0; b.yaw = Math.PI; p.yaw = Math.PI;
    S.step(1 / 60, G.P.map((q, k) => input(q, k === 1 ? press(i / 60) : { yaw: Math.PI }))); log.push(hp - b.hp); hp = b.hp;
  }
  return { S, G, b, p, log };
}
test('gunner fires faster the longer the trigger is held', () => {
  const { log } = duel(4, 0, 4, () => ({ fire: true })), shots = (a, b) => log.slice(a * 60, b * 60).filter(d => d > 0).length;
  assert.ok(shots(2, 3) > shots(0, 1) * 1.4, `${shots(0, 1)} then ${shots(2, 3)}`);
});
test('railgun charges first and then lands one big hit', () => {
  const { S, log } = duel(5, 0, 1, () => ({ fire: true })), first = log.findIndex(d => d > 0);
  assert.ok(first >= 29 && first <= 32, String(first)); assert.equal(Math.round(log[first]), S.HERO[5].dmg);
});
test('channeler hurts more with every tick and starts over after letting go', () => {
  const { log } = duel(6, 0, 5, t => ({ fire: t < 3 || t > 4 })), ticks = log.filter(d => d > 0), after = log.slice(241).filter(d => d > 0);
  assert.ok(ticks[15] > ticks[0] * 2.5); assert.ok(after[0] < ticks[15] / 2);
});
test('the warden soaks hits from the front and stores them, but not from behind', () => {
  const { S, boss, hero } = arena(1); boss.yaw = 0; const full = boss.hp;
  S.hurt(boss, 100, hero, { x: 0, y: 5, z: -20 }); assert.equal(full - boss.hp, 100); assert.equal(boss.charge, 0);
  S.hurt(boss, 100, hero, { x: 0, y: 5, z: 20 }); assert.ok(full - boss.hp < 150); assert.ok(boss.charge > 0);
});
test('who the broodmother kills rises as husks, and husks die with her', () => {
  const { S, G, boss, hero } = arena(2); hero.inv = 0; S.hurt(hero, 999, boss);
  assert.equal(G.husks.length, S.BOSSES[2].rise);
  boss.rage = true; boss.inv = 0; S.hurt(boss, 99999, G.P[2]); assert.equal(G.phase, 'throne'); assert.equal(G.husks.length, 0);
});
test('every match has four different heroes', () => {
  const S = load(); for (let i = 0; i < 200; i++) assert.equal(new Set(S.newGame(0, -1, { heroes: [i % 7] }).P.map(p => p.k)).size, 4);
});
test('channeler shows a beam even when it reaches nobody, and reaches the boss from 55 metres', () => {
  const at = z => { const S = load(), G = S.newGame(0, -1, { heroes: [0, 6, 2, 3], bosses: [0] }), p = G.P[1]; G.grace = 0;
    for (let i = 0; i < 60; i++) { p.x = 0; p.z = z; p.y = S.H(0, z); p.vx = p.vz = 0; G.P[0].x = G.P[0].z = 0; G.P[2].x = G.P[3].x = 80; p.dead = 0; S.step(1 / 60, G.P.map((q, k) => input(q, k === 1 ? { fire: true, yaw: Math.PI } : {}))); } return p; };
  const far = at(78), near = at(55); assert.ok(far.ch && far.ch.free); assert.equal(far.dealt, 0); assert.ok(near.ch && !near.ch.free); assert.ok(near.dealt > 0);
});
test('every hero and boss has upgrades that only replace numbers, and standard gear stays as it was', () => {
  const S = load(); assert.equal(S.HMOD.length, S.HERO.length); assert.equal(S.BMOD.length, S.BOSSES.length);
  assert.equal(S.HST[0][0], S.HERO[0]); assert.equal(S.HERO[0].kb, 19); assert.equal(S.HST[0][2].kb, 28);
  assert.equal(S.BST[0][1].skill.waves, 5); assert.equal(S.BOSSES[0].skill.waves, 3); assert.equal(S.BST[0][1].skill.v, S.BOSSES[0].skill.v); assert.equal(typeof S.BST[1][1].skill.land, 'function');
});
test('an upgrade belongs to its hero and boss only', () => {
  const S = load(), gear = S.PLAIN(); gear[0] = 1; gear[S.HERO.length + 1] = 0;
  const G = S.newGame(1, -1, { heroes: [0, 1, 2, 3], bosses: [1, 0, 0, 0], gear: [gear] }), p = G.P[0];
  assert.equal(S.hs(p).kb, 28); S.crown(p); assert.equal(S.bs(p).full, 640); p.b = 0; S.crown(p); assert.equal(S.bs(p), S.BOSSES[0]);
});
test('healing reports only what was restored, and nothing at full health', () => {
  const { S, G, hero } = arena(); G.fx = []; hero.hp = hero.max - 10; S.mend(hero, 40, hero); S.mend(hero, 40, hero);
  const heals = G.fx.filter(f => f.k === 'heal'); assert.equal(heals.length, 1); assert.ok(Math.abs(heals[0].d - 10) < 1e-9);
});
test('matches with random upgrades on every seat finish without broken numbers', () => {
  const S = load(); for (let i = 0; i < 6; i++) { const G = S.newGame(i % 4, -1, { botGear: true }); while (G.winner == null && G.t < 900) { S.step(1 / 60, null); G.fx = []; assert.ok(G.P.every(p => Number.isFinite(p.x + p.hp + p.y))); } assert.notEqual(G.winner, null); }
});
