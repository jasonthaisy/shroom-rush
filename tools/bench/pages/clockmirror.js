// Grandpa Tick-Tock's shockwaves and rewind, and Madame Mirage's clones and swaps, alone: who is hit, how often, and where everyone ends up.
// WAIT=200 run.sh <workdir> new clockmirror
const out={errors:[]};for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));addEventListener('error',e=>out.errors.push(e.message));
import{ringAt}from'./src/shockwaves.js';
const f=v=>+v.toFixed(2),DT=1/60;
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
const g=window.game,R=g.renderer,cam=g.camera;R.setAnimationLoop(null);g.mapId='mansion';g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;
const p=g.player,m=g.map,M=g.monsters;
const put=(x,z)=>{p.pos.set(x,m.heightAt(x,z),z);p.hp=p.maxHp=1e6;p.down=false;p.knock=null;p.vy=0;p.stamina=5;p.sprintLock=0;p.safe=0;};
const keys=o=>{for(const k in g.keys)g.keys[k]=false;Object.assign(g.keys,o);};
const only=(t,x,z)=>{M.clear();g.rewind.clear();const b=M.spawn(t,x,z,1000,1,null);b.born=1;return b;};
const shot=async n=>{R.shadowMap.needsUpdate=true;g.render(0);await fetch('/cm-'+n+'.png',{method:'POST',body:R.domElement.toDataURL()});};
const hits=(n,each)=>{let c=0,at=[];for(let i=0;i<n;i++){const hp=p.hp;each?.(i);g.step(DT);if(p.hp<hp-5){c++;at.push([f(i*DT),f(hp-p.hp)]);}}return at;};
const chime=(b,x,z)=>{g.step(DT);b.pos.set(x,m.heightAt(x,z),z);b.tt.waves=0;b.tt.rewind=99;};
// waves: standing, running away, sprinting, far off upstairs, and jumping on time; a jump is one press of Space
out.waves={};
for(const t of['ticktock','g-ticktock'])for(const[n,k,x,z]of[['stand',{},-8,8],['walk',{KeyW:true},-8,8],['sprint',{KeyW:true,ShiftLeft:true},-8,8],['library',{},30,-30],['basement',{},-27,57]]){
 const b=only(t,-8,3);put(x,z);keys({});chime(b,-8,3);put(x,z);p.yaw=0;keys(k);const a=hits(n==='sprint'?900:900);out.waves[t+' '+n]=a.length+' '+JSON.stringify(a);}
for(const t of['ticktock','g-ticktock']){const b=only(t,-8,3);put(-8,13);keys({});chime(b,-8,3);put(-8,13);let jumps=0;
 const a=hits(780,()=>{const s=M.shock.sets[0];let near=false;b.cool=9;if(s)for(let i=0;i<3;i++){const r=ringAt(s,i),d=Math.hypot(p.pos.x-s.x,p.pos.z-s.z),to=s.back===null?d-r:r-d;if(to>0&&to<14*.3&&r>0)near=true;}keys({Space:near});if(near&&p.grounded)jumps++;});
 out.waves[t+' jumping']={hits:a.length,jumps,left:M.shock.sets.length};}
{const b=only('ticktock',-8,3);put(-8,13);keys({});chime(b,-8,3);put(-8,13);hits(70);await shot('wave');g.hitMonster(b,1e12);g.step(DT);out.waves.deadLeft=M.shock.sets.length;}
// what he does in 90 s, and that holding Space is no surprise
for(const t of['ticktock','g-ticktock']){const b=only(t,0,28);put(0,38);keys({});let last='';const seq=[];for(let i=0;i<5400;i++){g.step(DT);p.hp=p.maxHp;if(b.state!==last){last=b.state;if(last!=='walk')seq.push([last,f(i*DT)]);}}out[t+' order']=seq.map(q=>q.join(' ')).join(', ');}
// rewind: the way back is the way there, one place at a time
out.rewind={};
for(const[n,k]of[['walk',{KeyW:true}],['sprint',{KeyW:true,ShiftLeft:true}],['shield',{KeyW:true}],['sleeper',{KeyW:true}],['slain',{KeyW:true}]]){const b=only('ticktock',-8,3);put(-8,6);p.yaw=0;keys(k);g.step(DT);b.tt.rewind=0;b.tt.waves=99;const way=[],hops=[];let start=p.pos.z,q=null,most=0;
 for(let i=0;i<260;i++){const z=p.pos.z,was=b.state;g.step(DT);if(b.state==='rewindcue'&&was!=='rewindcue')start=p.pos.z;if(b.state==='rewindcue')most=p.pos.z;if(n==='shield'&&b.stateT<.1)g.ability.shield=true;if(n==='slain'&&i===100)g.hitMonster(b,1e12);if(n==='sleeper'&&i===60)p.down=true;if(z-p.pos.z>.3)hops.push(f(p.pos.z));if(g.rewind.active())q=f(p.safe);if(hops.length===8&&!g.rewind.active())break;}
 g.ability.shield=false;out.rewind[n]={start:f(start),most:f(most),hops,end:f(p.pos.z),safeAtEnd:q};p.down=false;}
