// Clown Snuffle's honk next to every closed mansion gate: does its shove ever put a player somewhere they could not walk to? `through` must be 0 everywhere.
// real: a live Snuffle honks across each gate. sweep: the same shove from many spots, in all directions, at 60 and 20 frames a second. free: how far it goes over open floor.
// guest: a co-op guest is honked by the host at the Big Top gate. Needs local in the query, or the page would contact the public co-op server:
// WAIT=200 run.sh <workdir> new honk local
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[]};const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));};hook(window,'host');
const wait=ms=>new Promise(r=>setTimeout(r,ms)),f=v=>+v.toFixed(2);
try{const T=performance.now(),until=async(c,n)=>{while(!c()){if(performance.now()-T>150000)throw Error('waiting for '+n);await wait(40);}};
await until(()=>window.game&&window.booted,'host');const g=window.game;
const C=v=>Math.floor((v+160)/2);
// every cell one can walk to from here with the gates as they are
const reach=(m,x,z)=>{const s=new Uint8Array(25600),q=[C(z)*160+C(x)];s[q[0]]=1;for(const k of q)for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const i=k%160+a,j=(k/160|0)+b;if(!m.blocked(i,j)&&!s[j*160+i]){s[j*160+i]=1;q.push(j*160+i);}}return s;};
const bad=(m,zone,p)=>m.solidAt(p.x,p.z)||!zone[C(p.z)*160+C(p.x)];
const honked=(G,who,x,z,hx,hz)=>{G.monsters.clear();const c=G.monsters.spawn('clownsnuffle',hx,hz,1,1,null);c.born=1;c.special=0;return c;};
// co-op first, while the page is fresh
const fr=document.createElement('iframe');fr.src=location.pathname+'?debug&local&inner';fr.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(fr);
const G=()=>fr.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest');
document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');
const gd=G().document;gd.getElementById('code').value=g.coop.code;gd.getElementById('join').click();await until(()=>g.coop.mates.size===1,'join');
gd.querySelector('.hero[data-hero=tinker]').click();await until(()=>!g.coop.clashes?.().length,'another hero');
g.mapId='mansion';document.getElementById('start').click();await until(()=>G().game.state==='playing','start');
const h=G().game;g.renderer.setAnimationLoop(null);h.renderer.setAnimationLoop(null);g.waves.empty=true;g.waves.active=true;
{const m=h.map,q=h.player,p=g.player;p.pos.set(0,0,36);q.pos.set(-54.5,m.heightAt(-54.5,-49),-49);q.yaw=0;const zone=reach(m,-54.5,-49);
 const both=async n=>{for(let i=0;i<n;i++){g.step(1/60);h.step(1/60);await wait(4);}};
 await both(60);const hp=q.hp,x0=q.pos.x;honked(g,q,0,0,-52.5,-49);let most=0,last=q.pos.x,through=0;
 for(let i=0;i<120;i++){await both(1);most=Math.max(most,Math.abs(q.pos.x-last));last=q.pos.x;if(bad(m,zone,q.pos))through++;if(q.hp<hp&&i>90)break;}
 out.guest={hurt:hp-q.hp,from:f(x0),end:f(q.pos.x),biggestStep:f(most),through,hostSees:f([...g.coop.mates.values()][0].pos.x)};
 // and away from the gate, over open floor
 g.monsters.clear();await both(30);q.pos.set(-40,m.heightAt(-40,-49),-49);await both(60);const y=q.pos.x,hp2=q.hp;honked(g,q,0,0,-42,-49);for(let i=0;i<120&&q.hp===hp2;i++)await both(1);g.monsters.clear();await both(70);out.guest.open=f(q.pos.x-y);}
fr.remove();g.coop.leave?.();
// solo
g.mapId='mansion';g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();
const m=g.map,p=g.player,V=p.pos.clone().constructor;
const put=(x,z)=>{p.pos.set(x,m.heightAt(x,z),z);p.knock=p.prank=null;p.vy=0;p.hp=p.maxHp;p.down=false;};
out.real={through:0,honks:0,gates:[]};
for(const[n,q]of m.gates.entries()){const along=q.x1-q.x0>q.z1-q.z0;
 for(const s of[-1,1]){const at=d=>along?[q.x,s<0?q.z0-d:q.z1+d]:[s<0?q.x0-d:q.x1+d,q.z],[x,z]=at(1),[hx,hz]=at(3);if(m.solidAt(x,z)||m.solidAt(hx,hz))continue;
  put(x,z);const zone=reach(m,x,z);honked(g,p,x,z,hx,hz);let t=0;for(;t<180&&!p.knock;t++)g.step(1/60);const hit=!!p.knock;let gone=false;for(let k=0;k<60;k++){g.step(1/60);gone||=bad(m,zone,p.pos);}
  out.real.honks+=hit;out.real.through+=gone;out.real.gates.push([n,q.name,s,hit,gone]);}}
g.monsters.clear();
const slide=(x,z,a,dt)=>{put(x,z);g.hurt(0,0,new V(Math.sin(a)*6,0,Math.cos(a)*6));for(let t=0;t<1.2&&p.knock;t+=dt)p.update(dt,{},m,false);if(p.knock)p.knock=null;};
out.sweep={tries:0,through:0,first:[]};const zones=[];
for(const q of m.gates)for(let x=q.x0-5;x<=q.x1+5;x+=1)for(let z=q.z0-5;z<=q.z1+5;z+=1){if(m.solidAt(x,z))continue;const s={x,z,y:m.heightAt(x,z)};m.collide(s,.45);if(m.solidAt(s.x,s.z))continue;
 const k=C(s.z)*160+C(s.x);let zone=zones.find(o=>o[k]);if(!zone)zones.push(zone=reach(m,s.x,s.z));
 for(let i=0;i<16;i++){slide(s.x,s.z,i*Math.PI/8+.01,i%2^(x+z&1)?1/60:1/20);out.sweep.tries++;if(bad(m,zone,p.pos)){out.sweep.through++;if(out.sweep.first.length<6)out.sweep.first.push([f(s.x),f(s.z),i,f(p.pos.x),f(p.pos.z)]);}}}
out.free={};for(const fps of[20,60,144]){slide(0,20,0,1/fps);out.free[fps]=f(p.pos.z-20);}
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/honk.json',{method:'POST',body:JSON.stringify(out)});}
