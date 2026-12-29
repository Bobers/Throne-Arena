// ---- Simulation only: no drawing, no DOM. Metres and seconds. Tuning lives in T, BOSS and HERO. ----
const T={R:85,win:90,respawn:7,claim:3,throneR:5,top:4,grace:2.2,speed:11,jump:12,grav:26,dashCd:3.5};
const BOSS={hp:1400,speed:11,r:3.6,h:15,feed:.08,rage:.4,
  fire:{n:'Smash',wind:.45,cd:.7,dmg:95,R:11,reach:9.5},
  skill:{n:'Quake',wind:.7,cd:6,dmg:45,R:55,v:32,waves:3},
  dash:{n:'Leap',wind:.4,cd:6,dmg:110,R:12.5,max:60,air:.85},
  jump:{n:'Beam',wind:.55,cd:6,dps:110,R:2.6,len:1.8,sweep:34}};
const HERO=[
  {n:'Rocket',c:'#d4214f',hp:105,duel:1,  cd:.95,v:58,dmg:42,R:5,  kb:19,sk:'Nuke',   scd:9, d:'Straight, hard-hitting rockets. Nuke is one huge blast.'},
  {n:'Swarm', c:'#1f6fe0',hp:90, duel:1,  cd:.9, v:46,dmg:13,R:3,  kb:8, sk:'Barrage',scd:9, d:'Three small homing missiles per shot. Barrage fires ten.'},
  {heal:24,n:'Mender',c:'#1a8f55',hp:100,duel:1.25,  cd:.9, v:50,dmg:27,R:5,  kb:15,sk:'Pulse',  scd:10,d:'Rockets hurt enemies and heal allies in the same blast.'},
  {n:'Mortar',c:'#c96a00',hp:140,duel:.76,  cd:1.3,v:44,dmg:54,R:6.5,kb:19,g:14,sk:'Dome',scd:12,d:'Slow lobbed shells, wide blast. Dome shields allies inside.'}];
// Upgrades. Each one changes how a character plays and costs something; none is simply better. `s` overrides stats.
const HMOD=[
  [{n:'Twin tubes',d:'Two rockets per shot. Each does less damage and reloading is slower.',s:{cnt:2,sp:.05,dmg:25,cd:1.1}},
   {n:'Kicker',d:'Shoves and rocket jumps are much stronger. Less damage.',s:{kb:28,dmg:39.5}}],
  [{n:'Hunters',d:'Missiles turn far harder toward the target. Less damage each.',s:{home:7,dmg:11.5}},
   {n:'Hornets',d:'Five missiles in a wide spread, with weak homing. Made for close range.',s:{cnt:5,home:1.4,sp:.24,dmg:10.5}}],
  [{n:'Leech',d:'Damage you deal heals you. You heal allies for half as much.',s:{leech:.3,heal:12}},
   {n:'Strong dose',d:'Heals allies for much more. Less damage.',s:{heal:40,dmg:22}}],
  [{n:'Cluster',d:'Shells burst into four small bombs. The first blast is weaker.',s:{split:4,dmg:38}},
   {n:'Flat shot',d:'Fast, straight shells with a small blast.',s:{v:66,g:5,R:4.8,dmg:57}}]];
const BMOD=[
  {n:'Aftershock',d:'Quake sends five rings instead of three. Each ring hurts less.',s:{skill:{waves:5,dmg:42}}},
  {n:'Pouncer',d:'Leap recharges almost twice as fast. It hits a smaller area for less.',s:{dash:{cd:3.4,R:10.5,dmg:85}}},
  {n:'Wide beam',d:'Beam is much thicker, but follows your aim more slowly.',s:{jump:{R:4.6,sweep:24}}},
  {n:'Glutton',d:'Kills heal half as much again. You start each reign at 80% health.',s:{feed:.12,start:.8}}];
