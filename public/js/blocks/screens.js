// Block: screens. Needs bus and the ids in index.html. Draws what it is told and reports clicks as ui:* events. Decides nothing.
const Screens = (() => {
  const $id = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // Lobby updates arrive every second; redraw only when something changed, so focus and clicks survive.
  const drawn = {};
  const fresh = (key, data) => { const s = JSON.stringify(data); if (drawn[key] === s) return false; drawn[key] = s; return true; };
  const bar = part => { const i = el('i', 'meter'), b = el('b'); b.style.width = Math.max(0, Math.min(1, part)) * 100 + '%'; i.append(b); return i; };

  function heading(title, text) { $id('mt').textContent = title; $id('mp').textContent = text; }
  // mode: 'start' | 'results'. inRoom hides the solo buttons, because the party button starts the match.
  function mode(name, inRoom) {
    const results = name === 'results';
    $id('res').hidden = !results; $id('opts').hidden = results || inRoom; $id('gnet').hidden = results && inRoom;
    for (const e of document.querySelectorAll('.howto')) e.hidden = results;
  }
  // rows: [{name, hero, color, you, winner, score, crowns, dealt, kills}]
  function results(rows) {
    const body = $id('rows'); body.replaceChildren(...rows.map(r => {
      const tr = el('tr', r.you ? 'you' : ''), th = el('th'); th.scope = 'row';
      const dot = el('span', 'dot'); dot.style.background = r.color; th.append(dot, r.name + (r.winner ? ' (winner)' : ''));
      tr.append(th, ...[r.score + ' s', r.crowns, r.dealt, r.kills].map(v => el('td', '', v))); return tr;
    }));
    // a player still mashing buttons when the match ends must not press anything here
    const b = [$id('again'), $id('home')], r = $id('reward'); b.forEach(x => x.disabled = true); r.inert = true; setTimeout(() => { b.forEach(x => x.disabled = false); r.inert = false; }, 700);
    $id('menu').scrollTop = 0;
  }
  function again(label, note) { $id('again').textContent = label; $id('anote').textContent = note; $id('anote').hidden = !note; }
  // lines: short strings, most important first
  function gains(xp, lines) { $id('gains').replaceChildren(el('strong', '', `+${xp} XP`), ...lines.map(t => el('span', '', t))); }
  // v: {text, button, disabled, link, seats: null | [{name, hero, color, state, wins}]}
  function party(v) {
    if (!fresh('party', v)) return;
    $id('who').textContent = v.text; const b = $id('gnet'); b.textContent = v.button; b.disabled = !!v.disabled;
    $id('inv').hidden = !v.link; if (v.link) $id('link').value = v.link;
    $id('leave').hidden = !v.seats; $id('seats').hidden = !v.seats;
    if (v.seats) $id('seats').replaceChildren(...v.seats.map(s => {
      const li = el('li', s.name ? '' : 'bot'); li.style.setProperty('--c', s.color);
      li.append(el('strong', '', s.name || 'Bot'), el('span', '', s.hero), el('small', '', s.state + (s.wins ? `, ${s.wins} won` : ''))); return li;
    }));
  }
  // v: Progress view plus {next: string, trails, armours} where each item is {name, level, colors, open, on}
  function profile(v) {
    if (!fresh('profile', v)) return;
    $id('me').hidden = !v.matches; if (!v.matches) return;
    $id('lvl').textContent = `Level ${v.level}`; $id('lbar').replaceChildren(bar(v.into / v.need)); $id('next').textContent = v.next;
    $id('bleft').textContent = `New ones in ${v.hoursLeft} h`;
    $id('bounties').replaceChildren(...v.bounties.map(b => { const li = el('li', b.done ? 'done' : ''); li.append(el('span', '', b.text), el('small', '', b.done ? `Done, +${b.xp} XP` : `${Math.floor(b.value)} of ${b.goal}`), bar(b.value / b.goal)); return li; }));
    $id('records').replaceChildren(...[{ label: 'Matches', value: v.matches }, { label: 'Wins', value: v.wins }, ...v.records].map(r => { const d = el('div'); d.append(el('dt', '', r.label), el('dd', '', r.value)); return d; }));
    for (const [id, list, slot] of [['trails', v.trails, 0], ['armours', v.armours, 1]]) $id(id).replaceChildren(...list.map((t, i) => {
      const b = el('button', 'look'); b.type = 'button'; b.disabled = !t.open; b.setAttribute('aria-pressed', t.on);
      const sw = el('span', 'swatch'); sw.style.background = `linear-gradient(90deg,${t.colors.map((c, n) => `${c} ${n * 100 / t.colors.length}% ${(n + 1) * 100 / t.colors.length}%`).join(',')})`;
      b.append(sw, t.name, el('small', '', t.open ? (t.on ? 'In use' : 'Use') : `Level ${t.level}`)); b.onclick = () => Bus.emit('ui:look', { slot, index: i }); return b;
    }));
  }
  // choices: [{id, owner, name, text, color}], note: a line shown when there is nothing to choose
  function reward(choices, note) {
    if (!fresh('reward', [choices, note])) return;
    $id('reward').hidden = !choices.length && !note; $id('rnote').textContent = choices.length ? 'Choose an upgrade' : note;
    $id('choices').replaceChildren(...choices.map(c => { const b = el('button'); b.type = 'button'; b.dataset.id = c.id; b.style.setProperty('--c', c.color); b.append(el('small', '', c.owner), el('strong', '', c.name), el('span', '', c.text)); b.onclick = () => Bus.emit('ui:upgrade', c.id); return b; }));
  }
  // v: {bank, need, owned, total, groups: [{key, title, items: [{id, name, text, open, on}]}]}
  function gear(v) {
    if (!fresh('gear', v)) return;
    const done = v.owned === v.total; $id('gsum').textContent = `Upgrades: ${v.owned} of ${v.total}`;
    $id('gbank').replaceChildren(el('span', '', done ? 'Every upgrade is yours.' : `${Math.floor(v.bank)} of ${v.need} seconds of rule toward the next one. A win always opens one.`), ...(done ? [] : [bar(v.bank / v.need)]));
    $id('groups').replaceChildren(...v.groups.map(g => { const s = el('section'), list = el('div', 'looks wide'); s.append(el('h3', '', g.title), list);
      list.append(...g.items.map(i => { const b = el('button', 'look'); b.type = 'button'; b.disabled = !i.open; b.setAttribute('aria-pressed', i.on); b.append(el('strong', '', i.name), el('span', '', i.text), el('small', '', i.open ? (i.on ? 'In use' : 'Use') : 'Locked')); b.onclick = () => Bus.emit('ui:gear', { key: g.key, id: i.id }); return b; })); return s; }));
  }
  // 'v0.4.0 abc1234, 29 Dec 21:30' in the viewer's own time; test deployments say so
  function version(v) {
    const when = v && new Date(v.built).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    $id('version').textContent = v ? `v${v.number} ${v.commit}, ${when}${v.where === 'production' ? '' : ` (${v.where})`}` : 'version unknown';
  }
  const wire = (id, event) => $id(id).addEventListener('click', () => Bus.emit(event));
  wire('ghero', 'ui:hero'); wire('gboss', 'ui:boss'); wire('gnet', 'ui:party'); wire('again', 'ui:again'); wire('home', 'ui:home'); wire('leave', 'ui:leave'); wire('quit', 'ui:quit');
  for (const id of ['cards', 'forms']) $id(id).addEventListener('change', () => Bus.emit('ui:pick'));
  addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && !$id('menu').hidden && !$id('res').hidden && !$id('again').disabled && !(e.target.tagName === 'INPUT' && e.target.type !== 'radio')) Bus.emit('ui:again'); });
  return { heading, mode, results, again, gains, party, profile, reward, gear, version };
})();
