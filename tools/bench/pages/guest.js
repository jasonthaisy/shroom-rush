// A host and a guest (inner frame) in one browser: does the guest see the same monsters, shadows and Fizz band? ?map=mansion ?kinds=king,g-slime
// The query must contain local, or the page would contact the public co-op server; the inner frame gets it too.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],checks:{}};const hook=(w,n)=>{for(const k of['error','warn']){const c=w.console;c[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));}w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{const T=performance.now();const until=async(f,n)=>{while(!f()){if(performance.now()-T>60000)throw Error('waiting for '+n);await wait(40);}};
 await until(()=>window.game&&window.booted,'host');
 const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
 const G=()=>f.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest');
 document.getElementById('host').click();await until(()=>game.coop.code&&game.coop.host(),'room');
 const gd=G().document;gd.getElementById('code').value=game.coop.code;gd.getElementById('join').click();await until(()=>game.coop.mates.size===1,'join');
 gd.querySelector('.hero[data-hero=tinker]').click();await until(()=>!game.coop.clashes?.().length,'another hero');   // both came as Thornguard, and no game starts like that
 game.mapId=Q.get('map')||'town';document.getElementById('start').click();await until(()=>G().game.state==='playing','start');
 game.waves.empty=true;game.waves.active=true;game.player.maxHp=game.player.hp=1e9;
 const g=game,h=G().game;g.renderer.setAnimationLoop(null);h.renderer.setAnimationLoop(null);
 const p=g.player,q=h.player;const z0=p.pos.z,x0=p.pos.x;
 const run=async n=>{for(let i=0;i<n;i++){g.step(.016);h.step(.016);g.render(.016);h.render(.016);await wait(4);}};
 g.monsters.clear();const kinds=(Q.get('kinds')||'puffcap,g-snowdrop,jelly,g-stump,puffbee,g-slime,piglet,bramble').split(',');
 const ms=kinds.map((k,i)=>{const m=g.monsters.spawn(k,x0-7+i*2,z0-9,1,1,null);m.born=1;m.stun=99;return m;});
 await run(60);
 out.checks.host=g.monsters.list.length;out.checks.guest=h.monsters.list.length;out.checks.kinds=h.monsters.list.map(m=>m.type);
 g.monsters.fizzHit(ms[3]||ms[0],p);g.coop.event({t:'fizz',id:(ms[3]||ms[0]).id,who:'host',at:[p.pos.x,p.pos.y,p.pos.z]});await run(7);
 const names=s=>{let n=0;s.traverse(o=>{if(o.isMesh&&o.material.isMeshBasicMaterial&&o.material.transparent&&o.scale.z>3&&o.scale.x<.3)n++;});return n;};
 out.checks.bandHost=names(g.scene);out.checks.bandGuest=names(h.scene);
 const c=document.createElement('canvas');c.width=1920;c.height=540;const x=c.getContext('2d');g.render(0);x.drawImage(g.renderer.domElement,0,0,960,540);h.render(0);x.drawImage(h.renderer.domElement,960,0,960,540);
 await fetch('/guest.png',{method:'POST',body:c.toDataURL()});
 await run(40);out.checks.bandGone=[names(g.scene),names(h.scene)];out.gl=[g.renderer.getContext().getError(),h.renderer.getContext().getError()];
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/guest.json',{method:'POST',body:JSON.stringify(out)});}
