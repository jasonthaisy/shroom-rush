// Starcaller's ice and the burst of Quickfinger's decoy, with a host (Tinker) and two guests: everyone sees them, once, and none hangs in the lobby. run.sh <workdir> new blasts local
// Every entry of `checks` must be true. blasts.png: the three screens, ice (left) and burst (right).
// The query must contain local, or the page would contact the public co-op server; the inner frames get it too.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],checks:{}},C=out.checks,wait=ms=>new Promise(r=>setTimeout(r,ms));
const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>{const t=a.map(x=>x?.stack||String(x)).join(' ');if(!/No sculpted|THREE.Clock/.test(t))out.errors.push(n+' '+t.slice(0,250));};w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');
try{const until=async(f,n)=>{const T=performance.now();while(!f()){if(performance.now()-T>20000)throw Error('waiting for '+n);await wait(30);}};
 await until(()=>window.game&&window.booted,'host');const g=game,all={tinker:g};g.renderer.setAnimationLoop(null);
 const add=async hero=>{const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
  await until(()=>f.contentWindow.game&&f.contentWindow.booted,'guest');const w=f.contentWindow;hook(w,hero);w.game.renderer.setAnimationLoop(null);
  w.document.querySelector(`.hero[data-hero=${hero}]`).click();w.document.getElementById('code').value=g.coop.code;w.document.getElementById('join').click();await until(()=>w.game.coop.seats[w.game.coop.myId()],'seat');all[hero]=w.game;};
 document.querySelector('.hero[data-hero=tinker]').click();document.getElementById('host').click();await until(()=>g.coop.host()&&g.coop.code,'room');
 await add('rogue');await add('mage');document.getElementById('start').click();const list=Object.entries(all);await until(()=>list.every(([,x])=>x.state==='playing'),'start');
 for(const[,x]of list){x.waves.empty=true;x.waves.active=true;x.player.maxHp=x.player.hp=1e9;}
 const run=async n=>{for(let i=0;i<n;i++){for(const[,x]of list)x.step(.016);await wait(12);}};
 const put=(x,px,pz)=>{x.player.pos.set(px,x.map.heightAt(px,pz),pz);x.player.yaw=Math.PI;x.player.pitch=-.12;x.player.camK=undefined;};
 put(all.tinker,0,16);put(all.rogue,-3,10);put(all.mage,3,10);await run(20);
 // how often a dome of this colour was started on each screen, and where
 const seen=list.map(([,x])=>{const a=[],play=x.fx.play;x.fx.play=(o,...r)=>{if(o.material?.color&&r[0]===.45)a.push([o.material.color.getHex(),o.position.x,o.position.z,o]);return play(o,...r);};return a;});
 const c=document.createElement('canvas');c.width=1920;c.height=1620;const pic=c.getContext('2d'),draw=k=>list.forEach(([,x],i)=>{x.render(.016);x.render(0);pic.drawImage(x.renderer.domElement,k*960,i*540,960,540);});
 const once=(hex,at)=>seen.every(a=>{const q=a.filter(d=>d[0]===hex);return q.length===1&&Math.hypot(q[0][1]-at.x,q[0][2]-at.z)<.02;});
 const m=g.monsters.spawn('puffcap',3,4,1,1,null);m.hp=m.maxHp=1e6;await run(15);
 const M=all.mage,R=all.rogue;M.ability.use();await run(10);C.aimPrivate=seen.every(a=>!a.length);
 const at=M.player.pos.clone();M.ability.fire();await run(12);draw(0);C.ice=once(0x9ae8ff,at);C.frozen=m.stun>3;await run(40);C.iceGone=seen.every(a=>a.every(d=>!d[3].parent));
 R.ability.use();await run(5);const from=R.player.pos.clone();R.ability.fire();await run(185);
 for(let i=0;i<30&&!seen.every(a=>a.some(d=>d[0]===0xb088ff));i++)await run(1);await run(8);draw(1);C.burst=once(0xb088ff,from);
 await run(40);C.hits=seen.map(a=>a.length).join()==='2,2,2';out.seen=seen.map(a=>a.map(d=>d.slice(0,3)));
 // the run ends while the ice grows
 M.ability.wait=0;M.ability.use();M.ability.fire();await run(8);C.there=seen.every(a=>a.at(-1)[3].parent);
 document.getElementById('quit').click();await until(()=>list.every(([,x])=>x.state==='menu'),'lobby');await wait(150);C.lobby=seen.every(a=>a.every(d=>!d[3].parent));
 await fetch('/blasts.png',{method:'POST',body:c.toDataURL()});
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/blasts.json',{method:'POST',body:JSON.stringify(out)});}
