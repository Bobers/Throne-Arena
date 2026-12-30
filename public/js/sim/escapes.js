// ---- Escapes: one strong way out, once per life. Uses the engine. Back after a respawn and whenever a new boss rises. ----
// n, d, c    name, what the player reads, colour of the glow
// t          seconds the effect lasts; none = it happens at once
// use(p, I)  optional, when the button is pressed      step(p) optional, every step while it lasts      end(p) optional, when it runs out
// guard(p, d, from, hit)  optional, while it lasts: returns the damage that gets through, or null for none at all
// speed = running speed factor, firm = cannot be shoved, mute = cannot attack
// where the player wants to go: the way they run, or straight ahead
const wayOf=(p,I)=>{const m=Math.hypot(I.mx,I.mz);return m>.1?{x:I.mx/m,z:I.mz/m}:{x:Math.sin(p.yaw),z:Math.cos(p.yaw)}};
const jumpTo=(p,x,z)=>{fx('blink',{x:p.x,y:p.y,z:p.z,o:p.i});p.x=x;p.z=z;p.y=H(x,z);p.air=false;p.vy=0;fx('blink',{x:p.x,y:p.y,z:p.z,o:p.i})};
const HESC=[
  {n:'Blast off',d:'Launches you high and far.',c:'#ffb35c',up:19,v:30,
    use(p,I){const w=wayOf(p,I);p.vx=w.x*this.v;p.vz=w.z*this.v;p.vy=this.up;p.air=true;p.dashT=0;p.inv=Math.max(p.inv,.5);fx('boom',{x:p.x,y:p.y,z:p.z,R:5,i:p.i})}},
  {n:'Blink',d:'Teleports you 22 metres the way you run.',c:'#7fd8ff',far:22,
    use(p,I){const w=wayOf(p,I);let x=p.x,z=p.z;for(let l=1;l<=this.far;l++){const a=p.x+w.x*l,b=p.z+w.z*l;if(Math.hypot(a,b)>T.R-1)break;if(!inPil(a,b,.7)){x=a;z=b}}jumpTo(p,x,z);p.inv=Math.max(p.inv,.4)}},
  {n:'Lifeline',d:'You cannot die for 3 seconds, then you heal.',c:'#59e39b',t:3,heal:50,
    guard:(p,d)=>Math.min(d,Math.max(0,p.hp-1)),end(p){mend(p,this.heal,p)}},
  {n:'Bunker',d:'For 3 seconds you take a quarter of the damage and nothing shoves you.',c:'#ffb35c',t:3,firm:1,guard:(p,d)=>d*.25},
  {n:'Mirror',d:'For 2.5 seconds hits bounce back at whoever dealt them.',c:'#fff3d8',t:2.5,back:.6,
    guard(p,d,from){fx('soak',{x:p.x,y:p.y+1.2,z:p.z,i:p.i});hurt(from,d*this.back,p,{echo:1});return null}},
  {n:'Rewind',d:'Puts you back where you were 3 seconds ago, with the health you had.',c:'#8ff4ff',
    use(p){const o=p.past[0];if(o){jumpTo(p,o.x,o.z);p.y=o.y;p.vx=p.vz=0;if(o.hp>p.hp)mend(p,o.hp-p.hp,p)}p.inv=Math.max(p.inv,.5)}},
  {n:'Phase',d:'For 2 seconds nothing hits you and you run faster, but you cannot attack.',c:'#c98bff',t:2,speed:1.5,mute:1,firm:1,guard:()=>null}];
const BESC=[
  {n:'Stone skin',d:'For 3 seconds you take a fifth of the damage and every rocket near you flies back.',c:'#fff3d8',t:3,
    guard:(p,d)=>d*.2,step(p){swat(p,{x:p.x,z:p.z,R:5})}},
  // the soak rule in bosses.js looks at p.et: while it runs, the shield has no back and no gap above it
  {n:'Full guard',d:'For 4 seconds the shield covers every side, and stores all it soaks.',c:'#ffcf3f',t:4},
  {n:'Slip away',d:'Teleports you far from everyone, heals you a little and leaves husks behind.',c:'#a9c95a',heal:.08,left:4,
    use(p){hatch(p,this.left,p.x,p.z,5);let best=null,bd=-1;for(let i=0;i<32;i++){const a=i*.785,r=[16,34,58,72][i>>3],x=Math.sin(a)*r,z=Math.cos(a)*r;if(inPil(x,z,4.5))continue;const d=Math.min(...foes(p).map(q=>Math.hypot(q.x-x,q.z-z)),200);if(d>bd){bd=d;best={x,z}}}
      p.cast=p.beam=null;if(best)jumpTo(p,best.x,best.z);p.vx=p.vz=0;mend(p,p.max*this.heal,p)}}];
const escOf=p=>p.boss?BESC[p.form]:HESC[p.k],running=p=>p.et>0?escOf(p):null;
function escape(p,I){if(!p.esc||p.leap||p.rush)return;const E=escOf(p);p.esc=0;p.et=E.t||0;fx('esc',{x:p.x,y:p.y,z:p.z,o:p.i});if(E.use)E.use(p,I)}
