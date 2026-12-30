// ---- Engine: rules, physics, bots. No drawing, no DOM. Metres and seconds. Weapons are in heroes.js, bosses in bosses.js, upgrades in upgrades.js, escapes in escapes.js. ----
const T={R:85,win:90,respawn:7,claim:3,throneR:5,top:4,grace:2.2,speed:11,jump:12,grav:26,dashCd:3.5,seats:4};
// what all bosses share: body size, and the share of health where they rage
const BOSS={r:3.6,h:15,rage:.4,leap:12.5};
// p.i = seat 0..3, p.k = hero, p.b = boss this player turns into, p.form = boss they are now
// p.esc = escape still unused, p.et = seconds its effect still lasts, p.past = where a hero was in the last 3 seconds
// p.gear = upgrade per hero, then per boss (-1 = standard); p.fm = upgrade of the boss they are now
const PLAIN=()=>[...HERO,...BOSSES].map(()=>-1),hs=p=>HST[p.k][p.gear[p.k]+1]||HERO[p.k],bs=p=>BST[p.form][p.fm+1]||BOSSES[p.form];
const anyGear=()=>[...HMOD,...BMOD].map(l=>(Math.random()*(l.length+1)|0)-1);
const PIL=[],BOX=[];
for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8;PIL.push({x:Math.sin(a)*46,z:Math.cos(a)*46,r:3});
  const b=i*Math.PI/4;BOX.push({x:Math.sin(b)*35,z:Math.cos(b)*35,a:b,hu:5,hv:.8,h:2.2})}
for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,x=Math.sin(a)*66,z=Math.cos(a)*66;
  BOX.push({x,z,a,hu:8,hv:8,h:5},{x:x+15*Math.cos(a),z:z-15*Math.sin(a),a,hu:7,hv:4,h:5,ramp:1})}
function H(x,z){const r=Math.hypot(x,z);let h=r<24?Math.min(8,Math.floor((24-r)/1.75)+1)*.5:0;
  for(const b of BOX){const dx=x-b.x,dz=z-b.z;if(dx*dx+dz*dz>150)continue;const c=Math.cos(b.a),s=Math.sin(b.a),u=dx*c-dz*s,v=dx*s+dz*c;
    if(Math.abs(u)<=b.hu&&Math.abs(v)<=b.hv)h=Math.max(h,b.ramp?b.h*(b.hu-u)/(2*b.hu):b.h)}
  return h}
const inPil=(x,z,m=0)=>PIL.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+m);
let G=null;
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),yawTo=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z),alive=p=>!p.dead&&!p.out,
  foes=p=>G.P.filter(q=>q!==p&&alive(q)&&(G.phase==='throne'||q.boss!==p.boss)),C0={x:0,z:0};
// What one player did this match. The host sends the values in this order.
const STATS=['score','crowns','dealt','kills','slain','swats','best','heads'],statOf=p=>STATS.map(k=>Math.round(p[k]));
let quiet=false;const fx=(k,o)=>{if(!quiet)G.fx.push({k,...o})};
// distance from a point to a body's surface
function gap(q,x,y,z){const r=q.boss?BOSS.r:.55,h=q.boss?BOSS.h:1.9,cy=Math.min(q.y+h-r,Math.max(q.y+r,y));return Math.max(0,Math.hypot(x-q.x,y-cy,z-q.z)-r)}
// picks: {heroes, bosses, gear}, one entry per seat. Null = a random hero nobody has, a random boss, standard gear.
// picks.botGear = true gives seats without gear random upgrades.
function fill(list){const free=HERO.map((h,k)=>k).filter(k=>!list.includes(k));return[0,1,2,3].map(i=>list[i]??free.splice(Math.random()*free.length|0,1)[0])}
function newGame(boss,me,picks={}){const ks=fill(picks.heroes||[]),B=picks.bosses||[];G={t:0,phase:'fight',grace:0,shots:[],rings:[],domes:[],husks:[],pools:[],spawn:[],fx:[],reigns:[],start:0,fallT:0,winner:null,msg:'',msgT:0,
    P:ks.map((k,i)=>({i,k,b:B[i]??(Math.random()*BOSSES.length|0),form:0,fm:-1,gear:(picks.gear&&picks.gear[i])||(picks.botGear?anyGear():PLAIN()),human:i===me,score:0,claim:0,crowns:0,dealt:0,kills:0,slain:0,swats:0,best:0,held:0,heads:0,boss:false,out:true,x:0,y:0,z:0}))};
  crown(G.P[boss]);return G}
