// ==== Online play. One browser (the host) runs the match; the others send input and draw what it reports. ====
// Everything travels as presence: absolute state, latest wins, 4 KiB at most. Other people's values are untrusted.
let room=null,roomDead=false;const RT=x=>Math.round(x),N=(v,m)=>Number.isFinite(v)?Math.max(-m,Math.min(m,v)):0,KS=['fire','skill','dash','jump'],
  FK=['boom','shoot','pound','die','dash','pulse','crown','fall','hit','wind','burn','swat','roar','feed','trace','rail','tick','soak','pull','hatch','pop','heal','esc','blink'],nm=v=>typeof v==='string'?v.replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,14):'';
const people=()=>room?room.peers().filter(p=>p.kind==='viewer'):[],mine=()=>people().find(p=>p.sameTab);
const liveHost=()=>people().filter(p=>!p.sameTab&&p.presence.hs&&p.presence.hs.w==null&&Array.isArray(p.presence.hs.s)).sort((a,b)=>N(a.presence.hs.t0,1e15)-N(b.presence.hs.t0,1e15))[0];
const nick=()=>nm($('#nick').value)||'Player';
// ---- what the rest of the page may use: the net* functions. The full contract is in docs/BLOCKS.md. ----
let pend=false,shared={};// pend = ready: join by itself as soon as the match is live
const heroNo=v=>Math.max(0,N(v,HERO.length-1)|0),bossNo=v=>Math.max(0,N(v,BOSSES.length-1)|0),
  // upgrade numbers from another player: one per hero, then one per boss
  gearOf=v=>[...HMOD,...BMOD].map((l,i)=>Array.isArray(v)&&Number.isInteger(v[i])&&v[i]>=0&&v[i]<l.length?v[i]:-1),isHost=p=>room.hub?p.sameTab:p.peer===PRE+room.code;
function netLobby(){if(!room)return null;const P=people(),h=P.find(isHost),q=h?h.presence:{};
  return{hub:room.hub,connected:room.connected(),why:room.why,link:location.href.split('#')[0]+'#'+room.code,live:!room.hub&&!!liveHost(),countdown:Math.max(0,N(q.cd,60)|0),
    wins:(Array.isArray(q.tl)?q.tl:[]).slice(0,12).filter(Array.isArray).map(e=>[String(e[0]),Math.max(0,N(e[1],999)|0)]),
    people:P.map(p=>({id:p.peer,name:nm(p.presence.n)||'Player',want:heroNo(p.presence.h),boss:bossNo(p.presence.b),gear:gearOf(p.presence.g),ready:!!p.presence.r,host:isHost(p),me:!!p.sameTab}))}}
const netShare=o=>{for(const k in o)o[k]===null?delete shared[k]:shared[k]=o[k];if(room)room.presence(o).catch(()=>{})};
const netWant=(h,b)=>netShare({h,b});
const netReady=on=>{pend=!!on&&!!room&&!room.hub;netShare({r:pend?1:null});lobby()};
const netCreate=()=>{if(room)return;const code=rid(7);store('throne-own',code);history.replaceState(null,'','#'+code);enter(code,true)};
const netJoin=()=>{const h=room&&liveHost();if(h)joinMatch(h)};
const netLeave=()=>{store('throne-own','');location.href=location.pathname};
function lobby(){if(!room)return;if(pend){const h=liveHost();if(h&&room.connected()){pend=false;return joinMatch(h)}}Bus.emit('lobby:change')}
try{$('#nick').value=localStorage.getItem('throne-nick')||''}catch(e){}
$('#nick').oninput=()=>{try{localStorage.setItem('throne-nick',$('#nick').value)}catch(e){}room&&room.presence({n:nick()}).catch(()=>{})};
$('#nick').onkeydown=e=>{if(e.key==='Enter')$('#gnet').click()};
// Connection. The player who creates the link is the hub; everyone else connects straight to that browser (WebRTC).
// Two independent routes introduce the browsers to each other, and the first that works wins:
//   1. /api/signal on this site, which ad blockers leave alone
//   2. the public PeerJS server (set PEER to use your own, e.g. {host:'peer.example.com',port:443,path:'/',secure:true})
const PEER=window.PEER_OPTS||{},PRE='throne-arena-v1-',AB='abcdefghjkmnpqrstuvwxyz23456789',rid=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>AB[v%AB.length]).join(''),
  clean=o=>{const c={};if(o&&typeof o==='object')for(const k of['n','h','b','g','j','in','r','c'])if(o[k]!=null)c[k]=o[k];return c};
