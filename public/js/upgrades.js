// Progression. Rule time is the only currency: every second on the throne is banked, and a full bank opens a pick.
// Winning a match fills the bank by definition, so a win always opens one. Saved in this browser only.
const Bank = {
  need: T.win,
  all: [...HMOD.flatMap((l, i) => l.map((_, k) => `h${i}${k}`)), ...BMOD.map((_, k) => `b${k}`)],
  info(id) { const h = id[0] === 'h', i = +id[1], k = +id[2]; return h ? { ...HMOD[i][k], own: HERO[i].n, c: HERO[i].c } : { ...BMOD[i], own: 'Boss', c: '#4a2f7a' }; },
  fresh: () => ({ bank: 0, picks: 0, wins: 0, un: [], eq: {}, offer: [] }),
  // Saved data can be old or edited: keep only what still makes sense.
  read(raw) {
    const s = Bank.fresh(), n = (v, m) => Number.isFinite(v) ? Math.max(0, Math.min(m, v)) : 0;
    if (!raw || typeof raw !== 'object') return s;
    s.un = Bank.all.filter(id => Array.isArray(raw.un) && raw.un.includes(id));
    s.bank = n(raw.bank, Bank.need); s.picks = n(raw.picks, 20) | 0; s.wins = n(raw.wins, 1e6) | 0;
    for (const k of ['h0', 'h1', 'h2', 'h3', 'b']) { const id = raw.eq && raw.eq[k]; if (s.un.includes(id) && id.startsWith(k)) s.eq[k] = id; }
    s.offer = Array.isArray(raw.offer) ? raw.offer.filter(id => Bank.all.includes(id) && !s.un.includes(id)).slice(0, 3) : [];
    return s;
  },
  earn(s, seconds, won) {
    if (won) s.wins++;
    s.bank += won ? Bank.need : Math.max(0, Math.min(Bank.need, seconds));
    while (s.bank >= Bank.need) { s.bank -= Bank.need; s.picks++; }
    s.picks = Math.min(s.picks, Bank.all.length - s.un.length);
  },
  // Three choices: one for the hero just played, one for the boss, and one for any other hero.
  deal(s, hero, rnd = Math.random) {
    s.offer = s.offer.filter(id => !s.un.includes(id));
    if (s.picks <= 0 || s.offer.length) return;
    const left = Bank.all.filter(id => !s.un.includes(id)), take = f => { const l = left.filter(id => !s.offer.includes(id) && f(id)); if (l.length && s.offer.length < 3) s.offer.push(l[Math.floor(rnd() * l.length)]); };
    take(id => id.startsWith('h' + hero)); take(id => id[0] === 'b'); take(id => id[0] === 'h' && id[1] !== String(hero)); take(() => true); take(() => true);
  },
  pick(s, id) {
    if (s.picks <= 0 || !s.offer.includes(id)) return false;
    s.un.push(id); s.picks--; s.offer = []; s.eq[id[0] === 'h' ? id.slice(0, 2) : 'b'] = id; return true;
  }
};
const modIx = (v, list) => Number.isInteger(v) && v >= 0 && v < list.length ? v : -1;

let saved = Bank.fresh(); try { saved = Bank.read(JSON.parse(localStorage.getItem('throne-upgrades-v1'))); } catch (e) {}
const keep = () => { try { localStorage.setItem('throne-upgrades-v1', JSON.stringify(saved)); } catch (e) {} };
// what this player brings: one choice per hero, then the boss
const myMods = () => [0, 1, 2, 3].map(i => saved.eq['h' + i] ? +saved.eq['h' + i][2] : -1).concat(saved.eq.b ? +saved.eq.b[1] : -1);
// Bots use upgrades too, but only after the player owns one, so the first matches stay plain.
function loadouts() {
  const m = myMods(), any = n => saved.un.length ? Math.floor(Math.random() * (n + 1)) - 1 : -1;
  return HERO.map((_, i) => i === me ? [m[i], m[4]] : [any(HMOD[i].length), any(BMOD.length)]);
}
const chosen = () => +$('input[name=p1]:checked').value;
function drawLoad() {
  const i = chosen(), row = (key, label, ids) => `<fieldset><legend>${label}</legend>${['', ...ids].map(id => {
    const has = !id || saved.un.includes(id), on = (saved.eq[key] || '') === id, u = id ? Bank.info(id) : { n: 'Standard', d: 'No upgrade.' };
    return `<label class="${has ? '' : 'locked'}"><input type="radio" name="eq-${key}" id="eq-${key}-${id || 'none'}" value="${id}" ${on ? 'checked' : ''} ${has ? '' : 'disabled'}><b>${u.n}</b>${id ? `<span>${has ? '' : 'Locked. '}${u.d}</span>` : '<span>No upgrade.</span>'}</label>`;
  }).join('')}</fieldset>`;
  const done = saved.un.length === Bank.all.length;
  $('#load').innerHTML = `<div id="bank"><p>${done ? 'Every upgrade is unlocked.' : `<b>${Math.floor(saved.bank)} of ${Bank.need} seconds</b> of rule toward your next upgrade. Winning a match always opens one.`}</p>${done ? '' : `<i><b style="width:${saved.bank / Bank.need * 100}%"></b></i>`}</div>
    <details id="gear"${gearOpen ? ' open' : ''}><summary>Upgrades: ${saved.un.length} of ${Bank.all.length} unlocked</summary>${row('h' + i, `${HERO[i].n}'s launcher`, HMOD[i].map((_, k) => `h${i}${k}`))}${row('b', 'When you are the boss', BMOD.map((_, k) => `b${k}`))}</details>`;
  $('#gear').ontoggle = () => gearOpen = $('#gear').open;
  $('#load').querySelectorAll('input').forEach(e => e.onchange = () => { const k = e.name.slice(3); if (e.value) saved.eq[k] = e.value; else delete saved.eq[k]; keep(); });
}
let gearOpen = saved.un.length > 0;
function drawReward(note) {
  const box = $('#reward'); box.hidden = !saved.offer.length && !note; if (box.hidden) return;
  if (!saved.offer.length) { box.innerHTML = `<p>${note}</p>`; return; }
  box.innerHTML = `<h2>Choose an upgrade</h2><div>${saved.offer.map(id => { const u = Bank.info(id); return `<button id="pick-${id}" data-id="${id}" style="--c:${u.c}"><small>${u.own}</small><b>${u.n}</b><span>${u.d}</span></button>`; }).join('')}</div>`;
  box.querySelectorAll('button').forEach(b => b.onclick = () => {
    const id = b.dataset.id, u = Bank.info(id); if (!Bank.pick(saved, id)) return;
    Bank.deal(saved, chosen()); keep(); gearOpen = true; drawLoad(); drawReward(`${u.n} is unlocked and equipped for ${u.own === 'Boss' ? 'your next reign' : u.own}.`);
  });
}
// called once when a match ends, with the seconds this player ruled in it
function reward(seconds) {
  const won = !!G && G.winner === me, before = saved.picks;
  Bank.earn(saved, seconds, won); Bank.deal(saved, me); keep(); drawLoad();
  drawReward(saved.picks > before ? '' : seconds >= 1 ? `${Math.floor(seconds)} seconds of rule banked.` : '');
}
document.querySelectorAll('input[name=p1]').forEach(e => e.addEventListener('change', drawLoad));
Bank.deal(saved, chosen()); drawLoad(); drawReward('');