// a player who drops in mid-match brings their own hero
function setHero(p,k){if(p.k===k||G.P.some(q=>q!==p&&q.k===k))return;p.k=k;if(!p.boss){p.max=hs(p).hp;p.hp=Math.min(p.hp,p.max);Object.assign(p,ARMS())}}
const FRESH=()=>({esc:1,et:0,past:[],pt:0});
const ARMS=()=>({heat:0,od:0,chg:null,tg:null,ramp:0,lost:0,sg:0,ch:null});
function spawn(p){Object.assign(p,ARMS(),FRESH());const a=Math.random()*6.283;p.x=Math.sin(a)*78;p.z=Math.cos(a)*78;p.y=H(p.x,p.z);p.vx=p.vy=p.vz=0;p.yaw=a+Math.PI;p.pitch=0;p.dead=0;p.out=false;p.hp=p.max;p.inv=1}
const sweep=()=>{for(const k of['shots','rings','domes','husks','pools','spawn'])G[k]=[]};
function crown(b){G.phase='fight';G.grace=T.grace;G.start=G.t;sweep();b.form=b.b;b.fm=b.gear[HERO.length+b.b];b.crowns++;b.held=0;
  for(const p of G.P){const was=p.boss||p.out||p.dead;p.boss=p===b;p.max=p.hp=p.boss?bs(p).hp:hs(p).hp;
    Object.assign(p,ARMS(),FRESH(),{charge:0,rush:null,hatch:0,claim:0,cast:null,leap:null,beam:null,rage:false,dashT:0,inv:0,flash:0,calm:9,cd:{fire:0,skill:p.boss?3:0,dash:0,jump:0},ai:{t:0,s:p.i%2?1:-1,react:.3,slip:.5}});
    if(p.boss){p.hp=p.max*(bs(p).start||1);p.x=p.z=0;p.y=T.top;p.vx=p.vy=p.vz=0;p.yaw=p.yaw||0;p.pitch=0;p.out=false;p.dead=0}
    else if(was)spawn(p);
    else if(flat(p,C0)<26){const a=yawTo(C0,p);p.vx=Math.sin(a)*26;p.vz=Math.cos(a)*26;p.vy=15}}
  fx('crown',{x:0,y:T.top,z:0,i:b.i});G.msg=hs(b).n+' becomes the '+bs(b).n;G.msgT=2.6}
function fall(b){G.phase='throne';G.fallT=G.t;G.reigns.push(G.t-G.start);b.out=true;b.cast=b.leap=b.beam=b.rush=null;b.hp=0;b.et=0;sweep();
  for(const q of G.P)if(q!==b){if(q.dead)spawn(q);q.hp=q.max;q.cd.skill=0}
  fx('fall',{x:b.x,y:b.y,z:b.z,yaw:b.yaw,i:b.i});G.msg='The throne is empty';G.msgT=3}
// Heals q on behalf of o and reports what was really restored.
function mend(q,v,o){const h=q.hp;q.hp=Math.min(q.max,q.hp+v);if(q.hp-h>=1)fx('heal',{o:o.i,q:q.i,d:q.hp-h})}
// Heads: a ball at the top of the body. A shot is a headshot when its line runs through that ball and it touched the upper body first.
// x, y, z = where it touched, dx, dy, dz = its direction. Only exact hits by a hero count, never splash.
const headOf=q=>q.boss?{y:q.y+13.5,r:2.2}:{y:q.y+1.75,r:.38};
function onHead(q,x,y,z,dx,dy,dz){if(q.husk||y<q.y+(q.boss?7.5:1))return false;const h=headOf(q),l=Math.hypot(dx,dy,dz)||1,a=q.x-x,b=h.y-y,c=q.z-z,t=(a*dx+b*dy+c*dz)/l;return Math.hypot(a-dx/l*t,b-dy/l*t,c-dz/l*t)<h.r}
// hit = where it came from {x, y, z}, so a shield can tell front from back; pierce = goes through shields;
// head = it was a headshot, crit = the damage factor for that; echo = damage thrown back, which cannot be thrown back again
function hurt(t,d,from,hit){
  if(t.husk){if(t.gone)return false;t.hp-=d;if(t.hp<=0){t.gone=1;fx('pop',{x:t.x,y:t.y,z:t.z,R:1.5})}return true}
  if(!alive(t)||t.inv>0||G.grace>0||from.out)return false;
  const head=!!(hit&&hit.head&&hit.crit&&!from.boss),E=running(t);if(head)d*=hit.crit;
  if(t.boss&&bs(t).soak)d=bs(t).soak(t,d,hit,head);
  if(!t.boss&&G.domes.some(o=>Math.hypot(t.x-o.x,t.y-o.y,t.z-o.z)<o.R&&(G.phase==='fight'||o.o===t.i)))d*=.3;
  if(!t.boss&&!from.boss)d*=.8*hs(from).duel*(1+(G.t-G.fallT)/18);
  if(E&&E.guard&&!(hit&&hit.echo)){d=E.guard(t,d,from,hit);if(d==null||!alive(t))return false}
  if(head)from.heads+=Math.min(d,t.hp);
  from.dealt+=Math.min(d,t.hp);t.hp-=d;t.flash=.1;t.calm=0;t.claim=Math.max(0,t.claim-Math.min(.3,d*.012));fx('hit',{o:from.i,q:t.i,d,big:head,...(hit&&hit.y!=null?{x:hit.x,y:hit.y,z:hit.z}:null)});
  if(t.boss&&!t.rage&&t.hp<t.max*BOSS.rage){roar(t);return true}
  if(t.hp<=0){t.hp=0;if(t.boss){from.slain++;fall(t)}else{from.kills++;t.dead=T.respawn;t.claim=0;if(from.boss){mend(from,from.max*bs(from).feed,from);if(bs(from).kill)bs(from).kill(from,t);fx('feed',{x:t.x,y:t.y,z:t.z,i:t.i})}fx('die',{x:t.x,y:t.y,z:t.z,i:t.i})}}return true}