const ICE=()=>({iceServers:[...((window.peerjs&&peerjs.util.defaultConfig.iceServers)||[{urls:'stun:stun.l.google.com:19302'}]),{urls:'stun:stun.cloudflare.com:3478'}]});
const signal=async(q,body)=>{const r=await fetch('/api/signal'+q,body?{method:'POST',body:JSON.stringify(body)}:{cache:'no-store'});if(!r.ok)throw Error('site '+r.status);return r.json()};
const gathered=pc=>new Promise(ok=>{if(pc.iceGatheringState==='complete')return ok();const t=setTimeout(ok,2500);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);ok()}})});
// a raw data channel, given the few members of a PeerJS connection that openRoom uses
function wrap(pc,dc,id){const h={};let gone=false;const end=()=>{if(!gone){gone=true;try{pc.close()}catch(e){}h.close&&h.close()}};
  dc.onopen=()=>h.open&&h.open();dc.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}h.data&&h.data(m)};dc.onclose=end;pc.onconnectionstatechange=()=>{if(/failed|closed/.test(pc.connectionState))end()};
  return{peer:id,dataChannel:dc,get open(){return dc.readyState==='open'},send:o=>dc.send(JSON.stringify(o)),on:(e,f)=>{h[e]=f;if(e==='open'&&dc.readyState==='open')f()},close:end}}
