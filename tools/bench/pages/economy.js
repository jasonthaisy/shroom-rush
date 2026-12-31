// Coins: scripted hits, defeats, repairs and ammo prices, solo and shared with a guest (inner frame). ?local&economy=classic|experimental ?solo
// Classic must match the old side: OLD=<commit before src/economy.js> run.sh $W old economy local, then new with 'local&economy=classic'.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],solo:{},coop:{}};const hook=(w,n)=>{for(const k of['error','warn']){const c=w.console;c[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));}w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{const until=async(f,n)=>{const T=performance.now();while(!f()){if(performance.now()-T>20000)throw Error('waiting for '+n);await wait(20);}};
 await until(()=>window.game&&window.booted,'host');const g=game;g.renderer.setAnimationLoop(null);
 const {TYPES}=await import('./src/monsters.js');const {GUNS}=await import('./src/weapons.js');
 const quiet=()=>{g.waves.empty=true;g.waves.active=true;g.monsters.clear();};
 const spawn=(k,hp=100)=>{const m=g.monsters.spawn(k,g.player.pos.x,g.player.pos.z-9,1,1,null);m.hp=m.maxHp=hp;return m;};
 const gain=f=>{const a=g.coins;f();return g.coins-a;};
 const S=out.solo;
 for(const map of['town','mansion']){
  g.mapId=map;g.newGame();g.setState('playing');quiet();const R=S[map]={start:g.coins};
  R.types={};for(const k of Object.keys(TYPES)){const row=[];for(const cap of[false,true]){quiet();const m=spawn(k);row.push(gain(()=>g.hitMonster(m,30,false)),gain(()=>g.hitMonster(m,1e4,cap)));}R.types[k]=row;}
  quiet();let m=spawn('puffcap');R.quiet=gain(()=>g.hitMonster(m,1e4,false,true));
  g.power.double=9;m=spawn('puffcap');R.double=gain(()=>g.hitMonster(m,1e4,true));g.power.double=0;
  g.power.instant=9;m=spawn('stump',5000);R.instant=gain(()=>g.hitMonster(m,1,false));g.power.instant=0;
  g.player.info={...g.player.info,coins:1.25};m=spawn('puffcap');m.loot=60;R.quickLoot=gain(()=>g.hitMonster(m,1e4,true));
  g.player.info={...g.player.info,coins:1};quiet();
  R.refill={};for(const s of g.map.stations.filter(s=>s.type==='gun')){g.guns=[{id:s.gun,...GUNS[s.gun],clip:1,ammo:0}];g.slot=0;g.coins=1e5;Object.assign(g.player.pos,{x:s.x,z:s.z});const n=g.nearby();R.refill[s.gun]=[n?.text,n&&gain(()=>n.act()),g.guns[0].ammo===GUNS[s.gun].reserve];}
  const b=g.map.spawns[0];g.map.setBoards(b,2);Object.assign(g.player.pos,{x:b.x,z:b.z});g.repairWait=0;const n=g.nearby();R.board=[n?.text,n&&gain(()=>n.act())];
 }
 if(!Q.has('solo')){
  g.mapId='town';g.setState('menu');const f=document.createElement('iframe');
  // the guest asks for the other economy: the host's must win
  f.src=location.pathname+'?debug&local&inner&economy='+(g.economy?.id==='classic'?'experimental':'classic');f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
  const G=()=>f.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest');const h=G().game;h.renderer.setAnimationLoop(null);
  document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');
  const gd=G().document;gd.getElementById('code').value=g.coop.code;gd.getElementById('join').click();await until(()=>g.coop.mates.size===1,'join');
  gd.querySelector('.hero[data-hero=tinker]').click();await until(()=>!g.coop.clashes().length,'another hero');
  document.getElementById('start').click();await until(()=>h.state==='playing','start');quiet();
  const C=out.coop,id=[...g.coop.mates.keys()][0];C.economy=[g.economy?.id,h.economy?.id];
  const by=(who,m,d,cap)=>{g.credit=who;g.hitMonster(m,d,cap,!!who,undefined,true);g.credit=null;};
  const both=async f=>{const a=g.coins,b=h.coins,p=g.poofs,q=h.poofs;await f();await wait(120);return{host:g.coins-a,guest:h.coins-b,poofs:[g.poofs-p,h.poofs-q]};};
  C.sixty40=await both(()=>{const m=spawn('puffcap');by(null,m,60);by(id,m,40);});
  C.overkill=await both(()=>{const m=spawn('puffcap');by(id,m,60);by(null,m,1e9);});
  C.headshot=await both(()=>{const m=spawn('puffcap');by(null,m,50);by(id,m,1e9,true);});
  C.rounding=await both(()=>{const m=spawn('bramble',90);by(null,m,30);by(id,m,60);});
  C.loot=await both(()=>{const m=spawn('g-puffbee');m.loot=60;by(null,m,50);by(id,m,50);});
  h.power.double=9;C.guestDouble=await both(()=>{const m=spawn('puffcap');m.loot=60;by(null,m,50);by(id,m,50);});h.power.double=0;
  C.left=await both(()=>{const m=spawn('puffcap');by(id,m,40);m.dealt&&(m.dealt.gone=30);by(null,m,1e9);});
  C.alone=await both(()=>{const m=spawn('puffcap');by(id,m,1e9);});
  // the real path: the guest's own hit goes over the wire
  const m=spawn('puffcap');m.stun=99;m.born=1;for(let i=0;i<60&&!h.monsters.list.some(x=>x.id===m.id);i++){g.step(.016);await wait(10);}
  C.wire=await both(()=>{by(null,m,25);h.hitMonster(h.monsters.list.find(x=>x.id===m.id),75,false);});
 }
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/economy.json',{method:'POST',body:JSON.stringify(out)});}