// Second wind: once per reign the boss cannot be killed past the rage line; it clears the air and speeds up.
function roar(b){b.rage=true;b.hp=Math.max(b.hp,b.max*(BOSS.rage-.05));b.inv=1.3;b.cast=b.beam=b.rush=null;for(const k in b.cd)b.cd[k]=0;for(const s of G.shots)s.gone=1;
  for(const q of foes(b))if(flat(b,q)<45)push(q,b.x,b.y-2,b.z,24);fx('roar',{x:b.x,y:b.y,z:b.z});G.msg='The boss is enraged';G.msgT=2}
// Smash bats rockets back at whoever fired them.
function swat(p,c){let n=0;for(const s of G.shots){const o=G.P[s.o];if(s.gone||o.boss||Math.hypot(s.x-c.x,s.z-c.z)>c.R+5||s.y>p.y+18)continue;
    const dx=o.x-s.x,dy=o.y+.3-s.y,dz=o.z-s.z,l=Math.hypot(dx,dy,dz)||1,v=62;Object.assign(s,{o:p.i,v,vx:dx/l*v,vy:dy/l*v,vz:dz/l*v,g:0,home:0,heal:0,life:3,back:1});n++}
  p.swats+=n;if(n)fx('swat',{x:c.x,y:p.y+6,z:c.z})}
function push(q,x,y,z,v){if(q.et>0&&running(q).firm)return;const dx=q.x-x,dy=q.y+1-y,dz=q.z-z,l=Math.hypot(dx,dy,dz)||1;q.vx+=dx/l*v;q.vz+=dz/l*v;q.vy=Math.max(q.vy,0)+Math.max(dy/l*v,v*.3);q.air=true}
// Husks: small hunters that belong to the boss. They burst on contact and can be shot.
function hatch(p,n,x,z,r){const B=bs(p),h=B.husk;for(let i=0;i<n&&G.husks.length<B.max;i++){const a=Math.random()*6.283;const u={husk:1,o:p.i,x:x+Math.sin(a)*r,z:z+Math.cos(a)*r,vx:0,vz:0,hp:h.hp,t:h.life,wait:.5};u.y=H(u.x,u.z);G.husks.push(u);fx('hatch',{x:u.x,y:u.y,z:u.z})}}
function pop(u,dmg,R){if(u.gone)return;u.gone=1;fx('pop',{x:u.x,y:u.y+.8,z:u.z,R});const o=G.P[u.o];for(const q of foes(o)){const d=gap(q,u.x,u.y+.8,u.z);if(d<R&&hurt(q,dmg*(1-.5*d/R),o,u)&&alive(q))push(q,u.x,u.y-1,u.z,9)}}
function husks(dt){for(const u of G.husks){if(u.gone)continue;const h=bs(G.P[u.o]).husk;u.t-=dt;u.wait-=dt;if(u.t<=0){u.gone=1;continue}if(u.wait>0)continue;
    let b=null,bd=1e9;for(const q of foes(G.P[u.o])){const d=flat(u,q);if(d<bd){bd=d;b=q}}if(!b)continue;
    if(bd<1.7&&Math.abs(b.y-u.y)<2.2){pop(u,h.dmg,h.R);if(G.phase!=='fight')return;continue}
    const a=yawTo(u,b);let x=Math.sin(a),z=Math.cos(a);for(const v of G.husks)if(v!==u&&!v.gone){const d=flat(u,v);if(d<1.6&&d>.01){x+=(u.x-v.x)/d*.5;z+=(u.z-v.z)/d*.5}}
    u.vx=x*h.v;u.vz=z*h.v;u.x+=u.vx*dt;u.z+=u.vz*dt;for(const c of PIL){const D=Math.hypot(u.x-c.x,u.z-c.z),m=c.r+.6;if(D<m){const e=Math.atan2(u.x-c.x,u.z-c.z)+.05;u.x=c.x+Math.sin(e)*m;u.z=c.z+Math.cos(e)*m}}
    u.y+=(H(u.x,u.z)-u.y)*Math.min(1,10*dt)}
  G.husks=G.husks.filter(u=>!u.gone)}