function openRoom(code,hub){let peer=null,up=false,seq=0,mineP={},link=null,heard=0,peerErr='',siteErr='',myId=hub?PRE+code:'',list=[];const cons=new Map(),hs=[],cs=[],ways=new Set(),R={hub,why:'',code},wait=ms=>new Promise(r=>setTimeout(r,ms));
  const build=()=>{if(hub)list=[{peer:myId,kind:'viewer',sameTab:true,presence:mineP},...[...cons.values()].filter(c=>c.p).map(c=>({peer:c.id,kind:'viewer',sameTab:false,presence:c.p}))];hs.forEach(f=>f())};
  const state=v=>{if(up!==v){up=v;cs.forEach(f=>f(v))}build()};
  const put=(c,m)=>{const d=c.dataChannel;if(c.open&&(!d||d.bufferedAmount<60000))try{c.send(m)}catch(e){}};
  const push=()=>{if(hub){const L=list.slice(1).map(p=>[p.peer,{n:p.presence.n,h:p.presence.h,b:p.presence.b,g:p.presence.g,j:p.presence.j,r:p.presence.r}]),m={q:++seq,p:mineP,L};cons.forEach(c=>put(c.c,m))}else if(link)put(link,{q:++seq,p:mineP})};
  const way=(k,on)=>{on?ways.add(k):ways.delete(k);if(hub){R.why=ways.size?'':`Could not reach a connection service (${[siteErr,peerErr].filter(Boolean).join(', ')||'no answer'}). Trying again.`;state(ways.size>0)}};
  // hub: a browser wants in
  const accept=c=>{if(cons.size>=12)return c.on('open',()=>c.close());const o={c,id:c.peer,p:null,q:0,at:Date.now()};
    c.on('open',()=>{cons.set(c.peer,o);build();push()});c.on('data',m=>{if(!m||typeof m!=='object'||!(m.q>o.q))return;o.q=m.q;o.at=Date.now();o.p=clean(m.p);build()});c.on('close',()=>{if(cons.get(c.peer)===o){cons.delete(c.peer);build()}})};
  // guest: the first open connection becomes the link, later ones are dropped
  const offer=(c,id)=>{let last=0;c.on('open',()=>{if(link&&link!==c)return c.close();link=c;myId=id;heard=Date.now();R.why='';push()});
    c.on('data',m=>{if(c!==link||!m||typeof m!=='object')return;heard=Date.now();if(!(m.q>last))return;last=m.q;
      list=[{peer:PRE+code,kind:'viewer',sameTab:false,presence:m.p&&typeof m.p==='object'?m.p:{}},{peer:myId,kind:'viewer',sameTab:true,presence:mineP},...(Array.isArray(m.L)?m.L:[]).slice(0,12).filter(e=>Array.isArray(e)&&e[0]!==myId).map(e=>({peer:String(e[0]),kind:'viewer',sameTab:false,presence:clean(e[1])}))];if(!up)state(true);else hs.forEach(f=>f())});
    c.on('close',()=>{if(c===link)drop('The connection closed. Trying again.')})};
  const drop=why=>{const c=link;link=null;list=[];R.why=why;if(c)try{c.close()}catch(e){}state(false)};
  // route 1: this site
  async function siteHub(){const seen=new Set();for(;;){try{const{o}=await signal('?c='+code);siteErr='';if(!ways.has('site'))way('site',true);for(const f of o||[])if(!seen.has(f.g)){seen.add(f.g);answer(f).catch(()=>{})}}catch(e){siteErr=e.message.slice(0,40);way('site',false)}
    await wait([...cons.values()].filter(c=>c.p).length>=3?9000:siteErr?6000:2500)}}
  async function answer(f){const pc=new RTCPeerConnection(ICE());pc.ondatachannel=e=>accept(wrap(pc,e.channel,f.g));await pc.setRemoteDescription({type:'offer',sdp:f.s});await pc.setLocalDescription(await pc.createAnswer());await gathered(pc);await signal('',{c:code,g:f.g,s:pc.localDescription.sdp,a:1});setTimeout(()=>{if(!/connected/.test(pc.connectionState))pc.close()},30000)}
  async function siteGuest(){for(;;){if(!link){const g=rid(14),pc=new RTCPeerConnection(ICE());let got=null;
        try{const c=wrap(pc,pc.createDataChannel('game',{ordered:false,maxRetransmits:0}),g);offer(c,g);await pc.setLocalDescription(await pc.createOffer());await gathered(pc);await signal('',{c:code,g,s:pc.localDescription.sdp});siteErr='';
          for(let i=0;i<14&&!link&&!got;i++){await wait(1100);got=(await signal('?c='+code+'&g='+g)).s}
          if(got&&!link){await pc.setRemoteDescription({type:'answer',sdp:got});for(let i=0;i<24&&!link;i++)await wait(500)}
        }catch(e){siteErr=e.message.slice(0,40)}
        if(!link||link.peer!==g)try{pc.close()}catch(e){}
        if(!link){R.why=got?'Found the host, but a network is blocking the direct connection. Trying again.':siteErr&&peerErr&&peerErr!=='peer-unavailable'?`Could not reach a connection service (${siteErr}, ${peerErr}). Trying again.`:'The host is not here right now. Trying again.';build()}}
      await wait(1500)}}
  // route 2: PeerJS
  function peerRoute(){if(typeof Peer==='undefined'){peerErr='blocked';return}if(!hub&&link)return setTimeout(peerRoute,4000);const p=peer=hub?new Peer(PRE+code,PEER):new Peer(PEER);let over=false;
    const again=ms=>{if(over)return;over=true;try{p.destroy()}catch(e){}if(hub)way('peer',false);setTimeout(peerRoute,ms)};
    p.on('open',id=>{peerErr='';if(hub)way('peer',true);else if(link)again(4000);else{const c=p.connect(PRE+code,{serialization:'json',reliable:false});offer(c,id);const chk=()=>{if(over)return;link===c?setTimeout(chk,3000):again(3000)};setTimeout(chk,9000)}});
    p.on('connection',c=>hub?accept(c):c.close());
    p.on('disconnected',()=>{if(hub&&!over)again(4000)});
    p.on('error',e=>{peerErr=e.type;if(!hub&&link&&link.provider===p)return;again(e.type==='peer-unavailable'||e.type==='unavailable-id'?3000:8000)})}
  setInterval(()=>{const n=Date.now();push();if(hub)cons.forEach((c,k)=>{if(n-c.at>9000){try{c.c.close()}catch(e){}cons.delete(k);build()}});else if(link&&n-heard>9000)drop('No connection to the host. Trying again.')},1000);
  addEventListener('pagehide',()=>{try{peer&&peer.destroy()}catch(e){}try{link&&link.close()}catch(e){}});
  Object.assign(R,{peers:()=>list,connected:()=>up,onPeers:f=>hs.push(f),onConnection:f=>cs.push(f),presence:async p=>{mineP={...mineP,...p};for(const k in mineP)if(mineP[k]===null)delete mineP[k];const m=list.find(q=>q.sameTab);if(m)m.presence=mineP;push()}});
  if(typeof RTCPeerConnection==='undefined')R.why='This browser cannot connect to other players.';else{hub?siteHub():siteGuest();peerRoute()}return R}
