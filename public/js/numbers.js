// Floating numbers: white = damage you deal, gold = to the head, orange = damage you take, green = healing you give or get. Loaded after game.js, which calls
// numbersFx for every effect and numbersDraw every frame. Quick hits on one target add up in one number instead of piling up.
const NU=[],NE=[...Array(12)].map(()=>{const e=document.createElement('b');e.hidden=true;$('#nums').append(e);return e});
function num(key,kind,d,q,at){let n=NU.find(n=>n.key===key&&n.age<.5);
  if(n){n.d+=d;n.age=Math.min(n.age,.1)}else{n={key,kind,d,age:0,side:rs()};NU.push(n);if(NU.length>NE.length)NU.shift()}
  n.pop=1;if(q){const y=q.boss?(at?Math.max(at.y,q.y+3):q.y+9):q.y+2.6;n.x=q.boss&&at?at.x:q.x;n.y=y+1;n.z=q.boss&&at?at.z:q.z}}
function numbersFx(f){
  if(f.k==='heal'){if(f.q===me)num('me','heal',f.d);else if(f.o===me)num('b'+f.q,'heal',f.d,G.P[f.q])}
  if(f.k==='hit'){if(f.q===me)num('mh','took',f.d);else if(f.o===me)num((f.big?'h':'d')+f.q,f.big?'dealt head':'dealt',f.d,G.P[f.q],f.x||f.z?f:null)}}
function numbersDraw(dt,w,h){let own=null;for(let i=0;i<NE.length;i++){const n=NU[i],e=NE[i];if(!n){if(!e.hidden)e.hidden=true;continue}
    if(!still()){n.age+=dt;n.pop=Math.max(0,n.pop-dt*7)}if(n.age>1.1){NU.splice(i--,1);if(!NU[i+1])e.hidden=true;continue}
    let x,y,ok=true;if(n.x==null){own=own||$('#hp').getBoundingClientRect();const slim=own.width<150,heal=n.kind==='heal';x=slim?Math.max(52,Math.min(w-52,own.left+own.width/2)):own.left+own.width*(heal?.72:.24);y=own.top-22-(slim&&heal?44:0)-n.age*34}
    else{v.set(n.x,n.y+n.age*1.2,n.z).project(cam);ok=v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1;x=(v.x+1)*w/2+n.side*34;y=(1-v.y)*h/2-n.age*40}
    e.hidden=!ok||n.d<.5;if(e.hidden)continue;e.className=n.kind;const t=(n.kind==='heal'?'+':n.kind==='took'?'\u2212':'')+Math.round(n.d);if(e._t!==t)e.textContent=e._t=t;
    e.style.fontSize=Math.min(46,20+Math.sqrt(n.d)*1.7)+'px';e.style.opacity=Math.min(1,(1.1-n.age)*3);e.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) scale(${1+n.pop*.3})`}}
