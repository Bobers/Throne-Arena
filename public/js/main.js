// The only file that knows every block. It listens to events, asks the blocks, and tells the screens what to show.
const REMATCH_SECONDS = 10;
const me_ = Progress.create({ getItem: k => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) });
const picked = () => +$('input[name=p1]:checked').value, pickedBoss = () => +$('input[name=p2]:checked').value;
const series = Party.series();
const bank = Bank.create({ getItem: k => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) }, { h: HMOD.map(l => l.length), b: BMOD.map(l => l.length) });
let screen = 'start', lastMatch = null, stopCountdown = null;

// ---- profile ----
function drawProfile() {
  const v = me_.view(), look = Cosmetics.clean(v.look), next = Cosmetics.next(v.level), items = (list, on) => list.map((t, i) => ({ ...t, open: v.level >= t.level, on: i === on }));
  Screens.profile({ ...v, next: next ? `${v.need - v.into} XP to level ${v.level + 1}. ${next.name} ${next.kind} opens at level ${next.level}.` : `${v.need - v.into} XP to level ${v.level + 1}. Every look is open.`,
    trails: items(Cosmetics.trails, look[0]), armours: items(Cosmetics.armours, look[1]) });
}
function useLook() { const look = Cosmetics.clean(me_.view().look); myLook = look; netShare({ c: look }); }
Bus.on('ui:look', ({ slot, index }) => { const look = Cosmetics.clean(me_.view().look); look[slot] = index; me_.setLook(look); useLook(); drawProfile(); });

// ---- upgrades ----
const upgradeOf = id => { const i = +id[1], k = +id[2]; return id[0] === 'h' ? { ...HMOD[i][k], owner: HERO[i].n, color: HERO[i].c } : { ...BMOD[i][k], owner: BOSSES[i].n, color: '#4a2f7a' }; };
function drawGear(note = '') {
  const v = bank.view(), h = picked(), b = pickedBoss();
  const group = (key, title, list) => ({ key, title, items: [{ id: '', name: 'Standard', text: 'No upgrade.', open: true, on: !v.used[key] }, ...list.map((u, k) => ({ id: key + k, name: u.n, text: u.d, open: v.owned.includes(key + k), on: v.used[key] === key + k }))] });
  Screens.gear({ bank: v.bank, need: v.need, owned: v.owned.length, total: v.total, groups: [group('h' + h, HERO[h].n, HMOD[h]), group('b' + b, `${BOSSES[b].n}, the boss you become`, BMOD[b])] });
  Screens.reward(v.offer.map(id => { const u = upgradeOf(id); return { id, owner: u.owner, name: u.n, text: u.d, color: u.color }; }), note);
}
const shareGear = () => netShare({ g: bank.gear() });
Bus.on('ui:upgrade', id => { const u = upgradeOf(id); if (bank.pick(id, picked(), pickedBoss())) { shareGear(); drawGear(`${u.n} is unlocked and in use for ${u.owner}.`); } });
Bus.on('ui:gear', ({ key, id }) => { bank.use(key, id); shareGear(); drawGear(); });
// bots carry upgrades too, but only once the player owns one, so the first matches stay plain
const botGear = () => bank.view().owned.length > 0;