function enter(code,hub){room=openRoom(code,hub);room.presence({n:nick(),...shared});room.onPeers(()=>{if(!run)lobby()});room.onConnection(()=>{if(!run)lobby()});lobby()}
const store=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch(e){return null}};
$('#copy').onclick=async()=>{const l=$('#link');l.select();try{await navigator.clipboard.writeText(l.value)}catch(e){try{document.execCommand('copy')}catch(x){}}$('#copy').textContent='Copied';setTimeout(()=>$('#copy').textContent='Copy link',1500)};
const joinMatch=h=>{net={role:'join',host:h.peer,names:[],id:null,seen:0,fq:-1,log:[],ex:0,ey:0,ez:0,at:performance.now(),fcd:0,note:''};netShare({n:nick(),j:1,r:null});if(!coarse)lock();waitSeat()};
{const c=location.hash.slice(1).toLowerCase();if(/^[a-z0-9]{5,12}$/.test(c))enter(c,store('throne-own')===c)}
addEventListener('hashchange',()=>location.reload());
// ---- host ----
// seats = four player ids or nulls (see party block), opener = seat that opens as the boss, or null for a random one, picks: see newGame.
// Seats are held for a few seconds, because the others need a moment to notice that the match is on.
const HOLD=6000;
function netHost(seats,opener,picks){const m=mine(),P=people();me=Math.max(0,seats.indexOf(m&&m.peer));newGame(opener==null?(me+1+Math.floor(Math.random()*3))%4:opener,me,picks);seats=[...seats];seats[me]=m?m.peer:'me';
  net={role:'host',id:Math.random().toString(36).slice(2,8),t0:Date.now(),born:performance.now(),seats,names:seats.map((id,i)=>{const p=P.find(q=>q.peer===id);return i===me?nick():p?nm(p.presence.n)||'Player':null}),base:[null,null,null,null],rx:{},log:[],fq:0,sent:0,note:''};
  looks.forEach((l,i)=>setLook(i,i===me?myLook:null));netShare({n:nick(),j:null,in:null,cd:null});show(G.P[me].boss)}
function hostInputs(all){const P=people(),now=performance.now();
  net.seats.forEach((id,i)=>{if(id&&i!==me&&!P.some(p=>p.peer===id&&(p.presence.j||now-net.born<HOLD))){net.seats[i]=net.names[i]=net.base[i]=null;setLook(i,null)}});
  for(const p of P){if(p.sameTab||!p.presence.j)continue;let i=net.seats.indexOf(p.peer);
    if(i<0){const h=heroNo(p.presence.h);i=net.seats.findIndex((s,n)=>s===null&&G.P[n].k===h);if(i<0)i=net.seats.indexOf(null);if(i<0)continue;net.seats[i]=p.peer;net.rx[i]=null;G.P[i].gear=gearOf(p.presence.g);setHero(G.P[i],h);G.P[i].b=bossNo(p.presence.b)}
    if(!net.base[i])net.base[i]=statOf(G.P[i]);setLook(i,p.presence.c);// a bot may have played this seat: only what comes after counts for the player
   
    net.names[i]=nm(p.presence.n)||'Player';const a=p.presence.in;if(!Array.isArray(a)){all[i]={mx:0,mz:0,yaw:G.P[i].yaw,pitch:0,aim:{x:0,y:0,z:0}};continue}
    const r=net.rx[i];if(!r||r.a!==a[0])net.rx[i]={a:N(a[0],1e12),t:now};
    if(now-net.rx[i].t>5000)continue;// silent for 5 s: a bot plays the seat until they return
    const b=N(a[8],31)|0;all[i]={mx:N(a[1],100)/100,mz:N(a[2],100)/100,yaw:N(a[3],1e6)/1000,pitch:N(a[4],1500)/1000,aim:{x:N(a[5],3000)/10,y:N(a[6],3000)/10,z:N(a[7],3000)/10},fire:!!(b&1),skill:!!(b&2),dash:!!(b&4),jump:!!(b&8),esc:!!(b&16)}}}
