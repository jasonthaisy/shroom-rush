// The Shield: how it takes damage, its odds in the chest, taking it with full hands, and the same for a guest and a late joiner (inner frames).
// The query must contain local, or the page would contact the public co-op server; the inner frames get it too. Every check must be true.
import{ITEMS}from'./src/items.js';
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],checks:{},odds:{}},ck=out.checks,T=performance.now();const hook=(w,n)=>{for(const k of['error','warn']){w.console[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));}w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,n)=>{while(!f()){if(performance.now()-T>50000)throw Error('waiting for '+n);await wait(20);}};
try{await until(()=>window.game&&window.booted,'host');
 const g=game,dice=Math.random,all=[g];g.renderer.setAnimationLoop(null);
 const calm=x=>{x.waves.empty=true;x.waves.active=true;x.coins=5000;};
 const C=x=>x.map.stations.find(s=>s.type==='chest'),go=(x,dz=1.8,dx=0)=>{const s=C(x);x.player.pos.set(s.x+dx,x.map.heightAt(s.x,s.z),s.z+dz);x.player.yaw=dz>0?Math.PI:0;x.player.pitch=-.1;};
 const run=async(sec,dt=.05)=>{for(let i=0;i<sec/dt-1e-6;i++){for(const x of all)x.step(dt);await wait(all.length>1?4:0);}};
 const settle=async f=>{for(let k=0;k<80&&!f();k++){await run(.05);await wait(10);}return f();};   // messages need real time, so give them some
 const shot=async name=>{const c=document.createElement('canvas');c.width=960*all.length;c.height=540;const x=c.getContext('2d');all.forEach((q,i)=>{for(let k=0;k<3;k++)q.render(.016);x.drawImage(q.renderer.domElement,i*960,0,960,540);});await fetch('/shield_'+name+'.png',{method:'POST',body:c.toDataURL()});};
 const start=(hero,map='town')=>{g.mapId=map;g.ui.hero=hero;g.newGame();g.setState('playing');calm(g);return g.player;};
 const kinds=x=>x.drops.map(d=>d.type).join();
 // the rules, the same 100 for every hero
 for(const[hero,hp]of[['guard',125],['ranger',100],['rogue',75]]){const p=start(hero);g.items.give('shield');g.items.use();
  ck[hero+' full']=p.shield===100&&p.maxHp===hp&&g.items.held===null;
  g.hurt(30);ck[hero+' soaks']=p.shield===70&&p.hp===hp;
  g.hurt(70+12.5);ck[hero+' rest goes to health']=p.shield===0&&p.hp===hp-12.5;
  await run(8);ck[hero+' never grows back']=p.shield===0&&p.hp===hp;}
 let p=start('ranger');g.items.give('shield');g.items.use();g.items.give('shield');g.items.use();ck.keptWhenFull=g.items.held==='shield'&&p.shield===100;
 g.hurt(40);g.items.use();ck.fillsUpOnly=p.shield===100&&!g.items.held;
 {const s=g.map.stations.find(s=>s.perk==='hearty');p.pos.set(s.x,g.map.heightAt(s.x,s.z),s.z+1.5);p.hp=20;g.nearby().act();ck.stew=p.maxHp===150&&p.hp===150;}
 g.hurt(30);g.items.give('shield');g.items.use();ck.hearty=p.shield===100;
 p.hp=50;g.hurt(10);await run(3);ck.hitDelaysHealing=p.hp===50&&p.shield===90;await run(3);ck.healthHeals=p.hp>50&&p.shield===90;
 g.ability.shield=true;g.hurt(50);g.ability.shield=false;ck.bulwarkFirst=p.shield===90;
 ck.newGame=start('ranger').shield===0;ck.noBlanket=!ITEMS.picnic&&Math.abs(ITEMS.shield.weight-ITEMS.sticky.weight)<1e-9;
 // the bar in the HUD: the shield lies over the health, and "+N"
 const bar=(x,doc,dt=1)=>{x.ui.update(dt,x);const sum=q=>Math.round([...doc.querySelectorAll('#hpbar '+q)].reduce((n,b)=>n+parseFloat(b.style.width),0));return[doc.getElementById('hpbar').children.length,doc.getElementById('shieldtext').textContent,sum('i:not(.shield)'),sum('.shield')].join(' ');};   // blocks, text, health and shield in % of a block
 const wide=()=>document.getElementById('hpbar').getBoundingClientRect().width;
 p=start('ranger');ck.barNone=bar(g,document)==='4  400 0';const before=wide();g.items.give('shield');g.items.use();ck.barFull=bar(g,document)==='4 +100 400 400';ck.barSameLength=wide()===before;g.hurt(30);ck.barHit=bar(g,document)==='4 +70 400 280'&&document.getElementById('hpbar').classList.contains('struck');g.hurt(90);ck.barBroken=bar(g,document)==='4  320 0';
 p=start('guard');p.maxHp+=50;p.hp=p.maxHp;g.items.give('shield');g.items.use();ck.barBiggest=bar(g,document)==='7 +100 700 400';
 // the blue fills up, and a hit meanwhile shows at once
 const num=()=>+document.getElementById('shieldtext').textContent,spare=()=>document.querySelectorAll('#hpbar .spare').length;
 p=start('ranger');bar(g,document);g.items.give('shield');g.items.use();const seen=[];for(let k=0;k<12;k++){bar(g,document,.05);seen.push(num());if(k===2)await shot('6filling');}out.fill=seen;
 ck.fills=p.shield===100&&seen[0]>0&&seen[0]<50&&seen[10]<=100&&seen[11]===100&&seen.every((v,i)=>!i||v>=seen[i-1]);
 g.hurt(60);bar(g,document,.016);ck.hitAtOnce=num()===40;g.items.give('shield');g.items.use();bar(g,document,.05);ck.topUpFromRest=num()>40&&num()<80;
 g.hurt(70);bar(g,document,.016);ck.hitWhileFilling=num()===30&&document.getElementById('hpbar').classList.contains('struck');ck.endsAtRest=bar(g,document)==='4 +30 400 120';
 // longer than Quickfinger's health: one more block, only while it is needed
 p=start('rogue');ck.rogueNone=bar(g,document)==='3  300 0';g.items.give('shield');g.items.use();ck.rogueFull=bar(g,document)==='4 +100 300 400'&&spare()===1;await shot('7spare');
 g.hurt(10);ck.rogueHit=bar(g,document)==='4 +90 300 360';g.hurt(15);ck.rogueSpareGone=bar(g,document)==='3 +75 300 300'&&spare()===0;ck.newRunNoBlue=(start('ranger'),bar(g,document)==='4  400 0');
 // odds
 for(const map of['town','mansion'])for(const[what,owned]of Object.entries({none:['acorn'],two:['bramble','thunder'],shield:['acorn','shield'],rare:['acorn','bubble']})){start('ranger',map);const s=C(g),i=g.map.stations.indexOf(s),n=30000,c={};
  for(let k=0;k<n;k++){s.box=null;g.chests.open(i,{id:'host',hero:'ranger',owned,side:1});c[s.box.gun]=(c[s.box.gun]||0)+1;}s.box=null;
  out.odds[map+' '+what]=Object.fromEntries(Object.entries(c).map(([k,v])=>[k,+(v/n).toFixed(3)]));
  const doll=map==='town'?.1:.06,rares=map==='town'?{bubble:.1}:{bubble:.03,pinwheel:.03,spark:.03,drill:.03};if(what==='rare')delete rares.bubble;const rare=Object.values(rares).reduce((a,b)=>a+b,0),want=(1-doll-rare)/(5-(what==='two'?2:what==='shield'?1:0)),near=(a,b)=>Math.abs(a-b)<.012;
  ck['odds '+map+' '+what]=near((c.shield||0)/n,what==='shield'?0:want)&&near(c.longreach/n,want)&&near(c.doll/n,doll)&&['bubble','pinwheel','spark','drill'].every(id=>Math.abs((c[id]||0)/n-(rares[id]||0))<.006);}
 // solo: take it with another item in hand
 p=start('ranger');go(g);await run(.2);g.items.give('sticky');const roll=x=>{Math.random=()=>.95;x.nearby().act();};   // .95 is the Shield
 roll(g);Math.random=dice;ck.rolled=C(g).box.gun==='shield';await run(4.3);ck.prompt=g.nearby().text==='[E] Take the Shield';await shot('1ready');
 g.nearby().act();ck.swapped=g.items.held==='shield'&&kinds(g)==='sticky';ck.message=document.getElementById('msg').textContent==='You got the Shield! [F] to use';ck.gunsKept=g.guns.length===1;
 await run(1.5);ck.staysOnFloor=kinds(g)==='sticky'&&g.items.held==='shield';await shot('2swapped');
 g.items.use();await run(.1);ck.pickedUpAgain=g.items.held==='sticky'&&!g.drops.length;await shot('3on');g.hurt(1);
 // swapping with an item on the floor
 p=start('ranger');p.pos.set(0,0,10);g.items.give('sticky');const lay=(kind,dx)=>g.drop({x:p.pos.x+dx,y:p.pos.y,z:p.pos.z},kind);
 lay('shield',1);await run(.3);ck.floorNotTaken=g.items.held==='sticky'&&kinds(g)==='shield';ck.floorPrompt=g.nearby()?.text==='[E] Swap Sticky Spore Bomb for Shield';await shot('5swap');
 g.nearby().act();await run(.3);ck.floorSwap=g.items.held==='shield'&&kinds(g)==='sticky';ck.floorBack=g.nearby()?.text==='[E] Swap Shield for Sticky Spore Bomb';
 g.nearby().act();await run(.3);ck.floorSwapBack=g.items.held==='sticky'&&kinds(g)==='shield';
 p.pos.x+=1;lay('squeak',.4);await run(.1);ck.nearestFirst=g.nearby()?.text==='[E] Swap Sticky Spore Bomb for Squeaky Toy';
 p.pos.x-=6;ck.outOfReach=!g.nearby();lay('sticky',.5);ck.notTheSame=!g.nearby();p.pos.x+=6;p.pos.y+=6;ck.otherFloor=!g.nearby();p.pos.y-=6;
 go(g);g.items.held='sticky';g.drop(g.player.pos,'squeak');ck.chestFirst=/Mystery Chest/.test(g.nearby().text);
 // co-op
 const add=async()=>{const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
  const G=()=>f.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest');const m=g.coop.mates.size,d=G().document;d.getElementById('code').value=g.coop.code;d.getElementById('join').click();await until(()=>g.coop.mates.size===m+1,'join');return G();};
 g.setState('menu');document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');const A=await add();A.document.querySelector('.hero[data-hero=guard]').click();await until(()=>!g.coop.clashes?.().length,'another hero');
 document.getElementById('grief').checked=true;document.getElementById('start').click();await until(()=>A.game.state==='playing','start');const a=A.game;a.renderer.setAnimationLoop(null);all.push(a);calm(a);calm(g);go(g,1.8);go(a,-1.8);await run(.5);
 const mate=()=>g.coop.mates.values().next().value;
 // the guest buys and takes it with a toy in hand
 a.items.give('squeak');await run(.3);Math.random=()=>.95;a.nearby().act();for(let k=0;k<200&&!C(g).box;k++){await wait(10);a.step(.01);}Math.random=dice;ck.guestRoll=C(g).box.gun==='shield';
 await run(4.4);const B=await add();await until(()=>B.game.state==='playing','late');const b=B.game;b.renderer.setAnimationLoop(null);all.push(b);calm(b);go(b,1.8,1.5);ck.lateJoiner=await settle(()=>C(b).box?.gun==='shield'&&C(b).view?.guns.shield.visible);await shot('4coop');
 await settle(()=>a.nearby()?.text.includes('Take the Shield'));a.nearby().act();ck.guestGot=await settle(()=>a.items.held==='shield')&&a.guns.length===1;await settle(()=>g.drops.length);await run(.3);
 ck.guestDrop=kinds(g)==='squeak'&&Math.hypot(g.drops[0].mesh.position.x-a.player.pos.x,g.drops[0].mesh.position.z-a.player.pos.z)<1;ck.hostKnows=mate().item==='shield';
 // putting it on shows on the others' screens, and makes room to pick the toy up again
 const looks=[g,b].map(x=>{let n=0;const old=x.items.remote;x.items.remote=d=>{if(d.kind==='shield')n++;old(d);};return()=>n;});
 a.items.use();ck.guestShield=a.player.shield===100;ck.seenByAll=await settle(()=>looks.map(f=>f()).join()==='1,1');ck.guestPicksUp=await settle(()=>a.items.held==='squeak'&&!g.drops.length);
 // the host hurts the guest: the shield is the guest's own
 const own=g.player.shield;g.coop.hurt(mate(),50);ck.guestSoaks=await settle(()=>a.player.shield===50)&&a.player.hp===125&&g.player.shield===own;ck.guestBar=bar(a,A.document)==='5 +50 500 200';ck.hostBarOwn=bar(g,document).endsWith(' 0');out.values={looks:looks.map(f=>f()),held:a.items.held,drops:kinds(g),shield:[a.player.shield,a.player.hp,g.player.shield]};
 // the guest swaps with an item on the floor, and the host sees it
 go(a,-9);await run(.4);g.drop({x:a.player.pos.x+1,y:a.player.pos.y,z:a.player.pos.z},'feather');ck.guestFloorPrompt=await settle(()=>a.nearby()?.text==='[E] Swap Squeaky Toy for Wake-up Feather');
 a.nearby().act();a.nearby()?.act();ck.guestFloorSwap=await settle(()=>a.items.held==='feather'&&kinds(g)==='squeak');await run(.5);ck.guestFloorStays=a.items.held==='feather'&&kinds(g)==='squeak'&&mate().item==='feather'&&[...a.coop.floor()].map(d=>d.type).join()==='squeak';
 mate();const sleeper=a.coop.mates.values().next().value,was=sleeper.pos.clone();sleeper.down=true;sleeper.pos.copy(a.player.pos);ck.wakingFirst=!/Swap/.test(a.nearby()?.text||'');sleeper.down=false;sleeper.pos.copy(was);
 // a teammate steals it
 await run(1.5);calm(g);g.items.held=null;Math.random=()=>.95;g.nearby().act();Math.random=dice;await run(4.2);go(b,1.8,1);b.items.held=null;await settle(()=>b.nearby()?.text.includes('Steal'));ck.stealText=/^\[E\] Steal .*'s Shield$/.test(b.nearby().text);b.nearby().act();await settle(()=>b.items.held);
 ck.stolen=b.items.held==='shield'&&g.items.held===null&&/ stole your Shield!$/.test(document.getElementById('msg').textContent);
 out.gl=all.map(x=>x.renderer.getContext().getError());
}catch(e){out.errors.push('test '+e.stack);}
out.failed=Object.keys(ck).filter(k=>ck[k]!==true);out.seconds=Math.round((performance.now()-T)/1000);await fetch('/shield.json',{method:'POST',body:JSON.stringify(out,null,1)});}
