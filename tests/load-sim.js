// The simulation is a plain browser script; run it in its own context and hand back what tests need.
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = () => {
  const code = fs.readFileSync(path.join(__dirname, '../public/js/sim.js'), 'utf8');
  const ctx = vm.createContext({ Math, console });
  vm.runInContext(code + '\n;globalThis.S={T,BOSS,HERO,HMOD,BMOD,newGame,step,hurt,mend,crown,H,get G(){return G}};', ctx);
  return ctx.S;
};
