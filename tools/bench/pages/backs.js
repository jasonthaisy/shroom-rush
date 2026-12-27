// Finds places where the player can see the missing back of something: every view is drawn as the game does and again with the backs of
// all faces shown; pixels that differ are holes. ?map=mansion  ?step=4  ?part=0&of=2 (a share of the spots)  ?area=shaft
// places = [in how many views, x, z, heading 0-7 of the nearest one, differing pixels of 480 x 270, where the back is, how far away]; backs.png shows the first 24, missing backs in red.
// Not every hit is a fault: edges of cloth and cracks a pixel wide are listed too. Look at the picture.
import * as THREE from './vendor/three.module.js';
const Q=new URLSearchParams(location.search),mapId=Q.get('map')||'town',step=+(Q.get('step')||4),part=+(Q.get('part')||0),of=+(Q.get('of')||1),out={errors:[]};
console.error=(...a)=>out.errors.push(a.map(String).join(' ').slice(0,300));Date.now=()=>1.7e12;
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,gl=R.getContext(),cam=g.camera,W=480,H=270;R.setAnimationLoop(null);g.mapId=mapId;g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();
 for(let i=0;i<60;i++)g.render(.016);const P=g.player,start={...P.pos};P.hero.root.visible=false;R.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();
 g.scene.traverse(o=>{if(o.isLight)o.castShadow=false;});   // shadows are drawn every other frame, and would differ
 // spots the player can walk to: over the path map, with every gate open
 for(const q of[...g.map.gates])if(!q.sealed)g.map.openGate?.(q);
 g.map.updateFlow(start.x,start.z);const flow=g.map.flow,N=Math.round(Math.sqrt(flow.length)),spots=[];
 for(let x=-139;x<140;x+=step)for(let z=-159;z<140;z+=step){if(g.map.solidAt(x,z))continue;if(Q.get('area')&&g.map.areaAt?.(x,z)!==Q.get('area'))continue;spots.push([x,z]);}
 const views=spots.filter((_,i)=>i%of===part).flatMap(s=>[0,1,2,3,4,5,6,7].map(k=>[...s,k]));out.views=views.length;out.gates=g.map.gates.length;
 const mats=()=>{const s=new Set();g.scene.traverse(o=>{if(o.isMesh)for(const m of[].concat(o.material))if(m.side===THREE.FrontSide&&!m.transparent)s.add(m);});return[...s];};
 const aim=([x,z,k])=>{P.pos.set(x,g.map.heightAt(x,z),z);P.yaw=k*Math.PI/4;P.pitch=k%2?.12:-.12;P.camK=undefined;P.update(.001,{},g.map,false);g.render(0);R.shadowMap.needsUpdate=false;};
 const read=()=>{R.render(g.scene,cam);const b=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,b);return b;};
 const all=mats(),flip=on=>{for(const m of all){m.shadowSide=THREE.BackSide;m.side=on?THREE.DoubleSide:THREE.FrontSide;m.needsUpdate=true;}};
 const compare=(a,b)=>{let n=0;const hits=[];for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24){n++;hits.push(i/4);}return[n,[.1,.3,.5,.7,.9].map(q=>hits[hits.length*q|0])];};
 const found=[];for(let c=0;c<views.length;c+=250){const some=views.slice(c,c+250);flip(false);const eyes=[],a=some.map((v,i)=>{aim(v);eyes[i]=[cam.position.clone(),cam.quaternion.clone(),cam.fov];return read();});flip(true);some.forEach((v,i)=>{aim(v);cam.position.copy(eyes[i][0]);cam.quaternion.copy(eyes[i][1]);const[n,at]=compare(a[i],read());if(n>25)found.push([v,n,at,eyes[i]]);});}
 found.sort((a,b)=>b[1]-a[1]);out.found=found.length;
 const ray=new THREE.Raycaster();out.worst=[];const places=new Map();flip(true);
 // what is it? Rays through five of the differing pixels; nearer than 2.5 means the camera is inside something, which is meant to be open
 const every=Math.max(1,found.length/450);
 for(let f=0;f<found.length;f+=every){const[v,n,at,eye]=found[f|0];aim(v);cam.position.copy(eye[0]);cam.quaternion.copy(eye[1]);cam.updateMatrixWorld();const seen=new Set();
  const shown=[];g.scene.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh&&all.includes(o.material))shown.push(o);});
  for(const i of at){ray.setFromCamera(new THREE.Vector2((i%W+.5)/W*2-1,1-(H-1-Math.floor(i/W)+.5)/H*2),cam);const h=ray.intersectObjects(shown,false)[0];if(!h||h.distance<2.5)continue;
   const G=h.object.geometry,m=h.object.matrixWorld,A=new THREE.Vector3().fromBufferAttribute(G.attributes.position,h.face.a).applyMatrix4(m),B=new THREE.Vector3().fromBufferAttribute(G.attributes.position,h.face.b).applyMatrix4(m),C=new THREE.Vector3().fromBufferAttribute(G.attributes.position,h.face.c).applyMatrix4(m);
   if(B.sub(A).cross(C.sub(A)).dot(ray.ray.direction)<=0)continue;   // its front
   const where=h.point.toArray().map(x=>+x.toFixed(1)),key=where.map(x=>Math.round(x/2)).join();if(seen.has(key))continue;seen.add(key);if(!places.has(key))places.set(key,[]);places.get(key).push([...v,n,where,+h.distance.toFixed(1),eye[0]]);}}
 out.places=[...places.values()].sort((a,b)=>b.length-a.length).slice(0,60).map(r=>[r.length,...r.sort((a,b)=>a[5]-b[5])[0]]);
 // one sheet: each place from where it was seen, zoomed in, missing backs in red
 const w=400,h=260,n=Math.min(out.places.length,24),c=document.createElement('canvas');c.width=w*6;c.height=h*Math.ceil(n/6);const X=c.getContext('2d');X.font='13px sans-serif';R.setSize(w,h,false);
 const shots=[];for(const on of[false,true]){flip(on);out.places.slice(0,n).forEach((r,i)=>{aim(r.slice(1,4));if(i>=0&&!shots[i])shots[i]=[];cam.position.copy(r[7]);cam.lookAt(...r[5]);cam.fov=Math.min(60,Math.atan(3/r[6])*115);cam.aspect=w/h;cam.updateProjectionMatrix();R.render(g.scene,cam);const b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);shots[i].push(b);});}
 shots.forEach(([a,b],i)=>{const im=X.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=((h-1-y)*w+x)*4,d=(y*w+x)*4,bad=Math.abs(a[s]-b[s])+Math.abs(a[s+1]-b[s+1])+Math.abs(a[s+2]-b[s+2])>24;im.data[d]=bad?255:a[s];im.data[d+1]=bad?0:a[s+1];im.data[d+2]=bad?0:a[s+2];im.data[d+3]=255;}X.putImageData(im,i%6*w,Math.floor(i/6)*h);X.fillStyle='#fff';X.fillText(i+' '+out.places[i][5].join(' ')+' x'+out.places[i][0],i%6*w+6,Math.floor(i/6)*h+16);});
 await fetch('/backs.png',{method:'POST',body:c.toDataURL()});out.places=out.places.map(r=>r.slice(0,7));
}catch(e){out.err=e.stack}
await fetch('/backs.json',{method:'POST',body:JSON.stringify(out)});