const merge=(b,m)=>{const o={...b};for(const k in m)o[k]=m[k]&&typeof m[k]==='object'?{...b[k],...m[k]}:m[k];return o};
const HST=HMOD.map((l,i)=>[null,...l].map(m=>m?merge(HERO[i],m.s):HERO[i])),BST=[null,...BMOD].map(m=>m?merge(BOSS,m.s):BOSS);
// stats of a player with their upgrades; p.m is [hero upgrade, boss upgrade], -1 for none
const hs=p=>HST[p.i][p.m[0]+1]||HERO[p.i],bs=p=>BST[p.m[1]+1]||BOSS;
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
let quiet=false;const fx=(k,o)=>{if(!quiet)G.fx.push({k,...o})};
// distance from a point to a body's surface
function gap(q,x,y,z){const r=q.boss?BOSS.r:.55,h=q.boss?BOSS.h:1.9,cy=Math.min(q.y+h-r,Math.max(q.y+r,y));return Math.max(0,Math.hypot(x-q.x,y-cy,z-q.z)-r)}
function newGame(boss,me,mods){G={t:0,phase:'fight',grace:0,shots:[],rings:[],domes:[],fx:[],reigns:[],start:0,fallT:0,winner:null,msg:'',msgT:0,spawn:[],
    P:HERO.map((h,i)=>({i,m:(mods&&mods[i])||[-1,-1],human:i===me,score:0,claim:0,crowns:0,dealt:0,boss:false,out:true,x:0,y:0,z:0}))};
  crown(G.P[boss]);return G}
function spawn(p){const a=Math.random()*6.283;p.x=Math.sin(a)*78;p.z=Math.cos(a)*78;p.y=H(p.x,p.z);p.vx=p.vy=p.vz=0;p.yaw=a+Math.PI;p.pitch=0;p.dead=0;p.out=false;p.hp=p.max;p.inv=1}
function crown(b){G.phase='fight';G.grace=T.grace;G.start=G.t;G.shots=[];G.spawn=[];G.rings=[];G.domes=[];b.crowns++;
  for(const p of G.P){const was=p.boss||p.out||p.dead;p.boss=p===b;p.max=p.hp=p.boss?BOSS.hp:HERO[p.i].hp;
    Object.assign(p,{claim:0,cast:null,leap:null,beam:null,rage:false,dashT:0,inv:0,flash:0,calm:9,cd:{fire:0,skill:p.boss?3:0,dash:0,jump:0},ai:{t:0,s:p.i%2?1:-1,react:.3,slip:.5}});
    if(p.boss){p.hp=p.max*(bs(p).start||1);p.x=p.z=0;p.y=T.top;p.vx=p.vy=p.vz=0;p.yaw=p.yaw||0;p.pitch=0;p.out=false;p.dead=0}
    else if(was)spawn(p);
    else if(flat(p,C0)<26){const a=yawTo(C0,p);p.vx=Math.sin(a)*26;p.vz=Math.cos(a)*26;p.vy=15}}
  fx('crown',{x:0,y:T.top,z:0,i:b.i});G.msg=HERO[b.i].n+' becomes the boss';G.msgT=2.6}
function fall(b){G.phase='throne';G.fallT=G.t;G.reigns.push(G.t-G.start);b.out=true;b.cast=b.leap=b.beam=null;b.hp=0;G.shots=[];G.spawn=[];G.rings=[];G.domes=[];
  for(const q of G.P)if(q!==b){if(q.dead)spawn(q);q.hp=q.max;q.cd.skill=0}
  fx('fall',{x:b.x,y:b.y,z:b.z,yaw:b.yaw,i:b.i});G.msg='The throne is empty';G.msgT=3}
// Heals q on behalf of o and reports what was really restored.
function mend(q,v,o){const h=q.hp;q.hp=Math.min(q.max,q.hp+v);if(q.hp-h>=1)fx('heal',{o:o.i,q:q.i,d:q.hp-h})}
function hurt(t,d,from){if(!alive(t)||t.inv>0||G.grace>0)return false;
  if(!t.boss&&G.domes.some(o=>Math.hypot(t.x-o.x,t.y-o.y,t.z-o.z)<o.R&&(G.phase==='fight'||o.o===t.i)))d*=.3;
  if(!t.boss&&!from.boss)d*=.8*HERO[from.i].duel*(1+(G.t-G.fallT)/18);
  t.hp-=d;t.flash=.1;t.calm=0;t.claim=Math.max(0,t.claim-.3);from.dealt+=d;fx('hit',{o:from.i,q:t.i,d,...G.at});
  if(t.boss&&!t.rage&&t.hp<t.max*BOSS.rage){roar(t);return true}
  if(t.hp<=0){t.hp=0;if(t.boss)fall(t);else{t.dead=T.respawn;t.claim=0;if(from.boss){mend(from,from.max*bs(from).feed,from);fx('feed',{x:t.x,y:t.y,z:t.z,i:t.i})}fx('die',{x:t.x,y:t.y,z:t.z,i:t.i})}}return true}
