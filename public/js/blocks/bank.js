// Block: bank. Needs nothing (storage and the catalogue are handed in). Seconds of rule buy upgrades.
// Every second on the throne is banked. A full bank opens a pick of three. A win fills the bank, so it always opens one.
// Saved in this browser only. Ids: h40 = hero 4, upgrade 0. b11 = boss 1, upgrade 1. A key is an id without its last digit.
const Bank = (() => {
  const KEY = 'throne-upgrades-v1', NEED = 90;
  // catalogue: {h: [number of upgrades per hero], b: [number per boss]}
  function create(storage, catalogue, rnd = Math.random) {
    const all = ['h', 'b'].flatMap(t => catalogue[t].flatMap((n, i) => Array.from({ length: n }, (_, k) => `${t}${i}${k}`))), keyOf = id => id.slice(0, 2);
    const num = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0;
    // saved data can be old or edited: keep only what still makes sense
    function load() {
      let r = null; try { r = JSON.parse(storage.getItem(KEY)); } catch (e) {}
      r = r && typeof r === 'object' ? r : {};
      const owned = all.filter(id => Array.isArray(r.owned) && r.owned.includes(id)), used = {};
      for (const id of owned) if (r.used && r.used[keyOf(id)] === id) used[keyOf(id)] = id;
      const offer = Array.isArray(r.offer) ? [...new Set(r.offer)].filter(id => all.includes(id) && !owned.includes(id)).slice(0, 3) : [];
      return { bank: num(r.bank, NEED), picks: Math.min(num(r.picks, 99) | 0, all.length - owned.length), owned, used, offer };
    }
    const save = s => { try { storage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
    // three choices: the hero just played, the boss just chosen, and any other hero
    function deal(s, hero, boss) {
      if (s.picks <= 0 || s.offer.length) return;
      const take = f => { const l = all.filter(id => !s.owned.includes(id) && !s.offer.includes(id) && f(id)); if (l.length && s.offer.length < 3) s.offer.push(l[Math.floor(rnd() * l.length)]); };
      take(id => keyOf(id) === 'h' + hero); take(id => keyOf(id) === 'b' + boss); take(id => id[0] === 'h' && keyOf(id) !== 'h' + hero); take(() => true); take(() => true);
    }
    return {
      view: () => ({ ...load(), need: NEED, total: all.length }),
      // after a match: seconds this player ruled, and what they played
      earn(seconds, won, hero, boss) {
        const s = load(), left = all.length - s.owned.length; s.bank += won ? NEED : num(seconds, NEED);
        while (s.bank >= NEED) { s.bank -= NEED; s.picks++; }
        s.picks = Math.min(s.picks, left); deal(s, hero, boss); save(s);
      },
      // takes one of the offered upgrades and puts it on
      pick(id, hero, boss) {
        const s = load(); if (s.picks <= 0 || !s.offer.includes(id)) return false;
        s.owned.push(id); s.used[keyOf(id)] = id; s.picks--; s.offer = []; deal(s, hero, boss); save(s); return true;
      },
      // id '' = standard gear
      use(key, id) { const s = load(); if (!id) delete s.used[key]; else if (s.owned.includes(id) && keyOf(id) === key) s.used[key] = id; save(s); },
      // upgrade number per hero, then per boss; -1 = standard. This is what the match and the other players get.
      gear() { const u = load().used; return ['h', 'b'].flatMap(t => catalogue[t].map((_, i) => u[t + i] ? +u[t + i][2] : -1)); },
    };
  }
  return { create, NEED };
})();
