// Every hero: meshes, triangles, size; pictures from all sides, in every movement (two sides, several moments), from the play camera, on the
// class cards, using Q, the shield and arrow; copies must move on their own; everyone must still be there in a second and third game.
// ?heroes=rogue,guard  ?sheets=views,back,front,play,cards,extras,q  ?pics=0
import * as THREE from './vendor/three.module.js';
import{makeGun}from'./src/models.js';import{HEROES}from'./src/classes.js';import{makeHero,createHeroAnimator,heldShield,portraits,props}from'./src/characters.js';
const Q=new URLSearchParams(location.search),ids=(Q.get('heroes')||HEROES.map(h=>h.id).join()).split(','),want=(Q.get('pics')==='0'?'none':Q.get('sheets')||'views,back,front,play,cards,extras,q').split(','),out={errors:[],heroes:{}};
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,cam=g.camera,V=THREE.Vector3;R.setAnimationLoop(null);
 const start=id=>{if(id)g.ui.hero=id;g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();for(let i=0;i<30;i++)g.render(.016);};
 const round=v=>v.toArray().map(x=>+x.toFixed(3));
 // a hero in one movement, `at` seconds in
 const S0={speed:0,forward:0,side:0,sprint:false,reload:0,pitch:0,air:0,vy:0},walk={speed:6,forward:1},run={speed:9.3,forward:1,sprint:true};
 const MOVES={idle:[S0,.4],walk1:[walk,.5],walk2:[walk,.68],back:[{speed:6,forward:-1,side:.7},.6],run1:[run,.5],run2:[run,.62],run3:[run,.74],jump:[{air:1,vy:3},.35],fall:[{air:1,vy:-3},.35],load1:[{reload:.3},.4],load2:[{reload:.75},.4],up:[{pitch:.8},.4],down:[{pitch:-.9},.4],charge:[{speed:17,forward:1,charge:true},.55],cheer:[S0,.5],sit:[null,1.2]};
 const pose=(id,move,gun='acorn')=>{const h=makeHero(id,true),a=createHeroAnimator(h),[s,time]=MOVES[move];if(gun)h.hand.add(makeGun(gun));if(move==='charge')h.model.armL.add(heldShield());if(move==='cheer')a.cheer();
  for(let t=0;t<time;t+=.02)s?a.update(.02,{...S0,...s}):a.sleep(.02);h.root.updateMatrixWorld(true);return h;};
 for(const id of ids){const h=pose(id,'idle',null);let n=0,sh=0,tr=0,st=0;const B=new THREE.Box3(),v=new V();
  h.root.traverse(o=>{if(!o.isMesh)return;const G=o.geometry,t=(G.index?G.index.count:G.attributes.position.count)/3;n++;tr+=t;if(o.castShadow){sh++;st+=t;}for(let i=0;i<G.attributes.position.count;i++)B.expandByPoint(o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld));});
  out.heroes[id]={meshes:n,shadowMeshes:sh,tris:tr,shadowTris:st,min:round(B.min),max:round(B.max)};}
 // the lowest point of the feet over a walk and a sprint: below 0 they sink into the floor
 for(const id of ids)for(const[name,s]of[['walk',walk],['run',run],['idle',S0]]){const h=makeHero(id,true),a=createHeroAnimator(h),v=new V();let lo=9,hi=-9;for(let i=0;i<40;i++){a.update(.03,{...S0,...s});if(i<10)continue;h.root.updateMatrixWorld(true);let y=9;h.root.traverse(o=>{if(o.isSkinnedMesh)for(let k=0;k<o.geometry.attributes.position.count;k++)y=Math.min(y,o.getVertexPosition(k,v).applyMatrix4(o.matrixWorld).y);});lo=Math.min(lo,y);hi=Math.max(hi,y);}out.heroes[id][name+'Floor']=[+lo.toFixed(3),+hi.toFixed(3)];}
 // two copies of one hero must not move each other
 {const a=pose(ids[0],'run1'),b=pose(ids[0],'idle'),at=h=>['leg-left','leg-right','arm-left','head'].map(n=>round(h.model.scene.getObjectByName(n).quaternion));const before=at(b).join();const anim=createHeroAnimator(a);for(let i=0;i<20;i++)anim.update(.03,{...S0,...run});b.root.updateMatrixWorld(true);out.copies={stays:before===at(b).join(),differs:before!==at(a).join(),ownBones:a.model.scene.getObjectByName('head')!==b.model.scene.getObjectByName('head')};}
 const sheet=async(name,W,H,cols,list,draw)=>{if(!want.includes(name))return;const c=document.createElement('canvas');c.width=W*cols;c.height=H*Math.ceil(list.length/cols);const x=c.getContext('2d');x.font='14px sans-serif';
  for(let k=0;k<list.length;k++){R.setSize(W*1.5,H*1.5,false);draw(...list[k]);const u=k%cols*W,v=Math.floor(k/cols)*H;x.drawImage(R.domElement,u,v,W,H);x.fillStyle='#000';x.fillText(list[k].join(' '),u+6,v+16);}
  await fetch(`/heroes-${name}.png`,{method:'POST',body:c.toDataURL()});};
 const S=new THREE.Scene(),eye=new THREE.PerspectiveCamera(20,1,.1,50);S.background=new THREE.Color(0xa9c79a);S.add(new THREE.HemisphereLight(0xcfe0ff,0x6a5232,1.75));const sun=new THREE.DirectionalLight(0xffe8c0,2.3);sun.position.set(2.4,3.6,1.4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3});sun.shadow.bias=-.0005;sun.shadow.normalBias=.03;S.add(sun);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(9,9),new THREE.MeshLambertMaterial({color:0x86b86a}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;S.add(floor);
 const show=(h,x,y,z,W,H,far=7.6,ty=.95)=>{S.add(h.root);eye.aspect=W/H;eye.position.set(x,y,z).setLength(far).add(new V(0,ty,0));eye.lookAt(0,ty,0);eye.updateProjectionMatrix();R.shadowMap.needsUpdate=true;R.render(S,eye);S.remove(h.root);};
 const EYES={front:[-.5,.25,3],side:[-3,.3,0],back:[0,.6,-3],play:[-1,1.3,-3],left:[3,.3,.9]};
 await sheet('views',320,360,5,ids.flatMap(id=>Object.keys(EYES).map(e=>[id,e])),(id,e)=>show(pose(id,'idle',e==='play'?'ironbark':'acorn'),...EYES[e],320,360));
 for(const[name,e]of[['back',[-1,1.3,-3]],['front',[1.6,.7,3]]])await sheet(name,220,250,8,ids.flatMap(id=>Object.keys(MOVES).map(m=>[id,m])),(id,m)=>show(pose(id,m,m==='walk2'?'longreach':'acorn'),...e,220,250,8.4));
 // the real game with its own camera, cut out around the hero
 if(want.includes('play')){const W=330,H=330,list=ids.flatMap(id=>['idle','walk','run','jump','load','cheer','sit'].map(m=>[id,m]));let now=null;
  await sheet('play',W,H,7,list,(id,m)=>{if(now!==id)start(now=id);const p=g.player,k={walk:{KeyW:1},run:{KeyW:1,ShiftLeft:1}}[m]||{};p.pitch=-.12;p.yaw=.4;p.camK=undefined;if(m==='cheer')p.cheer();if(m==='jump')p.vy=7,p.grounded=false;const from=p.pos.clone();
   for(let i=0;i<(m==='jump'?9:28);i++){p.pos.set(0,m==='jump'?p.pos.y:0,13);m==='sit'?p.sleep(.03):p.update(.03,k,g.map,false,m==='load'?.75:0);}p.camK=1;
   cam.aspect=16/9;cam.updateProjectionMatrix();cam.updateMatrixWorld();const at=p.hero.root.getWorldPosition(new V()).setY(p.pos.y+1).project(cam),FW=1920,FH=1080;cam.setViewOffset(FW,FH,(at.x+1)*FW/2-210,(1-at.y)*FH/2-210,420,420);g.render(0);g.render(0);cam.clearViewOffset();if(m==='sit')p.hero.model.head.rotation.set(0,0,0);});}
 if(want.includes('cards')){g.player.dispose();const P=portraits(),c=document.createElement('canvas');c.width=260*5;c.height=300;let k=0;const x=c.getContext('2d');x.fillStyle='#f6e6c4';x.fillRect(0,0,1300,300);for(const h in P){const i=new Image();i.src=P[h];await i.decode();x.drawImage(i,260*k++,0);}await fetch('/heroes-cards.png',{method:'POST',body:c.toDataURL()});}
 await sheet('extras',330,330,5,[['shield','front'],['shield','back'],['arrow','side'],['arrow','falling'],['copies','']],(a,b)=>{const o=new THREE.Group(),h={root:o};
  if(a==='copies'){['walk1','cheer','sit','charge'].forEach((m,i)=>{const q=pose(ids[i%ids.length>1?0:i%ids.length],m);q.root.position.x=(i-1.5)*1.3;o.add(q.root);});return show(h,.6,.8,3,330,330,15);}
  const m=props[a].clone();m.scale.setScalar(a==='arrow'?3:2.4);o.add(m);if(b==='falling')m.rotation.x=Math.PI/2;o.position.y=.95;show(h,...({front:[.6,.4,3],back:[.6,.5,-3],side:[-3,.8,.6],falling:[-1,1.3,-3]})[b],330,330,5);});
 // everyone's Q ability in the real game, a moment after using it
 await sheet('q',480,270,5,ids.map(id=>[id,'Q']),id=>{start(id);const p=g.player;p.pos.set(0,0,8);p.pitch=-.2;out.heroes[id].q=g.ability.use();g.ability.aiming&&g.ability.fire();for(let i=0;i<(id==='mage'?6:24);i++)g.step(.016);cam.aspect=16/9;cam.updateProjectionMatrix();g.render(0);g.render(0);});
 // still there in games 1, 2, 3...: the pixels the hero covers
 if(Q.get('games')!=='0'){const seen=()=>{const p=g.player;R.setSize(480,300,false);cam.aspect=1.6;cam.updateProjectionMatrix();p.pos.set(0,0,13);p.camK=undefined;p.update(.01,{},g.map,false);const grab=()=>{g.render(0);g.render(0);const c=document.createElement('canvas');c.width=480;c.height=300;const x=c.getContext('2d');x.drawImage(R.domElement,0,0);return x.getImageData(0,0,480,300).data;};
   const a=grab();p.hero.root.visible=false;const b=grab();p.hero.root.visible=true;let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24)n++;return n;};
  out.pixels={};for(const id of ids){out.pixels[id]=[];for(let i=0;i<3;i++){start(id);out.pixels[id].push(seen());}}}
 out.glError=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}
await fetch('/heroes.json',{method:'POST',body:JSON.stringify(out)});