function pools(dt){for(const o of G.pools){o.t-=dt;o.k-=dt;if(o.k<=0){o.k=.25;const p=G.P[o.o];for(const q of foes(p))if(Math.hypot(q.x-o.x,q.z-o.z)<o.R&&q.y-H(q.x,q.z)<.8)hurt(q,o.dps*.25,p,o);if(G.phase!=='fight')return}}G.pools=G.pools.filter(o=>o.t>0)}
// everything a hero can shoot at
const marks=p=>p.boss?foes(p):[...foes(p),...G.husks.filter(h=>!h.gone)],near=(q,x,y,z)=>q.husk?Math.max(0,Math.hypot(x-q.x,y-q.y-.7,z-q.z)-.8):gap(q,x,y,z);
const turnTo=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const muzzle=p=>({x:p.x-Math.cos(p.yaw)*.45,y:p.y+1.5,z:p.z+Math.sin(p.yaw)*.45});
// A shot that lands at once. Returns the end point, the direction, and what it hit in order.
function ray(p,A,o){const m=muzzle(p),sp=o.sp||0;let dx=A.x-m.x,dy=A.y-m.y,dz=A.z-m.z;const l=Math.hypot(dx,dy,dz)||1;dx=dx/l+(Math.random()-.5)*2*sp;dy=dy/l+(Math.random()-.5)*2*sp;dz=dz/l+(Math.random()-.5)*2*sp;
  const M=marks(p),hits=[];let x=m.x,y=m.y,z=m.z;
  for(let t=.5;t<o.range;t+=.5){x=m.x+dx*t;y=m.y+dy*t;z=m.z+dz*t;if(y<H(x,z)||inPil(x,z)||Math.hypot(x,z)>T.R)break;
    for(const q of M)if(!hits.some(h=>h.q===q)&&near(q,x,y,z)<.3)hits.push({q,x,y,z,far:t,head:onHead(q,x,y,z,dx,dy,dz)});if(hits.length&&!o.pierce)break}
  return{x,y,z,dx,dy,dz,hits}}
// The target closest to the crosshair, in range and in sight. The one already held is kept more easily.
function lockOn(p,A,range,held){const m=muzzle(p),ax=A.x-m.x,ay=A.y-m.y,az=A.z-m.z,al=Math.hypot(ax,ay,az)||1;let best=null,bs0=1;
  const tall=q=>q.boss?[7,12,3]:q.husk?[.7]:[1.1];// heights to try; one clear line is enough
  for(const q of marks(p)){const dx=q.x-m.x,dz=q.z-m.z;if(Math.hypot(dx,dz)-(q.boss?BOSS.r:0)>range)continue;
    for(const h of tall(q)){const dy=q.y+h-m.y,l=Math.hypot(dx,dy,dz)||1,wide=(q.boss?5.5:1.6)/l+.07,off=Math.acos(Math.max(-1,Math.min(1,(ax*dx+ay*dy+az*dz)/al/l)))/wide*(q===held?.6:1);if(off>=bs0)continue;
      let ok=true;for(let t=1;t<l-1;t+=1){const x=m.x+dx/l*t,y=m.y+dy/l*t,z=m.z+dz/l*t;if(y<H(x,z)-.2||inPil(x,z)){ok=false;break}}if(ok){best=q;bs0=off}}}
  return best}
function blast(s){const o=G.P[s.o];
  if(s.split)for(let k=0;k<s.split;k++){const a=k*6.283/s.split+.6;G.spawn.push({o:s.o,x:s.x-s.vx*.012,y:s.y+.6,z:s.z-s.vz*.012,vx:Math.sin(a)*7,vy:9,vz:Math.cos(a)*7,v:11,dmg:8,R:3.4,kb:7,g:22,life:3})}
 fx('boom',{x:s.x,y:s.y,z:s.z,R:s.R,i:s.o,big:s.big||s.rock,heal:s.heal});
  if(s.pool&&G.phase==='fight'){if(G.pools.length>=6)G.pools.shift();G.pools.push({x:s.x,z:s.z,R:s.R,t:s.pool,k:0,dps:bs(o).fire.dps,o:s.o})}
  if(!o.boss)for(const u of G.husks){const d=near(u,s.x,s.y,s.z);if(d<=s.R)hurt(u,s.dmg*(1-.6*d/s.R),o)}
  for(const q of G.P){if(!alive(q))continue;const d=gap(q,s.x,s.y,s.z);if(d>s.R)continue;const k=1-.6*d/s.R,foe=foes(o).includes(q);
    if(foe){const h0=q.hp,ok=hurt(q,s.dmg*k,o,{x:s.x,y:s.y,z:s.z,crit:s.crit,head:s.on===q.i&&s.crit&&onHead(q,s.x,s.y,s.z,s.vx,s.vy,s.vz)});if(ok&&s.leech&&!o.boss&&alive(o))mend(o,Math.max(0,h0-q.hp)*s.leech,o)}else if(s.heal&&q!==o&&!q.boss&&G.phase==='fight')mend(q,s.heal*k,o);
    if(alive(q)&&!q.boss&&!(q.inv>0&&q!==o))push(q,s.x,s.y,s.z,s.kb*k*(q===o?1:foe?.85:.6))}}
