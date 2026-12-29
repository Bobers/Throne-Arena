// Bots play whole matches; use it after changing any number.
//   npm run balance              60 matches with standard gear
//   npm run balance -- upgrades  each upgrade against the standard version (minutes)
const S = require('./load-sim')();
function run(n, mods) {
  const win = [0, 0, 0, 0], reigns = [], times = [], rule = [0, 0, 0, 0]; let stuck = 0, falls = 0;
  for (let i = 0; i < n; i++) {
    const G = S.newGame(i % 4, -1, mods);
    while (G.winner == null && G.t < 900) {
      S.step(1 / 60, null); G.fx = [];
      if (!G.P.every(p => Number.isFinite(p.x + p.y + p.z + p.hp))) throw new Error('A player has a broken position or health');
    }
    G.P.forEach((p, k) => rule[k] += p.score);
    if (G.winner == null) { stuck++; continue; }
    win[G.winner]++; falls += G.reigns.length - 1; reigns.push(...G.reigns.slice(0, -1)); times.push(G.t);
  }
  const avg = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : 0;
  return { matches: n, stuck, wins: Object.fromEntries(S.HERO.map((h, i) => [h.n, win[i]])), averageRule: rule.map(v => +(v / n).toFixed(1)), averageReign: avg(reigns), averageMatch: avg(times), bossChangesPerMatch: +(falls / n).toFixed(1) };
}
const plain = () => S.HERO.map(() => [-1, -1]);
// One player carries the upgrade, everyone else is standard: seconds of rule per match, before and after.
function upgrade(kind, i, k, n) {
  let r = 0;
  if (kind === 'h') { const m = plain(); m[i][0] = k; r = run(n, m).averageRule[i]; }
  else for (let p = 0; p < 4; p++) { const m = plain(); m[p][1] = k; r += run(Math.ceil(n / 4), m).averageRule[p] / 4; }
  return +r.toFixed(1);
}
module.exports = run;
if (require.main === module) {
  if (process.argv[2] === 'upgrades') {
    const n = +process.argv[3] || 80, only = process.argv[4], base = run(only ? 8 : n * 2, plain()).averageRule, mean = +(base.reduce((a, b) => a + b) / 4).toFixed(1);
    if (!only) console.log('standard', Object.fromEntries(S.HERO.map((h, i) => [h.n, base[i]])), 'mean', mean);
    S.HMOD.forEach((l, i) => l.forEach((u, k) => { if (!only || only === `h${i}${k}`) console.log(`${S.HERO[i].n}: ${u.n}`, base[i], '->', upgrade('h', i, k, n)); }));
    S.BMOD.forEach((u, k) => { if (!only || only === `b${k}`) console.log(`Boss: ${u.n}`, mean, '->', upgrade('b', 0, k, n)); });
  } else console.log(run(+process.argv[2] || 60));
}
