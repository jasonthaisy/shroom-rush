// The Flutterbook's paper planes, plain and grumpy. Compare with the game before a change: OLD=<commit> run.sh <workdir> old planes local
// shot: a real bullet at a plane, and whether the plane is gone and harmless. dodge: planes that hit a player 8 units away who stands, walks away or to the side,
// runs away, or backs off and sidesteps once the chase is over. group: six grumpy books for 20 s. guest: a co-op guest shoots the host's planes. Needs local in the query.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[]};const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));};hook(window,'host');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{const T=performance.now(),until=async(c,n)=>{while(!c()){if(performance.now()-T>100000)throw Error('waiting for '+n);await wait(40);}};
await until(()=>window.game&&window.booted,'host');const g=window.game;
const{fire,GUNS}=await import('./src/weapons.js');
const planes=()=>g.monsters.shots.filter(s=>/^plane/.test(s.look));
// co-op first, while the page is fresh
const fr=document.createElement('iframe');fr.src=location.pathname+'?debug&local&inner';fr.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(fr);
const G=()=>fr.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest');
document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');
const gd=G().document;gd.getElementById('code').value=g.coop.code;gd.getElementById('join').click();await until(()=>g.coop.mates.size===1,'join');
gd.querySelector('.hero[data-hero=tinker]').click();await until(()=>!g.coop.clashes?.().length,'another hero');
g.mapId='mansion';document.getElementById('start').click();await until(()=>G().game.state==='playing','start');
const h=G().game;g.renderer.setAnimationLoop(null);h.renderer.setAnimationLoop(null);g.waves.empty=true;g.waves.active=true;
out.guest={};
for(const type of['flutterbook','g-flutterbook']){g.monsters.clear();g.player.pos.set(0,0,36);h.player.pos.set(0,0,20);
 const both=async n=>{for(let i=0;i<n;i++){g.step(1/60);h.step(1/60);await wait(4);}};await both(40);
 const b=g.monsters.spawn(type,0,28,1,1,null);b.born=1;b.special=0;for(let i=0;i<90&&!h.monsters.ghostShots.length;i++)await both(1);b.special=99;
 const r=out.guest[type]={hostBefore:planes().length,guestTargets:h.monsters.ghostShots.length};for(const s of[...h.monsters.ghostShots])h.shotHit(s);await both(20);r.hostAfter=planes().length;r.guestAfter=h.monsters.ghostShots.length;}
fr.remove();g.coop.leave?.();
// solo
g.mapId='mansion';g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;
const m=g.map,p=g.player;
// the widest open floor: a place with the most room around it
let best=[0,0,0];for(let x=-54;x<54;x+=2)for(let z=-54;z<48;z+=2){if(m.solidAt(x,z))continue;let r=1;const y=m.heightAt(x,z);ring:for(;r<26;r++)for(let a=0;a<6.28;a+=.2){const X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;if(m.solidAt(X,Z)||Math.abs(m.heightAt(X,Z)-y)>.1)break ring;}if(r>best[2])best=[x,z,r];}
out.open=best;const[cx,cz,room]=best;
const fresh=()=>{g.monsters.clear();p.maxHp=p.hp=1e6;p.shield=0;p.down=false;p.knock=null;p.vy=0;};
const at=(x,z)=>{p.pos.set(x,m.heightAt(x,z),z);};
const book=(type,x,z)=>{const b=g.monsters.spawn(type,x,z,1,1,null);b.born=1;b.pos.y=m.heightAt(x,z)+2;return b;};
// a real bullet
out.shot={};const V=p.pos.clone().constructor;
for(const type of['flutterbook','g-flutterbook']){fresh();at(cx,cz);g.step(1/60);g.render?.(0);
 const b=book(type,cx,cz+8);b.special=0;for(let i=0;i<30&&!planes().length;i++)g.step(1/60);g.monsters.list.length&&b.pos.set(cx,b.pos.y,cz+12);b.special=99;
 const s=planes()[0],n=planes().length,d=p.lookDir(),from=g.camera.position.clone().addScaledVector(d,g.camera.position.distanceTo(p.pos.clone().setY(p.pos.y+1.6)));
 s.mesh.position.copy(from.addScaledVector(d,4));fire(g,{...GUNS[Object.keys(GUNS).find(k=>!GUNS[k].volley&&!GUNS[k].splash&&!GUNS[k].pellets&&!GUNS[k].windup)],spread:0});
 const hp=p.hp;s.mesh.position.copy(p.pos).setY(p.pos.y+1.2);g.step(1/60);   // it is right on the player: a destroyed one must not hurt
 out.shot[type]={before:n,after:planes().length,hurt:hp-p.hp};}
// dodging: how the player moves, t seconds after the throw; z+ is towards the book
const moves={stand:()=>[0,0],away:()=>[0,-6],side:()=>[6,0],run:()=>[0,-9.3],backThenSide:t=>t<1.85?[0,-6]:[6,0]};
out.dodge={};
for(const type of['flutterbook','g-flutterbook'])for(const[name,mv]of Object.entries(moves)){
 let hits=0,volleys=0,chase=0;for(let k=0;k<6;k++){fresh();let x=cx,z=cz+Math.min(6,room/3);at(x,z);const b=book(type,x,z+8);b.special=0;
  for(let i=0;i<30&&!planes().length;i++){g.step(1/60);at(x,z);}b.special=99;b.speed=0;volleys++;let last=p.hp;
  for(let t=0;t<7&&planes().length;t+=1/60){const[a,c]=mv(t);const nx=x+a/60,nz=z+c/60;if(!m.solidAt(nx,nz)){x=nx;z=nz;}at(x,z);if(planes().some(s=>s.homing))chase=Math.max(chase,t);g.step(1/60);if(p.hp<last-1){hits+=Math.round((last-p.hp)/b.dmg/(type[1]==='-'?20/14:1));}last=p.hp=1e6;}}
 (out.dodge[type]||={})[name]={hits,of:volleys*(type[1]==='-'?3:1),chase:+chase.toFixed(2)};}
// a group
{fresh();at(cx,cz);const bs=[0,1,2,3,4,5].map(i=>{const b=book('g-flutterbook',cx+Math.sin(i*1.047)*8,cz+Math.cos(i*1.047)*8);b.special=i*.4;return b;});
 const seen=new Set();let most=0,lost=0;for(let i=0;i<1200;i++){const a=i/60*6/5;at(cx+Math.sin(a)*5,cz+Math.cos(a)*5);p.hp=1e6;g.step(1/60);lost+=1e6-p.hp;for(const s of planes())seen.add(s.id);most=Math.max(most,planes().length);}
 out.group={books:g.monsters.list.length,thrown:seen.size,mostInAir:most,damage:Math.round(lost)};}
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/planes.json',{method:'POST',body:JSON.stringify(out)});}