function pound(p,x,z,R,dmg,kb){const y=H(x,z);fx('pound',{x,y,z,R});
  for(const q of foes(p))if(Math.hypot(q.x-x,q.z-z)<R&&q.y-H(q.x,q.z)<7){const ok=hurt(q,dmg,p);if(ok&&alive(q))push(q,x,y-3,z,kb)}}
function shoot(p,A,o){const y=p.y+(p.boss?11:1.5),r={x:-Math.cos(p.yaw),z:Math.sin(p.yaw)},m=p.boss?4:.45;
  const s={o:p.i,x:p.x+r.x*m,y,z:p.z+r.z*m,life:4,...o};let dx=A.x-s.x,dy=A.y-s.y,dz=A.z-s.z;const l=Math.hypot(dx,dy,dz)||1;
  if(o.g)dy+=.5*o.g*(l/o.v)**2;
  const n=Math.hypot(dx,dy,dz)||1,sp=o.sp||0;s.vx=(dx/n+(Math.random()-.5)*sp)*o.v;s.vy=(dy/n+(Math.random()-.5)*sp+(o.up||0))*o.v;s.vz=(dz/n+(Math.random()-.5)*sp)*o.v;G.shots.push(s);
  fx('shoot',{x:s.x,y:s.y,z:s.z,o:p.i,big:!!(o.big||o.rock)})}
// Movement a remote player's browser also runs, to hide network delay: hop, motion.
function hop(p,I){
  if(I.jump&&!p.air){p.vy=T.jump;p.air=true}
  if(I.dash&&p.cd.dash<=0){const m=Math.hypot(I.mx,I.mz);p.dx=m>.1?I.mx/m:Math.sin(p.yaw);p.dz=m>.1?I.mz/m:Math.cos(p.yaw);p.dashT=.22;p.inv=Math.max(p.inv,.25);p.cd.dash=T.dashCd;fx('dash',{o:p.i,x:p.x,y:p.y,z:p.z})}
}
function act(p,I){
  if(I.esc)escape(p,I);
  if(p.boss){for(const k of['skill','dash','jump','fire'])if(I[k]&&p.cd[k]<=0&&!p.cast&&!p.leap&&!p.beam&&!p.rush){const b=bs(p)[k],c={k,t:0,wind:b.wind,R:b.R};p.cd[k]=b.cd*(p.rage?.75:1)+b.wind;
      if(b.at==='reach'){c.x=p.x+Math.sin(p.yaw)*b.reach;c.z=p.z+Math.cos(p.yaw)*b.reach}
      if(b.at==='self'){c.x=p.x;c.z=p.z}
      if(b.at==='aim'){let d=Math.min(b.max,flat(p,I.aim)),a=yawTo(p,I.aim);c.x=p.x+Math.sin(a)*d;c.z=p.z+Math.cos(a)*d;const l=Math.hypot(c.x,c.z),m=T.R-5;if(l>m){c.x*=m/l;c.z*=m/l}}
      if(b.zone)b.zone(p,c);p.cast=c;fx('wind',{x:p.x,y:p.y,z:p.z});break}return}
  const h=hs(p);hop(p,I);if(p.et>0&&running(p).mute){p.ch=p.chg=null;return}if(h.tick)h.tick(p,I,G.dt);
  if(I.fire&&p.cd.fire<=0){if(h.proj)p.cd.fire=h.cd;h.fire(p,I)}
  if(I.skill&&p.cd.skill<=0){p.cd.skill=h.scd;h.skill(p,I)}}
function walk(p,dx,dz){const r=p.boss?2.5:.5,st=p.boss?6:.65,f=p.boss?0:1;let ok=true;
  if(H(p.x+dx+Math.sign(dx)*r*f,p.z)<=p.y+st)p.x+=dx;else{p.vx*=.2;ok=false}
  if(H(p.x,p.z+dz+Math.sign(dz)*r*f)<=p.y+st)p.z+=dz;else{p.vz*=.2;ok=false}
  const br=p.boss?BOSS.r:.55;for(const c of PIL){const D=Math.hypot(p.x-c.x,p.z-c.z),m=c.r+br;if(D<m){const a=Math.atan2(p.x-c.x,p.z-c.z);p.x=c.x+Math.sin(a)*m;p.z=c.z+Math.cos(a)*m}}
  const l=Math.hypot(p.x,p.z),m=T.R-br;if(l>m){p.x*=m/l;p.z*=m/l}p.block=!ok}
