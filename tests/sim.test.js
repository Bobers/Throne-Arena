const test = require('node:test'), assert = require('node:assert'), load = require('./load-sim');
const arena = () => { const S = load(), G = S.newGame(0, -1); G.grace = 0; return { S, G, boss: G.P[0], hero: G.P[1] }; };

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
  assert.equal(boss.hp, 700 + boss.max * S.BOSS.feed);
});
test('healing reports only what was restored, and nothing at full health', () => {
  const { S, G, hero } = arena(); G.fx = [];
  hero.hp = hero.max - 10; S.mend(hero, 40, hero); S.mend(hero, 40, hero);
  const heals = G.fx.filter(f => f.k === 'heal');
  assert.equal(heals.length, 1); assert.ok(Math.abs(heals[0].d - 10) < 1e-9);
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
