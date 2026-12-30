// Drawing, sound, input and HUD.
const $=s=>document.querySelector(s),cv=$('#cv'),coarse=matchMedia('(pointer:coarse)').matches,V=(x,y,z)=>new THREE.Vector3(x,y,z);
$('#cards').innerHTML=HERO.map((h,i)=>`<label style="--c:${h.c}"><input type="radio" name="p1" id="p1-${i}" value="${i}" ${i?'':'checked'}><strong>${h.n}</strong>${h.d}<small><b>${HESC[i].n}:</b> ${HESC[i].d}</small></label>`).join('');
$('#forms').innerHTML=BOSSES.map((b,i)=>`<label style="--c:#4a3780"><input type="radio" name="p2" id="p2-${i}" value="${i}" ${i?'':'checked'}><strong>${b.n}</strong>${b.d}<small><b>${BESC[i].n}:</b> ${BESC[i].d}</small></label>`).join('');
$('#score').innerHTML=[0,1,2,3].map(()=>`<div><span></span><i><b></b></i></div>`).join('');
// colour of the hero in a seat
const col=i=>G&&G.P[i]?hs(G.P[i]).c:'#fff';
$('#tags').innerHTML=[0,1,2,3,4].map(i=>`<div class="tag" hidden><span></span><i><b></b></i></div>`).join('');
if(coarse)$('#keys').textContent='The left stick moves, dragging on the scene aims, and the buttons fire, use your skill, dash, jump and escape. The escape works once per life. Hits on the head hurt more. Fire at your own feet while jumping to rocket jump. Rockets shove allies too.';
let rn;try{rn=new THREE.WebGLRenderer({canvas:cv,antialias:!coarse,powerPreference:'high-performance'})}catch(e){$('#mp').textContent='This browser has 3D graphics (WebGL) turned off, so the game cannot start. Turn on hardware acceleration in the browser settings, or open this page in another browser.';for(const b of ['#ghero','#gboss','#gnet'])$(b).disabled=true;$('#ghero').textContent='3D is not available';throw e}
rn.setPixelRatio(Math.min(coarse?1.5:2,devicePixelRatio||1));rn.shadowMap.enabled=true;rn.outputEncoding=THREE.sRGBEncoding;
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(68,1,.2,700);sc.fog=new THREE.Fog('#d99a9c',70,330);
sc.add(new THREE.HemisphereLight('#cdbcff','#7a4a55',.75));
const sun=new THREE.DirectionalLight('#ffd9b0',.88);sun.castShadow=true;sun.shadow.mapSize.setScalar(coarse?1024:2048);Object.assign(sun.shadow.camera,{left:-62,right:62,top:62,bottom:-62,near:10,far:260});sun.shadow.bias=-.0006;sun.shadow.normalBias=.08;sc.add(sun,sun.target);
// sky
{const c=document.createElement('canvas');c.width=8;c.height=512;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,512);[[0,'#33286b'],[.28,'#6a4a96'],[.42,'#c0749a'],[.5,'#f0a98f'],[.53,'#d99a9c'],[1,'#d99a9c']].forEach(s=>g.addColorStop(...s));x.fillStyle=g;x.fillRect(0,0,8,512);
 const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;sc.add(new THREE.Mesh(new THREE.SphereGeometry(500,24,24),new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,fog:false})));
 const d=new THREE.Mesh(new THREE.CircleGeometry(34,40),new THREE.MeshBasicMaterial({color:'#ffe3b8',fog:false}));d.position.set(-300,95,330);d.lookAt(0,0,0);sc.add(d)}
// danger zones are painted by the stone's own shader, so they follow steps and ramps
const U={zs:{value:[0,1,2].map(()=>new THREE.Vector4(0,0,0,0))},rs:{value:[0,1,2,3,4].map(()=>new THREE.Vector4(0,0,-9,0))},ps:{value:[0,1,2,3,4,5].map(()=>new THREE.Vector4(0,0,0,0))},th:{value:0}};
const stone=(col,o={})=>{const m=new THREE.MeshStandardMaterial({color:col,roughness:.95,metalness:0,...o});m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
  s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='varying vec3 vW;uniform vec4 zs[3];uniform vec4 rs[5];uniform vec4 ps[6];uniform float th;\n'+s.fragmentShader.replace('#include <fog_fragment>',`
  vec3 hot=vec3(1.,.2,.08);float a=0.;
  for(int i=0;i<3;i++){if(zs[i].z>0.){float d=distance(vW.xz,zs[i].xy);if(d<zs[i].z)a=max(a,(d<zs[i].z*zs[i].w?.72:.34)+(d>zs[i].z-.45?.5:0.));}}
  for(int i=0;i<5;i++){float e=abs(distance(vW.xz,rs[i].xy)-rs[i].z);if(rs[i].z>0.&&e<1.6)a=max(a,1.-e/2.2);}
  float t=length(vW.xz);if(th>0.&&t<5.4&&vW.y>3.5)a=max(a,t>4.9?.95:.22);
  float acid=0.;for(int i=0;i<6;i++){if(ps[i].z>0.){float d=distance(vW.xz,ps[i].xy);if(d<ps[i].z)acid=max(acid,ps[i].w*(d>ps[i].z-.4?.95:.55));}}
  gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.42,.75,.08),acid);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,hot,min(a,.95));
  #include <fog_fragment>`)};return m};
