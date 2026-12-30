// ---- Heroes: numbers and what each weapon does. Uses the engine (shoot, ray, hurt, push, fx). ----
// hp        health
// duel      damage factor against other heroes at the throne
// want/far  distance a bot keeps, and how far it opens fire
// cd, scd   seconds between shots, and between skills
// head      damage factor for an exact hit on the head; none = no headshots (homing missiles aim for you)
// fire(p, I), skill(p, I)   called when the button is down and the cooldown is over; they set nothing else
// tick(p, I, dt)            optional, called every step while the hero is alive
// use(p)                    optional, 0..1 shown on the fire button instead of the cooldown
const rocket=(h,o)=>({crit:h.head,leech:h.leech,split:h.split,v:h.v,dmg:h.dmg,R:h.R,kb:h.kb,g:h.g,...o});
// the beam locks on by itself, so only a crosshair kept on the head makes it a headshot
function beamHead(p,A,t){return !t.husk&&lineNear(muzzle(p),A,{x:t.x,y:headOf(t).y,z:t.z})<headOf(t).r?1:0}
const lineNear=(m,A,h)=>{const d=[A.x-m.x,A.y-m.y,A.z-m.z],l=Math.hypot(...d)||1,o=[h.x-m.x,h.y-m.y,h.z-m.z],t=(o[0]*d[0]+o[1]*d[1]+o[2]*d[2])/l;return Math.hypot(...o.map((v,i)=>v-d[i]/l*t))};
const HERO=[
  {n:'Rocket',c:'#d4214f',d:'Straight, hard-hitting rockets. Nuke is one huge blast.',
    hp:105,duel:.97,head:1.4,want:34,far:62,cd:.95,v:58,dmg:44,R:5,kb:19,sk:'Nuke',scd:9,size:1.35,proj:1,
    fire(p,I){for(let k=0;k<(this.cnt||1);k++)shoot(p,I.aim,rocket(this,{sp:this.sp}))},
    skill(p,I){shoot(p,I.aim,{v:42,dmg:120,R:10,kb:30,big:1})}},
  {n:'Swarm',c:'#1f6fe0',d:'Three small homing missiles per shot. Barrage fires ten.',
    hp:90,duel:1.05,want:34,far:62,cd:.9,cnt:3,home:3,sp:.16,v:46,dmg:14.5,R:3,kb:8,sk:'Barrage',scd:9,size:.8,proj:1,
    fire(p,I){for(let k=0;k<this.cnt;k++)shoot(p,I.aim,rocket(this,{home:this.home,sp:this.sp}))},
    skill(p,I){for(let k=0;k<10;k++)shoot(p,I.aim,rocket(this,{home:4,sp:.7,up:.35}))}},
  {n:'Mender',c:'#1a8f55',d:'Rockets hurt enemies and heal allies in the same blast.',
    hp:100,duel:1.01,head:1.4,want:30,far:62,cd:.9,v:50,dmg:30,R:5,kb:15,heal:24,sk:'Pulse',scd:10,size:1.35,proj:1,
    fire(p,I){shoot(p,I.aim,rocket(this,{heal:this.heal}))},
    skill(p){fx('pulse',{x:p.x,y:p.y,z:p.z,R:15});for(const q of G.P)if(alive(q)&&!q.boss&&flat(p,q)<15&&(q===p||G.phase==='fight'))mend(q,55,p)}},
  {n:'Mortar',c:'#c96a00',d:'Slow lobbed shells, wide blast. Dome shields allies inside.',
    hp:140,duel:.73,head:1.4,want:26,far:62,cd:1.3,v:44,dmg:54,R:6.5,kb:19,g:14,sk:'Dome',scd:12,size:1.7,proj:1,
    fire(p,I){shoot(p,I.aim,rocket(this))},
    skill(p){G.domes.push({x:p.x,y:p.y,z:p.z,R:6.5,t:4,o:p.i})}},
  // Machine gun: weak at first, strong while the trigger stays down.
  {n:'Gunner',c:'#8a8f1c',d:'Machine gun. Spins up while you hold fire. Overdrive: full speed, no spread.',
    hp:110,duel:.8,head:1.5,want:28,far:52,cd:.2,fast:.085,spin:1.6,dmg:5.4,range:75,sk:'Overdrive',scd:11,od:3,
    fire(p,I){const f=p.od>0?1:p.heat;p.cd.fire=(this.cd+(this.fast-this.cd)*f)*(p.od>0?.8:1);
      const r=ray(p,I.aim,{range:this.range,sp:p.od>0?0:.012+.02*f});fx('trace',{x:r.x,y:r.y,z:r.z,o:p.i});
      for(const h of r.hits)hurt(h.q,this.dmg*(h.far>40?.7:1),p,{...h,crit:this.head})},
    skill(p){p.od=this.od;p.heat=1},
    tick(p,I,dt){p.od=Math.max(0,p.od-dt);p.heat=Math.max(0,Math.min(1,p.heat+(I.fire?dt/this.spin:-dt/.8)))},
    use:p=>p.heat},
  // Railgun: a short charge that everyone sees, then one exact shot through everything.
  {n:'Railgun',c:'#0f8f9e',d:'Short charge, then one exact shot through everything. Overcharge doubles it.',
    hp:90,duel:.7,head:1.6,want:44,far:85,cd:1.45,wind:.5,dmg:76,range:150,sk:'Overcharge',scd:10,pierce:1,
    fire(p){if(!p.chg)p.chg={t:0,len:this.wind,dmg:this.dmg,kick:10}},
    skill(p){p.chg={t:0,len:1,dmg:this.dmg*2.1,kick:24,big:1}},
    tick(p,I,dt){const c=p.chg;if(!c||(c.t+=dt)<c.len)return;p.chg=null;p.cd.fire=this.cd;
      const r=ray(p,I.aim,{range:this.range,pierce:1});fx('rail',{x:r.x,y:r.y,z:r.z,o:p.i,big:c.big});
      p.vx-=r.dx*c.kick;p.vz-=r.dz*c.kick;p.vy=Math.max(p.vy,0)-Math.min(0,r.dy)*c.kick*1.2;if(r.dy<-.2)p.air=true;
      for(const h of r.hits)hurt(h.q,c.dmg,p,{...h,pierce:this.pierce,crit:this.head})},
    use:p=>p.chg?p.chg.t/p.chg.len:0},
  // Channel gun: stays on one target; every tick hurts more than the last.
  {n:'Channeler',c:'#a03fd0',d:'Beam that locks on. Every tick hurts more. Surge: full power at once.',
    hp:115,duel:.93,head:1.35,want:30,far:56,cd:.15,sk:'Surge',scd:12,range:60,full:40,edge:.5,low:14,high:58,climb:3.5,hold:.6,surge:3,
    // full damage up to `full` metres, falling to `edge` of it at `range`
    fire(p){const t=p.tg;if(!t||!p.ch||p.ch.free)return;p.cd.fire=this.cd;const far=Math.max(0,Math.min(1,(flat(p,t)-this.full)/(this.range-this.full))),d=(this.low+(this.high-this.low)*p.ramp)*this.cd*(1-(1-this.edge)*far);fx('tick',{x:p.ch.x,y:p.ch.y,z:p.ch.z,o:p.i,d:p.ramp*100});const h0=t.hp,ok=hurt(t,d,p,{x:p.x,z:p.z,...(p.ch.head?{y:p.ch.y,head:1,crit:this.head}:null)});if(ok&&this.leech&&!t.husk&&alive(p))mend(p,Math.max(0,h0-t.hp)*this.leech,p)},
    skill(p){p.ramp=1;p.sg=this.surge},
    tick(p,I,dt){p.sg=Math.max(0,p.sg-dt);const t=I.fire?lockOn(p,I.aim,this.range,p.tg):null;
      if(t){if(t!==p.tg){if(p.sg<=0)p.ramp=0;p.tg=t}p.lost=0;p.ramp=Math.min(1,p.ramp+dt/this.climb);const head=beamHead(p,I.aim,t);p.ch={x:t.x,y:head?headOf(t).y:t.y+(t.boss?7:t.husk?.7:1.1),z:t.z,head}}
      else{// the beam always shows while the button is down, also when it reaches nobody
        const r=I.fire?ray(p,I.aim,{range:this.range}):null;p.ch=r&&{x:r.x,y:r.y,z:r.z,free:1};p.lost+=dt;if(p.lost>this.hold){p.tg=null;if(p.sg<=0)p.ramp=0}}},
    use:p=>p.ramp}];
