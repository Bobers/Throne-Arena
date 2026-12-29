// Block: party. Needs nothing. Who sits where, who opens the next match, who has won how many. No network, no drawing.
const Party = (() => {
  // people: [{id, want, ready, host}], want = hero 0..3. Returns four ids or nulls (null = bot).
  // The host picks first, then ready players, then the rest, each in the order given. A taken hero moves you to the first free seat.
  function seating(people) {
    const seats = [null, null, null, null], rank = p => p.host ? 0 : p.ready ? 1 : 2;
    [...people].sort((a, b) => rank(a) - rank(b)).forEach(p => {
      const i = seats[p.want] === null ? p.want : seats.indexOf(null);
      if (i >= 0) seats[i] = p.id;
    });
    return seats;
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
  return { seating, opener, series, countdown };
})();
