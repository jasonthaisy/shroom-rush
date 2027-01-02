// Quickfinger: no extra coins, and the Shadow Dash decoy marks instead of hurting. Solo, then with a guest (inner frame): run.sh <workdir> new mark local
// Every entry of `checks` must be true. mark.png: marked monsters on the left, plain ones on the right.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],checks:{},seen:{}},C=out.checks,S=out.seen;const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{const until=async(f,n)=>{const T=performance.now();while(!f()){if(performance.now()-T>20000)throw Error('waiting for '+n);await wait(20);}};
 await until(()=>window.game&&window.booted,'host');const g=game;g.renderer.setAnimationLoop(null);
 const{GUNS}=await import('./src/weapons.js');const gun=GUNS.acorn,near=(a,b)=>Math.abs(a-b)<.11;
 const quiet=()=>{g.waves.empty=true;g.waves.active=true;g.monsters.clear();};
 const spawn=(k,dx,dz)=>{const m=g.monsters.spawn(k,g.player.pos.x+dx,g.player.pos.z+dz,1,1,null);m.hp=m.maxHp=5000;return m;};
 const loss=(m,f)=>{const a=m.hp;f();return+(a-m.hp).toFixed(3);};
 // solo
 g.mapId='town';g.ui.hero='rogue';g.newGame();g.setState('playing');quiet();
 let m=spawn('puffcap',0,-9);m.hp=1;let a=g.coins;g.hitMonster(m,10,false);S.coins=g.coins-a;C.noExtraCoins=S.coins===75;
 quiet();const p=g.player.pos.clone();m=spawn('puffcap',2,0);const boss=spawn('king',-3,0),far=spawn('puffcap',0,14);
 g.ability.wait=0;C.cast=g.ability.use()&&(!g.ability.aiming||g.ability.fire());
 for(const x of[m,boss,far])x.stun=99;
 for(let t=0;t<2.9;t+=.02)g.ability.update(.02);C.notYet=!m.mark;
 for(const x of[m,boss,far])x.stun=0;
 const hp=[m.hp,boss.hp];a=g.coins;g.ability.update(.2);
 C.noDamage=m.hp===hp[0]&&boss.hp===hp[1]&&g.coins===a;C.marked=m.mark===3.5&&boss.mark===3.5;C.stun=m.stun===.5&&boss.stun===.5;C.farOne=!far.mark&&!far.stun;
 S.shot=loss(m,()=>g.hitMonster(m,100,false,false,gun));C.shot=near(S.shot,110);
 S.ability=loss(m,()=>g.hitMonster(m,100,false));C.abilitiesPlain=near(S.ability,100);
 S.plain=loss(far,()=>g.hitMonster(far,100,false,false,gun));C.unmarkedPlain=near(S.plain,100);
 g.flowTimer=0;g.step(.0001);let t=0;g.player.hp=1e9;while(m.mark>0&&t<9){g.monsters.update(.05,[g.player],()=>0);t+=.05;if(!S.woke&&!m.stun)S.woke=+t.toFixed(2);}
 S.lasted=+t.toFixed(2);C.lasted=near(t,3.5);C.woke=near(S.woke,.5);S.after=loss(m,()=>g.hitMonster(m,100,false,false,gun));C.over=near(S.after,100);
 // how long each lure lasts, the toy from its landing
 const lured=(step,src)=>{let n=0;while(!src.lure&&n<400){step(.02);n++;}let t=0;while(src.lure&&t<20){step(.02);t+=.02;}return+t.toFixed(2);};
 quiet();g.ability.wait=0;g.ability.use();g.ability.aiming&&g.ability.fire();S.decoyTime=lured(d=>g.ability.update(d),g.ability);C.decoyTime=near(S.decoyTime,3);
 g.items.give('squeak');g.items.use();S.toyTime=lured(d=>g.items.update(d),g.items);C.toyTime=near(S.toyTime,9);
 // picture
 quiet();g.player.pos.set(0,0,9);g.player.hero.root.visible=false;const row=[spawn('puffcap',-3.4,-5),spawn('stump',-1.6,-5),spawn('puffcap',1.6,-5),spawn('stump',3.4,-5)];
 for(let i=0;i<90;i++){row.forEach((x,k)=>{x.stun=9;x.mark=k<2?5:0;});g.step(.016);}
 g.camera.position.set(0,2.6,10);g.camera.lookAt(0,.9,4);g.render(.016);
 await fetch('/mark.png',{method:'POST',body:g.renderer.domElement.toDataURL()});
 // co-op
 quiet();g.setState('menu');const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
 const G=()=>f.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest');const h=G().game;h.renderer.setAnimationLoop(null);
 document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');
 const gd=G().document;gd.getElementById('code').value=g.coop.code;gd.getElementById('join').click();await until(()=>g.coop.mates.size===1,'join');
 gd.querySelector('.hero[data-hero=tinker]').click();await until(()=>!g.coop.clashes().length,'another hero');
 document.getElementById('start').click();await until(()=>h.state==='playing','start');quiet();
 const sync=async f=>{for(let i=0;i<150&&!f();i++){g.player.hp=1e9;g.step(.016);await wait(10);}return!!f();};
 const pair=async()=>{quiet();const x=spawn('puffcap',0,-9);x.stun=99;let y;await sync(()=>y=h.monsters.list.find(q=>q.id===x.id));return[x,y];};
 let[x,y]=await pair();g.markMonster(x,.5,3.5);C.guestSees=await sync(()=>y.mark>0);
 S.guestShot=await(async()=>{const b=x.hp;h.hitMonster(y,100,false,false,gun);await wait(150);return b-x.hp;})();C.guestShotOnce=near(S.guestShot,110);
 [x,y]=await pair();x.stun=0;h.markMonster(y,.5,3.5);await wait(150);S.fromGuest=[x.mark,x.stun];C.guestMarks=x.mark===3.5&&x.stun===.5;
 S.hostShot=loss(x,()=>g.hitMonster(x,100,false,false,gun));C.hostShot=near(S.hostShot,110);
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/mark.json',{method:'POST',body:JSON.stringify(out)});}
