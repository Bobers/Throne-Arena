// Draws what the weapons and bosses add to the scene: tracers, beams, husks, the shield. Loaded after game.js, which calls
// arsenalFx(effect, nearness) for every effect and arsenalDraw(time, dt, boss) every frame. Changes no rules.
const glow=(c,o=1)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,fog:false});
// ---- figures: what sets the Warden and the Broodmother apart from the shared body ----
const SHIELDS=[];
function dress(g,form){const u=g.userData;
  if(form===1){const s=new THREE.Group();s.position.set(0,1.6,4.6);u.t.add(s);const plate=M('#d8cfe6'),rim=M('#33235e');
    add(Box(6.4,8.6,.7),plate,0,0,0,s);add(Box(7.2,1,.9),rim,0,4.3,0,s);add(Box(7.2,1,.9),rim,0,-4.3,0,s);for(const q of[-1,1])add(Box(.8,8.6,.9),rim,q*3.4,0,0,s);
    const core=new THREE.MeshBasicMaterial({color:'#5f49a0'});const o=add(new THREE.OctahedronGeometry(1.5),core,0,.4,.5,s,0);o.scale.z=.5;SHIELDS.push([g,core,o]);u.cape.visible=false;
    for(const q of[-1,1])add(Cyl(.2,1.3,3.4,5),M('#5f49a0'),q*4.2,7.6,0,u.t)}
  if(form===2){const eggs=M('#a9c95a'),leg=M('#33235e');u.cape.visible=false;const sac=add(new THREE.DodecahedronGeometry(3.4),M('#5f49a0'),0,1.4,-4.6,u.t);sac.scale.set(1,.9,1.35);
    for(let i=0;i<9;i++)add(new THREE.IcosahedronGeometry(.75+i%3*.2,0),eggs,Math.sin(i*2.4)*2.5,2.6+Math.cos(i*1.7)*1.8,-4.8-(i%4)*.9,u.t);
    for(const q of[-1,1])for(let i=0;i<3;i++){const a=limb(u.t,q*2.4,1.8,-1-i*1.7);a.rotation.set(0,q*(.25-i*.3),q*-.95);add(Cyl(.3,.5,6,5),leg,0,3,0,a);const f=limb(a,0,6,0);f.rotation.z=q*-1.75;add(Cyl(.05,.32,8.6,5),leg,0,4.3,0,f)}
    for(const q of[-1,1]){const m=add(Cyl(0,.35,2,5),M('#f1e7d2'),q*.7,-.5,1.4,u.h);m.rotation.x=2.4}}
}
[BMS,CMS].forEach(l=>l.forEach(dress));
// ---- pools of reusable shapes ----
const stick=(m,ax,ay,az,bx,by,bz,w)=>{m.visible=true;m.position.set((ax+bx)/2,(ay+by)/2,(az+bz)/2);m.lookAt(bx,by,bz);m.scale.set(w,w,Math.hypot(bx-ax,by-ay,bz-az))};
const rod=(c,o)=>{const m=add(Cyl(1,1,1,6),glow(c,o),0,0,0,sc,0,0);m.geometry.rotateX(Math.PI/2);m.visible=false;m.life=0;return m};
const TRACE=[...Array(24)].map(()=>rod('#fff0a8',.9)),RAIL=[...Array(4)].map(()=>rod('#8ff4ff',1)),CHAN=[0,1,2,3].map(()=>[rod('#a03fd0',.55),rod('#f6dcff',.95)]),AIM=[0,1,2,3].map(()=>rod('#8ff4ff',.35));let ti=0,ra=0;
const HK=[...Array(12)].map(()=>{const g=new THREE.Group(),b=M('#6f8f2a'),d=M('#33401a');const body=add(new THREE.DodecahedronGeometry(.62),b,0,.85,0,g);body.scale.z=1.3;add(new THREE.OctahedronGeometry(.16),new THREE.MeshBasicMaterial({color:'#ff5a36'}),0,1,.8,g,0);
  const L=[-1,1].map(q=>{const l=limb(g,q*.4,.7,0);for(const z of[-.4,.4])add(Cyl(.05,.12,.8,4),d,0,-.35,z,l);return l});add(Cyl(0,.22,.7,4),d,0,1.6,-.2,g);g.userData={L};g.visible=false;sc.add(g);return g});