const add=(g,m,x,y,z,p=sc,cast=1,rec=1)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=!!cast;o.receiveShadow=!!rec;p.add(o);return o};
const Box=(a,b,c)=>new THREE.BoxGeometry(a,b,c),Cyl=(a,b,h,n=12)=>new THREE.CylinderGeometry(a,b,h,n);
{ // hall
 const c=document.createElement('canvas');c.width=c.height=2048;const x=c.getContext('2d');x.fillStyle='#8d7ba3';x.fillRect(0,0,2048,2048);x.translate(1024,1024);const S=1024/90,cols=['#d6cadf','#cdbfd8','#e0d6e6','#c5b6d1'];let q=7;const rnd=()=>(q=(q*16807)%2147483647)/2147483647;
 for(let r=22;r<90;r+=4){const n=Math.round(r*6.283/6.5),o=rnd()*6;for(let i=0;i<n;i++){const a=o+i*6.283/n,b=o+(i+1)*6.283/n-.35/r;x.fillStyle=cols[rnd()*4|0];x.beginPath();x.arc(0,0,(r+3.75)*S,a,b);x.arc(0,0,r*S,b,a,true);x.fill();
   if(rnd()<.12){x.strokeStyle='#8d7ba3';x.lineWidth=2;x.beginPath();x.moveTo(Math.cos(a+.02)*r*S,Math.sin(a+.02)*r*S);x.lineTo(Math.cos((a+b)/2)*(r+2)*S,Math.sin((a+b)/2)*(r+2)*S);x.lineTo(Math.cos(b)*(r+3.5)*S,Math.sin(b)*(r+3.5)*S);x.stroke()}}}
 const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;const f=add(new THREE.CircleGeometry(90,72),stone('#ffffff',{map:t}),0,0,0,sc,0);f.rotation.x=-Math.PI/2;
 const A=stone('#cbbcd9'),B=stone('#b5a3c9'),D=stone('#8f7bab'),E=stone('#6f5a92');
 for(let i=0;i<8;i++)add(Cyl(24-1.75*i,24-1.75*i,.5,48),i%2?A:B,0,.25+i*.5,0,sc,1);
 for(const b of BOX){let g=Box(b.hu*2,b.h,b.hv*2);if(b.ramp){const p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getX(i)>0&&p.getY(i)>0)p.setY(i,-b.h/2+.02);g.computeVertexNormals()}
  const o=add(g,b.h>3?B:D,b.x,b.h/2,b.z);o.rotation.y=b.a;if(b.h>3&&!b.ramp){const k=add(Box(17,.5,17),A,b.x,b.h-.24,b.z);k.rotation.y=b.a}}
 PIL.forEach((p,i)=>{const h=i%3===1?22:40;add(Cyl(2.7,3,h,14),stone('#a994c2',{flatShading:true}),p.x,h/2,p.z);add(Cyl(3.5,3.9,2.2,14),D,p.x,1.1,p.z);if(h>30){add(Cyl(4.6,2.8,3,14),D,p.x,h,p.z)}
  else{const r=add(new THREE.DodecahedronGeometry(2.6),D,p.x,h,p.z);r.rotation.set(1,2,0)}});
 const n=36;for(let i=0;i<n;i++){const a=i*6.283/n,s=Math.sin(a),k=Math.cos(a),hi=[26,26,26,18,26,12,26][i%7];const w=add(Box(15.6,10,4),D,s*88,5,k*88,sc,0);w.rotation.y=a;const v=add(Box(3.4,hi,4.6),B,Math.sin(a+.087)*88,hi/2,Math.cos(a+.087)*88,sc,0);v.rotation.y=a+.087;
  if(hi===26&&[26,26,26,18,26,12,26][(i+6)%7]===26){const u=add(Box(16,4,5),A,s*88,25,k*88,sc,0);u.rotation.y=a}
  if(i%4===1){const b=add(new THREE.PlaneGeometry(5,8),new THREE.MeshStandardMaterial({color:HERO[(i>>2)%4].c,side:2,roughness:1}),s*85.7,6.6,k*85.7,sc,0);b.rotation.y=a+Math.PI}}
 const F=new THREE.MeshLambertMaterial({color:'#7d5a8c'});for(let i=0;i<16;i++){const a=i*.4+.1,h=40+((i*37)%50);add(Cyl(0,30+i%4*9,h,5),F,Math.sin(a)*250,h/2-6,Math.cos(a)*250,sc,0,0)}
 // throne, set back from the claim circle's middle
 const P=new THREE.MeshStandardMaterial({color:'#4a2f7a',roughness:.6,flatShading:true}),R=new THREE.MeshStandardMaterial({color:'#ff5a36',roughness:.8});
 const t0=new THREE.Group();t0.position.set(0,T.top,0);sc.add(t0);add(Box(3.4,1.1,3),P,0,.55,0,t0);add(Box(2.4,.35,2.3),R,0,1.2,.2,t0);add(Box(3.4,5.6,.7),P,0,2.8,-1.5,t0);add(Box(2.2,3.2,.2),R,0,2.9,-1.08,t0);for(const s of[-1,1]){add(Box(.6,1.9,3),P,s*1.6,1,0,t0);add(Cyl(0,.6,2.6,4),P,s*1.4,6.7,-1.5,t0)}add(Cyl(0,.8,3.8,4),P,0,7.3,-1.5,t0)}
const throneBeam=add(Cyl(4.9,4.9,120,32),new THREE.MeshBasicMaterial({color:'#ff5a36',transparent:true,opacity:.22,side:2,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}),0,64,0,sc,0,0);
// figures
const mat={},M=(c,o={})=>mat[c+JSON.stringify(o)]||(mat[c+JSON.stringify(o)]=new THREE.MeshStandardMaterial({color:c,roughness:.75,flatShading:true,...o}));
const INK='#241a3d',limb=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g};
function makeHero(i){const h=HERO[i],g=new THREE.Group(),c=M(h.c),k=M(INK),w=M('#efe6f5');
 const L=limb(g,-.2,.85,0),R=limb(g,.2,.85,0);for(const l of[L,R]){add(Box(.24,.6,.28),k,0,-.3,0,l);add(Box(.28,.22,.42),w,0,-.72,.06,l)}
 add(Cyl(.36,.3,.75,8),c,0,1.2,0,g);add(Cyl(.38,.38,.12,8),k,0,.88,0,g);add(Box(.5,.55,.24),k,0,1.25,-.34,g);
 add(new THREE.IcosahedronGeometry(.29,1),c,0,1.78,0,g);add(Box(.4,.14,.14),M('#ffe3b8',{emissive:'#ffb070',emissiveIntensity:.6}),0,1.78,.22,g);
 const a=limb(g,-.42,1.5,.05);// launcher on the right shoulder, faces +z
 const s=[[.17,1.7],[.24,1.1],[.17,1.4],[.27,1.15],[.13,1.6],[.09,2.5],[.2,.9]][i],b=add(Cyl(s[0],s[0],s[1],10),i===2?w:k,0,.12,.15,a);b.rotation.x=Math.PI/2;const r=add(Cyl(s[0]*1.35,s[0]*1.1,.24,10),c,0,.12,.15+s[1]/2,a);r.rotation.x=Math.PI/2;add(Box(.14,.4,.16),c,0,-.12,.2,a);
 if(i===0){const f=add(Cyl(0,.16,.4,6),c,0,2.2,0,g)}if(i===1)for(const q of[-1,1])add(Box(.08,.42,.2),c,q*.28,2,-.05,g);if(i===2){add(Box(.12,.4,.05),w,0,1.27,-.48,g);add(Box(.36,.12,.05),w,0,1.27,-.48,g)}if(i===3)add(Box(.95,.24,.5),c,0,1.56,0,g);

 if(i===4){for(let n=0;n<5;n++){const t=add(Cyl(.05,.05,1.5,6),w,Math.sin(n*1.257)*.15,.12+Math.cos(n*1.257)*.15,.3,a);t.rotation.x=Math.PI/2}add(Box(.34,.34,.4),c,0,-.05,-.4,a);add(Box(.62,.12,.62),c,0,2.02,0,g)}
 if(i===5){add(Box(.05,.34,1.9),w,0,.12,.7,a);add(Box(.3,.2,.12),new THREE.MeshBasicMaterial({color:'#8ff4ff'}),.1,1.84,.27,g)}
 if(i===6){for(const q of[-1,1]){const t=add(Cyl(0,.09,.7,5),w,q*.2,.12,.8,a);t.rotation.x=Math.PI/2}add(new THREE.OctahedronGeometry(.2),new THREE.MeshBasicMaterial({color:'#f0c9ff'}),0,.12,.85,a);add(new THREE.OctahedronGeometry(.24),c,0,2.3,0,g)}
 g.userData={L,R,a};sc.add(g);return g}
