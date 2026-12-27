// Every gun: meshes, triangles, size and where shots start; pictures from the side, from behind and above, from the front, in the hand
// and on a counter; fires each one in the real game; shop guns must still be there in a second and third game. ?guns=acorn,popper  ?pics=0
import * as THREE from './vendor/three.module.js';
import{makeGun}from'./src/models.js';import{GUNS}from'./src/weapons.js';import{portraits}from'./src/characters.js';
const Q=new URLSearchParams(location.search),ids=(Q.get('guns')||Object.keys(GUNS).join()).split(','),out={errors:[],guns:{}};
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,cam=g.camera,W=480,H=300,cols=5;R.setAnimationLoop(null);
 g.ui.hero='rogue';   // slim, so the gun shows
 const start=()=>{g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();for(let i=0;i<30;i++)g.render(.016);};start();
 const round=v=>v.toArray().map(x=>+x.toFixed(3));
 for(const id of ids){const gun=makeGun(id);let n=0,sh=0,tr=0,st=0;gun.updateMatrixWorld(true);
  gun.traverse(o=>{if(!o.isMesh)return;const G=o.geometry,t=(G.index?G.index.count:G.attributes.position.count)/3;n++;tr+=t;if(o.castShadow){sh++;st+=t;}});
  const B=new THREE.Box3().setFromObject(gun,true);out.guns[id]={meshes:n,shadowMeshes:sh,tris:tr,shadowTris:st,min:round(B.min),max:round(B.max),key:gun.userData.key?round(gun.userData.key.position):null};}
 // one sheet of small pictures, `draw` sets up picture k
 const sheet=async(name,list,draw)=>{const c=document.createElement('canvas');c.width=W*cols;c.height=H*Math.ceil(list.length/cols);const x=c.getContext('2d');x.font='18px sans-serif';
  for(let k=0;k<list.length;k++){draw(list[k]);const u=k%cols*W,v=Math.floor(k/cols)*H;x.drawImage(R.domElement,u,v,W,H);x.fillStyle='#000';x.fillText(list[k],u+8,v+20);}
  await fetch('/guns-'+name+'.png',{method:'POST',body:c.toDataURL()});};
 const pics=Q.get('pics')!=='0';
 if(pics){R.setSize(W*2,H*2,false);
  const S=new THREE.Scene(),eye=new THREE.PerspectiveCamera(20,W/H,.1,50);S.background=new THREE.Color(0xc3d6cf);S.add(new THREE.HemisphereLight(0xcfe0ff,0x6a5232,1.75));const sun=new THREE.DirectionalLight(0xffe8c0,2.3);sun.position.set(2.4,3.6,1.4);S.add(sun);
  for(const[name,x,y,z]of[['side',-4,.5,0],['back',-1.6,2,-3.4],['front',-2.4,1.2,3]])await sheet(name,ids,id=>{const gun=makeGun(id),b=out.guns[id],mid=new THREE.Vector3((b.min[0]+b.max[0])/2,(b.min[1]+b.max[1])/2,(b.min[2]+b.max[2])/2);S.add(gun);eye.position.set(x,y,z).setLength(4).add(mid);eye.lookAt(mid);R.render(S,eye);S.remove(gun);});
  // in the hand, from the play camera, zoomed in on the hero
  cam.aspect=W/H;const p=g.player;p.pos.set(0,0,13);p.yaw=.4;p.camK=undefined;   // sprinting, when the gun shows most
  const go={KeyW:1,KeyD:1,ShiftLeft:1};
  await sheet('hand',ids,id=>{p.equip(id);p.stamina=4;for(let i=0;i<30;i++)p.update(.03,go,g.map,false);p.pos.set(0,0,13);p.update(.001,go,g.map,false);const at=p.hero.hand.getWorldPosition(new THREE.Vector3()).project(cam);cam.setViewOffset(W*2,H*2,(at.x+1)*W-W*.25,(1-at.y)*H-H*.25,W*.5,H*.5);g.render(0);g.render(0);cam.clearViewOffset();});
  // as you see a teammate's gun: from the front and from the side
  await sheet('mate',ids,id=>{p.equip(id);for(let i=0;i<40;i++)p.update(.03,{},g.map,false);const at=p.hero.hand.getWorldPosition(new THREE.Vector3()),f=p.lookDir();cam.fov=30;cam.position.copy(at).addScaledVector(f,2.6).add(new THREE.Vector3(-f.z*-2.6,.9,f.x*-2.6));cam.lookAt(at.x+f.x*.3,at.y+.1,at.z+f.z*.3);cam.updateProjectionMatrix();g.render(0);g.render(0);});
  p.hero.root.visible=false;
  const shop=g.map.stations.find(s=>s.type==='gun').mesh,old=shop.children.find(o=>o.isGroup&&Math.abs(o.scale.x-1.8)<.01);
  await sheet('counter',ids,id=>{shop.remove(old);const gun=makeGun(id);gun.scale.copy(old.scale);gun.rotation.copy(old.rotation);gun.position.copy(old.position);shop.add(gun);p.pos.set(0,0,-10);cam.fov=40;cam.position.copy(shop.position).add(new THREE.Vector3(.8,2.3,5));cam.lookAt(shop.position.x,1.35,shop.position.z);cam.updateProjectionMatrix();g.render(0);g.render(0);shop.remove(gun);shop.add(old);});}
 if(pics){const P=portraits(),c=document.createElement('canvas');c.width=260*5;c.height=300;let k=0;for(const h in P){const i=new Image();i.src=P[h];await i.decode();c.getContext('2d').drawImage(i,260*k++,0);}await fetch('/guns-cards.png',{method:'POST',body:c.toDataURL()});}   // the class cards
 // fire each one: shots leave the hand, ammo goes down, the popper's key winds
 start();g.player.hp=g.player.maxHp=1e9;const p=g.player;p.pos.set(0,0,13);p.yaw=.4;const shots=[];const fx=g.fx;
 for(const k of['tracer','flash','spray']){const real=fx[k];fx[k]=(at,...a)=>{shots.push([k,at.clone()]);return real.call(fx,at,...a);};}
 const run=(n,down,snap)=>{for(let i=0;i<n;i++){g.mouse.fire=down;if(down&&i===0)g.mouse.clicked=true;g.step(.016);if(snap&&shots.length){g.render(0);g.render(0);snap();snap=null;}}g.mouse.fire=false;};
 const fires=async id=>{g.guns=[{id,...GUNS[id],clip:GUNS[id].mag,ammo:GUNS[id].reserve}];g.slot=0;g.reloading=g.cooldown=0;p.pitch=0;p.equip(id);run(20,false);shots.length=0;const key=p.gunMesh.userData.key,r=out.guns[id];
  const a=key?.rotation.z;run(key?20:2,true);if(key)r.keyTurned=+(key.rotation.z-a).toFixed(2);const hand=p.hero.hand.getWorldPosition(new THREE.Vector3()).addScaledVector(p.lookDir(),.6);
  run(1,false);const h=shots.find(s=>s[0]==='flash'||s[0]==='spray');r.fired=GUNS[id].mag-g.guns[0].clip;r.shot=h?round(h[1].clone().sub(p.pos)):null;r.offHand=h?+h[1].distanceTo(hand).toFixed(3):null;};
 for(const id of ids)await fires(id);
 if(pics){R.setSize(W*2,H*2,false);const list=ids.filter(i=>i!=='popper').concat(ids.includes('popper')?['popper','popper 0.3 s','popper 0.6 s']:[]);
  await sheet('fire',list,name=>{const id=name.split(' ')[0],late=+name.split(' ')[1]||0;g.guns=[{id,...GUNS[id],clip:GUNS[id].mag,ammo:GUNS[id].reserve}];g.reloading=g.cooldown=g.wind=0;g.windLock=false;p.pitch=0;p.equip(id);run(70,false);shots.length=0;
   if(id==='popper')run(1+late*60,true);else{g.mouse.fire=g.mouse.clicked=true;g.step(.016);g.mouse.fire=false;}
   // from the right-hand side; the popper from behind, where its key is
   const at=p.hero.hand.getWorldPosition(new THREE.Vector3()),f=new THREE.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw)),back=id==='popper';cam.aspect=W/H;cam.fov=30;cam.position.copy(at).addScaledVector(f,back?-1.4:1).add(new THREE.Vector3(-f.z,0,f.x).multiplyScalar(back?1.7:2.8));cam.position.y+=.7;cam.lookAt(at.x+f.x*(back?0:.9),at.y+.05,at.z+f.z*(back?0:.9));cam.updateProjectionMatrix();g.render(0);g.render(0);g.wind=0;run(5,false);});}
 // the shared shapes must survive new games: look at one in games 1, 2, 3..., held and on the counter, by the pixels it covers
 const seen=(gun,x,y,z,tx,ty,tz)=>{R.setSize(W,H,false);cam.aspect=W/H;cam.fov=40;cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.updateProjectionMatrix();
  const grab=()=>{g.render(0);g.render(0);const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.drawImage(R.domElement,0,0);return x.getImageData(0,0,W,H).data;};
  const a=grab();gun.visible=false;const b=grab();gun.visible=true;let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24)n++;return n;};
 const games=(map,n)=>{g.mapId=map;const shop=[],held=[];for(let i=0;i<n;i++){start();const s=g.map.stations.find(s=>s.type==='gun'),at=s.mesh.position,p=g.player;p.equip(s.gun);p.update(.03,{},g.map,false);const h=p.hero.hand.getWorldPosition(new THREE.Vector3()),f=p.lookDir();
  held.push(seen(p.gunMesh,h.x-f.z*1.5+f.x*.5,h.y+.5,h.z+f.x*1.5+f.z*.5,h.x+f.x*.3,h.y,h.z+f.z*.3));
  p.hero.root.visible=false;shop.push(seen(s.mesh.children.find(o=>o.isGroup&&Math.abs(o.scale.x-1.8)<.01),at.x+.8,at.y+2.3,at.z+5,at.x,at.y+1.35,at.z));}return{shop,held};};
 out.pixels={town:games('town',4),mansion:games('mansion',3)};
 g.mapId='town';start();out.glError=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}
await fetch('/guns.json',{method:'POST',body:JSON.stringify(out)});
