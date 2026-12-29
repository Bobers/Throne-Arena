// Bots play whole matches with random heroes and bosses. Use it after changing any number:  npm run balance [matches]
// Each upgrade against standard gear, takes long:  npm run balance -- upgrades [matches] [h0..h6 or b0..b2]
// An even win rate is 25% for every hero, because four play. reign = average seconds a boss form lasts, fell = percent of
// reigns that ended in a defeat rather than a win.
const S = require('./load-sim')();
function run(n) {
  const hero = S.HERO.map(h => ({ n: h.n, played: 0, won: 0, dmg: 0, rule: 0 })), boss = S.BOSSES.map(b => ({ n: b.n, reigns: 0, time: 0, kills: 0, fell: 0 }));
  let stuck = 0, falls = 0, time = 0, openers = 0;
  for (let i = 0; i < n; i++) {
    const G = S.newGame(i % 4, -1); let was = null, from = 0, k0 = 0;
    const note = (p, fell) => { const b = boss[p.form]; b.reigns++; b.fell += fell; b.time += G.t - from; b.kills += p.kills - k0; };
    while (G.winner == null && G.t < 900) {
      S.step(1 / 60, null); G.fx = [];
      const b = G.P.find(p => p.boss && !p.out);
      if (b !== was) { if (was) note(was, 1); was = b; from = G.t; k0 = b ? b.kills : 0; }
      if (!G.P.every(p => Number.isFinite(p.x + p.y + p.z + p.hp + p.vx + p.vz))) throw new Error('A player has a broken position or health');
    }
    if (G.winner == null) { stuck++; continue; }
    if (was) note(was, 0);
    falls += G.reigns.length - 1; time += G.t; if (G.winner === i % 4) openers++;
    G.P.forEach((p, k) => { const h = hero[p.k]; h.played++; h.won += k === G.winner; h.dmg += p.dealt; h.rule += p.score; });
  }
  const r1 = v => +v.toFixed(1), done = n - stuck || 1;
  return { matches: n, stuck, averageMatch: r1(time / done), bossChangesPerMatch: r1(falls / done), openerWins: r1(100 * openers / done) + '%',
    heroes: Object.fromEntries(hero.map(h => [h.n, { win: r1(100 * h.won / (h.played || 1)), damage: Math.round(h.dmg / (h.played || 1)), rule: r1(h.rule / (h.played || 1)) }])),
    bosses: Object.fromEntries(boss.map(b => [b.n, { reign: r1(b.time / (b.reigns || 1)), kills: r1(b.kills / (b.reigns || 1)), fell: r1(100 * b.fell / (b.reigns || 1)) }])) };
}
// One seat carries the upgrade, everyone else has standard gear. Shows seconds of rule per match (average = without any upgrade).
function upgrade(kind, i, k, n) {
  let rule = 0, count = 0;
  for (let m = 0; m < n; m++) {
    const g = S.PLAIN(); g[kind === 'h' ? i : S.HERO.length + i] = k;
    const seat = m % 4, one = v => [0, 1, 2, 3].map(s => s === seat ? v : null);
    // the opener is drawn at random, as the test seat would otherwise open too often
    const G = S.newGame(Math.floor(m / 4) % 4, -1, { gear: one(g), heroes: one(kind === 'h' ? i : null), bosses: one(kind === 'b' ? i : null) });
    while (G.winner == null && G.t < 900) { S.step(1 / 60, null); G.fx = []; }
    rule += G.P[seat].score; count++;
  }
  return rule / count;
}
function upgrades(n, only) {
  for (const [kind, list, own] of [['h', S.HMOD, S.HERO], ['b', S.BMOD, S.BOSSES]]) list.forEach((l, i) => {
    if (only && !`${kind}${i}`.startsWith(only)) return;
    const base = upgrade(kind, i, -1, n); l.forEach((u, k) => console.log(`${own[i].n}: ${u.n}  ${base.toFixed(1)} -> ${upgrade(kind, i, k, n).toFixed(1)}`));
  });
}
module.exports = run;
if (require.main === module && process.argv[2] === 'upgrades') upgrades(+process.argv[3] || 120, process.argv[4]);
else if (require.main === module) { const r = run(+process.argv[2] || 60); console.table(r.heroes); console.table(r.bosses); delete r.heroes; delete r.bosses; console.log(r); }