function makeBoss(){const g=new THREE.Group(),b=M('#4a3780'),d=M('#33235e'),e=M('#5f49a0'),w=M('#f1e7d2'),y=M('#ffcf3f',{metalness:.3,roughness:.4}),own=new THREE.MeshStandardMaterial({color:'#fff',roughness:.8,flatShading:true,side:2}),eye=new THREE.MeshBasicMaterial({color:'#ff5a36'});
 const L=limb(g,-1.9,5,0),R=limb(g,1.9,5,0);for(const l of[L,R]){add(Cyl(1.15,.9,2.8,7),d,0,-1.2,0,l);add(Cyl(1.1,1.5,2,7),b,0,-3.3,0,l);add(Box(2.6,1,3.6),d,0,-4.5,.5,l)}
 const t=limb(g,0,5,0);add(Cyl(2.2,1.9,1.8,8),d,0,.6,0,t);const c=add(new THREE.DodecahedronGeometry(3.5),b,0,4,0,t);c.scale.set(1.12,1,.82);add(new THREE.DodecahedronGeometry(1.5),own,0,4.2,2.2,t).scale.set(1.2,1.2,.6);
 const cape=add(new THREE.CylinderGeometry(3.1,4.6,9.4,10,1,true,Math.PI*.62,Math.PI*.76),own,0,1.2,-.4,t);
 const arm=s=>{const A=limb(t,s*4,5.4,0);add(new THREE.DodecahedronGeometry(1.75),e,0,.2,0,A);add(Cyl(0,.6,2,5),w,s*.8,1.9,0,A).rotation.z=-s*.5;add(Cyl(1,.85,3,7),d,0,-1.8,0,A);const F=limb(A,0,-3.3,0);add(Cyl(.95,1.5,3,7),b,0,-1.2,.2,F);add(new THREE.DodecahedronGeometry(1.95),e,0,-3.3,.3,F);A.userData.F=F;return A};
 const l=arm(-1),r=arm(1),h=limb(t,0,7.6,.7);add(new THREE.DodecahedronGeometry(1.65),e,0,.9,0,h);add(Box(2.1,.8,1.3),d,0,.1,.7,h);for(const s of[-1,1]){const o=add(new THREE.OctahedronGeometry(.3),eye,s*.62,1.05,1.42,h,0);o.scale.set(1.5,.8,1);const n=add(Cyl(.12,.5,2.6,6),w,s*1.9,1.7,0,h);n.rotation.z=-s*1.1;const m=add(Cyl(0,.3,2,6),w,s*3.1,3,0,h);m.rotation.z=-s*.15}
 add(Cyl(1.3,1.15,.6,8),y,0,2.3,0,h);for(let i=0;i<8;i++)add(Cyl(0,.32,1,4),y,Math.sin(i*.785)*1.15,3,Math.cos(i*.785)*1.15,h);
 g.userData={L,R,t,l,r,h,own,cape,eye};sc.add(g);return g}
