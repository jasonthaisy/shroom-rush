// Every monster kind: meshes, triangles, draw calls each; world and crowd counts on both maps
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const send=o=>fetch('/kinds.json',{method:'POST',body:JSON.stringify(o,null,1)});
const out={};
try{
 while(!window.game||!window.booted) await wait(100);
 const g=window.game,R=g.renderer,I=R.info,gl=R.getContext();
 const {TYPES}=await import('./src/monsters.js');
 R.setAnimationLoop(null);
 const dbg=gl.getExtension('WEBGL_debug_renderer_info'); out.gpu=dbg&&gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL); out.size=[innerWidth,innerHeight,R.domElement.width,R.domElement.height];
 I.autoReset=false; const px=new Uint8Array(4);
 const one=()=>{I.reset(); g.render(0); return {c:I.render.calls,t:I.render.triangles};};
 // shadow pass runs on alternate frames
 const sample=()=>{const a=one(),b=one(); const s=a.c>b.c?a:b,n=a.c>b.c?b:a; return {main:n.c,mainTri:n.t,shadow:s.c-n.c,shadowTri:s.t-n.t};};
 const time=(k=120)=>{const ts=[];for(let i=0;i<k;i++){const t=performance.now();g.render(0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);ts.push(performance.now()-t);}ts.sort((a,b)=>a-b);return {med:+ts[k>>1].toFixed(2),p95:+ts[k*.95|0].toFixed(2)};};
 out.types=Object.keys(TYPES);
 for(const map of ['town','mansion']){
  g.mapId=map; g.newGame(); g.setState('playing'); 
  for(let i=0;i<out.types.length+3;i++) g.render(0.016);
  const p=g.player, M=g.monsters, o=out[map]={};
  g.step(0.016); M.clear(); g.waves.empty=true;
  o.start={x:p.pos.x,z:p.pos.z};
  // world only, around the compass from the start
  o.world=[0,1,2,3].map(k=>{p.yaw=k*Math.PI/2;p.update(0.001,{},g.map,false);return sample();});
  if(map==='town'){ // sample more walkable spots
    const best=[];for(let x=-60;x<=60;x+=15)for(let z=-60;z<=60;z+=15){if(g.map.solidAt(x,z))continue;for(let k=0;k<4;k++){p.pos.set(x,g.map.heightAt(x,z),z);p.yaw=k*Math.PI/2;p.camK=undefined;p.update(0.001,{},g.map,false);best.push({x,z,k,...sample()});}}
    best.sort((a,b)=>b.main-a.main);o.worst=best.slice(0,3);o.medianMain=best[best.length>>1];
    p.pos.set(o.start.x,0,o.start.z);
  }
  p.yaw=0;p.camK=undefined;p.update(0.001,{},g.map,false);
  const base=sample(); o.base=base; o.baseMs=time();
  const put=(type,n)=>{for(let i=0;i<n;i++){const a=(i%10-4.5)*0.9,d=5+(i/10|0)*1.6; const m=M.spawn(type,p.pos.x+a,p.pos.z+d,1,1,null); if(m){m.model.root.position.set(p.pos.x+a,p.pos.y,p.pos.z+d); m.model.root.scale.setScalar(m.model.scale);}}};
  const count=root=>{let c=0,t=0;root.traverseVisible(x=>{if(x.isMesh){c++;const G=x.geometry;t+=Math.min(G.drawRange.count,G.index?G.index.count:G.attributes.position.count)/3;}});return[c,Math.round(t)];};
  o.per={};
  const fun=t=>/cottonsheep|gumball|tintock|ticktock|mirage|flutter|jack|toy|clown|pop/.test(t);
  for(const t of out.types){ M.clear(); try{put(t,4); const c=count(M.list[0].model.root); const s=sample(); o.per[t]={meshes:c[0],tris:c[1],r:M.list[0].r,root:+M.list[0].model.scale.toFixed(2),dMain:(s.main-base.main)/4,dShadow:(s.shadow-base.shadow)/4};}catch(e){o.per[t]=String(e);} }
  const pool=map==='town'?['g-puffcap','g-bramble','g-piglet','g-jelly','g-stump','g-puffbee','g-snowdrop','g-peekamole','g-slime'].filter(t=>TYPES[t]):Object.keys((g.map.roster?.grumpDebut)||{}).filter(t=>TYPES[t]&&!TYPES[t].boss);
  o.pool=pool;
  for(const n of [40,85,100]){ M.clear(); for(let i=0;i<n;i++){const a=(i%10-4.5)*0.9,d=4+(i/10|0)*1.6;const m=M.spawn(pool[i%pool.length],p.pos.x+a,p.pos.z+d,1,1,null);m.model.root.position.set(p.pos.x+a,p.pos.y,p.pos.z+d);m.model.root.scale.setScalar(m.model.scale);} o['crowd'+n]={...sample(),ms:time(),alive:M.list.length}; }
  M.clear();
 }
 out.mem={...I.memory,programs:I.programs.length}; out.done=true; await send(out);
}catch(e){out.err=e.stack;await send(out);}
