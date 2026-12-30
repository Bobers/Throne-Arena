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
// ---- headshots ----
test('a hit on the head does more, splash and bosses never do', () => {
  const { S, boss, hero, G } = arena(), hp = boss.hp, y = boss.y + 13;
  S.hurt(boss, 100, hero, { x: 0, y: 6, z: 9, crit: 1.5, head: false }); assert.equal(hp - boss.hp, 100);
  S.hurt(boss, 100, hero, { x: 0, y, z: 9, crit: 1.5, head: true }); assert.equal(hp - boss.hp, 250); assert.equal(hero.heads, 150);
  S.hurt(boss, 100, hero, { x: 0, y, z: 9, head: true }); assert.equal(hp - boss.hp, 350);
  hero.inv = 0; const h = hero.hp; S.hurt(hero, 10, boss, { x: 0, y: hero.y + 1.8, z: 0, crit: 1.5, head: true }); assert.equal(h - hero.hp, 10); assert.ok(G.fx.some(f => f.k === 'hit' && f.big));
});
test('railgun, gunner and channeler land headshots when they aim at the head', () => {
  for (const [k, t] of [[4, 2], [5, 1], [6, 2]]) { const at = y => duel(k, 0, t, () => ({ fire: true, aim: { x: 0, y, z: 0 } })).p; assert.ok(at(4 + 13.4).heads > 0, 'hero ' + k); assert.equal(at(4 + 6).heads, 0); }
});
test('the warden shield does not cover the head, except in full guard', () => {
  const { S, boss, hero } = arena(1); boss.yaw = 0; const hit = { x: 0, y: boss.y + 13, z: 9, crit: 1, head: true }; let hp = boss.hp;
  S.hurt(boss, 100, hero, hit); assert.equal(hp - boss.hp, 100); S.escape(boss, input(boss)); hp = boss.hp;
  S.hurt(boss, 100, hero, hit); S.hurt(boss, 100, hero, { x: 0, y: 5, z: -20 }); assert.ok(hp - boss.hp < 100);
});
// ---- escapes ----
const solo = k => { const S = load(), G = S.newGame(0, -1, { heroes: [k === 0 ? 1 : 0, k], bosses: [0] }), p = G.P[1]; G.grace = 0; p.inv = 0; p.x = 0; p.z = 60; p.y = S.H(0, 60); return { S, G, p, b: G.P[0] }; };
const wait = (S, G, s) => { for (let i = 0; i < s * 60; i++) S.step(1 / 60, G.P.map(q => input(q))); };
test('an escape works once per life and comes back with the next one', () => {
  const { S, G, p, b } = solo(1); S.escape(p, input(p)); const x = p.x, z = p.z; assert.ok(Math.hypot(x, z - 60) > 15); S.escape(p, input(p)); assert.equal(p.x, x); assert.equal(p.z, z);
  p.inv = 0; S.hurt(p, 999, b); assert.ok(p.dead); wait(S, G, S.T.respawn + .1); assert.equal(p.esc, 1); S.escape(p, input(p)); S.crown(b); assert.equal(p.esc, 1);
});
test('blink never ends in a pillar or outside', () => {
  const { S, p } = solo(1); for (let i = 0; i < 400; i++) { const a = i * .7, r = 10 + i % 74; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.esc = 1; S.escape(p, input(p, { mx: Math.sin(i), mz: Math.cos(i) })); assert.ok(Math.hypot(p.x, p.z) < S.T.R); }
});
test('lifeline keeps the mender alive and then heals', () => {
  const { S, G, p, b } = solo(2); S.escape(p, input(p)); S.hurt(p, 9999, b); assert.equal(p.dead, 0); assert.equal(p.hp, 1); b.x = 70; p.x = -60; wait(S, G, 3.1); assert.ok(p.hp >= 50);
});
test('mirror returns damage and two mirrors do not loop', () => {
  const { S, G, p, b } = solo(4), hp = b.hp, own = p.hp; S.escape(p, input(p)); assert.equal(S.hurt(p, 100, b), false); assert.equal(p.hp, own); assert.equal(Math.round(hp - b.hp), 60);
  b.rage = true; S.hurt(b, 99999, G.P[2]); G.P[2].et = 1; G.P[2].k = p.k; G.P[2].inv = 0; S.hurt(p, 50, G.P[2]); assert.ok(Number.isFinite(G.P[2].hp));
});
test('a mirror that kills or enrages the boss mid-charge does not break the match', () => {
  for (const rage of [false, true]) { const S = load(), G = S.newGame(0, -1, { heroes: [0, 4, 2, 3], bosses: [1] }), b = G.P[0]; G.grace = 0; b.rage = rage; b.hp = rage ? 5 : b.max * .41; b.x = 0; b.z = 50; b.y = 0; b.rush = { t: 0, dx: 0, dz: 1, hit: [] };
    for (const q of G.P.slice(1)) { q.inv = 0; q.x = 0; q.z = 54; q.y = 0; } S.escape(G.P[1], input(G.P[1])); wait(S, G, .5); assert.equal(G.phase === 'throne', rage); if (!rage) assert.ok(b.rage); }
});
test('rewind goes back in place and health', () => {
  const { S, G, p, b } = solo(5); b.x = 0; b.z = -70; p.x = 20; wait(S, G, 3); const x = p.x; p.x = 50; p.inv = 0; S.hurt(p, 60, b); S.escape(p, input(p)); assert.ok(Math.abs(p.x - x) < 1); assert.ok(p.hp > p.max - 5);
});
test('a running escape does not count toward the throne', () => {
  const { S, G, p, b } = solo(3); b.rage = true; S.hurt(b, 99999, p); S.escape(p, input(p)); for (let i = 0; i < 120; i++) { G.P.forEach((q, k) => { if (k > 1) { q.x = 70; q.z = k * 5; } }); p.x = p.z = 0; p.y = S.H(0, 0); wait(S, G, 1 / 60); } assert.equal(p.claim, 0); assert.equal(G.phase, 'throne');
});
test('boss escapes: stone skin bats rockets back, slip away moves her and leaves husks', () => {
  const a = arena(0); a.S.escape(a.boss, input(a.boss)); const hp = a.boss.hp; a.S.hurt(a.boss, 100, a.hero); assert.ok(Math.abs(hp - a.boss.hp - 20) < 1e-9);
  const c = arena(2); c.S.escape(c.boss, input(c.boss)); assert.ok(Math.hypot(c.boss.x, c.boss.z) > 10); assert.ok(c.G.husks.length >= 4);
});