// looks[seat] = [trail, armour] from the cosmetics block; myLook is this player's own
let myLook=[0,0];const looks=[0,1,2,3].map(()=>[0,0]),setLook=(i,v)=>{looks[i]=Cosmetics.clean(v)};
let worn=0;const ARMOUR=['#4a3780','#33235e','#5f49a0'].map(c=>M(c)),wear=n=>{if(n!==worn){worn=n;ARMOUR.forEach((m,k)=>m.color.set(Cosmetics.armours[n].colors[k]))}};
// one figure per hero and per boss; arsenal.js adds what sets the bosses apart. CMS = the fallen ones.
const HM=HERO.map((h,i)=>makeHero(i)),BMS=BOSSES.map(()=>makeBoss()),CMS=BOSSES.map(()=>makeBoss());let BM=BMS[0],corpse=null;for(const g of[...BMS,...CMS])g.visible=false;
// projectiles, puffs, rings, domes
const RK=[...Array(60)].map(()=>{const g=new THREE.Group();const b=add(Cyl(.13,.13,.7,7),M('#efe6f5'),0,0,0,g);b.rotation.x=Math.PI/2;const n=add(Cyl(0,.15,.32,7),new THREE.MeshBasicMaterial({color:'#fff'}),0,0,.5,g,0);n.rotation.x=Math.PI/2;const f=add(new THREE.OctahedronGeometry(.22),new THREE.MeshBasicMaterial({color:'#ffc36b'}),0,0,-.55,g,0);f.scale.z=2.4;g.userData={n};g.visible=false;sc.add(g);return g});
const LZ=[['#ff3d14',1.4,.7],['#ffe9c0',.7,1]].map(a=>{const m=add(Cyl(a[1]*1.5,a[1],1,10),new THREE.MeshBasicMaterial({color:a[0],transparent:true,opacity:a[2],depthWrite:false,fog:false}),0,0,0,sc,0,0);m.geometry.rotateX(-Math.PI/2);m.visible=false;return m});
const NP=700,PM=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:'#fff'}),NP);PM.frustumCulled=false;sc.add(PM);const PP=[...Array(NP)].map(()=>({t:0})),dm=new THREE.Object3D(),pc=new THREE.Color();let pi=0;
for(let i=0;i<NP;i++)PM.setColorAt(i,pc.set('#fff'));
function puff(x,y,z,vx,vy,vz,s,t,col,g=0,grow=0){const p=PP[pi];Object.assign(p,{x,y,z,vx,vy,vz,s,t,m:t,g,grow});PM.setColorAt(pi,pc.set(col).convertSRGBToLinear());PM.instanceColor.needsUpdate=true;pi=(pi+1)%NP}
const rs=()=>Math.random()*2-1;
function burst(f){const n=f.big?26:10,R=f.R;puff(f.x,f.y,f.z,0,0,0,R*.62,.13,'#fff3d8');for(let i=0;i<n;i++){const a=rs(),b=rs(),c=rs(),v=R*3.2;puff(f.x,f.y,f.z,a*v,Math.abs(b)*v*.9,c*v,R*(.12+Math.random()*.16),.3+Math.random()*.4,f.heal&&i%2?'#59e39b':['#ff5a36','#ffb35c','#5a4473',col(f.i)][i%4],-6)}}
const DM=[0,1].map(()=>{const m=add(new THREE.IcosahedronGeometry(1,2),new THREE.MeshBasicMaterial({color:'#ffc36b',transparent:true,opacity:.25,depthWrite:false,side:2}),0,0,0,sc,0,0);m.visible=false;return m});
// sound: filtered noise and a falling tone
let ac=null,mute=false,nb=null;const audio=()=>{try{ac=ac||new(window.AudioContext||webkitAudioContext)();ac.resume();if(!nb){nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}}catch(e){}};
function snd(x,z,vol,len,cut,tone){if(!ac||mute)return;const p=G.P[me],d=Math.hypot(x-p.x,z-p.z);vol*=1/(1+d/22);if(vol<.012)return;const t=ac.currentTime,g=ac.createGain(),f=ac.createBiquadFilter(),n=ac.createBufferSource();n.buffer=nb;f.type='lowpass';f.frequency.setValueAtTime(cut,t);f.frequency.exponentialRampToValueAtTime(60,t+len);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);n.connect(f).connect(g).connect(ac.destination);n.start(t,Math.random()*.4,len);
 if(tone){const o=ac.createOscillator(),h=ac.createGain();o.frequency.setValueAtTime(tone,t);o.frequency.exponentialRampToValueAtTime(28,t+len);h.gain.setValueAtTime(vol*1.2,t);h.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(h).connect(ac.destination);o.start(t);o.stop(t+len)}}
// input
let net=null,run=false,paused=false,locked=false,me=0,yaw=0,pitch=0,shake=0,hitT=0,hurtT=0,headT=0,cy=0;
const K={},B={},S={x:0,y:0},ms={l:false,r:false};
const still=()=>paused&&!net,who=i=>net&&net.names[i]||hs(G.P[i]).n;
const clear=()=>{for(const k in K)K[k]=false;for(const k in B)B[k]=false;ms.l=ms.r=false};
const lock=()=>{try{const r=cv.requestPointerLock&&cv.requestPointerLock();r&&r.catch&&r.catch(()=>{})}catch(e){}};
const turn=(x,y,s)=>{yaw-=x*s;pitch=Math.max(-1.35,Math.min(1.3,pitch-y*s))};
const setPause=v=>{paused=v;clear();if(v&&document.pointerLockElement)document.exitPointerLock()};
addEventListener('keydown',e=>{if(!run||e.target.tagName==='INPUT'&&e.target.type!=='radio'||e.ctrlKey||e.metaKey||e.altKey)return;if(/^(Space|Arrow)/.test(e.code))e.preventDefault();if(e.repeat)return;if(e.code==='KeyP')return setPause(!paused);if(e.code==='KeyM')mute=!mute;K[e.code]=true});
addEventListener('keyup',e=>K[e.code]=false);addEventListener('blur',()=>{if(run)setPause(true)});
document.addEventListener('pointerlockchange',()=>{const l=document.pointerLockElement===cv;if(locked&&!l&&run)setPause(true);locked=l});
addEventListener('mousemove',e=>{if(run&&!paused&&(locked||e.buttons)&&!coarse)turn(e.movementX,e.movementY,.0024)});
cv.addEventListener('pointerdown',e=>{if(!run)return;if(paused){paused=false;if(e.pointerType==='mouse')lock();return}if(e.pointerType==='mouse'){if(!locked)lock();e.button===2?ms.r=true:ms.l=true}else{cv.setPointerCapture(e.pointerId);cv.px=e.clientX;cv.py=e.clientY}});
cv.addEventListener('mousedown',e=>{if(run&&!paused)e.button===2?ms.r=true:ms.l=true});
cv.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'&&cv.hasPointerCapture(e.pointerId)){turn(e.clientX-cv.px,e.clientY-cv.py,.006);cv.px=e.clientX;cv.py=e.clientY}});
addEventListener('mouseup',e=>{e.button===2?ms.r=false:ms.l=false});cv.addEventListener('contextmenu',e=>e.preventDefault());
const btn=[...document.querySelectorAll('#bar button')];btn.forEach(b=>{b.onpointerdown=e=>{e.preventDefault();paused=false;B[b.dataset.a]=true;b.setPointerCapture(e.pointerId)};b.onpointerup=b.onpointercancel=()=>B[b.dataset.a]=false;b.oncontextmenu=e=>e.preventDefault()});
const st=$('#stick'),kn=st.firstChild,sm=e=>{const r=st.getBoundingClientRect();let a=(e.clientX-r.left-60)/48,b=(e.clientY-r.top-60)/48;const l=Math.max(1,Math.hypot(a,b));S.x=a/l;S.y=b/l;kn.style.transform=`translate(${S.x*40}px,${S.y*40}px)`};
st.onpointerdown=e=>{paused=false;st.setPointerCapture(e.pointerId);sm(e)};st.onpointermove=e=>{if(st.hasPointerCapture(e.pointerId))sm(e)};st.onpointerup=st.onpointercancel=()=>{S.x=S.y=0;kn.style.transform=''};
const dir=()=>V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
function aimAt(p){const d=dir(),o=cam.position,F=marks(p);let best=null;
  if(coarse){let bd=.2;for(const q of F){const v=V(q.x,q.y+(q.boss?7:1),q.z).sub(o).normalize(),a=v.angleTo(d);if(a<bd){bd=a;best=q}}if(best){const at=y=>V(best.x,y,best.z).sub(o).normalize().angleTo(d),low=best.y+(best.boss?7:.4),top=best.husk?low:headOf(best).y;return{x:best.x,y:at(top)<at(low)?top:low,z:best.z}}}
  const s=Math.hypot(o.x-p.x,o.z-p.z)*Math.cos(pitch)+(p.boss?3:.5);let t=Math.max(1,s*.9);
  for(;t<190;t+=.6){const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t;if(y<H(x,z)||inPil(x,z)||Math.hypot(x,z)>T.R||F.some(q=>near(q,x,y,z)<.3))return{x,y,z}}
  return{x:o.x+d.x*t,y:o.y+d.y*t,z:o.z+d.z*t}}
