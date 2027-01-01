// Names during a run: one that was typed is over the hero and in the messages, with a random one it is the hero's name. A host and two guests, one joins late.
// The query must contain local, or the page would contact the public co-op server; the inner frames get it too. "bad" must be empty.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],bad:[]},wait=ms=>new Promise(r=>setTimeout(r,ms));
const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>{const t=a.map(x=>x?.stack||String(x)).join(' ');if(!/No sculpted|THREE.Clock/.test(t))out.errors.push(n+' '+t.slice(0,250));};w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');
const is=(what,got,want)=>{if(String(got)!==String(want))out.bad.push(`${what}: ${got}, not ${want}`);};
try{const until=async(f,n)=>{const T=performance.now();while(!f()){if(performance.now()-T>20000)throw Error('waiting for '+n);await wait(30);}};
 await until(()=>window.game&&window.booted,'host');
 const g=game,all=[g];g.renderer.setAnimationLoop(null);
 const call=name=>name?localStorage.setItem('shroomrush.name',name):localStorage.removeItem('shroomrush.name');   // the frames share one browser, so set it before each one joins
 const add=async(name,hero)=>{const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
  const w=f.contentWindow;await until(()=>f.contentWindow.game&&f.contentWindow.booted,'guest');hook(w,'guest');w.game.renderer.setAnimationLoop(null);call(name);
  w.document.querySelector(`.hero[data-hero=${hero}]`).click();w.document.getElementById('code').value=g.coop.code;w.document.getElementById('join').click();await until(()=>w.game.coop.seats[w.game.coop.myId()],'seat');all.push(w.game);return w;};
 const run=async n=>{for(let i=0;i<n;i++){for(const x of all)x.step(.05);await wait(15);}};
 const page=x=>x===g?document:[...document.querySelectorAll('iframe')].find(f=>f.contentWindow.game===x).contentDocument;
 const tags=x=>{x.render(.016);return [...page(x).querySelectorAll('#mates div')].map(e=>e.textContent).sort().join();};
 const mate=(x,hero)=>[...x.coop.mates.values()].find(m=>m.hero===hero);
 const shot=async(x,hero,file)=>{const m=mate(x,hero),p=x.player;p.pos.set(m.pos.x,m.pos.y,m.pos.z+5);p.yaw=Math.PI;p.pitch=0;x.step(.016);for(let k=0;k<3;k++)x.render(.016);await fetch(`/nametags_${file}.png`,{method:'POST',body:x.renderer.domElement.toDataURL()});};
 // the host typed a name, the first guest has a random one
 call('Zoe');document.querySelector('.hero[data-hero=mage]').click();document.getElementById('host').click();await until(()=>g.coop.host(),'room');
 const A=await add('','tinker'),a=A.game;
 document.getElementById('grief').checked=true;document.getElementById('start').click();await until(()=>a.state==='playing','start');
 const calm=x=>{x.waves.empty=true;x.waves.active=true;x.player.maxHp=x.player.hp=1e9;};calm(g);calm(a);await run(15);
 is('host sees',tags(g),'Tinker');is('A sees',tags(a),'Zoe');
 // someone with a long name joins during the run, as Thornguard: the hero they are drawn as before their hello
 const B=await add('Maximilian Mike','guard'),b=B.game;await until(()=>b.state==='playing','late');calm(b);await run(15);
 is('host sees B',tags(g),'Maximilian Mike,Tinker');is('A sees B',tags(a),'Maximilian Mike,Zoe');is('B sees',tags(b),'Tinker,Zoe');
 await shot(g,'guard','typed');
 const said=w=>w.document.getElementById('msg').textContent;
 // waking
 const put=()=>{for(const x of all)x.player.pos.set(g.player.pos.x,g.player.pos.y,g.player.pos.z);};
 put();b.player.down=true;await run(10);g.step(.05);is('wake',g.prompt,'[Hold E] Wake Maximilian Mike');
 a.step(.05);is('wake at A',a.prompt,'[Hold E] Wake Maximilian Mike');b.player.down=false;await run(10);
 // the Wake-up Feather
 b.player.down=true;await run(10);g.items.give('feather');g.items.use();await run(6);is('feather',said(A),'Zoe revived Maximilian Mike!');
 // pranks: guest to guest, and host to guest
 const id=w=>w.game.coop.myId(),dir={x:0,z:1};
 b.coop.prank(id(A),'honey',dir);await run(4);out.prank=said(A);is('prank by B',/^Maximilian Mike .* you!$/.test(out.prank),true);
 a.coop.prank(id(B),'honey',dir);await run(4);is('prank by A',/^Tinker .* you!$/.test(said(B)),true);
 // the chest
 const i=g.map.stations.findIndex(s=>s.type==='chest'),s=g.map.stations[i];for(const x of all){x.map.stations[i].box={phase:'ready',t:0,gun:'thunder',from:0,owner:id(B),hero:'guard',side:1};x.player.pos.set(s.x,x.map.heightAt(s.x,s.z),s.z+1.8);}
 is('steal',g.nearby()?.text,"[E] Steal Maximilian Mike's "+(await import('./src/weapons.js')).GUNS.thunder.name);
 a.chests.taken({gun:'thunder',who:'host',hero:'mage',owner:id(B),from:'guard'});out.stole=said(A);is('stole',/^Zoe stole Maximilian Mike's /.test(out.stole),true);
 call('');
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/nametags.json',{method:'POST',body:JSON.stringify(out)});}