const gunOf=i=>{const q=G.P[i];return{x:q.x-Math.cos(q.yaw)*.42+Math.sin(q.yaw)*1.1,y:q.y+1.62+Math.sin(q.pitch||0),z:q.z+Math.sin(q.yaw)*.42+Math.cos(q.yaw)*1.1}};
// the glow of a running escape, one per seat
const GL=[0,1,2,3].map(()=>{const m=add(new THREE.IcosahedronGeometry(1,2),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.3,depthWrite:false,side:2}),0,0,0,sc,0,0);m.visible=false;return m});
function arsenalFx(f,near){
  if(f.k==='esc'){const q=G.P[f.o],c=escOf(q).c,s=q.boss?4:1;snd(f.x,f.z,.8,.7,3600,q.boss?160:420);for(let i=0;i<26;i++){const a=i*.242;puff(f.x,f.y+s,f.z,Math.sin(a)*13*s,2+i%3*2,Math.cos(a)*13*s,.3*s,.45,i%2?c:'#fff')}}
  if(f.k==='blink'){const q=G.P[f.o],c=escOf(q).c,h=q.boss?15:2;for(let i=0;i<30;i++)puff(f.x+rs()*h*.25,f.y+Math.random()*h,f.z+rs()*h*.25,rs()*2,6+Math.random()*8,rs()*2,.1*h+.1,.5,i%2?c:'#fff')}
  if(f.k==='trace'){const m=TRACE[ti++%TRACE.length],a=gunOf(f.o);stick(m,a.x,a.y,a.z,f.x,f.y,f.z,.035);m.life=.05;puff(f.x,f.y,f.z,rs()*3,2,rs()*3,.18,.18,'#fff0a8');snd(a.x,a.z,.12,.09,3200,210)}
  if(f.k==='rail'){const m=RAIL[ra++%RAIL.length],a=gunOf(f.o);stick(m,a.x,a.y,a.z,f.x,f.y,f.z,f.big?.34:.17);m.w=m.scale.x;m.life=m.full=f.big?.6:.38;snd(a.x,a.z,f.big?.9:.6,.6,5200,f.big?300:420);shake+=(f.o===me?.5:near*.4)*(f.big?2:1);for(let i=0;i<12;i++)puff(f.x,f.y,f.z,rs()*12,rs()*12,rs()*12,.3,.35,i%2?'#8ff4ff':'#fff')}
  if(f.k==='tick'){snd(f.x,f.z,.1+f.d*.0014,.1,1500+f.d*22,120+f.d*4);for(let i=0;i<1+f.d/34;i++)puff(f.x+rs(),f.y+rs(),f.z+rs(),rs()*5,rs()*5+2,rs()*5,.12+f.d*.0022,.3,i%2?'#f6dcff':'#a03fd0')}
  if(f.k==='soak'){puff(f.x,f.y,f.z,0,0,0,.7,.12,'#fff');puff(f.x,f.y,f.z,rs()*8,rs()*8,rs()*8,.3,.3,'#ffcf3f');snd(f.x,f.z,.2,.12,4200,520)}
  if(f.k==='pull'){snd(f.x,f.z,1,.8,900,60);shake+=near;const q=G.P[f.o];for(let i=0;i<60;i++){const a=i*.105,x=f.x+Math.sin(a)*f.R,z=f.z+Math.cos(a)*f.R;puff(x,f.y+1+i%4,z,(q.x-x)*1.8,2,(q.z-z)*1.8,.5,.6,i%2?'#b36bff':'#f0c9ff')}}
  if(f.k==='hatch')for(let i=0;i<8;i++)puff(f.x,f.y+.5,f.z,rs()*5,Math.random()*6,rs()*5,.35,.5,i%2?'#a9c95a':'#33401a',-14);
  if(f.k==='pop'){const n=f.R>2?16:7;snd(f.x,f.z,f.R>2?.5:.2,.35,1300,150);shake+=near*(f.R>2?.4:0);for(let i=0;i<n;i++)puff(f.x,f.y,f.z,rs()*f.R*3.4,Math.random()*f.R*3,rs()*f.R*3.4,f.R*.16,.45,['#a9c95a','#d8ff9c','#33401a'][i%3],-10)}
}
function arsenalDraw(t,dt,b){
  for(const m of TRACE){m.life-=dt;if(m.life<=0)m.visible=false}
  for(const m of RAIL){m.life-=dt;m.visible=m.life>0;if(m.visible){const k=m.life/m.full;m.scale.x=m.scale.y=m.w*k;m.material.opacity=k}}
  G.P.forEach((q,i)=>{const on=alive(q)&&!q.boss,a=on?gunOf(i):null,[o,c]=CHAN[i];o.visible=c.visible=on&&!!q.ch;
    if(o.visible){const w=q.ch.free?.018:.035+.11*q.ramp,j=1+Math.sin(t*50+i)*.2;stick(o,a.x,a.y,a.z,q.ch.x,q.ch.y,q.ch.z,w*2*j);stick(c,a.x,a.y,a.z,q.ch.x,q.ch.y,q.ch.z,w*.7)}
    const l=AIM[i];l.visible=on&&!!q.chg;if(l.visible){const y=q.yaw,p=i===me?pitch:q.pitch||0,k=q.chg.t/q.chg.len,n=70;stick(l,a.x,a.y,a.z,a.x+Math.sin(y)*Math.cos(p)*n,a.y+Math.sin(p)*n,a.z+Math.cos(y)*Math.cos(p)*n,.02+.05*k);l.material.opacity=.15+.5*k}});
  GL.forEach((m,i)=>{const q=G.P[i];m.visible=alive(q)&&q.et>0&&!(i===me&&!q.boss&&q.et<.05);if(!m.visible)return;const E=escOf(q),r=q.boss?9.5:1.7;m.position.set(q.x,q.y+(q.boss?7.5:1),q.z);m.scale.setScalar(r*(1+Math.sin(t*18)*.03));m.material.color.set(E.c);m.material.opacity=(q.boss?.2:.32)*(i===me?.4:1)*Math.min(1,q.et*4)});
  HK.forEach((g,i)=>{const u=G.husks[i];g.visible=!!u;if(!u)return;g.position.set(u.x,u.y+Math.abs(Math.sin(t*11+i))*.25,u.z);g.rotation.y=Math.atan2(u.vx||0,u.vz||0);g.userData.L.forEach((l,n)=>l.rotation.x=Math.sin(t*16+i+n*3)*.7);g.scale.setScalar(1.25)});
  if(b)for(const[g,m,o]of SHIELDS)if(g===BM){m.color.set('#5f49a0').lerp(new THREE.Color('#ffcf3f'),b.charge);o.scale.setScalar(.7+b.charge*.7);o.scale.z=.5}
}