// Mirage: shape of the clones, where she stands in it, and what gives her away
out.clones={};
for(const t of['mirage','g-mirage']){const at={};let n=0,w;for(let k=0;k<40;k++){const b=only(t,-8,28);put(-8,14);keys({});b.mm={clone:0,glare:99,swap:99,shard:99};g.step(DT);
  if(!k){w={start:M.list.map(o=>[f(o.pos.x+8),f(o.pos.z-28)])};for(const o of M.list)g.hitMonster(o,1e12);w.safe=M.list.length;}
  let i=0;while(b.state==='split'&&i++<100){g.step(DT);if(!k&&i===12)await shot(t+'-split');}n=M.list.length;if(!k){w.end=M.list.map(o=>[f(o.pos.x+8),f(o.pos.z-28)]);w.steps=i;g.step(DT);w.shadows=M.list.map(o=>o.model.shadow.visible);await shot(t+'-split-end');}
  const a=Math.round(Math.atan2(b.pos.x+8,28-b.pos.z)/(Math.PI/2)*2)/2;at[a]=(at[a]||0)+1;}
 out.clones[t]={count:n,...w,hersAt:at};
 const b=only(t,-8,28);put(-8,14);b.mm={clone:0,glare:99,swap:99,shard:0};for(let i=0;i<60;i++)g.step(DT);b.mm.glare=0;for(let i=0;i<30;i++)g.step(DT);out.clones[t].glare=M.list.map(o=>o.state+(o.model.fun.fx.visible?'*':''));await shot(t+'-glare');{const seen=new Set();for(let i=0;i<400;i++){g.step(DT);for(const s of M.shots)if(s.look==='shard')seen.add(s.id);}out.clones[t].throws=seen.size;}
 b.mm.clone=0;while(b.state!=='split')g.step(DT);out.clones[t].again=M.list.length;g.hitMonster(b,1e12);for(let i=0;i<60;i++)g.step(DT);out.clones[t].protectedBoss=M.list.includes(b);g.hitMonster(b,1e13);out.clones[t].left=M.list.length;}
{let bad=0,tries=0;const b0=[[-26,2],[26,48],[-27,57],[30,-30],[-55,-50],[-75,0]];for(const[x,z]of b0)for(let k=0;k<10;k++){const b=only('g-mirage',x,z);put(x,z+(m.solidAt(x,z+6)?-6:6));g.step(DT);b.pos.set(x,m.heightAt(x,z),z);b.mm={clone:0,glare:99,swap:99,shard:99};for(let i=0;i<60;i++)g.step(DT);for(const o of M.list){tries++;if(m.solidAt(o.pos.x,o.pos.z)){bad++;(out.clones.where||=[]).push([x,z,f(o.pos.x),f(o.pos.z),m.solidAt(x,z)]);}}}out.clones.inWalls=[bad,tries];}
// solo swap as before
{const b=only('mirage',-8,28);put(-8,18);keys({});b.mm={clone:99,glare:99,swap:0};for(let i=0;i<100;i++)g.step(DT);out.soloSwap=[f(p.pos.z),f(b.pos.z)];}
out.gl=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}
await fetch('/clockmirror.json',{method:'POST',body:JSON.stringify(out)});
