// Props against their collision, one map (?map=mansion or town). Everything between knee and chest height is drawn from above on a fine grid.
// off: blocked groups of cells whose prop stands beside them: [middle x, z, how far off in x, z]. empty: blocked, but nothing stands there.
// open: solid-looking things you can walk through: [x, z, width, depth] (small ones on purpose: headstones, rocks, little pumpkins).
// hitboxes.png: 4 pixels per unit, north up. Dark = blocked, light = open, orange = a thing where it blocks, red = a thing where you can walk.
const Q=new URLSearchParams(location.search),out={errors:[],off:[],empty:[],open:[]},S=4,L=160,W=L*2*S;
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
addEventListener('error',e=>out.errors.push('page '+e.message));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game;g.renderer.setAnimationLoop(null);g.mapId=Q.get('map')==='mansion'?'mansion':'town';g.newGame();g.setState('playing');g.waves.empty=true;g.monsters.clear();
 const map=g.map,thing=new Uint8Array(W*W),V=g.player.pos.constructor,a=new V(),b=new V(),c=new V(),skip=new Set();
 g.player.hero.root.traverse(o=>skip.add(o));for(const s of[...map.gates,...map.stations])s.mesh?.traverse(o=>skip.add(o));
 g.scene.updateMatrixWorld(true);
 g.scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||skip.has(o))return;const p=o.geometry.attributes.position,ix=o.geometry.index,n=ix?ix.count:p.count;
  for(let t=0;t<n;t+=3){[a,b,c].forEach((v,k)=>v.fromBufferAttribute(p,ix?ix.getX(t+k):t+k).applyMatrix4(o.matrixWorld));
   const floor=map.heightAt((a.x+b.x+c.x)/3,(a.z+b.z+c.z)/3),lo=Math.min(a.y,b.y,c.y)-floor,hi=Math.max(a.y,b.y,c.y)-floor;if(lo>1.2||hi<.45)continue;
   const size=Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a));if(size>14)continue;const m=Math.max(1,Math.ceil(size/.15));
   for(let i=0;i<=m;i++)for(let j=0;j<=m-i;j++){const u=i/m,v=j/m,w=1-u-v,y=a.y*u+b.y*v+c.y*w-floor;if(y<.45||y>1.2)continue;
    const px=Math.floor((a.x*u+b.x*v+c.x*w+L)*S),pz=Math.floor((a.z*u+b.z*v+c.z*w+L)*S);if(px>=0&&pz>=0&&px<W&&pz<W)thing[pz*W+px]=1;}}});
 const at=k=>(k+.5)/S-L,solid=(x,z)=>map.solidAt(x,z);
 // groups of blocked cells of kind "prop"
 const N=160,seen=new Uint8Array(N*N),mid=i=>i*2-159,isProp=(i,j)=>{if(i<0||j<0||i>=N||j>=N)return false;return map.grid?map.grid[j*N+i]===4:map.solidAt(mid(i),mid(j));};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){if(seen[j*N+i]||!isProp(i,j))continue;const q=[[i,j]];seen[j*N+i]=1;for(const[x,z]of q)for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=z+dz;if(isProp(u,v)&&!seen[v*N+u]){seen[v*N+u]=1;q.push([u,v]);}}
  if(q.length>30)continue;const x0=Math.min(...q.map(e=>mid(e[0])))-1,x1=Math.max(...q.map(e=>mid(e[0])))+1,z0=Math.min(...q.map(e=>mid(e[1])))-1,z1=Math.max(...q.map(e=>mid(e[1])))+1;
  // the thing: all that hangs together with what stands on these cells
  const got=new Set(),todo=[];for(let z=Math.round((z0+L)*S);z<(z1+L)*S;z++)for(let x=Math.round((x0+L)*S);x<(x1+L)*S;x++)if(thing[z*W+x]){got.add(z*W+x);todo.push(z*W+x);}
  if(!todo.length){out.empty.push([(x0+x1)/2,(z0+z1)/2]);continue;}
  for(const k of todo)for(const d of[1,-1,W,-W,W+1,W-1,-W+1,-W-1]){const n=k+d,x=at(n%W),z=at(n/W|0);if(thing[n]&&!got.has(n)&&x>x0-2.2&&x<x1+2.2&&z>z0-2.2&&z<z1+2.2){got.add(n);todo.push(n);}}
  const xs=[...got].map(k=>at(k%W)),zs=[...got].map(k=>at(k/W|0)),r=v=>+v.toFixed(2),X0=Math.min(...xs),X1=Math.max(...xs),Z0=Math.min(...zs),Z1=Math.max(...zs),dx=(X0+X1-x0-x1)/2,dz=(Z0+Z1-z0-z1)/2;
  if(Math.max(Math.abs(dx),Math.abs(dz))>.35)out.off.push([(x0+x1)/2,(z0+z1)/2,r(dx),r(dz),r(X1-X0)+'x'+r(Z1-Z0)]);}
 // things on open ground
 const done=new Uint8Array(W*W);for(let k0=0;k0<W*W;k0++){if(!thing[k0]||done[k0]||solid(at(k0%W),at(k0/W|0)))continue;const q=[k0];done[k0]=1;
  for(const k of q)for(const d of[1,-1,W,-W]){const n=k+d;if(thing[n]&&!done[n]&&!solid(at(n%W),at(n/W|0))){done[n]=1;q.push(n);}}
  const xs=q.map(k=>at(k%W)),zs=q.map(k=>at(k/W|0)),w=Math.max(...xs)-Math.min(...xs)+.25,d=Math.max(...zs)-Math.min(...zs)+.25;
  if(Math.min(w,d)>.45&&Math.max(w,d)>.9)out.open.push([+((Math.max(...xs)+Math.min(...xs))/2).toFixed(1),+((Math.max(...zs)+Math.min(...zs))/2).toFixed(1),w,d]);}
 const cv=document.createElement('canvas');cv.width=cv.height=W;const x=cv.getContext('2d'),im=x.createImageData(W,W);
 for(let k=0;k<W*W;k++){const s=solid(at(k%W),at(k/W|0)),t=thing[k];im.data.set(t?(s?[255,170,40,255]:[255,30,30,255]):s?[50,60,60,255]:[215,225,205,255],k*4);}
 x.putImageData(im,0,0);await fetch('/hitboxes.png',{method:'POST',body:cv.toDataURL()});
}catch(e){out.errors.push(e.stack)}
await fetch('/hitboxes.json',{method:'POST',body:JSON.stringify(out)});