// The beam's end point chases the aim point; pillars and walls stop it.
function beam(p,I,dt){const b=p.beam,B=bs(p).jump;b.t+=dt;if(b.t>=B.len){p.beam=null;return}
  const dx=I.aim.x-b.x,dz=I.aim.z-b.z,l=Math.hypot(dx,dz),m=Math.min(l,B.sweep*dt);if(l>.01){b.x+=dx/l*m;b.z+=dz/l*m}b.y=H(b.x,b.z);
  const ox=p.x+Math.sin(p.yaw)*2.2,oy=p.y+13.4,oz=p.z+Math.cos(p.yaw)*2.2,n=Math.ceil(Math.hypot(b.x-ox,b.y-oy,b.z-oz)/1.5);let e=[b.x,b.y,b.z];
  for(let i=1;i<=n;i++){const k=i/n,x=ox+(b.x-ox)*k,y=oy+(b.y-oy)*k,z=oz+(b.z-oz)*k;if(inPil(x,z)||y<H(x,z)-.3){e=[x,y,z];break}}
  [b.ex,b.ey,b.ez]=e;b.ox=ox;b.oy=oy;b.oz=oz;b.k-=dt;if(b.k<=0){b.k=.1;fx('burn',{x:e[0],y:e[1],z:e[2]});for(const q of foes(p))if(gap(q,...e)<B.R)hurt(q,B.dps*.1,p)}}
function face(p,I,dt){if(p.cast||p.leap||p.rush)return;const w=p.boss&&bs(p).turn;if(!w)p.yaw=I.yaw;else p.yaw+=Math.max(-w*dt,Math.min(w*dt,turnTo(p.yaw,I.yaw)))}
function motion(p,I,dt,auth){const L=Math.max(1,Math.hypot(I.mx,I.mz)),wx=I.mx/L,wz=I.mz/L;
  if(p.boss){
      if(p.leap){const l=p.leap;l.t+=dt;const M=bs(p).dash,k=Math.min(1,l.t/M.air);p.x=l.x0+(l.x-l.x0)*k;p.z=l.z0+(l.z-l.z0)*k;const g=H(p.x,p.z);p.y=l.under?l.y0+(H(l.x,l.z)-l.y0)*k-Math.sin(k*Math.PI)*26:Math.max(g,l.y0+(H(l.x,l.z)-l.y0)*k+Math.sin(k*Math.PI)*13);
        if(k>=1&&auth){p.leap=null;walk(p,0,0);p.y=H(p.x,p.z);M.down(p)}}
      else if(p.rush){const u=p.rush,M=bs(p).dash;u.t+=dt;p.vx=u.dx*M.v;p.vz=u.dz*M.v;walk(p,p.vx*dt,p.vz*dt);const g=H(p.x,p.z);p.y+=(g-p.y)*Math.min(1,14*dt);if(u.t>=M.len||Math.hypot(p.x,p.z)>T.R-BOSS.r-.5){p.rush=null;p.vx*=.2;p.vz*=.2}}
      else{const s=p.cast||p.beam||G.grace>0?0:bs(p).speed*(p.rage?1.25:1);p.vx+=(wx*s-p.vx)*Math.min(1,6*dt);p.vz+=(wz*s-p.vz)*Math.min(1,6*dt);walk(p,p.vx*dt,p.vz*dt);const g=H(p.x,p.z);p.y+=(g-p.y)*Math.min(1,9*dt)}
    return}
      if(p.dashT>0){p.dashT-=dt;p.vx=p.dx*32;p.vz=p.dz*32;if(p.dashT<=0){p.vx*=.4;p.vz*=.4}}
      else{const k=Math.min(1,(p.air?(L||wx||wz?1.6:.3):12)*dt);if(!p.air||wx||wz){const s=T.speed*(p.et>0&&running(p).speed||1);p.vx+=(wx*s-p.vx)*k;p.vz+=(wz*s-p.vz)*k}}
      walk(p,p.vx*dt,p.vz*dt);p.vy-=T.grav*dt;p.y+=p.vy*dt;const g=H(p.x,p.z);
      if(p.y<=g||(!p.air&&p.vy<=0&&p.y-g<.7)){p.y=g;p.vy=0;p.air=false}else p.air=true;
      for(const q of G.P)if(q.boss&&alive(q)&&!q.leap){const D=flat(p,q),m=BOSS.r+.5;if(D<m&&p.y<q.y+BOSS.h){const a=yawTo(q,p);p.x=q.x+Math.sin(a)*m;p.z=q.z+Math.cos(a)*m}}}