function input(){const p=G.P[me];if(K.ArrowLeft)yaw+=.035;if(K.ArrowRight)yaw-=.035;if(K.ArrowUp)pitch=Math.min(1.3,pitch+.02);if(K.ArrowDown)pitch=Math.max(-1.35,pitch-.02);
  const f=(K.KeyW?1:0)-(K.KeyS?1:0)-S.y,r=(K.KeyD?1:0)-(K.KeyA?1:0)+S.x;
  return{mx:Math.sin(yaw)*f-Math.cos(yaw)*r,mz:Math.cos(yaw)*f+Math.sin(yaw)*r,yaw,pitch,aim:aimAt(p),fire:ms.l||B.fire,skill:ms.r||K.KeyE||B.skill,dash:K.ShiftLeft||K.ShiftRight||B.dash,jump:K.Space||B.jump,esc:K.KeyQ||B.esc}}
// per-frame visuals
function effects(){for(const f of G.fx){const p=G.P[me],near=f.x==null?0:1/(1+Math.hypot(f.x-p.x,f.z-p.z)/14);arsenalFx(f,near);numbersFx(f);
  if(f.k==='boom'){burst(f);snd(f.x,f.z,f.big?.8:.4,f.big?.9:.45,f.big?900:1500,f.big?90:130);shake+=near*(f.big?.9:.35)}
  if(f.k==='shoot'){snd(f.x,f.z,.16,.22,f.big?700:2600);for(let i=0;i<4;i++)puff(f.x,f.y,f.z,rs()*3,rs()*2,rs()*3,f.big?.8:.22,.3,'#efe6f5')}
  if(f.k==='pound'){snd(f.x,f.z,1.1,1.1,500,70);shake+=near*2.2;for(let i=0;i<34;i++){const a=i*.185;puff(f.x+Math.sin(a)*f.R*.6,H(f.x+Math.sin(a)*f.R*.6,f.z+Math.cos(a)*f.R*.6)+.3,f.z+Math.cos(a)*f.R*.6,Math.sin(a)*14,5+Math.random()*9,Math.cos(a)*14,.5+Math.random()*.9,.5+Math.random()*.5,['#cbbcd9','#8f7bab','#e8dff0'][i%3],-22)}}
  if(f.k==='burn'){snd(f.x,f.z,.35,.16,1800,190);shake+=near*.12;for(let i=0;i<5;i++)puff(f.x+rs()*1.5,f.y+.3,f.z+rs()*1.5,rs()*9,5+Math.random()*10,rs()*9,.45,.45,['#ff5a36','#ffb35c','#fff3d8'][i%3],-22)}
  if(f.k==='swat'){snd(f.x,f.z,.9,.5,3200,220);shake+=near*.8;for(let i=0;i<24;i++)puff(f.x,f.y,f.z,rs()*30,rs()*18,rs()*30,.5,.35,i%2?'#fff3d8':'#ffcf3f')}
  if(f.k==='roar'){snd(f.x,f.z,1.4,2,700,95);shake+=2.4;for(let i=0;i<90;i++){const a=i*.07;puff(f.x+Math.sin(a)*4,f.y+3+i%6*2,f.z+Math.cos(a)*4,Math.sin(a)*55,rs()*4,Math.cos(a)*55,1.3,.8,['#ff5a36','#ffcf3f','#5a4473'][i%3])}}
  if(f.k==='feed'){const q=G.P.find(q=>q.boss)||f;for(let i=0;i<22;i++){const u=.55+i*.03;puff(f.x+rs(),f.y+1+rs(),f.z+rs(),(q.x-f.x)*1.9,(q.y+9-f.y)*1.6,(q.z-f.z)*1.9,.55,u,i%2?'#ff5a36':col(f.i))}}
  if(f.k==='die')for(let i=0;i<16;i++)puff(f.x,f.y+1,f.z,rs()*8,Math.random()*9,rs()*8,.3,.7,i%2?col(f.i):'#241a3d',-18);
  if(f.k==='dash')for(let i=0;i<7;i++)puff(f.x,f.y+.4+Math.random(),f.z,rs()*2,1,rs()*2,.3,.4,'#efe6f5');
  if(f.k==='pulse')for(let i=0;i<48;i++){const a=i*.262,r=4+i%3*5;puff(f.x+Math.sin(a)*r,f.y+.5,f.z+Math.cos(a)*r,0,5+i%4,0,.28,.8,'#59e39b')}
  if(f.k==='crown'){snd(0,0,1,1.6,900,55);shake+=1.2;for(let i=0;i<70;i++){const a=i*.09;puff(0,T.top+1+i%5*2,0,Math.sin(a)*34,rs()*3,Math.cos(a)*34,1.1,.9,i%2?col(f.i):'#ffcf3f')}}
  if(f.k==='fall'){corpse={...f,t:0,f:G.P[f.i].form};for(const m of CMS)m.visible=false;snd(f.x,f.z,1,1.5,400,60);shake+=near*1.5}
  if(f.k==='hit'){if(f.o===me){hitT=.12;if(f.big){headT=.22;snd(G.P[me].x,G.P[me].z,.3,.12,6000,1250)}}if(f.q===me){hurtT=Math.min(1,.35+f.d/90);shake+=Math.min(1.4,f.d/45)}}}
  G.fx=[]}
