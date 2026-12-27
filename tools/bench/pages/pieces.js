// Sculpted pieces in the game's light, beside a Puffcap and a hero for scale: near, from behind and far; and their size and cost.
// ?pieces=house,house_trim;hen,hen_trim   what belongs together with a comma, the next thing after a semicolon   ?color=0x4f9fd8 for the parts painted with tint = 1
// ?kinds=puffcap,g-piglet   other monsters than the one Puffcap, to compare neighbours
// ?file=build/assets/props/x.glb   takes them from a file that is not in the game yet (without ?pieces: all of it, each piece with its _trim)
import * as THREE from './vendor/three.module.js';
import{GLTFLoader}from'./vendor/loaders/GLTFLoader.js';import{prop,propPaint}from'./src/props.js';import{finish}from'./src/sculpted.js';import{makeMonster}from'./src/models.js';
const Q=new URLSearchParams(location.search),out={errors:[],pieces:{}},file=Q.get('file'),color=Q.get('color')?Number(Q.get('color')):undefined;
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,cam=g.camera,own={};R.setAnimationLoop(null);
 if(file)(await new GLTFLoader().loadAsync(file)).scene.traverse(o=>{if(o.isMesh)own[o.name.split('__').pop()]=o.geometry;});
 const base=n=>n.replace(/_(trim|spots)$/,''),names=Object.keys(own);
 const groups=Q.get('pieces')?Q.get('pieces').split(';').map(s=>s.split(',')):[...new Set(names.map(base))].map(b=>names.filter(n=>base(n)===b));
 const add=(to,n)=>{if(!own[n])return prop(to,n,0,0,0,color);const m=new THREE.Mesh(finish(own[n],color===undefined?null:new THREE.Color(color)),propPaint);m.castShadow=!/trim|spots/.test(n);m.receiveShadow=true;to.add(m);return m;};
 g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();const p=g.player;p.pos.set(0,0,9);for(let i=0;i<60;i++)g.render(.016);p.hero.root.visible=false;
 const row=new THREE.Group(),r3=v=>v.toArray().map(x=>+x.toFixed(2));let x=0,top=1;row.position.z=9;g.scene.add(row);
 const place=(o,w,dx=0)=>{o.position.x=x+w/2-dx;x+=w+.6;row.add(o);};
 for(const k of(Q.get('kinds')||'puffcap').split(','))place(makeMonster(k).root,1.4);
 for(const list of groups){const o=new THREE.Group(),B=new THREE.Box3();
  for(const n of list){const m=add(o,n),G=m.geometry;G.computeBoundingBox();B.union(G.boundingBox);out.pieces[n]={tris:(G.index?G.index.count:G.attributes.position.count)/3,shadow:m.castShadow,min:r3(G.boundingBox.min),max:r3(G.boundingBox.max)};}
  place(o,B.max.x-B.min.x,(B.max.x+B.min.x)/2);top=Math.max(top,B.max.y);}
 const{makeHero,createHeroAnimator}=await import('./src/characters.js'),hero=makeHero('ranger',true),anim=createHeroAnimator(hero);for(let i=0;i<20;i++)anim.update(.05,{speed:0,forward:0,side:0,pitch:0,air:0,vy:0,reload:0});place(hero.root,1.4);
 x-=.6;for(const o of row.children)o.position.x-=x/2;
 R.setSize(1600,900,false);cam.aspect=16/9;cam.fov=40;cam.updateProjectionMatrix();
 const d=Math.max(x/1.15,top*1.7)+1,look=async(n,k,h)=>{cam.position.set(d*k*.12,top*.6+h,9+d*k);cam.lookAt(0,top*.45,9);g.render(0);cam.position.set(d*k*.12,top*.6+h,9+d*k);cam.lookAt(0,top*.45,9);g.render(0);await fetch('/pieces-'+n+'.png',{method:'POST',body:R.domElement.toDataURL()});};
 await look('near',1,.4);cam.fov=78;cam.updateProjectionMatrix();await look('far',Math.max(1,Math.min(2,8/d)),1);cam.fov=40;cam.updateProjectionMatrix();row.rotation.y=Math.PI;await look('back',1,.4);out.glError=R.getContext().getError();
}catch(e){out.errors.push(e.stack);}
await fetch('/pieces.json',{method:'POST',body:JSON.stringify(out,null,1)});
