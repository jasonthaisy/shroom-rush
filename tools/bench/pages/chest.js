// The Mystery Chest: a solo roll, then a host and two guests (inner frames) opening, taking, stealing and racing. ?map=mansion
// The query must contain local, or the page would contact the public co-op server; the inner frames get it too.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const t0=performance.now(),out={errors:[],checks:{}},ck=out.checks;const hook=(w,n)=>{for(const k of['error','warn']){const c=w.console;c[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));}w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{const T=performance.now();const until=async(f,n)=>{while(!f()){if(performance.now()-T>100000)throw Error('waiting for '+n);await wait(40);}};
 await until(()=>window.game&&window.booted,'host');
 const g=game;g.renderer.setAnimationLoop(null);
 const dice=Math.random;Math.random=()=>.15+.85*dice();   // never the mushroom doll, which has a page of its own (doll.js)
 const calm=x=>{if(x.items)x.items.held='shield';   // holding one, so that only guns come up; the Shield has a page of its own (shield.js)
  x.waves.empty=true;x.waves.active=true;x.player.maxHp=x.player.hp=1e9;x.coins=5000;};
 const chestOf=x=>x.map.stations.find(s=>s.type==='chest'),box=x=>chestOf(x).box;
 const go=(x,dz=1.8)=>{const s=chestOf(x);x.player.pos.set(s.x,x.map.heightAt(s.x,s.z),s.z+dz);x.player.yaw=dz>0?Math.PI:0;x.player.pitch=-.1;};
 const E=x=>x.nearby()?.act(),say=x=>x.nearby()?.text,ids=x=>x.guns.map(q=>q.id).join();
 const all=[g];
 // game time runs faster here than messages travel, so each step ends with a round trip: every guest asks for a chest that does not exist, and is refused
 const flush=async()=>{for(const x of all.slice(1)){const c=x.chests;if(!c.pongs){const old=c.refund;c.pongs=1;c.refund=i=>{if(i===-1)c.pongs++;else old(i);};}const n=c.pongs;x.coop.askChest({i:-1,owned:[]});while(c.pongs===n){if(performance.now()-T>100000)throw Error('waiting for an answer');await wait(0);}}};
 const run=async sec=>{for(let i=0;i<sec*20;i++){for(const x of all)x.step(.05);await flush();}};
 const shot=async name=>{const c=document.createElement('canvas');c.width=960*all.length;c.height=540;const x=c.getContext('2d');all.forEach((q,i)=>{for(let k=0;k<3;k++)q.render(.016);x.drawImage(q.renderer.domElement,i*960,0,960,540);});await fetch(`/chest_${name}.png`,{method:'POST',body:c.toDataURL()});};
 // solo
 g.mapId=Q.get('map')||'town';g.newGame();g.setState('playing');calm(g);go(g);await run(.3);
 const calls=()=>{g.render(0);return g.renderer.info.render.calls;};ck.callsClosed=calls();
 ck.closed=say(g);await shot('closed');E(g);ck.paid=5000-g.coins;await run(1);await shot('roll1');ck.rolling=say(g);ck.callsRolling=calls();E(g);ck.noEarlyTake=ids(g)==='acorn';
 await run(1.5);await shot('roll2');await run(1.7);ck.ready=say(g);await shot('ready');await run(4);await shot('sinking');
 const won=box(g).gun;E(g);ck.soloGot=ids(g)==='acorn,'+won;await run(.3);await shot('closing');await run(1);ck.soloClosed=!box(g);
 E(g);ck.neverOwned=box(g).gun!==won;await run(4.2);ck.phase=box(g).phase;await run(10.1);ck.expiring=box(g).phase;await run(1.2);ck.expired=!box(g)&&ids(g)==='acorn,'+won;
 // co-op
 const add=async()=>{const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
  const G=()=>f.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest');const n=g.coop.mates.size,d=G().document;d.getElementById('code').value=g.coop.code;d.getElementById('join').click();await until(()=>g.coop.mates.size===n+1,'join');return G();};
 g.setState('menu');document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');
 const A=await add();A.document.querySelector('.hero[data-hero=tinker]').click();await until(()=>!g.coop.clashes?.().length,'another hero');   // no game starts with two of a hero
 document.getElementById('grief').checked=true;document.getElementById('start').click();await until(()=>A.game.state==='playing','start');
 const a=A.game;a.renderer.setAnimationLoop(null);all.push(a);const msg=x=>(x===g?document:x===a?A.document:B.document).getElementById('msg').textContent;let B;
 for(const x of all){calm(x);go(x,x===g?1.8:-1.8);}await run(.5);
 E(g);await run(4.3);ck.guestSees=say(a);ck.sameGun=box(a)?.gun===box(g).gun;
 B=await add();const b=B.game;await until(()=>b.state==='playing','late');b.renderer.setAnimationLoop(null);all.push(b);calm(b);go(b);let n=0;while(!box(b)&&n++<30)await run(.05);ck.lateSteps=n;await run(.1);ck.lateJoiner=say(b);await shot('coop');
 const prize=box(g).gun;E(a);await run(.3);ck.stolen=[ids(a)==='acorn,'+prize,ids(g)==='acorn',msg(a),msg(g),msg(b)];await run(1.3);
 // two buyers at once: one pays
 E(a);E(b);await run(.4);ck.twoBuyers=[a.coins,b.coins].sort().join();ck.refund=[msg(a),msg(b)];await run(4);
 // three takers at once: one gun
 const had=all.map(x=>x.guns.length+x.guns.map(q=>q.id).join()),p2=box(g).gun;E(b);E(a);E(g);await run(.4);ck.oneWinner=all.filter((x,i)=>x.guns.length+x.guns.map(q=>q.id).join()!==had[i]).length;ck.prize=p2;await run(1.3);
 // without griefing only the buyer may take it
 for(const x of all)x.coop.grief=false;E(a);await run(4.5);ck.locked=[say(g),say(b),say(a)];const hg=ids(g);E(g);b.coop.askChest({i:g.map.stations.indexOf(chestOf(g)),take:1});await run(.3);ck.lockedHolds=ids(g)===hg&&box(g).phase==='ready';
 a.coop.leave();all.splice(1,1);await until(()=>g.coop.mates.size===1,'leave');await run(.1);ck.buyerLeft=box(g)?.phase;await run(1.3);ck.freed=!box(g)&&!box(b);
 // a thief who has the gun already gets ammo; a sleepy one gets nothing
 for(const x of all)x.coop.grief=true;E(g);await run(4.4);b.guns=[{...b.guns[0],id:box(g).gun,clip:0,ammo:0}];b.slot=0;ck.ammoPrompt=say(b);
 const nap=g.coop.mates.values().next().value;await flush();nap.down=true;b.coop.askChest({i:g.map.stations.indexOf(chestOf(g)),take:1});for(let i=0;i<3;i++)b.step(.05);await until(()=>!nap.down,'the next message');ck.sleepyRefused=box(g).phase==='ready'&&b.guns[0].ammo===0;E(b);await run(.3);ck.ammo=[b.guns.length,b.guns[0].ammo===b.guns[0].reserve];
 out.seconds=Math.round((performance.now()-t0)/1000);out.gl=all.map(x=>x.renderer.getContext().getError());
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/chest.json',{method:'POST',body:JSON.stringify(out)});}
