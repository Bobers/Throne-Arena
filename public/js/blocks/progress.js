// Block: progress. Needs nothing (storage and clock are handed in). XP, levels, daily bounties, personal records.
// All numbers for tuning are at the top. Everything is kept in this browser only.
const Progress = (() => {
  const KEY = 'throne-me', BOUNTY_XP = 100, PER_DAY = 3;
  const xpFor = m => Math.round(40 + m.score + 15 * m.crowns + 3 * m.kills + 10 * m.slain + (m.won ? 60 : 0));
  const need = level => 50 + 75 * level; // XP from this level to the next
  // step(match) = progress one match adds; best: true keeps the highest value instead of adding up
  const BOUNTIES = [
    { id: 'reign', goal: 60, text: 'Rule for 60 seconds in total', step: m => m.score },
    { id: 'crowns', goal: 3, text: 'Become the boss 3 times', step: m => m.crowns },
    { id: 'damage', goal: 6000, text: 'Deal 6000 damage', step: m => m.dealt },
    { id: 'kills', goal: 15, text: 'Take down 15 heroes', step: m => m.kills },
    { id: 'swats', goal: 10, text: 'Bat back 10 rockets as the boss', step: m => m.swats },
    { id: 'slain', goal: 2, text: 'Land the final blow on a boss twice', step: m => m.slain },
    { id: 'plays', goal: 3, text: 'Finish 3 matches', step: () => 1 },
    { id: 'win', goal: 1, text: 'Win a match', step: m => m.won ? 1 : 0 },
    { id: 'long', goal: 30, text: 'Hold one reign for 30 seconds', step: m => m.best, best: true },
    { id: 'hero0', goal: 1, text: 'Finish a match as Rocket', step: m => m.hero === 0 ? 1 : 0 },
    { id: 'hero1', goal: 1, text: 'Finish a match as Swarm', step: m => m.hero === 1 ? 1 : 0 },
    { id: 'hero2', goal: 1, text: 'Finish a match as Mender', step: m => m.hero === 2 ? 1 : 0 },
    { id: 'hero3', goal: 1, text: 'Finish a match as Mortar', step: m => m.hero === 3 ? 1 : 0 },
  ];
  const RECORDS = [['best', 'Longest reign', 's'], ['dealt', 'Most damage', ''], ['kills', 'Most takedowns', ''], ['swats', 'Most rockets batted back', '']];
  const dayOf = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  // the same day gives everyone the same bounties, at most one of them about a hero
  function draw(day) {
    let s = [...day].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
    const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296, pool = [...BOUNTIES], out = [];
    while (out.length < PER_DAY) {
      const b = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      if (b.id.startsWith('hero') && out.some(o => o.startsWith('hero'))) continue;
      out.push(b.id);
    }
    return out;
  }
  const num = v => Number.isFinite(v) && v >= 0 ? v : 0;
  function create(storage, now = () => new Date()) {
    function load() {
      let r = {}; try { r = JSON.parse(storage.getItem(KEY)) || {}; } catch (e) {}
      const day = dayOf(now()), records = {}, bounty = {};
      for (const [k] of RECORDS) records[k] = num(r.records && r.records[k]);
      for (const id of draw(day)) bounty[id] = r.day === day ? num(r.bounty && r.bounty[id]) : 0;
      return { xp: num(r.xp), matches: num(r.matches), wins: num(r.wins), records, day, bounty, look: Array.isArray(r.look) ? r.look : [0, 0] };
    }
    const save = p => { try { storage.setItem(KEY, JSON.stringify(p)); } catch (e) {} };
    function levelOf(xp) { let level = 1; while (xp >= need(level)) xp -= need(level++); return { level, into: xp, need: need(level) }; }
    const bountiesOf = p => Object.entries(p.bounty).map(([id, v]) => { const b = BOUNTIES.find(x => x.id === id); return { id, text: b.text, goal: b.goal, value: Math.min(v, b.goal), done: v >= b.goal, xp: BOUNTY_XP }; });
    return {
      // everything a screen needs
      view() {
        const p = load(), d = now(), midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
        return { ...levelOf(p.xp), matches: p.matches, wins: p.wins, look: p.look, bounties: bountiesOf(p), hoursLeft: Math.max(1, Math.ceil((midnight - d) / 36e5)),
          records: RECORDS.map(([k, label, unit]) => ({ label, value: p.records[k] + unit })) };
      },
      // match: {hero, won, score, crowns, dealt, kills, slain, swats, best}. Saves it and says what it earned.
      add(match) {
        const p = load(), from = levelOf(p.xp).level, before = bountiesOf(p), first = p.matches === 0, bests = [];
        p.matches++; if (match.won) p.wins++;
        for (const [k, label, unit] of RECORDS) if (match[k] > p.records[k]) { p.records[k] = match[k]; if (!first) bests.push(`${label}: ${match[k]}${unit}`); }
        for (const id in p.bounty) { const b = BOUNTIES.find(x => x.id === id), v = num(b.step(match)); p.bounty[id] = b.best ? Math.max(p.bounty[id], v) : p.bounty[id] + v; }
        const done = bountiesOf(p).filter((b, i) => b.done && !before[i].done), matchXp = xpFor(match), xp = matchXp + done.length * BOUNTY_XP;
        p.xp += xp; save(p);
        return { xp, matchXp, done, bests, from, to: levelOf(p.xp).level };
      },
      setLook(look) { const p = load(); p.look = look; save(p); },
    };
  }
  return { create, draw, BOUNTIES };
})();