function step(dt,inputs){
  G.dt=dt;G.t+=dt;G.grace=Math.max(0,G.grace-dt);G.msgT=Math.max(0,G.msgT-dt);
  for(const o of G.domes)o.t-=dt;G.domes=G.domes.filter(o=>o.t>0);
  for(const p of G.P){
    if(p.out)continue;
    if(p.dead){p.dead=Math.max(0,p.dead-dt);if(!p.dead)spawn(p);continue}
    for(const k in p.cd)p.cd[k]=Math.max(0,p.cd[k]-dt);
    p.inv=Math.max(0,p.inv-dt);p.flash=Math.max(0,p.flash-dt);p.calm+=dt;
    if(!p.boss&&p.calm>4)p.hp=Math.min(p.max,p.hp+9*dt);
    if(!p.boss&&(p.pt-=dt)<=0){p.pt=.25;p.past.push({x:p.x,y:p.y,z:p.z,hp:p.hp});if(p.past.length>12)p.past.shift()}
    if(p.et>0){const E=running(p);if(E.step)E.step(p);if((p.et-=dt)<=0){p.et=0;if(E.end)E.end(p)}}
    const I=inputs&&inputs[p.i]||bot(p,dt);
    if(p.beam){const d=Math.atan2(Math.sin(I.yaw-p.yaw),Math.cos(I.yaw-p.yaw));p.yaw+=Math.max(-2.2*dt,Math.min(2.2*dt,d))}else face(p,I,dt);p.pitch=I.pitch||0;
    if(p.boss&&bs(p).step)bs(p).step(p,I,dt);
    if(G.grace<=0||!p.boss)act(p,I);if(G.phase==='throne'&&p.out)continue;
    motion(p,I,dt,true);
    if(p.boss){
      if(p.cast){const c=p.cast;if((c.t+=dt)>=c.wind){p.cast=null;
        bs(p)[c.k].land(p,c,I)}}
      if(p.rush)for(const q of foes(p))if(p.rush&&!p.rush.hit.includes(q.i)&&flat(p,q)<BOSS.r+2.2&&q.y<p.y+8){p.rush.hit.push(q.i);if(hurt(q,bs(p).dash.dmg,p)&&alive(q))push(q,p.x,p.y-4,p.z,30)}
      if(p.beam)beam(p,I,dt);
      if(G.phase==='fight'&&G.grace<=0){p.score+=dt;p.held+=dt;p.best=Math.max(p.best,p.held);if(p.score>=T.win){p.score=T.win;G.reigns.push(G.t-G.start);G.winner=p.i;return}}
    }}
  husks(dt);pools(dt);
  for(const r of G.rings){const o=G.P[r.o],Q=bs(o).skill;r.r+=Q.v*dt;for(const q of foes(o))if(!r.hit.includes(q.i)&&Math.abs(flat(q,r)-r.r)<1.2&&q.y-H(q.x,q.z)<.8){r.hit.push(q.i);if(hurt(q,Q.dmg,o)&&alive(q))push(q,r.x,q.y-6,r.z,17)}}
  G.rings=G.rings.filter(r=>r.r<(r.m||BOSSES[0].skill.R));
  const live=[];for(const s of G.shots){if(s.gone)continue;const o=G.P[s.o];s.life-=dt;
    if(s.home){let b=null,bd=60;for(const q of foes(o)){const d=flat(s,q);if(d<bd){bd=d;b=q}}
      if(b){const dx=b.x-s.x,dy=b.y+(b.boss?8:1)-s.y,dz=b.z-s.z,l=Math.hypot(dx,dy,dz)||1,k=Math.min(1,s.home*dt*(b.boss?1:.45));s.vx+=(dx/l*s.v-s.vx)*k;s.vy+=(dy/l*s.v-s.vy)*k;s.vz+=(dz/l*s.v-s.vz)*k}}
    if(s.g)s.vy-=s.g*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
    let hit=s.life<=0||s.y<=H(s.x,s.z)||inPil(s.x,s.z)||Math.hypot(s.x,s.z)>T.R;
    if(!hit)for(const q of G.P)if(q!==o&&alive(q)&&(foes(o).includes(q)||s.heal)&&gap(q,s.x,s.y,s.z)<(s.rock?1.6:.35)){hit=true;s.on=q.i;break}
    if(!hit&&!o.boss)hit=G.husks.some(u=>!u.gone&&near(u,s.x,s.y,s.z)<.3);
    if(hit){s.y=Math.max(s.y,H(s.x,s.z)+.05);const ph=G.phase;blast(s);if(ph!==G.phase)return}else live.push(s)}
  G.shots=[...live.filter(s=>!s.gone),...G.spawn];G.spawn=[];
  if(G.phase==='throne'){const on=G.P.filter(p=>alive(p)&&flat(p,C0)<T.throneR);for(const p of G.P)if(!on.includes(p))p.claim=Math.max(0,p.claim-dt*.5);
    // an escape may save you up there, but it does not win you the throne
    if(on.length===1&&on[0].et<=0&&(on[0].claim+=dt)>=T.claim)crown(on[0])}}