function pose(g,p,t,dt){const u=g.userData,sp=Math.hypot(p.vx,p.vz),w=t*(p.boss?4.6:13),k=Math.min(1,sp/8);
  if(!p.boss){g.position.set(p.x,p.y,p.z);g.rotation.y=p.yaw;const s=p.air?.7:Math.sin(w)*k*.9;u.L.rotation.x=s;u.R.rotation.x=p.air?-.5:-s;u.a.rotation.x=-p.pitch;return}
  wear((G?looks[p.i]:myLook)[1]);g.position.set(p.x,p.y,p.z);g.rotation.y=p.yaw;const c=p.cast,q=c?Math.min(1,c.t/c.wind):0,s=Math.sin(w)*k;let l=s*.6,r=-s*.6,lz=-.15,rz=.15,tx=.06,F=-.35;
  if(c&&c.k==='fire'){r=-2.9*q;l=.3;tx=-.25*q}if(c&&c.k==='skill'){l=r=-3*q;tx=-.2*q}if(c&&c.k==='dash'){l=r=1*q;tx=.5*q}if(c&&c.k==='jump'){l=r=.9*q;tx=-.3*q}if(p.beam){l=r=1.1;tx=.2}
  if(p.leap){l=r=-2.8;tx=.2}else if(!c&&p.slamT>0){r=l=-.5;tx=.5;F=-.1}
  if(c||p.leap||p.beam)p.slamT=.3;else p.slamT=Math.max(0,(p.slamT||0)-dt);
  const e=Math.min(1,dt*(c?14:20)),L=(o,k2,v)=>o.rotation[k2]+=(v-o.rotation[k2])*e;L(u.l,'x',l);L(u.r,'x',r);L(u.l,'z',lz);L(u.r,'z',rz);L(u.t,'x',tx);u.l.userData.F.rotation.x=u.r.userData.F.rotation.x=F;
  u.L.rotation.x=p.leap?.8:s*.55;u.R.rotation.x=p.leap?.3:-s*.55;u.t.position.y=5+Math.abs(Math.sin(w))*k*.3-(c&&c.k==='dash'?1.4*q:0);u.h.rotation.x=Math.max(-.6,Math.min(.6,-p.pitch*.6));u.cape.rotation.x=.08+k*.1;
  u.own.color.set(HERO[p.k].c).convertSRGBToLinear();u.eye.color.set(p.flash>0?'#fff':'#ff5a36').convertSRGBToLinear();const gr=G&&G.grace>0?1-Math.min(1,G.grace/(T.grace-.5)):1;g.scale.setScalar(.14+.86*gr*gr*(3-2*gr))}
