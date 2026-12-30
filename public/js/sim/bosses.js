// ---- Bosses: numbers and what each move does. Uses the engine. Body size and the rage rule (BOSS) are the same for all. ----
// Every boss has four moves: fire, skill, dash, jump. A move winds up for `wind` seconds, then land(p, c, I) runs.
// at     where the danger zone lies: 'reach' = in front, 'aim' = where the player points, 'self' = around the boss, none = no zone
// zone   optional, changes the zone while it is being placed
// feed   part of full health a kill gives back
// step(p, I, dt)   optional, every step      soak(p, d, hit, head)  optional, returns the damage that gets through
// bot(p, q, D, F, I, go, a)   q = target, D = distance, F = all enemies, go(angle, weight) moves, a = angle to q
const BOSSES=[
  // Core: timing. Every blow can be read and dodged, and the smash bats rockets back.
  {n:'Colossus',d:'Timing. Smash bats rockets back, Quake sends rings to jump, Leap and Beam reach far.',hp:1800,speed:11,feed:.08,
    fire:{n:'Smash',wind:.45,cd:.7,dmg:95,R:11,reach:9.5,at:'reach',land(p,c){swat(p,c);pound(p,c.x,c.z,c.R,this.dmg,24)}},
    skill:{n:'Quake',wind:.7,cd:6,dmg:45,R:55,v:32,waves:3,land(p){for(let n=0;n<this.waves;n++)G.rings.push({x:p.x,z:p.z,r:2-n*17,hit:[],o:p.i});fx('pound',{x:p.x,y:p.y,z:p.z,R:8})}},
    dash:{n:'Leap',wind:.4,cd:6,dmg:110,R:12.5,max:60,air:.85,at:'aim',land(p,c){p.leap={x:c.x,z:c.z,x0:p.x,z0:p.z,y0:p.y,t:0}},
      down(p){pound(p,p.x,p.z,this.R,this.dmg,26);if(G.phase==='fight')G.rings.push({x:p.x,z:p.z,r:11,m:34,hit:[],o:p.i})}},
    jump:{n:'Beam',wind:.55,cd:6,dps:110,R:2.6,len:1.8,sweep:34,land(p){p.beam={t:0,k:0,x:p.x+Math.sin(p.yaw)*14,y:p.y,z:p.z+Math.cos(p.yaw)*14}}},
    bot(p,q,D,F,I,go,a){const ai=p.ai;if(D>9)go(a);
      if(F.filter(o=>flat(p,o)<28).length>=2||D<14&&ai.slip<.4)I.skill=true;
      if(D<16)I.fire=true;else if(D<56&&ai.slip<.5)I.dash=true;if(D>16&&ai.slip>.3)I.jump=true;
      if(G.shots.some(s=>!G.P[s.o].boss&&ai.slip<.45&&Math.hypot(s.x-p.x-Math.sin(p.yaw)*9,s.z-p.z-Math.cos(p.yaw)*9)<22))I.fire=true}},
  // Core: facing. The shield soaks what hits the front and stores it; Release gives it back. It turns slowly, so go around.
  {n:'Warden',d:'Facing. The front shield soaks damage and stores it. Release throws it back. Slow to turn, open from behind, and the head shows above the shield.',hp:1300,speed:10,feed:.05,turn:1.9,
    arc:1.05,through:.43,full:420,
    soak(p,d,hit,head){if(!hit||hit.x==null||p.et<=0&&(head||Math.abs(turnTo(p.yaw,Math.atan2(hit.x-p.x,hit.z-p.z)))>this.arc))return d;
      const pass=d*(hit.pierce?.7:this.through);p.charge=Math.min(1,p.charge+(d-pass)/this.full);fx('soak',{x:hit.x,y:hit.y??p.y+7,z:hit.z,i:p.i});return pass},
    fire:{n:'Hurl',wind:.35,cd:.75,dmg:62,R:6.5,land(p,c,I){shoot(p,I.aim,{v:64,dmg:this.dmg,R:this.R,kb:20,rock:1})}},
    skill:{n:'Release',wind:.8,cd:5,dmg:40,more:110,R:15,wide:13,at:'self',zone(p,c){c.R=this.R+this.wide*p.charge},
      land(p,c){pound(p,c.x,c.z,c.R,this.dmg+this.more*p.charge,28);p.charge=0}},
    dash:{n:'Charge',wind:.35,cd:5,dmg:70,v:46,len:.85,land(p){p.rush={t:0,dx:Math.sin(p.yaw),dz:Math.cos(p.yaw),hit:[]}}},
    jump:{n:'Drag',wind:.6,cd:7,dmg:15,R:19,reach:24,at:'reach',land(p,c){fx('pull',{x:c.x,y:H(c.x,c.z),z:c.z,R:c.R,o:p.i});
      for(const q of foes(p))if(Math.hypot(q.x-c.x,q.z-c.z)<c.R&&hurt(q,this.dmg,p)&&alive(q)){const a=yawTo(q,p),v=Math.min(42,flat(p,q)*1.5);q.vx=Math.sin(a)*v;q.vz=Math.cos(a)*v;q.vy=9;q.air=true}}},
    bot(p,q,D,F,I,go,a){const ai=p.ai,R=this.skill.R+this.skill.wide*p.charge;if(D>13)go(a);
      const near=F.filter(o=>flat(p,o)<R-3).length;if(near&&(p.charge>.45||near>1))I.skill=true;
      if(D<75)I.fire=true;if(D>18&&D<42&&ai.slip<.4)I.dash=true;if(D>12&&D<40&&ai.slip>.45)I.jump=true}},
  // Core: numbers. Husks hunt for her; whoever falls comes back as two more.
  {n:'Broodmother',d:'Numbers. Husks hunt your enemies and burst on contact. The fallen rise as husks. Burst sets off all of them.',hp:1600,speed:10,feed:.05,
    max:12,every:4,rise:2,husk:{hp:36,v:9.6,dmg:26,R:4.2,life:16},
    step(p,I,dt){if(G.phase!=='fight'||G.grace>0)return;p.hatch+=dt;if(p.hatch>this.every){p.hatch=0;hatch(p,1,p.x,p.z,5)}},
    kill(p,t){hatch(p,this.rise,t.x,t.z,1.5)},
    fire:{n:'Spit',wind:.3,cd:.95,dmg:34,R:5,pool:5,dps:22,land(p,c,I){shoot(p,I.aim,{v:48,g:16,dmg:this.dmg,R:this.R,kb:8,rock:1,pool:this.pool})}},
    skill:{n:'Hatch',wind:.6,cd:7,count:4,land(p){hatch(p,this.count,p.x,p.z,6)}},
    dash:{n:'Burrow',wind:.4,cd:7,dmg:80,R:10,max:55,air:1,at:'aim',land(p,c){p.leap={x:c.x,z:c.z,x0:p.x,z0:p.z,y0:p.y,t:0,under:1}},down(p){pound(p,p.x,p.z,this.R,this.dmg,26);hatch(p,2,p.x,p.z,5)}},
    jump:{n:'Burst',wind:.5,cd:5,dmg:44,R:6.5,land(p){for(const h of G.husks.splice(0))pop(h,this.dmg,this.R)}},
    bot(p,q,D,F,I,go,a){const ai=p.ai;if(D>30)go(a);else if(D<18)go(a+Math.PI);go(a+Math.PI/2*ai.s,.6);
      I.fire=D<60;I.skill=true;if(D>26&&ai.slip<.35||p.hp<p.max*.5&&ai.slip<.5)I.dash=true;
      if(G.husks.filter(h=>F.some(o=>flat(h,o)<5.5)).length>=2)I.jump=true}}];
