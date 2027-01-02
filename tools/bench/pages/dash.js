// Quickfinger's Shadow Dash next to every closed gate, both maps: from many spots and in all directions, does she ever land somewhere she could not walk to?
// Takes about a minute: WAIT=200 run.sh <workdir> new dash ['map=mansion']. `through` must be 0. `far` is the average distance, `open` the landings of dashes over free ground
const out={errors:[],maps:{}},only=new URLSearchParams(location.search).get('map');for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,200));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
const {createAbility}=await import('./src/abilities.js');const g=window.game;g.renderer.setAnimationLoop(null);const f=v=>+v.toFixed(3);
for(const id of only?[only]:['town','mansion']){g.mapId=id;g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();
 const m=g.map,p=g.player,a=createAbility(g,'rogue'),r=out.maps[id]={dashes:0,through:0,far:0,gates:{},open:[]};
 // every cell she can walk or drop to from here with the gates shut
 const C=v=>Math.floor((v+160)/2),reach=(x,z)=>{const s=new Uint8Array(25600),q=[C(z)*160+C(x)];s[q[0]]=1;for(const k of q)for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const i=k%160+a,j=(k/160|0)+b;if(!m.blocked(i,j)&&!s[j*160+i]){s[j*160+i]=1;q.push(j*160+i);}}return s;};
 let zones=[];const zoneAt=(x,z)=>{const k=C(z)*160+C(x);let s=zones.find(s=>s[k]);if(!s)zones.push(s=reach(x,z));return s;};
 const dash=(x,z,yaw)=>{p.pos.set(x,m.heightAt(x,z),z);p.yaw=yaw;p.pitch=0;p.camK=undefined;p.update(.001,{},m,false);p.pos.set(x,m.heightAt(x,z),z);a.wait=0;a.use();a.aiming&&a.fire();a.clear();return p.pos;};
 m.gates.forEach((q,n)=>{const seen=new Set();
  for(let x=q.x0-2.75;x<=q.x1+2.75;x+=.5)for(let z=q.z0-2.75;z<=q.z1+2.75;z+=.5){
   if(m.solidAt(x,z))continue;const s={x,z,y:m.heightAt(x,z)};m.collide(s,.45);const key=f(s.x)+','+f(s.z);if(seen.has(key)||m.solidAt(s.x,s.z))continue;seen.add(key);
   const zone=zoneAt(s.x,s.z);
   for(let k=0;k<24;k++){const yaw=k*Math.PI/12+(seen.size%2?.01:.14),e=dash(s.x,s.z,yaw);r.dashes++;r.far+=Math.hypot(e.x-s.x,e.z-s.z);
    if(m.solidAt(e.x,e.z)||!zone[C(e.z)*160+C(e.x)]){r.through++;const G=r.gates[n+' '+q.name]||={n:0,first:[]};G.n++;if(G.first.length<4)G.first.push([f(s.x),f(s.z),f(yaw),f(e.x),f(e.z)]);}}}});
 r.far=f(r.far/r.dashes);
 // over free ground and up and down the stairs, old and new must agree
 for(const[x,z]of id==='town'?[[0,7],[4,0]]:[[0,20],[-24,20],[24,20],[-29,-15],[30,-30],[46,30],[46,60],[-70,-50],[-70,7],[-70,66],[-70,95]])for(let k=0;k<16;k++){const e=dash(x,z,k*Math.PI/8+.01);r.open.push([x,z,k,f(e.x),f(e.z)]);}}
}catch(e){out.errors.push(e.stack)}await fetch('/dash.json',{method:'POST',body:JSON.stringify(out)});
