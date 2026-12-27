// Crowd counts (100 monsters) and real play: walk, bump, shut eyes, >w<, removal, second new game
const Q=new URLSearchParams(location.search),tag=Q.get('tag');const out={errors:[]};
const ce=console.error,cw=console.warn;console.error=(...a)=>{out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));};console.warn=(...a)=>{out.errors.push('warn '+a.map(String).join(' ').slice(0,200));};
addEventListener('error',e=>out.errors.push('page '+e.message));
const send=()=>fetch('/check.json',{method:'POST',body:JSON.stringify(out,null,1)});
try{
 while(!window.game||!window.booted) await new Promise(r=>setTimeout(r,100));
 const THREE=await import('./vendor/three.module.js');
 const g=window.game,R=g.renderer,I=R.info,gl=R.getContext();R.setAnimationLoop(null);
 const {makeMonster}=await import('./src/models.js');
 g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;for(let i=0;i<60;i++)g.render(.016);
 const M=g.monsters,p=g.player;M.clear();p.yaw=0;p.camK=undefined;p.update(.001,{},g.map,false);
 I.autoReset=false;const px=new Uint8Array(4);
 const one=()=>{I.reset();g.render(0);return[I.render.calls,I.render.triangles];};
 const sample=()=>{const a=one(),b=one(),s=a[0]>b[0]?a:b,n=a[0]>b[0]?b:a;return{main:n[0],mainTri:n[1],shadow:s[0]-n[0],shadowTri:s[1]-n[1]};};
 const time=()=>0;
 out.empty={...sample(),ms:time()};
 const crowd=(pool,n)=>{M.clear();for(let i=0;i<n;i++){const a=(i%10-4.5)*.9,d=4+(i/10|0)*1.6;const m=M.spawn(pool[i%pool.length],p.pos.x+a,p.pos.z+d,1,1,null);m.model.root.scale.setScalar(m.model.scale);}return{...sample(),ms:time()};};
 out.puffcap100=crowd(['puffcap'],100);out.grumpy100=crowd(['g-puffcap'],100);out.king1=crowd(['king'],1);out.gking1=crowd(['g-king'],1);
 out.mix100=crowd(['g-puffcap','g-bramble','g-piglet','g-jelly','g-stump','g-puffbee','g-snowdrop','g-peekamole','g-slime'],100);
 for(const t of['puffcap','king']){const a=performance.now();for(let i=0;i<300;i++)makeMonster(t);out['spawnMs_'+t]=+((performance.now()-a)/300).toFixed(4);const B=new THREE.Box3(),r=makeMonster(t).root;r.updateMatrixWorld(true);r.traverseVisible(o=>{if(o.isMesh)B.expandByObject(o);});out['box_'+t]=[...B.min.toArray(),...B.max.toArray()].map(v=>+v.toFixed(2));}
 // real play: walk, hit, die, new game
 const play=()=>{M.clear&&g.monsters.clear();const L=['puffcap','g-puffcap','king'].map((t,i)=>g.monsters.spawn(t,g.player.pos.x+i*2-2,g.player.pos.z+9,1,1,null));const z=L.map(m=>m.pos.z);
  for(let i=0;i<60;i++){g.step(.016);g.render(.016);}
  const r={walked:L.map((m,i)=>+(z[i]-m.pos.z).toFixed(2)),visible:L.map(m=>m.model.eyes.open[0].visible)};
  g.hitMonster(L[0],1);r.bump=+L[0].squash.toFixed(2);g.step(.016);r.happy=L[0].model.eyes.shut[0].visible;
  g.hitMonster(L[0],1e6);g.step(.016);g.render(.016);r.ko=L[0].model.eyes.ko.every(e=>e.visible)&&!L[0].model.eyes.open[0].visible&&!L[0].model.eyes.lips[0].visible;r.gone=!g.monsters.list.includes(L[0]);
  for(let i=0;i<90;i++){g.step(.016);g.render(.016);}r.removed=!L[0].model.root.parent;return r;};
 out.play1=play();g.newGame();g.waves.empty=true;g.waves.active=true;g.player.maxHp=g.player.hp=1e9;for(let i=0;i<30;i++)g.render(.016);out.play2=play();
 g.monsters.clear();I.reset();
 out.afterNewGame=(()=>{const a=sample();g.monsters.spawn('puffcap',g.player.pos.x,g.player.pos.z+6,1,1,null).model.root.scale.setScalar(1);const b=sample();return b.mainTri-a.mainTri;})();
 out.glError=gl.getError();
}catch(e){out.errors.push(e.stack);}
await send();