function hostLog(){const now=performance.now();for(const f of G.fx)if(!f.sent){f.sent=1;if(f.k==='wind')continue;net.log.push({t:now,a:[FK.indexOf(f.k),RT(f.x||0),RT((f.y||0)*2),RT(f.z||0),RT(f.R||0),f.i||0,f.o||0,f.q||0,RT(f.d||0),RT((f.yaw||0)*100),(f.big?1:0)|(f.heal?2:0)]});net.fq++}
  if(undrawn)G.fx=[]}
function hostSend(force){const now=performance.now();if(!force&&now-net.sent<32)return;net.sent=now;while(net.log.length&&now-net.log[0].t>220)net.log.shift();
  const P=G.P.map((p,i)=>{const r=net.rx[i],c=p.cast,l=p.leap,b=p.beam;return[(p.boss?1:0)|(p.out?2:0)|(p.air?4:0)|(p.rage?8:0),RT(p.hp),RT(p.x*100),RT(p.y*100),RT(p.z*100),RT(p.yaw*1000),RT(p.pitch*100),RT(p.vx*10),RT(p.vy*10),RT(p.vz*10),RT(p.dead*10),RT(p.claim*100),RT(p.score*10),RT(p.dashT*100),RT(p.inv*100),
    KS.map(k=>RT(p.cd[k]*10)),r&&net.seats[i]?[r.a,RT(now-r.t)]:0,c?[KS.indexOf(c.k),RT(c.t*100),c.x==null?0:RT(c.x*10),c.z==null?0:RT(c.z*10),RT((c.R||0)*10)]:0,l?[l.x,l.z,l.x0,l.z0,l.y0,l.t,l.under||0].map(v=>RT(v*100)):0,b&&b.ex!=null?[b.ox,b.oy,b.oz,b.ex,b.ey,b.ez].map(v=>RT(v*10)):0,RT((p.dx||0)*100),RT((p.dz||0)*100),p.crowns,p.k,p.form,[RT(p.heat*100),RT(p.charge*100),RT(p.ramp*100),p.chg?RT(p.chg.t/p.chg.len*100)+1:0],p.ch?[p.ch.x,p.ch.y,p.ch.z,p.ch.free?.1:0].map(v=>RT(v*10)):0,p.rush?[p.rush.t,p.rush.dx,p.rush.dz].map(v=>RT(v*100)):0,p.gear[p.k],p.fm,p.esc?1:0,RT(p.et*100)]});
  let S=G.shots.map(q=>[q.o,(q.big?1:0)|(q.back?2:0),RT(q.x*10),RT(q.y*10),RT(q.z*10),RT(q.vx),RT(q.vy),RT(q.vz)]),F=net.log.map(l=>l.a);
  const hs={id:net.id,t0:net.t0,n0:RT(now),s:net.seats,n:net.names,lk:looks,ph:G.phase==='throne'?1:0,gr:RT(G.grace*100),m:G.msg,mt:RT(G.msgT*10),t:RT(G.t*10),P,S,R:G.rings.filter(q=>q.r>-2).map(q=>[RT(q.x*10),RT(q.z*10),RT(q.r*10)]),D:G.domes.map(q=>[q.x,q.y,q.z,q.t].map(v=>RT(v*10))),U:G.husks.map(q=>[q.x,q.y,q.z,q.vx,q.vz].map(v=>RT(v*10))),A:G.pools.map(q=>[q.x,q.z,q.t].map(v=>RT(v*10))),fq:net.fq,F};
  if(G.winner!=null){hs.w=G.winner;hs.g=[G.reigns.length,...[G.reigns.reduce((a,b)=>a+b,0)/G.reigns.length,Math.max(...G.reigns)].map(RT)];hs.st=G.P.map(statOf);hs.bs=net.base}
  while(JSON.stringify(hs).length>9000&&(hs.F.length||hs.S.length)){if(hs.F.length>8)hs.F=hs.F.slice(-Math.floor(hs.F.length*.7));else if(hs.S.length)hs.S=hs.S.slice(Math.ceil(hs.S.length*.25));else hs.F=[]}
  room.presence({hs}).catch(()=>{})}
