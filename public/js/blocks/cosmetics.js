// Block: cosmetics. Needs nothing. The catalogue of looks and the level that opens each one. Looks never change the rules.
// A "look" is [trail index, armour index]. Add new items at the end: saved profiles and online play refer to positions.
const Cosmetics = (() => {
  const trails = [
    { name: 'Ember', level: 1, colors: ['#ffb35c', '#efe6f5', '#efe6f5'] },
    { name: 'Frost', level: 2, colors: ['#7fd8ff', '#d9f6ff', '#ffffff'] },
    { name: 'Venom', level: 4, colors: ['#8be04e', '#d8ff9c', '#3f8f3a'] },
    { name: 'Violet', level: 6, colors: ['#b36bff', '#f0c9ff', '#6a35c9'] },
    { name: 'Gold', level: 8, colors: ['#ffcf3f', '#fff3c4', '#e09a1a'] },
    { name: 'Confetti', level: 10, colors: ['#ff4f7b', '#ffcf3f', '#4fd0ff', '#6fe07a'] },
  ];
  // colours: main, dark, light
  const armours = [
    { name: 'Amethyst', level: 1, colors: ['#4a3780', '#33235e', '#5f49a0'] },
    { name: 'Obsidian', level: 3, colors: ['#2a2a33', '#15151b', '#44444f'] },
    { name: 'Verdigris', level: 5, colors: ['#2f7468', '#1d4a44', '#4e9c8b'] },
    { name: 'Ivory', level: 7, colors: ['#cfc4ae', '#978a76', '#ece4d2'] },
    { name: 'Gilded', level: 9, colors: ['#b8862b', '#73501a', '#e0b352'] },
  ];
  const pick = (list, i) => Number.isInteger(i) && i >= 0 && i < list.length ? i : 0;
  return {
    trails, armours,
    // turns anything, including data from another player, into a look that exists
    clean: look => Array.isArray(look) ? [pick(trails, look[0]), pick(armours, look[1])] : [0, 0],
    openedBetween: (from, to) => [...trails.map(t => ({ ...t, kind: 'trail' })), ...armours.map(a => ({ ...a, kind: 'boss armour' }))]
      .filter(x => x.level > from && x.level <= to).sort((a, b) => a.level - b.level),
    next: level => [...trails.map(t => ({ ...t, kind: 'trail' })), ...armours.map(a => ({ ...a, kind: 'boss armour' }))]
      .filter(x => x.level > level).sort((a, b) => a.level - b.level)[0] || null,
  };
})();
