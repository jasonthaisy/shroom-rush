// Arrow rain, decoy and turret when a run ends while they are still there: none may stay behind, on any screen, in the lobby or in the next run. run.sh <workdir> new castend local
// Every entry of `checks` must be true. castend.png: the three screens in the lobby (left) and in the next run (right).
// The query must contain local, or the page would contact the public co-op server; the inner frames get it too.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],checks:{}},C=out.checks,wait=ms=>new Promise(r=>setTimeout(r,ms));
const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>{const t=a.map(x=>x?.stack||String(x)).join(' ');if(!/No sculpted|THREE.Clock/.test(t))out.errors.push(n+' '+t.slice(0,250));};w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');
try{const until=async(f,n)=>{const T=performance.now();while(!f()){if(performance.now()-T>20000)throw Error('waiting for '+n);await wait(30);}};
 await until(()=>window.game&&window.booted,'host');const g=game,all={ranger:g};g.renderer.setAnimationLoop(null);
 const add=async hero=>{const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
  await until(()=>f.contentWindow.game&&f.contentWindow.booted,'guest');const w=f.contentWindow;hook(w,hero);w.game.renderer.setAnimationLoop(null);
  w.document.querySelector(`.hero[data-hero=${hero}]`).click();w.document.getElementById('code').value=g.coop.code;w.document.getElementById('join').click();await until(()=>w.game.coop.seats[w.game.coop.myId()],'seat');all[hero]=w.game;};
 document.querySelector('.hero[data-hero=ranger]').click();document.getElementById('host').click();await until(()=>g.coop.host()&&g.coop.code,'room');
 await add('rogue');await add('tinker');document.getElementById('start').click();const list=Object.entries(all);await until(()=>list.every(([,x])=>x.state==='playing'),'start');
 for(const[,x]of list){x.waves.empty=true;x.waves.active=true;x.player.maxHp=x.player.hp=1e9;}
 const run=async n=>{for(let i=0;i<n;i++){for(const[,x]of list)x.step(.016);await wait(12);}};
 const put=(x,px,pz)=>{x.player.pos.set(px,x.map.heightAt(px,pz),pz);x.player.yaw=Math.PI;x.player.pitch=-.12;x.player.camK=undefined;};
 const where=[],cast=async()=>{for(const[,x]of list){x.waves.empty=true;x.waves.active=true;x.monsters.clear();x.player.maxHp=x.player.hp=1e9;}put(all.ranger,0,15);put(all.rogue,-2.5,10);put(all.tinker,2.5,11);await run(20);for(const[,x]of list){x.ability.wait=0;x.ability.use();x.ability.fire();}await run(25);where.length=0;for(const[,x]of list)where.push(x.ability.cast());};
 // everything of theirs in a scene: the arrows, and what stands where an ability was used
 const left=x=>x.scene.children.filter(o=>(Math.abs(o.rotation.x-Math.PI/2)<.01&&o.scale.x===3)||(o.isGroup&&where.some(w=>Math.hypot(o.position.x-w[0],o.position.z-w[1])<.02))).length;
 const none=()=>list.every(([,x])=>!left(x)),all3=()=>list.every(([,x])=>left(x)>=3),counts=[];out.counts=counts;
 const note=(n,ok)=>{C[n]=ok;counts.push([n,...list.map(([,x])=>left(x))]);};
 const c=document.createElement('canvas');c.width=1920;c.height=1620;const pic=c.getContext('2d'),draw=k=>list.forEach(([,x],i)=>{x.render(.016);x.render(0);pic.drawImage(x.renderer.domElement,k*960,i*540,960,540);});
 const playing=()=>until(()=>list.every(([,x])=>x.state==='playing'),'the next run');
 await cast();note('all there',all3());
 document.getElementById('quit').click();await until(()=>list.every(([,x])=>x.state==='menu'),'lobby');await wait(200);note('lobby',none());draw(0);
 document.getElementById('start').click();await playing();await run(40);note('next run',none());draw(1);
 await cast();note('again there',all3());
 for(const[,x]of list)x.player.maxHp=1;
 // everyone falls asleep but the abilities of the others still run: the last one ends the run
 for(const[,x]of list)x.player.hp=-500;for(let i=0;i<20&&g.state==='playing';i++)await run(10);out.end=list.map(([,x])=>[x.state,x.player.down,x.player.hp]);await until(()=>list.every(([,x])=>x.state==='over'),'the end');await wait(200);note('game over',none());
 document.getElementById('again').click();await playing();await run(40);note('run after that',none());
 await cast();note('there once more',all3());
 // a guest who leaves in the middle
 all.rogue.coop.leave();all.rogue.setState('menu');await wait(200);note('left',!left(all.rogue));
 await fetch('/castend.png',{method:'POST',body:c.toDataURL()});
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/castend.json',{method:'POST',body:JSON.stringify(out)});}
