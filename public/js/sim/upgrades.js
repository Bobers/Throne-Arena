// ---- Upgrades: each one changes how a hero or boss plays and costs something. None is simply better. ----
// n = name, d = what the player reads, s = numbers that replace those in heroes.js or bosses.js.
// Positions are saved in browsers and sent online: add at the end of a list, never reorder.
const HMOD=[
  [{n:'Twin tubes',d:'Two rockets per shot. Each does less damage and reloading is slower.',s:{cnt:2,sp:.05,dmg:26,cd:1.1}},
   {n:'Kicker',d:'Shoves and rocket jumps are much stronger. Less damage.',s:{kb:28,dmg:41}}],
  [{n:'Hunters',d:'Missiles turn far harder toward the target. Less damage each.',s:{home:7,dmg:11.5}},
   {n:'Hornets',d:'Five missiles in a wide spread, with weak homing. Made for close range.',s:{cnt:5,home:1.4,sp:.24,dmg:10.5}}],
  [{n:'Leech',d:'Damage you deal heals you. You heal allies for half as much.',s:{leech:.15,heal:12}},
   {n:'Strong dose',d:'Heals allies for much more. Less damage.',s:{heal:40,dmg:28}}],
  [{n:'Cluster',d:'Shells burst into four small bombs. The first blast is weaker.',s:{split:4,dmg:38}},
   {n:'Flat shot',d:'Fast, straight shells with a small blast.',s:{v:66,g:5,R:4.8,dmg:57}}],
  [{n:'Heavy belt',d:'Every bullet hits harder, but the gun never gets as fast.',s:{dmg:8.4,cd:.26,fast:.135}},
   {n:'Quick start',d:'Reaches full speed almost at once. Less damage per bullet.',s:{spin:.45,dmg:5}}],
  [{n:'Long coil',d:'Charges almost twice as long for a much bigger hit.',s:{wind:.9,dmg:112}},
   {n:'Snap shot',d:'Fires almost without a charge. Much less damage.',s:{wind:.15,dmg:71}}],
  [{n:'Slow burn',d:'Starts weaker and climbs longer, to a far higher peak.',s:{low:8,high:80,climb:5.5}},
   {n:'Siphon',d:'Damage you deal heals you. The beam peaks lower.',s:{leech:.18,high:50}}]];
const BMOD=[
  [{n:'Aftershock',d:'Quake sends five rings instead of three. Each ring hurts less.',s:{skill:{waves:5,dmg:42}}},
   {n:'Pouncer',d:'Leap recharges almost twice as fast. It hits a smaller area for less.',s:{dash:{cd:3.4,R:10.5,dmg:85}}},
   {n:'Wide beam',d:'Beam is much thicker, but follows your aim more slowly.',s:{jump:{R:4.6,sweep:24}}},
   {n:'Glutton',d:'Kills heal half as much again. You start each reign at 80% health.',s:{feed:.12,start:.8}}],
  [{n:'Deep well',d:'The shield stores far more and Release hits much harder. It fills more slowly.',s:{full:640,skill:{more:190}}},
   {n:'Swivel',d:'Turns much faster. The shield lets more damage through.',s:{turn:3.4,through:.5}}],
  [{n:'Sprinters',d:'Husks are much faster, but one hit kills most of them.',s:{husk:{v:12.5,hp:14}}},
   {n:'Heavy brood',d:'Husks are tough and burst harder. Slower, and never more than seven.',s:{max:7,husk:{hp:75,dmg:38,v:8.2}}}]];
const merge=(base,s)=>{const o={...base};for(const k in s)o[k]=s[k]&&typeof s[k]==='object'?{...base[k],...s[k]}:s[k];return o};
// ready-made stats: HST[hero][upgrade + 1], position 0 is standard gear
const HST=HMOD.map((l,k)=>[HERO[k],...l.map(m=>merge(HERO[k],m.s))]),BST=BMOD.map((l,k)=>[BOSSES[k],...l.map(m=>merge(BOSSES[k],m.s))]);
