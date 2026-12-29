// Bots play whole matches. Prints win counts and pacing; use it after changing any number.
const S = require('./load-sim')();
function run(n) {
  const win = [0, 0, 0, 0], reigns = [], times = []; let stuck = 0, falls = 0;
  for (let i = 0; i < n; i++) {
    const G = S.newGame(i % 4, -1);
    while (G.winner == null && G.t < 900) {
      S.step(1 / 60, null); G.fx = [];
      if (!G.P.every(p => Number.isFinite(p.x + p.y + p.z + p.hp))) throw new Error('A player has a broken position or health');
    }
    if (G.winner == null) { stuck++; continue; }
    win[G.winner]++; falls += G.reigns.length - 1; reigns.push(...G.reigns.slice(0, -1)); times.push(G.t);
  }
  const avg = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : 0;
  return { matches: n, stuck, wins: Object.fromEntries(S.HERO.map((h, i) => [h.n, win[i]])), averageReign: avg(reigns), averageMatch: avg(times), bossChangesPerMatch: +(falls / n).toFixed(1) };
}
module.exports = run;
if (require.main === module) console.log(run(+process.argv[2] || 60));