// ---- Bots. react = delay before a wind-up is noticed; slip = how sloppy they are right now. ----
function bot(p,dt){const I={mx:0,mz:0,yaw:p.yaw,pitch:0,aim:{x:0,y:5,z:0}},ai=p.ai,F=foes(p);ai.t-=dt;
  if(ai.t<=0){ai.t=.9+Math.random()*1.6;ai.s=Math.random()<.5?-1:1;ai.react=.15+Math.random()*.35;ai.slip=Math.random();ai.high=Math.random()<.3}
  const go=(a,m=1)=>{I.mx+=Math.sin(a)*m;I.mz+=Math.cos(a)*m};
  const look=(q,v)=>{const D=flat(p,q),t=Math.min(1.1,D/v),j=(ai.slip-.5)*(q.boss?3:2.4);I.aim={x:q.x+(q.vx||0)*t+j,y:q.boss?ai.high&&!hs(p).home&&!p.boss?q.y+13.5:q.y+6+ai.slip*4:q.y+.2,z:q.z+(q.vz||0)*t-j};I.yaw=yawTo(p,I.aim)};
  if(p.esc&&p.calm<.4&&p.hp<p.max*(p.boss?.62:.42)&&ai.slip<.8)I.esc=true;
  if(p.boss){if(!F.length)return I;const q=F.reduce((a,b)=>flat(p,a)+a.hp*.15<flat(p,b)+b.hp*.15?a:b),D=flat(p,q);look(q,p.beam?400:40);const a=yawTo(p,q);
    if(inPil(p.x+Math.sin(a)*7,p.z+Math.cos(a)*7,3))go(a+1.5*ai.s,1.6);bs(p).bot(p,q,D,F,I,go,a);return I}
  const h=hs(p),mend=!!h.heal,b=G.P.find(q=>q.boss&&alive(q));let away=false;
  if(G.phase==='throne'){const d=flat(p,C0),r=F.slice().sort((x,y)=>(flat(x,C0)-x.claim*8)-(flat(y,C0)-y.claim*8))[0];
    if(r){look(r,h.v||400);const D=flat(p,r);I.fire=D<Math.min(48,h.far);I.skill=mend?p.hp<p.max*.6:D<34}
    if(d>2.5)go(yawTo(p,C0));I.dash=d>9&&ai.slip<.7}
  else if(b){const D=flat(p,b),a=yawTo(p,b),c=b.cast,L=b.leap;look(b,h.v||400);
    const Z=c&&c.x!=null&&c.t>ai.react?c:L?{...L,R:bs(b).dash.R}:null;
    if(Z&&flat(p,Z)<Z.R+2.5){go(yawTo(Z,p));away=true;I.dash=!!L||c&&c.wind-c.t<.25}
    else if(b.beam&&Math.hypot(p.x-b.beam.x,p.z-b.beam.z)<12){go(a+Math.PI/2*ai.s,1.5);I.dash=ai.slip<.7}
    else if(b.rush&&D<26)go(a+Math.PI/2*ai.s,2);
    else{const want=h.want;if(D>want+4)go(a);else if(D<want-5)go(a+Math.PI);go(a+Math.PI/2*ai.s,bs(b).soak&&Math.abs(turnTo(b.yaw,yawTo(b,p)))<1.2?1.6:.7);
      if(mend){const m=G.P.find(q=>alive(q)&&!q.boss&&q!==p&&q.hp<q.max*.6);if(m){if(flat(p,m)>11)go(yawTo(p,m),1.2);if(!m.air&&flat(p,m)<38){I.aim={x:m.x,y:m.y+.3,z:m.z};I.yaw=yawTo(p,m)}}}}
    const u=G.husks.reduce((m,u)=>!u.gone&&flat(p,u)<(m?flat(p,m):13)?u:m,null);if(u&&ai.slip<.8){I.aim={x:u.x+u.vx*.1,y:u.y+.6,z:u.z+u.vz*.1};I.yaw=yawTo(p,u);if(flat(p,u)<9)go(yawTo(u,p),1.2)}
    for(const o of G.pools)if(flat(p,o)<o.R+1)go(yawTo(o,p),2);
    I.fire=D<h.far||!!u;I.skill=mend?G.P.some(q=>alive(q)&&!q.boss&&flat(p,q)<14&&q.hp<q.max*.55):h.sk==='Dome'?!!c||p.hp<p.max*.5:D<Math.min(50,h.far);
    for(const r of G.rings){const e=flat(p,r)-r.r;if(e>0&&e<6&&ai.slip<.72)I.jump=true}}
  if(I.esc&&b&&!escOf(p).t){I.mx=I.mz=0;go(yawTo(b,p))}
  const m=Math.hypot(I.mx,I.mz);if(m>.1){const a=Math.atan2(I.mx,I.mz),x=p.x+Math.sin(a)*2,z=p.z+Math.cos(a)*2,k=H(x,z)-p.y;
    if(inPil(x,z,1)){I.mx=I.mz=0;go(a+1.3*ai.s)}else if(k>.7&&k<2.6)I.jump=true;else if(k>=2.6){I.mx=I.mz=0;go(a+1.6*ai.s)}
    if(!away&&Math.hypot(x,z)>T.R-2)go(yawTo(p,C0),.8)}
  return I}
