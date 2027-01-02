// The mansion bosses for a host and two guests: each guest's own jump counts, everybody rewinds, and Madame Mirage shuffles or swaps.
// Needs local in the query, or the page would contact the public co-op server: WAIT=200 run.sh <workdir> new mirrorcoop local
// One part only: local&do=waves, rewind or mirage
const Q=new URLSearchParams(location.search);if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){const out={errors:[]};const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));};hook(window,'host');
const wait=ms=>new Promise(r=>setTimeout(r,ms)),f=v=>+v.toFixed(1);
try{const T=performance.now(),until=async(c,n)=>{while(!c()){if(performance.now()-T>150000)throw Error('waiting for '+n);await wait(40);}};
await until(()=>window.game&&window.booted,'host');const g=window.game;
const frames=[0,1].map(i=>{const fr=document.createElement('iframe');fr.src=location.pathname+'?debug&local&inner';fr.style.cssText=`position:fixed;left:${i*640}px;top:0;width:640px;height:400px;z-index:99;border:0`;document.body.append(fr);return fr;});
document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');
const heroes=['tinker','mage'];for(const[i,fr]of frames.entries()){const W=fr.contentWindow;await until(()=>W.game&&W.booted,'guest');hook(W,'guest'+i);const d=W.document;d.getElementById('code').value=g.coop.code;d.getElementById('join').click();await until(()=>g.coop.mates.size===i+1,'join');d.querySelector(`.hero[data-hero=${heroes[i]}]`).click();await wait(300);}
await until(()=>!g.coop.clashes().length,'heroes');g.mapId='mansion';document.getElementById('start').click();await until(()=>frames.every(x=>x.contentWindow.game.state==='playing'),'start');
const G=[g,...frames.map(x=>x.contentWindow.game)];for(const h of G)h.renderer.setAnimationLoop(null);g.waves.empty=true;g.waves.active=true;
const part=(Q.get('do')||'waves,rewind,mirage').split(',');
const all=async(n,each)=>{for(let i=0;i<n;i++){each?.(i);for(const h of G)h.step(1/60);await wait(5);}};
const put=(h,x,z)=>{h.player.pos.set(x,h.map.heightAt(x,z),z);h.player.hp=h.player.maxHp=1e6;h.player.down=false;h.player.safe=0;};
const at=()=>G.map(h=>[f(h.player.pos.x),f(h.player.pos.z)]);
// waves: the host stands, guest 0 stands upstairs in the library, guest 1 jumps in time by what it sees itself
const{ringAt}=await import('./src/shockwaves.js');
if(part.includes('waves'))for(const t of['ticktock','g-ticktock']){g.monsters.clear();put(G[0],-8,20);put(G[1],30,-30);put(G[2],-8,16);await all(20);const b=g.monsters.spawn(t,-8,3,1000,1,null);b.born=1;b.speed=0;await all(5);b.tt={waves:0,rewind:99};const n=[0,0,0],seen=[0,0,0];
 await all(t[0]==='g'?800:460,()=>{b.tt.waves=Math.max(b.tt.waves,b.tt.did?99:0);if(b.state==='chime')b.tt.did=1;const q=G[2],s=q.monsters.shock.sets[0];let near=false;if(s)for(let i=0;i<3;i++){const r=ringAt(s,i),d=Math.hypot(q.player.pos.x-s.x,q.player.pos.z-s.z),to=s.back===null?d-r:r-d;if(r>0&&to>0&&to<4.2)near=true;}q.keys.Space=near;
  G.forEach((h,i)=>{if(h.player.hp<(h.last??1e6)-5)n[i]++;h.last=h.player.hp;seen[i]=Math.max(seen[i],h.monsters.shock.sets.length);});});
 G[2].keys.Space=false;out[t]={hits:n,sets:seen,left:G.map(h=>h.monsters.shock.sets.length)};}
// rewind
if(part.includes('rewind')){g.monsters.clear();put(G[0],-8,6);put(G[1],-4,6);put(G[2],30,-40);await all(20);const b=g.monsters.spawn('ticktock',-8,40,1000,1,null);b.born=1;b.speed=0;for(const h of G)h.player.yaw=0;await all(5);b.tt={waves:99,rewind:0};for(const h of G)h.keys.KeyW=true;let first=null,far=null;const hops=[0,0,0],prev=[0,0,0];
 await all(215,()=>{if(b.state==='rewindcue'&&!first)first=at();if(b.state==='rewindcue')far=at();G.forEach((h,i)=>{const z=h.player.pos.z;if(h.player.pos.z<prev[i]-.5)hops[i]++;prev[i]=z;if(hops[i]>=8&&!h.rewind.active())h.keys.KeyW=false;});});for(const h of G)h.keys.KeyW=false;out.rewind={first,far,end:at(),hops,hostSees:[...g.coop.mates.values()].map(m=>[f(m.pos.x),f(m.pos.z)])};}
// Mirage
if(part.includes('mirage')){const mirror=async(name,spots,prep,mid)=>{g.monsters.clear();G.forEach((h,i)=>put(h,...spots[i]));await all(30);const b=g.monsters.spawn('mirage',-8,28,1000,1,null);b.born=1;b.speed=0;await all(5);b.mm={clone:99,glare:99,swap:0,shard:99};prep?.();await all(8);const state=b.state,guestState=G[1].monsters.list[0]?.state,before=at();let safe=null,biggest=0,gl=null;
 await all(140,i=>{mid?.(i);const s=G.map(h=>f(h.player.safe||0));if(!safe&&s.some(v=>v>.5))safe=s;const m=[...g.coop.mates.values()][0];if(gl&&Math.hypot(m.pos.x-gl[0],m.pos.z-gl[1])>.5&&Math.hypot(m.pos.x-m.want.x,m.pos.z-m.want.z)>1)biggest++;gl=[m.pos.x,m.pos.z];});
 const end=at();out[name]={state,guestState,before,end,moved:before.map((v,i)=>Math.hypot(v[0]-end[i][0],v[1]-end[i][1])>1),safe,hostGlides:biggest,next:f(b.mm.swap),she:[f(b.pos.x),f(b.pos.z)]};};
const far=[[-8,6],[30,-30],[-40,-40]];
for(let k=0;k<3;k++)await mirror('shuffle'+k,far);
await mirror('near',[[-8,20],[30,-30],[-40,-40]]);
await mirror('oneAsleep',far,()=>{G[2].player.down=true;});
G[2].player.down=false;
await mirror('twoAsleep',far,()=>{G[2].player.down=G[1].player.down=true;});
for(const h of G)h.player.down=false;
// clones as a guest sees them
for(const t of['mirage','g-mirage']){g.monsters.clear();put(G[0],-8,14);put(G[1],-4,14);put(G[2],0,14);await all(20);const b=g.monsters.spawn(t,-8,28,1000,1,null);b.born=1;await all(5);b.mm={clone:0,glare:99,swap:99,shard:99};await all(25);const mid=G[1].monsters.list.map(m=>m.state+' '+m.model.shadow.visible);await all(60);b.mm.glare=0;await all(20);out[t+' clones']={mid,glow:G[1].monsters.list.map(m=>m.state+(m.model.fun.fx.visible?'*':'')+' '+m.model.shadow.visible),at:G[1].monsters.list.map(m=>[f(m.pos.x),f(m.pos.z)]),host:g.monsters.list.map(m=>[f(m.pos.x),f(m.pos.z)])};}}
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/mirrorcoop.json',{method:'POST',body:JSON.stringify(out)});}
