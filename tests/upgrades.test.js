const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const js = f => fs.readFileSync(path.join(__dirname, '../public/js', f), 'utf8');
// only the saving rules, which end where the page code begins
const load = () => { const c = vm.createContext({ Math }); vm.runInContext(js('sim.js') + '\n' + js('upgrades.js').split('let saved =')[0] + '\n;globalThis.X={Bank,T,HERO,BOSS,HMOD,BMOD,HST,BST};', c); return c.X; };
const { Bank, HST, BST, HMOD, BMOD } = load();

test('a win always opens exactly one pick and keeps earlier savings', () => {
  const s = Bank.fresh(); Bank.earn(s, 40, false); assert.equal(s.picks, 0); assert.equal(s.bank, 40);
  Bank.earn(s, 90, true); assert.equal(s.picks, 1); assert.equal(s.bank, 40);
});
test('rule time from lost matches adds up to a pick', () => {
  const s = Bank.fresh(); Bank.earn(s, 60, false); Bank.earn(s, 45, false); assert.equal(s.picks, 1); assert.equal(s.bank, 15);
});
test('an offer has a hero, a boss and another hero upgrade; choosing one unlocks and equips it', () => {
  const s = Bank.fresh(); Bank.earn(s, 90, true); Bank.deal(s, 2);
  assert.equal(new Set(s.offer).size, 3); assert.ok(s.offer.some(i => i.startsWith('h2')) && s.offer.some(i => i[0] === 'b'));
  const id = s.offer[0]; assert.ok(Bank.pick(s, id)); assert.ok(s.un.includes(id)); assert.equal(s.eq.h2, id); assert.equal(Bank.pick(s, 'b1'), false);
});
test('every upgrade can be unlocked, then picks stop', () => {
  const s = Bank.fresh(); for (let i = 0; i < 40; i++) { Bank.earn(s, 90, true); Bank.deal(s, i % 4); if (s.offer.length) Bank.pick(s, s.offer[0]); }
  assert.equal(s.un.length, Bank.all.length); assert.equal(s.picks, 0); assert.equal(s.offer.length, 0);
});
test('damaged saved data is repaired', () => {
  for (const raw of [null, 5, 'x', { un: 'h00', bank: NaN, offer: [1], eq: 3 }, { un: ['h00', 'zz'], eq: { h1: 'h00', h0: 'h00' }, bank: 1e9 }]) {
    const s = Bank.read(raw); assert.ok(s.bank >= 0 && s.bank <= Bank.need); assert.ok(s.un.every(i => Bank.all.includes(i))); assert.equal(s.eq.h1, undefined);
  }
});
test('upgrades only override stats that exist, and leave the standard gear untouched', () => {
  assert.equal(HMOD.length, 4); assert.ok(HST[0][2].kb > HST[0][0].kb); assert.equal(HST[0][0].kb, 19);
  assert.equal(BST[1].skill.waves, 5); assert.equal(BST[0].skill.waves, 3); assert.equal(BST[1].skill.v, BST[0].skill.v); assert.equal(BMOD.length, 4);
});