// ---- party ----
const online = () => { const L = netLobby(); return L && L.connected ? L : null; };
const allReady = L => L.people.length > 1 && L.people.every(p => p.host || p.ready);
function drawParty() {
  const L = netLobby(), inRoom = !!(L && L.connected);
  Screens.mode(screen, inRoom);
  if (!L) {
    Screens.party({ text: 'No account needed. Create a link, send it to up to three friends, and start whenever you like. They can also drop in mid-match.', button: 'Create invite link', seats: null });
    return Screens.again('Rematch', '');
  }
  const seats = Party.seating(L.people), mine = L.people.find(p => p.me), guests = L.people.filter(p => !p.host), waiting = guests.filter(p => !p.ready).length, host = L.people.find(p => p.host), count = L.countdown;
  const rows = seats.map(s => {
    const p = s && L.people.find(q => q.id === s.id), w = p && L.wins.find(x => x[0] === p.id);
    return { name: p && p.name + (p.me ? ' (you)' : ''), hero: p ? `${HERO[s.hero].n}, ${BOSSES[p.boss].n}` : 'Any free hero', color: p ? HERO[s.hero].c : '', state: !p ? 'Free seat' : p.host ? 'Host' : p.ready ? 'Ready' : 'Not ready', wins: w ? w[1] : 0 };
  });
  const seat = mine && seats.find(s => s && s.id === mine.id), moved = mine && (!seat || seat.hero !== mine.want) ? (!seat ? ' All seats are taken. You get the next free one.' : ` ${HERO[mine.want].n} is taken, so you get ${HERO[seat.hero].n}.`) : '';
  let text, button, note = '';
  if (!L.connected) { text = L.why || (L.hub ? 'Creating the link' : 'Connecting to the match'); button = L.hub ? 'Start match' : 'Ready'; note = text; }
  else if (L.hub) {
    text = guests.length ? (waiting ? `${waiting} not ready. They can still drop in later.` : 'Everyone is ready.') : 'Send this link to your friends. Keep this page open: your browser runs the match.';
    button = count ? `Start now (${count})` : 'Start match';
    note = count ? `Starting in ${count}. Players who are not ready can drop in later.` : guests.length ? guests.map(p => `${p.name} ${p.ready ? 'wants a rematch' : 'has not answered'}`).join(', ') : 'Free seats go to bots.';
  } else {
    text = L.live ? `${host.name} is in a match. You take over a bot's seat.` : mine && mine.ready ? 'You are ready. The match opens by itself when the host starts it.' : `Connected to ${host ? host.name : 'the host'}. Press Ready, and the match opens by itself when it starts.`;
    button = L.live ? 'Join the match' : mine && mine.ready ? 'Not ready' : 'Ready';
    note = L.live ? 'The next match has started.' : mine && mine.ready ? (count ? `Starting in ${count}` : `Waiting for ${host ? host.name : 'the host'}`) : count ? `Starting in ${count}. Press Rematch to be in it.` : '';
  }
  if (screen === 'results' && L.connected) text = L.hub ? 'Your party stays together. The link still works.' : `You are in ${host ? host.name : 'the host'}'s party.`;
  Screens.party({ text: screen === 'results' ? text : text + moved, button, disabled: !L.connected, link: L.hub ? L.link : '', seats: L.connected ? rows : null });
  Screens.again(L.hub ? (count ? `Start now (${count})` : 'Rematch') : L.live ? 'Join the match' : mine && mine.ready ? 'Cancel rematch' : 'Rematch', note + moved);
}
function cancelCountdown() { if (stopCountdown) { stopCountdown(); stopCountdown = null; netShare({ cd: null }); } }
function hostGo() {
  cancelCountdown(); const L = online(); if (!L) return;
  const seats = Party.seating(L.people.filter(p => p.host || p.ready));
  const ids = seats.map(s => s && s.id), before = lastMatch && lastMatch.seats;
  netHost(ids, before ? Party.opener(lastMatch.players.map(p => p.score), before, ids) : null,
    { heroes: Party.heroes(seats, before && before.map((id, i) => ({ id, hero: lastMatch.players[i].hero }))), bosses: ids.map(id => id ? L.people.find(p => p.id === id).boss : null), gear: ids.map(id => id ? L.people.find(p => p.id === id).gear : null), botGear: botGear() });
}
function hostRematch() {
  const L = online(); if (!L) return;
  if (stopCountdown || L.people.length < 2 || allReady(L)) return hostGo();
  stopCountdown = Party.countdown(REMATCH_SECONDS, n => { netShare({ cd: n }); drawParty(); }, hostGo);
}
function guestPress() { const L = online(); if (L) L.live ? netJoin() : netReady(!L.people.find(p => p.me).ready); }
Bus.on('lobby:change', () => { if (run) return; const L = online(); if (stopCountdown && L && L.hub && allReady(L)) return hostGo(); if (stopCountdown && !L) cancelCountdown(); drawParty(); });
Bus.on('ui:party', () => { audio(); const L = netLobby(); if (!L) { netCreate(); useLook(); netWant(picked(), pickedBoss()); return; } L.hub ? hostGo() : guestPress(); });
Bus.on('ui:pick', () => { netWant(picked(), pickedBoss()); drawGear(); });
Bus.on('ui:leave', netLeave);

// ---- match ----
const solo = (opener, before) => begin(opener, { heroes: Party.heroes([{ id: 'you', hero: picked() }, null, null, null], before), bosses: [pickedBoss()], gear: [bank.gear()], botGear: botGear() });
Bus.on('ui:hero', () => solo(null));
Bus.on('ui:boss', () => solo(0));
Bus.on('ui:quit', () => leaveMatch(''));
Bus.on('ui:again', () => { audio(); const L = netLobby(); if (L) return L.hub ? hostRematch() : guestPress(); const P = lastMatch.players; solo(Party.opener(P.map(p => p.score), P.map(p => p.you ? 'you' : null), ['you', null, null, null]), P.map(p => ({ id: p.you ? 'you' : null, hero: p.hero }))); });
Bus.on('ui:home', () => { cancelCountdown(); if (netLobby()) netReady(false); lastMatch = null; toStart('Kill the boss. Become the boss.', INTRO); });
const INTRO = $('#mp').textContent;
function toStart(title, text) { screen = 'start'; Screens.heading(title, text); drawParty(); drawProfile(); drawGear(); }
Bus.on('match:start', cancelCountdown);
Bus.on('match:stop', ({ why }) => { lastMatch = null; toStart(why || 'Kill the boss. Become the boss.', why ? 'Join again, or start a match against bots.' : INTRO); });
Bus.on('match:end', r => {
  screen = 'results'; lastMatch = r;
  const w = r.players[r.winner];
  Screens.heading(w.you ? 'You win' : `${w.name} wins`, `${Math.floor(r.seconds / 60)} min ${Math.round(r.seconds % 60)} s, ${r.reigns.count} reign${r.reigns.count === 1 ? '' : 's'}, longest ${r.reigns.longest} seconds. Last place opens the rematch as the boss.`);
  Screens.results(r.players.map((p, i) => ({ ...p, hero: HERO[p.hero].n, color: HERO[p.hero].c, winner: i === r.winner, score: Math.floor(p.score) })).sort((a, b) => b.score - a.score));
  bank.earn(r.mine.score, r.mine.won, r.mine.hero, pickedBoss()); drawGear();
  const g = me_.add(r.mine);
  Screens.gains(g.xp, [...(g.to > g.from ? [`Level ${g.to}`] : []), ...Cosmetics.openedBetween(g.from, g.to).map(x => `Opened: ${x.name} ${x.kind}`), ...g.done.map(b => `Bounty done: ${b.text}`), ...g.bests.map(b => `New best. ${b}`)]);
  const L = online(); if (L && L.hub && r.seats) { series.add(r.seats[r.winner]); netShare({ tl: series.list() }); }
  drawParty(); drawProfile();
});

Screens.version(window.VERSION);
useLook(); shareGear(); netWant(picked(), pickedBoss()); drawParty(); drawProfile(); drawGear();
$('#ghero').textContent = 'Start as a hero'; $('#ghero').disabled = $('#gboss').disabled = false;
requestAnimationFrame(loop);