// Second wind: once per reign the boss cannot be killed past the rage line; it clears the air and speeds up.
function roar(b){b.rage=true;b.hp=Math.max(b.hp,b.max*(BOSS.rage-.05));b.inv=1.3;b.cast=b.beam=null;for(const k in b.cd)b.cd[k]=0;for(const s of G.shots)s.gone=1;
  for(const q of foes(b))if(flat(b,q)<45)push(q,b.x,b.y-2,b.z,24);fx('roar',{x:b.x,y:b.y,z:b.z});G.msg='The boss is enraged';G.msgT=2}
// Smash bats rockets back at whoever fired them.
function swat(p,c){let n=0;for(const s of G.shots){const o=G.P[s.o];if(s.gone||o.boss||Math.hypot(s.x-c.x,s.z-c.z)>c.R+5||s.y>p.y+18)continue;
    const dx=o.x-s.x,dy=o.y+.3-s.y,dz=o.z-s.z,l=Math.hypot(dx,dy,dz)||1,v=62;Object.assign(s,{o:p.i,v,vx:dx/l*v,vy:dy/l*v,vz:dz/l*v,g:0,home:0,heal:0,life:3,back:1});n++}
  if(n)fx('swat',{x:c.x,y:p.y+6,z:c.z})}
function push(q,x,y,z,v){const dx=q.x-x,dy=q.y+1-y,dz=q.z-z,l=Math.hypot(dx,dy,dz)||1;q.vx+=dx/l*v;q.vz+=dz/l*v;q.vy=Math.max(q.vy,0)+Math.max(dy/l*v,v*.3);q.air=true}
function blast(s){const o=G.P[s.o];
  if(s.split)for(let k=0;k<s.split;k++){const a=k*6.283/s.split+.6;G.spawn.push({o:s.o,x:s.x-s.vx*.012,y:s.y+.6,z:s.z-s.vz*.012,vx:Math.sin(a)*7,vy:9,vz:Math.cos(a)*7,v:11,dmg:8,R:3.4,kb:7,g:22,life:3})}
  fx('boom',{x:s.x,y:s.y,z:s.z,R:s.R,i:s.o,big:s.big||s.rock,heal:s.heal});
  for(const q of G.P){if(!alive(q))continue;const d=gap(q,s.x,s.y,s.z);if(d>s.R)continue;const k=1-.6*d/s.R,foe=foes(o).includes(q);
    if(foe){const h0=q.hp;G.at={x:s.x,y:s.y,z:s.z};const ok=hurt(q,s.dmg*k,o);G.at=null;if(ok&&s.leech&&!o.boss&&!o.dead)mend(o,Math.max(0,h0-q.hp)*s.leech,o)}else if(s.heal&&q!==o&&!q.boss&&G.phase==='fight')mend(q,s.heal*k,o);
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
  if(p.boss){for(const k of['skill','dash','jump','fire'])if(I[k]&&p.cd[k]<=0&&!p.cast&&!p.leap&&!p.beam){const b=bs(p)[k],c={k,t:0,wind:b.wind,R:b.R};p.cd[k]=b.cd*(p.rage?.75:1)+b.wind;
      if(k==='fire'){c.x=p.x+Math.sin(p.yaw)*b.reach;c.z=p.z+Math.cos(p.yaw)*b.reach}
      if(k==='dash'){let d=Math.min(b.max,flat(p,I.aim)),a=yawTo(p,I.aim);c.x=p.x+Math.sin(a)*d;c.z=p.z+Math.cos(a)*d;const l=Math.hypot(c.x,c.z),m=T.R-5;if(l>m){c.x*=m/l;c.z*=m/l}}
      p.cast=c;fx('wind',{x:p.x,y:p.y,z:p.z});break}return}
  const h=hs(p),base={v:h.v,dmg:h.dmg,R:h.R,kb:h.kb,g:h.g,leech:h.leech};
  hop(p,I);
  if(I.fire&&p.cd.fire<=0){p.cd.fire=h.cd;
    if(p.i===1)for(let k=0;k<(h.cnt||3);k++)shoot(p,I.aim,{...base,home:h.home||3,sp:h.sp||.16});
    else for(let k=0;k<(h.cnt||1);k++)shoot(p,I.aim,{...base,heal:h.heal||0,sp:h.sp||0,split:h.split})}
  if(I.skill&&p.cd.skill<=0){p.cd.skill=h.scd;
    if(p.i===0)shoot(p,I.aim,{v:42,dmg:120,R:10,kb:30,big:1});
    if(p.i===1)for(let k=0;k<10;k++)shoot(p,I.aim,{...base,home:4,sp:.7,up:.35});
    if(p.i===2){fx('pulse',{x:p.x,y:p.y,z:p.z,R:15});for(const q of G.P)if(alive(q)&&!q.boss&&flat(p,q)<15&&(q===p||G.phase==='fight'))mend(q,55,p)}
    if(p.i===3)G.domes.push({x:p.x,y:p.y,z:p.z,R:6.5,t:4,o:p.i})}}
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
function motion(p,I,dt,auth){const L=Math.max(1,Math.hypot(I.mx,I.mz)),wx=I.mx/L,wz=I.mz/L;
  if(p.boss){
      if(p.leap){const l=p.leap;l.t+=dt;const k=Math.min(1,l.t/bs(p).dash.air);p.x=l.x0+(l.x-l.x0)*k;p.z=l.z0+(l.z-l.z0)*k;const g=H(p.x,p.z);p.y=Math.max(g,l.y0+(H(l.x,l.z)-l.y0)*k+Math.sin(k*Math.PI)*13);
        if(k>=1&&auth){p.leap=null;walk(p,0,0);p.y=H(p.x,p.z);pound(p,p.x,p.z,bs(p).dash.R,bs(p).dash.dmg,26);if(G.phase==='fight')G.rings.push({x:p.x,z:p.z,r:11,m:34,hit:[],o:p.i})}}
      else{const s=p.cast||p.beam||G.grace>0?0:BOSS.speed*(p.rage?1.25:1);p.vx+=(wx*s-p.vx)*Math.min(1,6*dt);p.vz+=(wz*s-p.vz)*Math.min(1,6*dt);walk(p,p.vx*dt,p.vz*dt);const g=H(p.x,p.z);p.y+=(g-p.y)*Math.min(1,9*dt)}
    return}
      if(p.dashT>0){p.dashT-=dt;p.vx=p.dx*32;p.vz=p.dz*32;if(p.dashT<=0){p.vx*=.4;p.vz*=.4}}
      else{const k=Math.min(1,(p.air?(L||wx||wz?1.6:.3):12)*dt);if(!p.air||wx||wz){p.vx+=(wx*T.speed-p.vx)*k;p.vz+=(wz*T.speed-p.vz)*k}}
      walk(p,p.vx*dt,p.vz*dt);p.vy-=T.grav*dt;p.y+=p.vy*dt;const g=H(p.x,p.z);
      if(p.y<=g||(!p.air&&p.vy<=0&&p.y-g<.7)){p.y=g;p.vy=0;p.air=false}else p.air=true;
      for(const q of G.P)if(q.boss&&alive(q)&&!q.leap){const D=flat(p,q),m=BOSS.r+.5;if(D<m&&p.y<q.y+BOSS.h){const a=yawTo(q,p);p.x=q.x+Math.sin(a)*m;p.z=q.z+Math.cos(a)*m}}}
function step(dt,inputs){
  G.t+=dt;G.grace=Math.max(0,G.grace-dt);G.msgT=Math.max(0,G.msgT-dt);
  for(const o of G.domes)o.t-=dt;G.domes=G.domes.filter(o=>o.t>0);
  for(const p of G.P){
    if(p.out)continue;
    if(p.dead){p.dead=Math.max(0,p.dead-dt);if(!p.dead)spawn(p);continue}
    for(const k in p.cd)p.cd[k]=Math.max(0,p.cd[k]-dt);
    p.inv=Math.max(0,p.inv-dt);p.flash=Math.max(0,p.flash-dt);p.calm+=dt;
    if(!p.boss&&p.calm>4)p.hp=Math.min(p.max,p.hp+9*dt);
    const I=inputs&&inputs[p.i]||bot(p,dt);
    if(p.beam){const d=Math.atan2(Math.sin(I.yaw-p.yaw),Math.cos(I.yaw-p.yaw));p.yaw+=Math.max(-2.2*dt,Math.min(2.2*dt,d))}else if(!p.cast&&!p.leap)p.yaw=I.yaw;p.pitch=I.pitch||0;
    if(G.grace<=0||!p.boss)act(p,I);
    motion(p,I,dt,true);
    if(p.boss){
      if(p.cast){const c=p.cast;if((c.t+=dt)>=c.wind){p.cast=null;
        if(c.k==='fire'){swat(p,c);pound(p,c.x,c.z,c.R,bs(p).fire.dmg,24)}
        if(c.k==='skill'){for(let n=0;n<bs(p).skill.waves;n++)G.rings.push({x:p.x,z:p.z,r:2-n*17,hit:[],o:p.i});fx('pound',{x:p.x,y:p.y,z:p.z,R:8})}
        if(c.k==='dash')p.leap={x:c.x,z:c.z,x0:p.x,z0:p.z,y0:p.y,t:0};
        if(c.k==='jump')p.beam={t:0,k:0,x:p.x+Math.sin(p.yaw)*14,y:p.y,z:p.z+Math.cos(p.yaw)*14}}}
      if(p.beam)beam(p,I,dt);
      if(G.phase==='fight'&&G.grace<=0){p.score+=dt;if(p.score>=T.win){p.score=T.win;G.reigns.push(G.t-G.start);G.winner=p.i;return}}
    }}
  for(const r of G.rings){const o=G.P[r.o];r.r+=BOSS.skill.v*dt;for(const q of foes(o))if(!r.hit.includes(q.i)&&Math.abs(flat(q,r)-r.r)<1.2&&q.y-H(q.x,q.z)<.8){r.hit.push(q.i);if(hurt(q,bs(o).skill.dmg,o)&&alive(q))push(q,r.x,q.y-6,r.z,17)}}
  G.rings=G.rings.filter(r=>r.r<(r.m||BOSS.skill.R));
  const live=[];for(const s of G.shots){if(s.gone)continue;const o=G.P[s.o];s.life-=dt;
    if(s.home){let b=null,bd=60;for(const q of foes(o)){const d=flat(s,q);if(d<bd){bd=d;b=q}}
      if(b){const dx=b.x-s.x,dy=b.y+(b.boss?8:1)-s.y,dz=b.z-s.z,l=Math.hypot(dx,dy,dz)||1,k=Math.min(1,s.home*dt*(b.boss?1:.45));s.vx+=(dx/l*s.v-s.vx)*k;s.vy+=(dy/l*s.v-s.vy)*k;s.vz+=(dz/l*s.v-s.vz)*k}}
    if(s.g)s.vy-=s.g*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
    let hit=s.life<=0||s.y<=H(s.x,s.z)||inPil(s.x,s.z)||Math.hypot(s.x,s.z)>T.R;
    if(!hit)for(const q of G.P)if(q!==o&&alive(q)&&(foes(o).includes(q)||s.heal)&&gap(q,s.x,s.y,s.z)<(s.rock?1.6:.35)){hit=true;break}
    if(hit){s.y=Math.max(s.y,H(s.x,s.z)+.05);const ph=G.phase;blast(s);if(ph!==G.phase)return}else live.push(s)}
  G.shots=live.filter(s=>!s.gone);if(G.spawn.length){G.shots.push(...G.spawn);G.spawn=[]}
  if(G.phase==='throne'){const on=G.P.filter(p=>alive(p)&&flat(p,C0)<T.throneR);for(const p of G.P)if(!on.includes(p))p.claim=Math.max(0,p.claim-dt*.5);
    if(on.length===1&&(on[0].claim+=dt)>=T.claim)crown(on[0])}}
// ---- Bots. react = delay before a wind-up is noticed; slip = how sloppy they are right now. ----
function bot(p,dt){const I={mx:0,mz:0,yaw:p.yaw,pitch:0,aim:{x:0,y:5,z:0}},ai=p.ai,F=foes(p);ai.t-=dt;
  if(ai.t<=0){ai.t=.9+Math.random()*1.6;ai.s=Math.random()<.5?-1:1;ai.react=.15+Math.random()*.35;ai.slip=Math.random()}
  const go=(a,m=1)=>{I.mx+=Math.sin(a)*m;I.mz+=Math.cos(a)*m};
  const look=(q,v)=>{const D=flat(p,q),t=Math.min(1.1,D/v),j=(ai.slip-.5)*(q.boss?3:2.4);I.aim={x:q.x+(q.vx||0)*t+j,y:q.boss?q.y+6+ai.slip*4:q.y+.2,z:q.z+(q.vz||0)*t-j};I.yaw=yawTo(p,I.aim)};
  if(p.boss){if(!F.length)return I;const q=F.reduce((a,b)=>flat(p,a)+a.hp*.15<flat(p,b)+b.hp*.15?a:b),D=flat(p,q);look(q,p.beam?400:40);const a=yawTo(p,q);
    if(D>9)go(a);if(inPil(p.x+Math.sin(a)*7,p.z+Math.cos(a)*7,3))go(a+1.5*ai.s,1.6);
    if(F.filter(o=>flat(p,o)<28).length>=2||D<14&&ai.slip<.4)I.skill=true;
    if(D<16)I.fire=true;else if(D<56&&ai.slip<.5)I.dash=true;if(D>16&&ai.slip>.3)I.jump=true;if(G.shots.some(s=>!G.P[s.o].boss&&ai.slip<.45&&Math.hypot(s.x-p.x-Math.sin(p.yaw)*9,s.z-p.z-Math.cos(p.yaw)*9)<22))I.fire=true;return I}
  const h=hs(p),b=G.P.find(q=>q.boss&&alive(q));let away=false;
  if(G.phase==='throne'){const d=flat(p,C0),r=F.slice().sort((x,y)=>(flat(x,C0)-x.claim*8)-(flat(y,C0)-y.claim*8))[0];
    if(r){look(r,h.v);const D=flat(p,r);I.fire=D<48;I.skill=p.i===2?p.hp<p.max*.6:D<34}
    if(d>2.5)go(yawTo(p,C0));I.dash=d>9&&ai.slip<.7}
  else if(b){const D=flat(p,b),a=yawTo(p,b),c=b.cast,L=b.leap;look(b,h.v);
    const Z=c&&c.x!=null&&c.t>ai.react?c:L?{...L,R:bs(b).dash.R}:null;
    if(Z&&flat(p,Z)<Z.R+2.5){go(yawTo(Z,p));away=true;I.dash=!!L||c&&c.wind-c.t<.25}
    else if(b.beam&&Math.hypot(p.x-b.beam.x,p.z-b.beam.z)<12){go(a+Math.PI/2*ai.s,1.5);I.dash=ai.slip<.7}
    else{const want=p.i===3?26:p.i===2?30:34;if(D>want+4)go(a);else if(D<want-5)go(a+Math.PI);go(a+Math.PI/2*ai.s,.7);
      if(p.i===2){const m=G.P.find(q=>alive(q)&&!q.boss&&q!==p&&q.hp<q.max*.6);if(m){if(flat(p,m)>11)go(yawTo(p,m),1.2);if(!m.air&&flat(p,m)<38){I.aim={x:m.x,y:m.y+.3,z:m.z};I.yaw=yawTo(p,m)}}}}
    I.fire=D<62;I.skill=p.i===2?G.P.some(q=>alive(q)&&!q.boss&&flat(p,q)<14&&q.hp<q.max*.55):p.i===3?!!c||p.hp<p.max*.5:D<50;
    for(const r of G.rings){const e=flat(p,r)-r.r;if(e>0&&e<6&&ai.slip<.72)I.jump=true}}
  const m=Math.hypot(I.mx,I.mz);if(m>.1){const a=Math.atan2(I.mx,I.mz),x=p.x+Math.sin(a)*2,z=p.z+Math.cos(a)*2,k=H(x,z)-p.y;
    if(inPil(x,z,1)){I.mx=I.mz=0;go(a+1.3*ai.s)}else if(k>.7&&k<2.6)I.jump=true;else if(k>=2.6){I.mx=I.mz=0;go(a+1.6*ai.s)}
    if(!away&&Math.hypot(x,z)>T.R-2)go(yawTo(p,C0),.8)}
  return I}
