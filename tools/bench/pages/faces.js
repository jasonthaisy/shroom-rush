// Pictures of monsters: walk, blink, bump, >w<, side, back; then a close-up; and their size and cost. ?types=puffcap,g-puffcap or all
// ?file=build/assets/monsters/x.glb  shows a file that is not in the game yet, plain and grumpy, in the place of the first type (a Puffcap)
import * as THREE from './vendor/three.module.js';
import{makeMonster}from'./src/models.js';import{animateMonster,farewell}from'./src/animate.js';
import{TYPES}from'./src/monsters.js';import{GLTFLoader}from'./vendor/loaders/GLTFLoader.js';
const Q=new URLSearchParams(location.search),file=Q.get('file'),types=Q.get('types')==='all'?Object.keys(TYPES):(Q.get('types')||(file?'puffcap,g-puffcap':'puffcap,g-puffcap,king')).split(','),out={errors:[]};
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(String).join(' ').slice(0,300));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const host=types[0].replace('g-',''),load=GLTFLoader.prototype.loadAsync,call=t=>file?t.replace(host,file.split('/').pop().replace('.glb','')):t;
 if(file){GLTFLoader.prototype.loadAsync=function(url){return load.call(this,url.endsWith('/'+host+'.glb')?file:url);};await(await import('./src/sculpted.js')).loadSculpted();GLTFLoader.prototype.loadAsync=load;}
 const g=window.game,R=g.renderer,cam=g.camera;R.setAnimationLoop(null);g.setState('playing');g.player.hero.root.visible=false;g.player.pos.set(0,0,7);for(let i=0;i<60;i++)g.render(.016);
 R.setSize(1600,900,false);cam.aspect=16/9;cam.fov=40;cam.updateProjectionMatrix();
 const shot=async n=>{g.render(0);g.render(0);await fetch('/face-'+n+'.png',{method:'POST',body:R.domElement.toDataURL()});};
 for(const t of types){const probe=makeMonster(t);probe.root.updateMatrixWorld(true);const B=new THREE.Box3();probe.root.traverseVisible(o=>{if(o.isMesh)B.expandByObject(o);});
  const s=B.getSize(new THREE.Vector3()),w=Math.max(s.x,s.z)*1.25,h=s.y;let c=0,tr=0,sh=0;probe.root.traverseVisible(o=>{if(!o.isMesh)return;c++;sh+=o.castShadow?1:0;const G=o.geometry;tr+=Math.min(G.drawRange.count,G.index?G.index.count:G.attributes.position.count)/3;});
  out[call(t)]={meshes:c,shadowMeshes:sh,tris:Math.round(tr),min:B.min.toArray().map(v=>+v.toFixed(2)),max:B.max.toArray().map(v=>+v.toFixed(2)),scale:probe.scale};
  const L=[];for(let i=0;i<6;i++){const model=i?makeMonster(t):probe;g.scene.add(model.root);const m={model,kind:t.replace('g-',''),type:t,pos:model.root.position,born:1,age:0,cool:0,squash:0,blink:9,state:'walk',color:0xa98ad8};m.pos.set((i-2.5)*w,0,7);L.push(m);}
  const F={play(o,t,u){this.u=u;},poof(){}},front=new THREE.Vector3(0,0,20),pose=(m,age,look,o={})=>{Object.assign(m,{age,...o});animateMonster(m,0,look);};
  pose(L[0],.1,front);pose(L[1],.24,front,{blink:-.05});pose(L[2],.02,front,{squash:.9});pose(L[3],0,front);farewell(F,L[3],L[3].pos);F.u?.({life:.5,max:.9});pose(L[4],.24,new THREE.Vector3(200,0,7));pose(L[5],.1,new THREE.Vector3(0,0,-200));
  const d=Math.max(w*6/1.29,h*1.8/.73);cam.position.set(0,h*.9,7+d);cam.lookAt(0,h*.45,7);await shot(call(t)+'-row');
  const e=Math.max(w,h)*2;cam.position.set(L[0].pos.x+e*.25,h*.7,7+e);cam.lookAt(L[0].pos.x,h*.45,7);await shot(call(t)+'-close');L.forEach(m=>g.scene.remove(m.model.root));}
}catch(e){out.errors.push(e.stack);}
await fetch('/faces.json',{method:'POST',body:JSON.stringify(out)});
