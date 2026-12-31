// The evil mushroom doll: its odds, the chest's way to another spot, every spot, and the same for a guest and a late joiner (inner frames). ?map=mansion
// The query must contain local, or the page would contact the public co-op server; the inner frames get it too.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],checks:{}},ck=out.checks,T=performance.now();const hook=(w,n)=>{for(const k of['error','warn']){w.console[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));}w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,n)=>{while(!f()){if(performance.now()-T>50000)throw Error('waiting for '+n);await wait(40);}};
try{await until(()=>window.game&&window.booted,'host');
 const g=game,map=Q.get('map')||'town',dice=Math.random,all=[g];g.renderer.setAnimationLoop(null);
 const calm=x=>{x.waves.empty=true;x.waves.active=true;x.player.maxHp=x.player.hp=1e9;x.coins=5000;};
 const C=x=>x.map.stations.find(s=>s.type==='chest'),spot=x=>C(x).spot||0,go=(x,dz=1.8)=>{const s=C(x);x.player.pos.set(s.x,x.map.heightAt(s.x,s.z),s.z+dz);x.player.yaw=dz>0?Math.PI:0;x.player.pitch=-.1;};
 const say=x=>x.nearby()?.text,run=async(sec,dt=.05)=>{for(let i=0;i<sec/dt-1e-6;i++){for(const x of all)x.step(dt);await wait(0);}};
 const pic=async name=>{const c=document.createElement('canvas');c.width=960*all.length;c.height=540;const x=c.getContext('2d');all.forEach((q,i)=>{for(let k=0;k<3;k++)q.render(.016);x.drawImage(q.renderer.domElement,i*960,0,960,540);});await fetch(`/doll_${map}_${name}.png`,{method:'POST',body:c.toDataURL()});};
 // close, without the hero, from the front, both sides and above
 const close=async(name,x,y,z,far=4.5)=>{const c=document.createElement('canvas');c.width=1920;c.height=1080;const d=c.getContext('2d'),cam=g.camera,hero=g.player.hero.root;hero.visible=false;
  for(const[n,[a,b,e]]of[[0,.35,1],[-1,.35,.45],[1,.35,.45],[0,1.6,.6]].entries()){for(let q=0;q<3;q++){cam.position.set(x+a*far,y+b*far,z+e*far);cam.lookAt(x,y,z);g.render(.016);}d.drawImage(g.renderer.domElement,n%2*960,(n>>1)*540,960,540);}hero.visible=true;await fetch(`/doll_${map}_${name}.png`,{method:'POST',body:c.toDataURL()});};
 const roll=x=>{Math.random=()=>0;x.nearby().act();Math.random=dice;};   // the lowest number is the doll
 g.mapId=map;g.newGame();g.setState('playing');calm(g);const s=C(g),i=g.map.stations.indexOf(s);
 // odds: what the box holds after many openings
 const n=40000,count={};for(let k=0;k<n;k++){s.box=null;g.chests.open(i,{id:'host',hero:'ranger',owned:['acorn'],side:1});count[s.box.gun]=(count[s.box.gun]||0)+1;}s.box=null;
 ck.odds=Object.fromEntries(Object.entries(count).map(([k,v])=>[k,+(v/n).toFixed(3)]));
 // solo, step by step
 go(g);await run(.3);roll(g);ck.rollText=say(g);await run(3.5);ck.beforeStop=[say(g),Object.entries(s.view.doll).filter(([,m])=>m.visible).length];await run(1.1);ck.calm=say(g);await pic('1calm');await close('calm',s.x,g.map.heightAt(s.x,s.z)+1.8,s.z,2.6);
 await run(.9);ck.evil=say(g);await pic('2evil');await close('evil',s.x,g.map.heightAt(s.x,s.z)+1.8,s.z,2.6);await run(1);await pic('3dive');await run(.75);await pic('4fly');ck.stillHere=spot(g)===0;await run(1.2);
 ck.moved=spot(g)!==0&&!s.box;ck.cost=5000-g.coins;ck.guns=g.guns.map(q=>q.id).join();ck.message=document.getElementById('msg').textContent;await pic('5gone');
 // where it goes: many times, sealed and then revealed
 const tour=times=>{const seen={};let same=0;for(let k=0;k<times;k++){const from=spot(g);s.box={phase:'doll',t:9,gun:'doll',owner:'host',side:1};g.chests.update(0);if(spot(g)===from)same++;seen[spot(g)]=(seen[spot(g)]||0)+1;}return{seen,same};};
 ck.sealed=tour(3000);g.map.reveal();ck.revealed=tour(3000);
 // every spot: free, away from burrows and other shops, and reachable once the gates are open
 for(const q of g.map.gates)if(!q.open)g.map.openGate(q);
 const st=g.map.start||{x:0,z:5},{toCell,N}=await import('./src/map.js');ck.spots=[];
 for(let k=0;k<s.spots.length;k++){const p=s.spots[k],near=l=>+Math.min(...l.map(o=>Math.hypot(o.x-p.x,o.z-p.z))).toFixed(1);g.map.updateFlow(st.x,st.z);
  let solid=0;for(const a of[-1.1,0,1.1])for(const b of[-.7,0,.7])if(g.map.solidAt(p.x+a,p.z+b))solid++;
  g.chests.apply([[i,k]]);const at=(g.map.areaAt||(await import('./src/map.js')).areaAt)(p.x,p.z);
  ck.spots.push({k,at,solid,walk:g.map.flow[toCell(p.z)*N+toCell(p.x)],floor:g.map.heightAt(p.x,p.z)-(p.h||0),burrow:near(g.map.spawns),shop:near(g.map.stations.filter(o=>o!==s))});
  for(const dz of[3.2,-3.2])if(!g.map.solidAt(p.x,p.z+dz)){go(g,dz);await run(.3);await pic(`spot${k}${dz>0?'a':'b'}`);}await close(`close${k}`,p.x,g.map.heightAt(p.x,p.z)+.8,p.z);
  s.box={phase:'ready',t:1,gun:'ironbark',from:0,owner:'host',hero:'ranger',side:1};g.chests.update(0);await close(`open${k}`,p.x,g.map.heightAt(p.x,p.z)+.8,p.z);s.box=null;g.chests.update(0);}
 // co-op
 const add=async()=>{const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
  const G=()=>f.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest');const m=g.coop.mates.size,d=G().document;d.getElementById('code').value=g.coop.code;d.getElementById('join').click();await until(()=>g.coop.mates.size===m+1,'join');return G();};
 g.setState('menu');document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');const A=await add();A.document.querySelector('.hero[data-hero=tinker]').click();await until(()=>!g.coop.clashes?.().length,'another hero');
 document.getElementById('start').click();await until(()=>A.game.state==='playing','start');const a=A.game;a.renderer.setAnimationLoop(null);all.push(a);calm(a);calm(g);go(g);go(a,-1.8);await run(.5);
 ck.coopStart=[spot(g),spot(a)];Math.random=()=>0;a.nearby().act();for(let k=0;k<200&&!C(g).box;k++){await wait(10);a.step(.01);}Math.random=dice;
 ck.secret=[C(g).box.gun];await run(1);ck.secret.push(C(a).box.gun);await run(3.6);ck.coopText=[say(g),say(a)];await run(.6);await pic('6coop');await run(4);await wait(150);await run(.5);
 ck.coopMoved=[spot(g),spot(a),C(a).x===C(g).x,!C(a).box,a.coins,g.coins,a.guns.length];
 const B=await add();await until(()=>B.game.state==='playing','late');B.game.renderer.setAnimationLoop(null);all.push(B.game);await wait(100);await run(.5);await wait(100);await run(.2);ck.late=[spot(g),spot(B.game),C(B.game).mesh.position.x===C(g).mesh.position.x];
 // the buyer leaves while it rolls: the doll still has its way; a new game starts at the first spot again
 for(const x of all)calm(x);go(a);await run(.4);const before=spot(g);Math.random=()=>0;a.nearby().act();for(let k=0;k<200&&!C(g).box;k++){await wait(10);a.step(.01);}Math.random=dice;a.coop.leave();all.splice(1,1);await until(()=>g.coop.mates.size===1,'leave');await run(9);await wait(100);await run(.3);
 ck.buyerLeft=[spot(g)!==before,spot(g)===spot(B.game),!C(g).box];g.newGame();ck.newGame=spot(g);
 out.gl=all.map(x=>x.renderer.getContext().getError());
}catch(e){out.errors.push('test '+e.stack);}
out.seconds=Math.round((performance.now()-T)/1000);await fetch('/doll.json',{method:'POST',body:JSON.stringify(out,null,1)});}