const tags=[...$('#tags').children],v=V(0,0,0);
function render(dt,t){const w=innerWidth,h=innerHeight,cs=cv.clientWidth,ch=cv.clientHeight;if(cv._w!==cs||cv._h!==ch){cv._w=cs;cv._h=ch;rn.setSize(cs,ch,false);cam.aspect=cs/ch;cam.fov=cs<ch?82:68;cam.updateProjectionMatrix()}
  if(!G){const a=t*.05;cam.position.set(Math.sin(a)*37,7,Math.cos(a)*37);cam.lookAt(Math.cos(a)*-9,10,Math.sin(a)*9);sun.position.set(-75,62,82);const f=+$('input[name=p2]:checked').value;BMS.forEach((m,n)=>m.visible=n===f);BM=BMS[f];pose(BM,{boss:true,i:0,k:0,form:f,charge:.5,x:0,y:T.top,z:0,vx:0,vz:0,yaw:a,pitch:0},t,dt);BM.scale.setScalar(1);
    HM.forEach((g,i)=>{const b=a+.05+i*.13-.2;pose(g,{x:Math.sin(b)*27,y:0,z:Math.cos(b)*27,vx:0,vz:0,yaw:b+Math.PI,pitch:.25},t,dt)});throneBeam.visible=false;PM.count=0;return rn.render(sc,cam)}
  effects();const p=G.P[me];
  HM.forEach((g,i)=>{const q=G.P.find(q=>q.k===i);g.visible=!!q&&alive(q)&&!q.boss&&!(q.inv>0&&q.dashT<=0&&(t*14|0)%2);if(g.visible)pose(g,q,t,dt)});
  const b=G.P.find(q=>q.boss&&alive(q));if(b)BM=BMS[b.form];for(const m of BMS)m.visible=!!b&&m===BM;if(b)pose(BM,b,t,dt);arsenalDraw(t,dt,b);
  const CM=corpse&&CMS[corpse.f];
  if(corpse){corpse.t+=dt;const k=Math.min(1,corpse.t/1.3);CM.visible=true;CM.userData.own.color.set(col(corpse.i)).convertSRGBToLinear();CM.userData.eye.color.set('#241a3d');CM.position.set(corpse.x,corpse.y-Math.max(0,corpse.t-4)*2.5,corpse.z);CM.rotation.set(0,corpse.yaw,0);CM.rotateX(-k*k*1.5);if(k===1&&!corpse.d){corpse.d=1;snd(corpse.x,corpse.z,1.2,1.4,400,50);shake+=1.5;for(let i=0;i<40;i++)puff(corpse.x-Math.sin(corpse.yaw)*i*.35+rs()*4,corpse.y+.5,corpse.z-Math.cos(corpse.yaw)*i*.35+rs()*4,rs()*8,5+Math.random()*5,rs()*8,.9,.9,'#cbbcd9',-16)}if(corpse.t>7||G.grace>0){corpse=null;CM.visible=false}}
  let ri=0;for(const s of G.shots){if(ri>=60)break;const g=RK[ri++];g.visible=true;g.position.set(s.x,s.y,s.z);g.lookAt(s.x+s.vx,s.y+s.vy,s.z+s.vz);g.scale.setScalar(s.big?3.4:s.back?2:G.P[s.o].boss?3:hs(G.P[s.o]).size||1.35);g.userData.n.material.color.set(col(s.o)).convertSRGBToLinear();
    if(!still())puff(s.x,s.y,s.z,rs()*.6,rs()*.6,rs()*.6,s.big?.6:G.P[s.o].k===1?.13:.24,.45,(c=>c[Math.random()*c.length|0])(Cosmetics.trails[looks[s.o][0]].colors))}
  for(;ri<60;ri++)RK[ri].visible=false;const bz=b&&b.beam&&b.beam.ex!=null?b.beam:null;LZ.forEach((m,i)=>{m.visible=!!bz;if(!bz)return;const l=Math.hypot(bz.ex-bz.ox,bz.ey-bz.oy,bz.ez-bz.oz),w=1+Math.sin(t*60+i)*.15;m.position.set((bz.ex+bz.ox)/2,(bz.ey+bz.oy)/2,(bz.ez+bz.oz)/2);m.lookAt(bz.ex,bz.ey,bz.ez);m.scale.set(w,w,l)});
  if(b&&b.rage&&!still()&&Math.random()<.7)puff(b.x+rs()*4,b.y+4+Math.random()*9,b.z+rs()*4,0,5,0,.35,.7,Math.random()<.5?'#ff5a36':'#ffcf3f');
  DM.forEach((m,i)=>{const o=G.domes[i];m.visible=!!o;if(o){m.position.set(o.x,o.y,o.z);m.scale.setScalar(o.R*Math.min(1,(4-o.t)*6+.1))}});
  let z=0;U.zs.value.forEach(a=>a.set(0,0,0,0));if(b){const c=b.cast;if(c&&c.x!=null)U.zs.value[z++].set(c.x,c.z,c.R,c.t/c.wind*(c.k==='dash'?.35:1));if(b.leap)U.zs.value[z++].set(b.leap.x,b.leap.z,bs(b).dash.R,.35+.65*b.leap.t/bs(b).dash.air)}
  if(b&&b.beam&&b.beam.ex!=null)U.zs.value[z++].set(b.beam.ex,b.beam.ez,bs(b).jump.R,1);
  U.rs.value.forEach((a,i)=>{const r=G.rings[i];r&&r.r>0?a.set(r.x,r.z,r.r,0):a.set(0,0,-9,0)});U.ps.value.forEach((a,i)=>{const o=G.pools[i];o?a.set(o.x,o.z,o.R,Math.min(1,o.t)):a.set(0,0,0,0)});U.th.value=G.phase==='throne'?1:0;
  throneBeam.visible=G.phase==='throne';if(throneBeam.visible){const m=G.P.reduce((a,q)=>q.claim>a.claim?q:a);throneBeam.material.color.set(m.claim>.1?col(m.i):'#ff8a5c');throneBeam.material.opacity=.2+.35*m.claim/T.claim}
  PM.count=NP;for(let i=0;i<NP;i++){const q=PP[i];if(q.t>0&&!still()){q.t-=dt;q.vy+=q.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;const f=1-2.4*dt;q.vx*=f;q.vz*=f}dm.position.set(q.x||0,q.y||-99,q.z||0);dm.scale.setScalar(q.t>0?q.s*Math.sqrt(q.t/q.m)*Math.min(1,Math.max(0,(dm.position.distanceTo(cam.position)-q.s-2)/7)):0);dm.updateMatrix();PM.setMatrixAt(i,dm.matrix)}PM.instanceMatrix.needsUpdate=true;
  // camera
  const d=dir(),big=p.boss?Math.max(.14,BM.scale.x):0,back=p.boss?6.5+19*big:6.2,up=p.boss?2.3+13.5*big:2.9,side=p.boss?1+6*big:1.1;
  let tx=p.x,ty=p.leap&&p.leap.under?H(p.x,p.z):p.y,tz=p.z;if(p.out&&corpse){tx=corpse.x;tz=corpse.z;ty=corpse.y+6}
  if(Math.abs(cy-ty)>9)cy=ty;cy+=(ty-cy)*Math.min(1,dt*(p.air?22:12));const fx0=tx-Math.cos(yaw)*side,fz=tz+Math.sin(yaw)*side,fy=cy+up;let L=0;
  for(let i=1;i<=12;i++){const l=back*i/12,x=fx0-d.x*l,y=fy-d.y*l,z2=fz-d.z*l;const g=H(x,z2);if(y<g+.35||!p.boss&&g>p.y+.7&&y<g+1.9||inPil(x,z2,.4)||Math.hypot(x,z2)>T.R+(p.boss?14:0))break;L=l}
  L=Math.max(L,p.boss?8:1.2);cam.position.set(fx0-d.x*L,fy-d.y*L,fz-d.z*L);cam.lookAt(cam.position.x+d.x,cam.position.y+d.y,cam.position.z+d.z);
  if(!still())shake*=Math.exp(-6*dt);shake=Math.min(shake,2.5);const q=matchMedia('(prefers-reduced-motion:reduce)').matches?0:shake*.022;cam.rotation.z+=0;cam.rotateX(Math.sin(t*71)*q);cam.rotateY(Math.sin(t*57)*q);
  const f1=p.boss?20:28;sun.target.position.set(p.x+Math.sin(yaw)*f1,0,p.z+Math.cos(yaw)*f1);sun.position.copy(sun.target.position).add(v.set(-75,62,82));
  hud(p,b,dt,cs,ch);numbersDraw(dt,cs,ch);rn.render(sc,cam)}
