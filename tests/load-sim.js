// The simulation is plain browser scripts; run them in their own context and hand back what tests need.
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = () => {
  const code = ['engine', 'heroes', 'bosses', 'upgrades', 'escapes'].map(f => fs.readFileSync(path.join(__dirname, `../public/js/sim/${f}.js`), 'utf8')).join('\n');
  const ctx = vm.createContext({ Math, console });
  vm.runInContext(code + '\n;globalThis.S={T,HESC,BESC,escape,BOSS,BOSSES,HERO,newGame,setHero,mend,HMOD,BMOD,HST,BST,PLAIN,hs,bs,step,hurt,crown,hatch,H,get G(){return G}};', ctx);
  return ctx.S;
};
