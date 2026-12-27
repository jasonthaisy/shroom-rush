// What can be seen from where in the mansion, for src/mansion-sight.js (then run tools/bench/sight.py to write it).
// Default: rays between random points, stopped only by what no one can look past -> which parts see which. ?rays=3e8&seed=77
// ?views=3000: random game views with and without the hidden parts, which must look the same; what was missing goes in `add`. Also &seed= and &open=0 (gates shut)
const Q=new URLSearchParams(location.search),out={errors:[]};
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game;g.renderer.setAnimationLoop(null);g.mapId='mansion';if(Q.get('views')){await pictures(g);throw 0;}
 g.newGame();const m=g.map;for(const x of m.gates){x.sealed=false;m.openGate(x);}
 const {WALL,SOLID,N,CELL,HALF}=await import('./src/map.js');const grid=m.grid,zone=m.zone;
 // per cell: rays pass between lo and hi (gates, glass and props count as open)
 const lo=new Float32Array(N*N),hi=new Float32Array(N*N);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,x=-HALF+i*CELL+1,z=-HALF+j*CELL+1;
  if(grid[k]===SOLID){lo[k]=1e9;hi[k]=-1e9;continue;}
  if(grid[k]===WALL){lo[k]=m.wallTop(k);hi[k]=99;if(zone[k]===4&&lo[k]<7)hi[k]=12;else if(zone[k]===4)hi[k]=99;continue;}
  lo[k]=Math.min(m.heightAt(x,z),m.heightAt(x-.9,z-.9),m.heightAt(x+.9,z+.9),m.heightAt(x-.9,z+.9),m.heightAt(x+.9,z-.9));hi[k]=m.ceilingAt(x,z);if(hi[k]===Infinity)hi[k]=99;}
 const cells=[];for(let k=0;k<N*N;k++)if(grid[k]!==WALL&&grid[k]!==SOLID)cells.push(k);
 const key=k=>{const i=k%N,j=k/N|0;return zone[k]+'|'+Math.floor((-HALF+i*CELL)/40)+','+Math.floor((-HALF+j*CELL)/40);};
 const keys=[...new Set(cells.map(key))].sort(),id=new Int16Array(N*N).fill(-1);for(const k of cells)id[k]=keys.indexOf(key(k));
 const free=(x0,y0,z0,x1,y1,z1)=>{   // walk the cells
  const ax=(x0+HALF)/CELL,az=(z0+HALF)/CELL,bx=(x1+HALF)/CELL,bz=(z1+HALF)/CELL,dx=bx-ax,dz=bz-az,dy=y1-y0;let i=ax|0,j=az|0,t=0;const ei=bx|0,ej=bz|0,sx=dx>0?1:-1,sz=dz>0?1:-1,ux=Math.abs(1/dx),uz=Math.abs(1/dz);let tx=(dx>0?i+1-ax:ax-i)*ux,tz=(dz>0?j+1-az:az-j)*uz;
  for(;;){const n=Math.min(tx,tz,1),a=y0+dy*t,b=y0+dy*n,k=j*N+i;if(Math.max(a,b)<lo[k]-.3||Math.min(a,b)>hi[k]+.3)return false;if(Math.min(a,b)<lo[k]-.3&&a<lo[k]-.3&&t>0)return false;if(n>=1)return true;if(tx<tz){t=tx;tx+=ux;i+=sx;}else{t=tz;tz+=uz;j+=sz;}}};
 const rays=+(Q.get('rays')||2e7),seen=keys.map(()=>new Set()),count={};let seed=+(Q.get('seed')||1);const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const by=keys.map((_,n)=>cells.filter(k=>id[k]===n));
 const P=(k,wide)=>{const i=k%N,j=k/N|0;return[-HALF+(i+.5+(rnd()-.5)*wide)*CELL,-HALF+(j+.5+(rnd()-.5)*wide)*CELL];};
 const T0=performance.now();
 for(let a=0;a<keys.length;a++)for(let b=0;b<keys.length;b++){if(a===b)continue;let hits=0;
  for(let n=0;n<rays/keys.length**2;n++){const k=by[a][rnd()*by[a].length|0],q=by[b][rnd()*by[b].length|0],[x0,z0]=P(k,1),[x1,z1]=P(q,2.4);
   const h=lo[k],top=Math.min(zone[k]===2?11.5:hi[k],zone[k]===5?20:h+12),y0=h+.3+(top-h-.3)*rnd(),y1=lo[q]-.1+(Math.min(hi[q],lo[q]+15)-lo[q]+.1)*rnd();
   if(free(x0,y0,z0,x1,y1,z1)){hits++;break;}}
  if(hits)seen[a].add(b);}
 out.ms=performance.now()-T0;out.keys=keys;out.seen=seen.map(s=>[...s]);
}catch(e){if(e)out.errors.push(e.stack)}
await fetch('/sight.json',{method:'POST',body:JSON.stringify(out)});
async function pictures(g){
 Date.now=()=>1.7e12;const{roomSight,isPart}=await import('./src/mansion-sight.js');let seed=+(Q.get('seed')||3);const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;for(let i=0;i<40;i++)g.render(.016);g.monsters.clear();
 const R=g.renderer,gl=R.getContext(),p=g.player,m=g.map,cull=m.cull,w=480,h=270,shot=()=>new Uint8Array(w*h*4),A=shot(),B=shot(),C=shot(),spots=[],T0=performance.now();
 if(Q.get('open')!=='0')for(const x of m.gates){x.sealed=false;m.openGate(x);}
 R.setSize(w,h,false);g.camera.aspect=w/h;Object.assign(out,{views:0,bad:[],add:[]});
 const part=(x,z)=>[m.zone[Math.floor((z+160)/2)*160+Math.floor((x+160)/2)],Math.floor(x/40)+','+Math.floor(z/40)];
 for(let x=-81;x<55;x+=2)for(let z=-55;z<153;z+=2)if(!m.solidAt(x,z))spots.push([x,z]);
 const parts=[...new Set(spots.map(s=>part(...s).join('|')))].filter(isPart);
 // the look from high up in between makes the map forget which rooms it counted for the last table row
 const read=b=>{cull.call(m,p.pos,1,{x:0,z:0,y:99});g.render(0);g.render(0);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);};
 const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>6)n++;return n;};
 while(out.views<+Q.get('views')&&performance.now()-T0<50000){out.views++;
  const[x,z]=spots[rnd()*spots.length|0],y=m.heightAt(x,z),up=rnd()<.5?0:rnd()*(part(x,z)[0]===5?9:4);
  p.pos.set(x+rnd()-.5,Math.max(y,Math.min(m.ceilingAt(x,z)-2,y+up)),z+rnd()-.5);p.yaw=rnd()*6.283;p.pitch=rnd()*1.6-1;p.camK=p.eyeY=undefined;p.update(.0001,{},m,false);g.area=m.areaAt(x,z)||g.area;g.render(5);
  read(A);m.cull=(f,r,e)=>cull.call(m,f,r,{x:e.x,z:e.z,y:99});read(B);m.cull=cull;const d=diff(A,B);if(!d)continue;
  const e=g.camera.position,here=part(e.x,e.z),set=roomSight(...here),who=[];
  if(set)for(const q of parts)if(!set.has(q)){set.add(q);read(C);set.delete(q);if(diff(A,C))who.push(q);}
  for(const q of who){set.add(q);out.add.push([here.join('|'),q]);}
  out.bad.push([d,here.join('|'),who,p.pos.toArray(),p.yaw,p.pitch,e.toArray()]);}
 out.ms=performance.now()-T0;}