const sd=[...$('#score').children];
function hud(p,b,dt,w,h){sd.forEach((d,i)=>{const q=G.P[i];d.firstChild.textContent=`${i===me?'You':who(i)} ${Math.floor(q.score)}s`;d.querySelector('b').style.width=q.score/T.win*100+'%';d.querySelector('b').style.background=col(i)});
  $('#boss').hidden=!b;if(b){$('#boss b').style.width=b.hp/b.max*100+'%';$('#boss').className=b.rage?'rage':''}
  $('#hp span').textContent=Math.ceil(p.hp);$('#hp b').style.width=p.hp/p.max*100+'%';
  hitT-=dt;headT-=dt;hurtT=Math.max(0,hurtT-dt*1.8);$('#cross').className=headT>0?'head':hitT>0?'hit':!p.boss&&p.ch&&!p.ch.free?'lock':'';$('#hurt').style.opacity=hurtT*.8;
  const c=G.P.find(q=>q.claim>.3);$('#msg').textContent=net&&net.note?net.note:paused?(coarse?'Paused. Tap to resume':net?'Click to keep playing':'Paused. Click to resume'):p.dead?`Back in ${Math.ceil(p.dead)}`:G.msgT>0?G.P.reduce((m,q,i)=>m.startsWith(hs(q).n+' ')?who(i)+m.slice(hs(q).n.length):m,G.msg):G.phase==='throne'&&c?`${c.i===me?'You are':who(c.i)+' is'} taking the throne`:p.out?'You have fallen':!locked&&!coarse?'Click to aim':p.ch&&p.ch.free&&b&&flat(p,b)-BOSS.r>hs(p).range&&Math.abs(turnTo(p.yaw,yawTo(p,b)))<.3?'Too far for the beam':'';$('#quit').hidden=!paused;
  const n=p.boss?['fire','skill','dash','jump'].map(k=>bs(p)[k].n+(k==='skill'&&bs(p).full?` ${Math.round(p.charge*100)}%`:'')):['Fire',hs(p).sk,'Dash','Jump'],m=p.boss?['fire','skill','dash','jump'].map(k=>bs(p)[k].cd+bs(p)[k].wind):[hs(p).cd,hs(p).scd,T.dashCd,1],ky=['Left click','Right click','Shift','Space'],E=escOf(p);n.push(E.n);ky.push(p.et>0?'Active':p.esc?'Q, once':'Used');
  btn.forEach((e,i)=>{const s=n[i]+'<br><small>'+ky[i]+'</small>';if(e._s!==s)e.lastChild.innerHTML=e._s=s;const u=i===0&&!p.boss&&hs(p).use;const on=i===4&&p.et>0;e.classList.toggle('used',i===4&&!p.esc&&!on);e.firstChild.className=u||on?'heat':'';e.firstChild.style.width=Math.min(1,i===4?(on?p.et/E.t:0):u?u(p):p.cd[e.dataset.a]/m[i])*100+'%'});
  tags.forEach((e,i)=>{const q=G.P[i];let s=false;if(i===4){const th=G.phase==='throne';s=th||b&&b!==p;th?v.set(0,T.top+11,0):b&&v.set(b.x,b.y+19,b.z)}else if(q&&i!==me&&alive(q)&&!q.boss){s=true;v.set(q.x,q.y+2.7,q.z)}
    if(s){v.project(cam);if(i===4){if(v.z>1){v.x=v.x>0?-1:1;v.y=0}if(b&&v.z<1&&Math.abs(v.x)<.95)s=false;v.x=Math.max(-.9,Math.min(.9,v.x));v.y=Math.max(-.5,Math.min(.62,v.y))}else s=v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1}e.hidden=!s;if(!s)return;e.style.transform=`translate(${(v.x+1)*w/2}px,${(1-v.y)*h/2-26}px)`;const tx=i===4?(G.phase==='throne'?'Throne':b?bs(b).n:'Boss'):who(i);if(e._t!==tx)e.firstChild.textContent=e._t=tx;e.lastChild.hidden=i===4;if(q)e.querySelector('b').style.width=q.hp/q.max*100+'%'})}
// Everything the rest of the page may know about a finished match. Shape: docs/BLOCKS.md, "game".
function matchResult(){const from=net&&net.base&&net.base[me],mine=Object.fromEntries(STATS.map((k,n)=>{const v=statOf(G.P[me])[n],b=from?from[n]:0;return[k,k==='best'?(v>b?v:0):Math.max(0,v-b)]})),r=G.reigns;
  return{winner:G.winner,seconds:G.t,reigns:net&&net.sum?{count:net.sum[0],longest:net.sum[2]}:{count:r.length,longest:Math.round(Math.max(...r))},seats:net?[...net.seats]:null,
    mine:{...mine,hero:G.P[me].k,won:G.winner===me},players:G.P.map((p,i)=>({name:net?who(i):i===me?'You':hs(p).n,hero:p.k,you:i===me,...Object.fromEntries(STATS.map((k,n)=>[k,statOf(p)[n]]))}))}}
function closeMatch(){run=false;clear();if(document.pointerLockElement)document.exitPointerLock();$('#hud').hidden=true;$('#menu').hidden=false}
function end(){const r=matchResult();closeMatch();netEnd();Bus.emit('match:end',r)}
function leaveMatch(why){closeMatch();netAbandon();Bus.emit('match:stop',{why})}
// Solo match; this player sits in seat 0. opener = seat that opens as the boss, null = a random bot. picks: see newGame.
function begin(opener,picks){net=null;audio();me=0;looks.forEach((l,i)=>setLook(i,i===me?myLook:null));newGame(opener==null?1+Math.floor(Math.random()*3):opener,me,picks);show(G.P[me].boss)}
function show(boss){yaw=yawTo(G.P[me],C0);if(boss)yaw=0;pitch=boss?-.25:.05;cy=G.P[me].y;corpse=null;for(const m of CMS)m.visible=false;clear();shake=0;paused=false;run=true;$('#menu').hidden=true;$('#hud').hidden=false;document.activeElement.blur();if(!coarse)lock();Bus.emit('match:start')}
let last=0,ticked=0,undrawn=false,acc=0,wasB=null;
function facing(gone){const p=G.P[me];if(gone&&alive(p)&&!p.boss){yaw=yawTo(p,C0);pitch=.05}if(p.boss!==wasB){wasB=p.boss;pitch=wasB?-.2:.05}}
const idle=()=>({mx:0,mz:0,yaw,pitch,aim:{x:0,y:0,z:0}});
let jumpT=0;
function advance(dt){if(!run||still())return;
  if(net&&net.role==='join')return joinTick(dt);
  acc+=dt;const I=paused?idle():input(),all={[me]:I};if(net)hostInputs(all);
  while(acc>=1/60&&run){acc-=1/60;const o=G.P[me].out||G.P[me].dead;step(1/60,all);facing(o);I.jump=I.jump&&G.P[me].boss;if(net)hostLog();if(G.winner!=null){if(net)hostSend(true);end()}}
  if(net)hostSend()}
function loop(t){const dt=Math.min(.1,(t-last)/1000||0);last=t;advance(dt);
  const c=run&&net&&net.role==='join';if(c)joinView(dt);
  render(dt,t/1000);if(c)joinUnview();requestAnimationFrame(loop)}