// A hidden tab or covered window gets no animation frames; a worker's clock then keeps the match running.
try{const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'])));w.onmessage=()=>{const n=performance.now();if(run&&net&&n-last>90){let d=Math.min(.5,(n-Math.max(last,ticked))/1000);ticked=n;undrawn=true;for(;d>0&&run;d-=.1)advance(Math.min(.1,d));undrawn=false}}}catch(e){}
// ---- joined player ----
const hostState=()=>{const h=people().find(p=>p.peer===net.host);return h&&h.presence.hs&&Array.isArray(h.presence.hs.P)?h.presence.hs:null};
function waitSeat(){if(!net||net.role!=='join'||run)return;const h=hostState(),m=mine();if(!h&&performance.now()-net.at<8000)return setTimeout(waitSeat,150);if(!h||h.w!=null)return netStop('That match has ended');
  const i=m?h.s.indexOf(m.peer):-1;if(i<0){return setTimeout(waitSeat,150)}
  me=i;newGame((i+1)%4,i);G.fx=[];net.id=h.id;take(h,true);show(G.P[me].boss)}
function take(h,first){const now=performance.now(),p=G.P[me],old={x:p.x,y:p.y,z:p.z,gone:p.out||p.dead};net.at=now;net.seen=h.n0;if(Array.isArray(h.n))net.names=h.n.slice(0,4).map(v=>nm(v)||null);
  for(let i=0;i<4;i++)setLook(i,i===me?myLook:h.lk&&h.lk[i]);
  G.phase=h.ph?'throne':'fight';G.grace=N(h.gr,1e3)/100;G.msg=String(h.m||'').slice(0,60);G.msgT=N(h.mt,100)/10;G.t=N(h.t,1e6)/10;
  h.P.slice(0,4).forEach((a,i)=>{const q=G.P[i],f=a[0]|0,wb=q.boss,v=k=>N(a[k],1e7);q.boss=!!(f&1);q.out=!!(f&2);q.rage=!!(f&8);q.k=heroNo(a[23]);q.form=bossNo(a[24]);q.gear=PLAIN();q.gear[q.k]=N(a[28],9)|0;q.fm=N(a[29],9)|0;q.esc=a[30]?1:0;q.et=Math.max(0,N(a[31],1e3))/100;const w=a[25]||[];q.heat=N(w[0],100)/100;q.charge=N(w[1],100)/100;q.ramp=N(w[2],100)/100;q.chg=w[3]?{t:N(w[3]-1,100)/100,len:1}:null;q.ch=Array.isArray(a[26])?{x:N(a[26][0],2e3)/10,y:N(a[26][1],2e3)/10,z:N(a[26][2],2e3)/10,free:a[26][3]?1:0}:null;q.rush=Array.isArray(a[27])?{t:N(a[27][0],1e3)/100,dx:N(a[27][1],100)/100,dz:N(a[27][2],100)/100,hit:[]}:null;const hp=v(1);if(hp<q.hp&&!first)q.flash=.1;q.hp=hp;q.max=q.boss?bs(q).hp:hs(q).hp;q.dead=v(10)/10;q.claim=v(11)/100;q.score=v(12)/10;q.crowns=v(22)|0;q.inv=v(14)/100;
    q.s={x:v(2)/100,y:v(3)/100,z:v(4)/100,yaw:v(5)/1000,pitch:v(6)/100,vx:v(7)/10,vy:v(8)/10,vz:v(9)/10};KS.forEach((k,n)=>q.cd[k]=N(a[15]&&a[15][n],1e4)/10);
    const c=a[17],l=a[18],b=a[19];q.cast=Array.isArray(c)&&KS[c[0]]?{k:KS[c[0]],t:N(c[1],1e4)/100,wind:bs(q)[KS[c[0]]].wind,R:N(c[4],600)/10,x:bs(q)[KS[c[0]]].at?N(c[2],2e3)/10:null,z:N(c[3],2e3)/10}:null;
    if(q.cast)q.cast.t0=q.cast.t;q.leap=Array.isArray(l)?Object.fromEntries(['x','z','x0','z0','y0','t','under'].map((k,n)=>[k,N(l[n],2e4)/100])):null;q.beam=Array.isArray(b)?Object.fromEntries(['ox','oy','oz','ex','ey','ez'].map((k,n)=>[k,N(b[n],3e3)/10])):null;
    if(i===me){Object.assign(q,q.s,{yaw:q.boss&&bs(q).turn?q.s.yaw:yaw,pitch,air:!!(f&4),dashT:v(13)/100,dx:v(20)/100,dz:v(21)/100});const k=a[16];if(Array.isArray(k)){const from=N(k[0],1e12)+N(k[1],1e5);net.log=net.log.filter(o=>o.t>from&&now-o.t<700);if(alive(q)&&G.grace<=0||!q.boss){G.quiet=1;for(const o of net.log)local(q,o.I,1/60);G.quiet=0}}
      const ex=old.x+net.ex-q.x,ey=old.y+net.ey-q.y,ez=old.z+net.ez-q.z;if(first||old.gone||wb!==q.boss||Math.hypot(ex,ey,ez)>9)net.ex=net.ey=net.ez=0;else{net.ex=ex;net.ey=ey;net.ez=ez}}
    else if(first||Math.hypot(q.x-q.s.x,q.z-q.s.z)>14||wb!==q.boss)Object.assign(q,q.s)});
  net.S=(h.S||[]).slice(0,90).map(a=>({o:N(a[0],3)|0,big:a[1]&1,back:a[1]&2,x:N(a[2],2e3)/10,y:N(a[3],3e3)/10,z:N(a[4],2e3)/10,vx:N(a[5],200),vy:N(a[6],200),vz:N(a[7],200)}));
  net.R=(h.R||[]).slice(0,5).map(a=>({x:N(a[0],2e3)/10,z:N(a[1],2e3)/10,r:N(a[2],2e3)/10}));G.domes=(h.D||[]).slice(0,2).map(a=>({x:N(a[0],2e3)/10,y:N(a[1],500)/10,z:N(a[2],2e3)/10,t:N(a[3],40)/10,R:6.5}));
  net.U=(h.U||[]).slice(0,12).map(a=>({husk:1,x:N(a[0],2e3)/10,y:N(a[1],500)/10,z:N(a[2],2e3)/10,vx:N(a[3],500)/10,vz:N(a[4],500)/10}));G.pools=(h.A||[]).slice(0,6).map(a=>({x:N(a[0],2e3)/10,z:N(a[1],2e3)/10,t:N(a[2],100)/10,R:BOSSES[2].fire.R}));
  const F=(h.F||[]).slice(-90),q0=N(h.fq,1e9)-F.length;if(!first)F.forEach((a,n)=>{if(q0+n<net.fq||!FK[a[0]])return;const f={k:FK[a[0]],x:N(a[1],200),y:N(a[2],600)/2,z:N(a[3],200),R:N(a[4],60),i:Math.abs(N(a[5],3)|0),o:Math.abs(N(a[6],3)|0),q:Math.abs(N(a[7],3)|0),d:N(a[8],3e3),yaw:N(a[9],1e5)/100,big:a[10]&1,heal:a[10]&2};if((f.k==='shoot'||f.k==='dash')&&f.o===me&&!G.P[me].boss)return;G.fx.push(f)});net.fq=N(h.fq,1e9);
  facing(old.gone&&!first)}
function local(q,I,dt){if(!alive(q))return;for(const k in q.cd)q.cd[k]=Math.max(0,q.cd[k]-dt);if(!q.boss)hop(q,I);face(q,I,dt);motion(q,I,dt,false)}
function joinTick(dt){const h=hostState(),now=performance.now(),m=mine();if(!people().some(p=>p.peer===net.host)&&now-net.at>2500||now-net.at>12000)return netStop('The host left the match');
  if(!h&&people().some(p=>p.peer===net.host&&!p.presence.hs))return netStop('The host ended the match');
  if(h&&h.id===net.id){if(h.n0>net.seen)take(h);if(h.w!=null){G.winner=N(h.w,3)|0;const g=h.g||[1,0,0];G.reigns=[];net.sum=[N(g[0],999),N(g[1],999),N(g[2],999)];net.seats=h.s;
      const row=a=>Array.isArray(a)?STATS.map((k,n)=>Math.max(0,N(a[n],1e6))):null;G.P.forEach((p,i)=>{const a=row(h.st&&h.st[i]);if(a)STATS.forEach((k,n)=>p[k]=a[n])});net.base=[0,1,2,3].map(i=>row(h.bs&&h.bs[i]));return end()}if(m&&h.s.indexOf(m.peer)!==me&&now-net.at<500&&(net.lost=(net.lost||0)+dt)>2)return netStop('Your seat was taken');if(m&&h.s.indexOf(m.peer)===me)net.lost=0}
  net.note=now-net.at>1500?'Waiting for the host':'';
  const I=paused?idle():input();if(I.jump&&!G.P[me].boss){if(!net.held)jumpT=.14;net.held=1;I.jump=jumpT>0}else if(!I.jump)net.held=0;if(jumpT>0){jumpT-=dt;I.jump=true}
  acc+=dt;const p=G.P[me];while(acc>=1/60){acc-=1/60;net.log.push({t:now,I});local(p,I,1/60)}
  net.fcd-=dt;if(I.fire&&!p.boss&&hs(p).proj&&alive(p)&&net.fcd<=0&&p.cd.fire<=.05){net.fcd=hs(p).cd;G.fx.push({k:'shoot',x:p.x-Math.cos(yaw)*.45,y:p.y+1.5,z:p.z+Math.sin(yaw)*.45,o:me})}
  if(now-(net.sent||0)>30){net.sent=now;const b=(I.fire?1:0)|(I.skill?2:0)|(I.dash?4:0)|(I.jump?8:0)|(I.esc?16:0);net.bits=b;room.presence({in:[RT(now),RT(I.mx*100),RT(I.mz*100),RT(yaw*1000),RT(pitch*1000),RT(I.aim.x*10),RT(I.aim.y*10),RT(I.aim.z*10),b]}).catch(()=>{})}}
function joinView(dt){const age=Math.min(.25,(performance.now()-net.at)/1000),k=Math.min(1,dt*16),p=G.P[me];
  G.P.forEach((q,i)=>{if(q.cast)q.cast.t=Math.min(q.cast.wind,q.cast.t0+age);q.flash=Math.max(0,q.flash-dt);if(i===me||!q.s)return;const o=q.s;q.x+=(o.x+o.vx*age-q.x)*k;q.y+=(o.y+(Math.abs(o.vy)>.5?o.vy*age:0)-q.y)*k;q.z+=(o.z+o.vz*age-q.z)*k;q.vx=o.vx;q.vz=o.vz;q.air=Math.abs(o.vy)>.5;q.pitch=o.pitch;q.yaw+=Math.atan2(Math.sin(o.yaw-q.yaw),Math.cos(o.yaw-q.yaw))*k});
  G.shots=(net.S||[]).map(s=>({...s,x:s.x+s.vx*age,y:s.y+s.vy*age,z:s.z+s.vz*age}));G.rings=(net.R||[]).map(r=>({...r,r:r.r+BOSSES[0].skill.v*age}));G.husks=(net.U||[]).map(u=>({...u,x:u.x+u.vx*age,z:u.z+u.vz*age}));
  const f=Math.exp(-9*dt);net.ex*=f;net.ey*=f;net.ez*=f;net.add=[net.ex,net.ey,net.ez];p.x+=net.ex;p.y+=net.ey;p.z+=net.ez}
function joinUnview(){if(!net||!net.add||!G)return;const p=G.P[me];p.x-=net.add[0];p.y-=net.add[1];p.z-=net.add[2]}
// a match is over; the party stays
function netEnd(){if(!net)return;netShare({j:null,in:null,r:null});pend=false;net=null}
// this player walks out, or the match broke off; a host takes the match with him
function netAbandon(){if(net)netShare({j:null,in:null,r:null,hs:null});pend=false;net=null}
const netStop=why=>leaveMatch(why);
