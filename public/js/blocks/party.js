// Block: party. Needs nothing. Who sits where, who opens the next match, who has won how many. No network, no drawing.
const Party = (() => {
  const SEATS = 4;
  // people: [{id, want, ready, host}], want = hero number. Returns four entries: {id, hero}, or null for a bot.
  // The host picks first, then ready players, then the rest, each in the order given. If a hero is taken you get the first free one.
  function seating(people) {
    const rank = p => p.host ? 0 : p.ready ? 1 : 2, used = [];
    const seats = [...people].sort((a, b) => rank(a) - rank(b)).slice(0, SEATS).map(p => {
      let hero = p.want; if (used.includes(hero)) for (hero = 0; used.includes(hero);) hero++;
      used.push(hero); return { id: p.id, hero };
    });
    while (seats.length < SEATS) seats.push(null);
    return seats;
  }
  // Heroes for the next match, one per seat. Bots keep the hero they had, unless a player wants it. Null = any free hero.
  function heroes(seats, before) {
    const taken = seats.filter(Boolean).map(s => s.hero);
    return seats.map((s, i) => s ? s.hero : before && before[i] && before[i].id == null && !taken.includes(before[i].hero) ? before[i].hero : null);
  }
  // The player who came last opens the rematch as the boss, wherever they sit now. Null means "no preference".
  function opener(scores, before, now) {
    const last = scores.indexOf(Math.min(...scores)), id = before[last];
    if (id == null) return now[last] == null ? last : null;
    const i = now.indexOf(id);
    return i < 0 ? null : i;
  }
  // Wins since the party was made.
  function series() {
    const wins = {};
    return { add(id) { if (id != null) wins[id] = (wins[id] || 0) + 1; }, list: () => Object.entries(wins) };
  }
  // Calls tick(secondsLeft) at once and every second, then done().
  function countdown(seconds, tick, done) {
    let left = seconds; tick(left);
    const timer = setInterval(() => { left--; if (left > 0) return tick(left); clearInterval(timer); done(); }, 1000);
    return () => clearInterval(timer);
  }
  return { seating, heroes, opener, series, countdown };
})();
