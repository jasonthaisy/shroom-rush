// A teammate's arrow rain, decoy and turret, with a host (Arrowleaf) and two guests (Quickfinger, Tinker). run.sh <workdir> new casts local
// Every entry of `checks` must be true. casts.png: the three screens, one below the other, while aiming (left) and while all three run (right).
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
 put(all.ranger,0,15);put(all.rogue,-2.5,10);put(all.tinker,2.5,11);await run(20);
 const sees=(x,hero)=>[...x.coop.mates.values()].find(m=>m.hero===hero)?.model?.cast;
 const pairs=list.flatMap(([me,x])=>list.filter(([o])=>o!==me).map(([o])=>[me,x,o]));
 const c=document.createElement('canvas');c.width=1920;c.height=1620;const pic=c.getContext('2d'),draw=k=>list.forEach(([,x],i)=>{x.render(.016);x.render(0);pic.drawImage(x.renderer.domElement,k*960,i*540,960,540);});
 // aiming: nobody else sees anything new
 const before=list.map(([,x])=>x.scene.children.length);for(const[,x]of list)x.ability.use();await run(15);
 C.aiming=list.every(([,x])=>x.ability.aiming);C.private=pairs.every(([,x,o])=>!sees(x,o)&&![...x.coop.mates.values()].some(m=>m.cast));draw(0);
 const m=g.monsters.spawn('puffcap',3,2,1,1,null);m.hp=m.maxHp=1e6;m.stun=99;
 for(const[,x]of list)x.ability.fire();await run(30);draw(1);
 for(const[me,x,o]of pairs){const s=sees(x,o),a=all[o].ability.cast();C[`${me} sees ${o}`]=!!s&&!!s.root.parent&&!!a&&Math.hypot(s.root.position.x-a[0],s.root.position.z-a[1])<.02&&Math.abs(s.root.position.y-x.map.heightAt(a[0],a[1]))<.1;}
 for(const me of['ranger','rogue']){const h=sees(all[me],'tinker')?.root.userData.head.rotation.y,a=all.tinker.ability.cast();C[me+' sees the turret turn']=Math.abs(h-a[2])<.02&&Math.abs(Math.abs(a[2])-Math.PI)>.02;}
 C.hits=m.hp<1e6;
 // the effects of others never hurt on their own: only the three players' own abilities are active
 await fetch('/casts.png',{method:'POST',body:c.toDataURL()});
 await run(190);C.shortOnesOver=pairs.every(([,x,o])=>o==='tinker'?!!sees(x,o):!sees(x,o));
 all.tinker.ability.clear();await run(20);C.turretGone=pairs.every(([,x,o])=>!sees(x,o));
 // a player who leaves takes the turret along
 all.tinker.ability.wait=0;all.tinker.ability.use();all.tinker.ability.fire();await run(20);const left=[sees(g,'tinker'),sees(all.rogue,'tinker')];C.again=left.every(Boolean);
 all.tinker.coop.leave();await wait(300);list.pop();await run(30);C.leaves=left.every(s=>s&&!s.root.parent)&&g.coop.mates.size===1;
 C.nothingLeft=[g,all.rogue].every((x,i)=>x.scene.children.length<=before[i]+4);out.scene=[before,list.map(([,x])=>x.scene.children.length)];
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/casts.json',{method:'POST',body:JSON.stringify(out)});}
