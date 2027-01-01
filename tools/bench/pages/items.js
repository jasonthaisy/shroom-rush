// Every drop, item, ability, prank and flying bit: cost in the real game, and pictures at the start, middle and end of its life.
// ?do=cost,use,drops,items,abilities,pranks,fx,floors (default: all but floors)  ?floors=carpet,hollow  pictures on other floors
import * as THREE from './vendor/three.module.js';
import{GUNS,launchVolley}from'./src/weapons.js';import{PRANKS}from'./src/pranks.js';import{ITEMS}from'./src/items.js';
const SH=!!ITEMS.shield,THIRD=SH?'shield':'picnic';   // versions before the Shield have the Picnic Blanket in its place
const Q=new URLSearchParams(location.search),todo=(Q.get('do')||'cost,use,drops,items,abilities,pranks,fx').split(','),out={errors:[],cost:{},use:{}};
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
addEventListener('error',e=>out.errors.push('page '+e.message));
const DROPS=['double','instant','ammo','sticky','squeak',THIRD,'feather'],ITEM=DROPS.slice(3),HEROES=['guard','ranger','mage','rogue','tinker'],V=(x,y,z)=>new THREE.Vector3(x,y,z);
const FLOORS={dirt:['town',0,10,0],grass:['town',7,25,0],snow:['town',-48,30,2.5],cobble:['town',13,16,-1.5708],hollow:['town',-10,-100,3.6],carpet:['mansion',0,30,0],courtyard:null,library:null,basement:null,bigtop:null,bunker:null};
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,I=R.info,cam=g.camera,rnd=Math.random;R.setAnimationLoop(null);
 const seed=n=>{let s=n;Math.random=()=>((s=Math.imul(s^s>>>15,2246822519)+1|0)>>>0)/4294967296;};
 let spot=[0,0,10,0];
 const start=(map='town',hero='rogue')=>{g.mapId=map;g.ui.hero=hero;g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();for(let i=0;i<40;i++)g.render(.016);};
 const stand=(x,z,yaw)=>{const p=g.player;p.pos.set(x,g.map.heightAt(x,z),z);p.vy=0;p.yaw=yaw;p.pitch=-.12;p.camK=p.eyeY=undefined;p.update(.001,{},g.map,false);for(let i=0;i<20;i++)g.render(.05);spot=[x,p.pos.y,z,yaw];};
 // u to the right, d ahead of where the player stands
 const at=(u,y,d)=>V(spot[0]+Math.sin(spot[3])*d-Math.cos(spot[3])*u,spot[1]+y,spot[2]+Math.cos(spot[3])*d+Math.sin(spot[3])*u);
 const look=(u,y,d,tu,ty,td,fov=45)=>{cam.fov=fov;cam.position.copy(at(u,y,d));cam.lookAt(at(tu,ty,td));cam.updateProjectionMatrix();};
 const tick=(t,run)=>{for(let n=Math.round(t/.016);n>0;n--){run?.(.016);g.fx.update(.016);}};
 let before=[];
 const clear=()=>{before=[];g.fx.clear();g.items.clear();g.ability.clear();g.ability.wait=0;g.ability.active=false;for(const d of g.drops)g.scene.remove(d.mesh);g.drops=[];before=[...g.scene.children];};
 const near=(x,y,z,fov)=>{const m=g.scene.children.find(o=>!before.includes(o)&&o.isGroup);cam.fov=fov;cam.position.copy(m.position).add(V(x,y,z));cam.lookAt(m.position);cam.updateProjectionMatrix();};
 const count=()=>{I.autoReset=false;const one=()=>{I.reset();g.render(0);return[I.render.calls,I.render.triangles];},a=one(),b=one(),[n,s]=a[0]<=b[0]&&a[1]<=b[1]?[a,b]:[b,a];I.autoReset=true;return[n[0],n[1],s[0]-n[0],s[1]-n[1]];};
 const cost=(name,setup)=>{seed(7);clear();const a=count();setup();const b=count();out.cost[name]=b.map((v,i)=>v-a[i]);clear();};
 const W=480,H=270,sheet=async(name,cols,list)=>{const c=document.createElement('canvas');c.width=W*cols;c.height=H*Math.ceil(list.length/cols);const x=c.getContext('2d');x.font='bold 17px sans-serif';R.setSize(W*2,H*2,false);cam.aspect=W/H;
  for(let k=0;k<list.length;k++){seed(7+k);list[k][1]();g.render(0);g.render(0);const u=k%cols*W,v=Math.floor(k/cols)*H;x.drawImage(R.domElement,u,v,W,H);x.lineWidth=3;x.strokeStyle='#fff';x.strokeText(list[k][0],u+8,v+20);x.fillStyle='#000';x.fillText(list[k][0],u+8,v+20);}
  clear();await fetch('/items-'+name+'.png',{method:'POST',body:c.toDataURL()});};
 const drops=(d,gap,list=DROPS)=>list.forEach((t,i)=>{g.drop(at((i-(list.length-1)/2)*gap,0,d),ITEM.includes(t)?t:undefined);const e=g.drops.at(-1);if(e.type!==t){g.scene.remove(e.mesh);g.drops.pop();let n=0;while(n++<200){g.drop(at((i-(list.length-1)/2)*gap,0,d));const q=g.drops.at(-1);if(q.type===t)break;g.scene.remove(q.mesh);g.drops.pop();}}g.drops.at(-1).mesh.rotation.y=.5+i*.35+(spot[3]);});
 const bomb=t=>{clear();g.items.give('sticky');g.player.pitch=-.3;g.items.use();tick(t,dt=>g.items.update(dt));};
 const toy=t=>{clear();g.items.give('squeak');g.player.pitch=-.35;g.items.use();tick(t,dt=>g.items.update(dt));};
 const cloth=t=>{clear();g.items.give(THIRD);g.items.use();tick(t,dt=>g.items.update(dt));};
 const ability=(t,run=true)=>{clear();g.player.pitch=-.35;g.player.update(.001,{},g.map,false);g.ability.use();g.ability.aiming&&g.ability.fire();tick(t,dt=>{g.ability.update(dt);g.player.update(dt,{},g.map,false);});};
 const prank=(name,t)=>{const r=g.player.hero.root;g.looks.show(r,null,0);clear();tick(t,dt=>g.looks.show(r,name,dt));};

 if(todo.includes('cost')){start('town','rogue');stand(0,10,0);g.player.hero.root.visible=false;look(0,3,0,0,.8,8,60);
  for(const t of DROPS)cost('drop '+t,()=>drops(6,1,[t]));
  cost('20 drops',()=>{for(let i=0;i<20;i++)g.drop(at((i%5-2)*1.4,0,5+(i/5|0)*1.5),i%3===2?ITEM[(i/3|0)%4]:undefined);});
  const mid=at(0,1,7);
  cost('poof 0.1 s',()=>{g.fx.poof(mid,0xb796e8);tick(.1);});cost('poof 0.6 s',()=>{g.fx.poof(mid,0xb796e8);tick(.6);});cost('big poof 0.1 s',()=>{g.fx.poof(mid,0xb796e8,true);tick(.1);});
  cost('30 poofs',()=>{for(let i=0;i<30;i++)g.fx.poof(at((i%6-2.5)*1.2,1,5+(i/6|0)),0xb796e8);tick(.1);});
  cost('all bits',()=>{for(let i=0;i<30;i++)g.fx.burst(mid,[0xff9ac0,0xffe070],50,5,.2);tick(.05);});cost('all bits, earth',()=>{for(let i=0;i<30;i++)g.fx.burst(mid,[0x8a5a30,0x6a4426],50,5,.2);tick(.05);});
  cost('burst of 20',()=>{g.fx.burst(mid,[0xff9ac0],20);tick(.05);});cost('burst of 20, earth',()=>{g.fx.burst(mid,[0x8a5a30],20);tick(.05);});
  cost('flash',()=>g.fx.flash(mid,0xffd070));cost('tracer',()=>g.fx.tracer(at(0,1,3),at(2,1,9),0xffd070));cost('spark tracer',()=>g.fx.tracer(at(0,1,3),at(2,1,9),0x80d0ff));
  cost('spray 0.5 s',()=>{for(let i=0;i<8;i++){g.fx.spray(at(-3,1,6),at(5,1,6));tick(.064);}});
  const aims=[-1,0,1,-.5,.5].map(u=>({dir:at(u,1,8).sub(at(0,1,2)).normalize(),target:null}));cost('5 rockets 0.1 s',()=>{launchVolley(g,GUNS.pinwheel,at(0,1,2),aims,false);tick(.1);});
  look(0,5,-5,0,.8,4,70);
  cost('sticky bomb',()=>bomb(.2));cost('sticky boom 0.1 s',()=>{g.items.remote({kind:'boom',x:mid.x,y:mid.y,z:mid.z});tick(.1);});cost('toy',()=>g.items.remote({kind:'toy',x:mid.x,y:0,z:mid.z,life:7}));cost(SH?'shield on':'blanket',()=>g.items.remote({kind:SH?'shield':'blanket',x:mid.x,y:0,z:mid.z,life:12}));
  const holder=g.player.hero.root;holder.visible=true;for(const n of['honey','chill','bubble','zap','slip','launch']){g.looks.show(holder,null,0);cost('prank '+n,()=>g.looks.show(holder,n,.05));}g.looks.show(holder,null,0);
  for(const h of HEROES){start('town',h);stand(0,10,0);look(0,8,-9,0,.8,7,75);cost('ability '+h,()=>{g.ability.use();g.ability.aiming&&g.ability.fire();tick(.2,dt=>g.ability.update(dt));});}
 }
 // the real thing: every item, ability and gun through game.step, with monsters about; then memory after many effects
 if(todo.includes('use')){start('town','rogue');const m=()=>[I.memory.geometries,I.memory.textures,R.info.programs.length];
  const play=(t,down)=>{for(let n=Math.round(t/.016);n>0;n--){g.mouse.fire=!!down;if(down)g.mouse.clicked=true;g.step(.016);if(n%4===0)g.render(.016);}g.mouse.fire=false;};
  const foes=()=>{g.monsters.clear();for(let i=0;i<6;i++){const q=at((i-2.5)*1.2,0,7);g.monsters.spawn(i%2?'puffcap':'slime',q.x,q.z,1,1);}};
  const round=async n=>{for(const h of HEROES){start('town',h);g.player.maxHp=g.player.hp=1e9;stand(0,10,0);seed(5);foes();const hp=()=>Math.round(g.monsters.list.reduce((s,x)=>s+x.hp,0))+' in '+g.monsters.list.length;
    g.waves.active=true;const b=hp();g.ability.wait=0;const ok=g.ability.use();g.ability.aiming&&g.ability.fire();play(h==='tinker'?10.5:4.6);if(!n)out.use['ability '+h]=[ok,b,hp(),g.ability.active];}
   for(const k of['sticky','squeak',THIRD]){stand(0,10,0);foes();g.player.pitch=-.2;g.items.give(k);g.items.use();play(1);const during=g.items.held;play(k==='picnic'?12:7.5);if(!n)out.use['item '+k]=[during,g.monsters.list.length];}
   for(const id in GUNS){stand(0,10,0);foes();g.guns=[{id,...GUNS[id],clip:GUNS[id].mag,ammo:GUNS[id].reserve}];g.slot=0;g.reloading=g.cooldown=0;g.player.equip(id);play(.2);play(1.3,true);play(.4);if(!n)out.use['gun '+id]=[GUNS[id].mag-g.guns[0].clip,g.monsters.list.length];}
   for(const n2 in PRANKS){for(let i=0;i<30;i++)g.looks.show(g.player.hero.root,n2,.016);g.looks.show(g.player.hero.root,null,0);}
   for(let i=0;i<40;i++){g.drop(at(0,0,20),i%2?ITEM[i%4]:undefined);}play(26);};
  out.use.memory=[];for(let i=0;i<4;i++){await round(i);start('town','rogue');out.use.memory.push(m());}}
 const pics=todo.filter(t=>!['cost','use','floors'].includes(t));
 const cells={drops:[],items:[],abilities:[],pranks:[],fx:[]};
 if(pics.length){start('town','rogue');stand(0,10,0);}
 const hide=v=>{g.player.hero.root.visible=v;};
 if(todo.includes('drops')){hide(false);await sheet('drops',2,[['from 6',()=>{clear();drops(6,1.25);look(0,2.4,0,0,1.2,6,60);}],['from 15',()=>{clear();stand(0,24,0);drops(15,1.6);look(0,2.6,0,0,1.2,15,50);}],
   ['power-ups, close',()=>{clear();stand(0,10,0);drops(3,1.4,DROPS.slice(0,3));look(0,1.7,0,0,1.2,3,42);}],['items, close',()=>{clear();drops(3.6,1.6,ITEM);look(0,2,0,0,1.2,3.6,46);}],
   ['a quarter turn on',()=>{clear();drops(6,1.25);for(const d of g.drops)d.mesh.rotation.y+=1.57;look(0,2.4,0,0,1.2,6,60);}],['half a turn on',()=>{clear();drops(6,1.25);for(const d of g.drops)d.mesh.rotation.y+=3.14;look(0,2.4,0,0,1.2,6,60);}]]);}
 if(todo.includes('items')){hide(true);const boom=t=>()=>{clear();const q=at(0,.4,7);g.items.remote({kind:'boom',x:q.x,y:q.y,z:q.z});tick(t);look(-1,4,-4,0,.6,7,60);};
  await sheet('items',3,[['bomb thrown',()=>{bomb(.3);near(1,.5,-2.4,30);}],['bomb on the ground, light on',()=>{bomb(1.42);near(1,1,-2.2,30);}],['toy',()=>{toy(1.2);near(1.4,1.1,-3,34);}],
   ['boom 0.05 s',boom(.05)],['boom 0.2 s',boom(.2)],['boom 0.4 s',boom(.4)],...(SH?[.05,.2,.4].map(t=>['shield on '+t+' s',()=>{g.player.shield=0;cloth(t);look(-1,2.6,-5,0,.9,0,50);}]):[['blanket',()=>{cloth(1);look(-1,4.5,-4,0,0,1.5,60);}],['blanket from the side',()=>{cloth(1);look(-5,1.8,-3,0,.2,1.5,55);}],['blanket fading',()=>{cloth(11.5);look(-1,4.5,-4,0,0,1.5,60);}]])]);}
 if(todo.includes('abilities')){const list=[];for(const h of HEROES)for(const t of{guard:[.1,.5,1],ranger:[.1,1.5,2.9],mage:[.05,.2,.4],rogue:[.3,2,3.15],tinker:[.3,.4,5]}[h])list.push([h+' '+t+' s',()=>{if(g.ability.name!==undefined&&g.ui.hero!==h||!g.started){start('town',h);g.started=h;}hide(true);stand(0,10,0);ability(t);const c=h==='rogue'?0:h==='tinker'?2:4;({guard:()=>look(-3.5,2.2,t*17-3,0,1,t*17,55),ranger:()=>look(-2,6,-2,0,0,12,60),mage:()=>look(0,7,-14,0,0,0,65),rogue:()=>t>4?look(0,5,-9,0,0,0,60):look(-1,1.9,4,0,1.1,0,42),tinker:()=>t>4?look(1.4,1.6,-1,0,.7,2,40):look(-1.6,1.5,4.4,0,.7,2,40)})[h]();}]);
  await sheet('abilities',3,list);g.started=null;start('town','rogue');stand(0,10,0);}
 if(todo.includes('pranks')){hide(true);const list=[];for(const[n,ts]of Object.entries({honey:[.3,1.1],chill:[.3,1.5],bubble:[.3,1.5],zap:[.1,.4],slip:[.3,1.3],launch:[.1,.3]}))for(const t of ts)list.push([n+' '+t+' s',()=>{prank(n,t);look(-1.5,2.1,4.6,0,.95,0,40);}]);
  await sheet('pranks',4,list);g.looks.show(g.player.hero.root,null,0);}
 if(todo.includes('fx')){hide(true);const mid=()=>at(0,1,6),poof=(t,big)=>()=>{clear();g.fx.poof(mid(),0xb796e8,big);tick(t);look(0,2,big?-4:1,0,1.2,6,45);};
  const list=[['poof 0.06 s',poof(.06)],['poof 0.2 s',poof(.2)],['poof 0.5 s',poof(.5)],['big poof 0.2 s',poof(.2,true)],['doll shell bits',()=>{clear();g.fx.burst(mid(),[0xe05050,0xf0b840,0xfff0d4],22,7,.25);tick(.15);look(0,2,1,0,1.2,6,45);}],['earth',()=>{clear();g.fx.burst(at(0,.1,6),[0x8a5a30,0x6a4426],14,4,.2);tick(.15);look(0,2,1,0,1,6,45);}],
   ['spray',()=>{clear();for(let i=0;i<10;i++){g.fx.spray(at(-3.5,1.3,6),at(5,1.1,6));tick(.064);}look(0,2,0,0,1.2,6,50);}],['chain',()=>{clear();g.fx.tracer(at(-3,1.2,4),at(0,1,7),0x80d0ff);g.fx.tracer(at(0,1,7),at(3,1,6),0x80d0ff);look(0,2,0,0,1.2,6,50);}]];
  for(const id in GUNS)if(id!=='seltzer')list.push([id,()=>{clear();const p=g.player;stand(0,10,0);p.pitch=0;g.guns=[{id,...GUNS[id],clip:GUNS[id].mag,ammo:9}];g.slot=0;p.equip(id);for(let i=0;i<30;i++)p.update(.016,{},g.map,false);p.hero.root.updateMatrixWorld(true);g.fire?.();fireGun(g,g.guns[0],1);if(id==='pinwheel')tick(.12);look(3.4,1.9,2.4,-.2,1.2,1.4,45);}]);
  const{fire:fireGun}=await import('./src/weapons.js');await sheet('fx',4,list);}
 // the same effects on the other floors of both maps
 if(todo.includes('floors')){const{MANSION_AREAS:A}=await import('./src/mansion.js'),names=(Q.get('floors')||Object.keys(FLOORS).join()).split(',');let map='';
  for(const n of names){let f=FLOORS[n];const m=f?f[0]:'mansion';if(m!==map){start(map=m,'mage');}
   if(!f){const[x0,x1,z0,z1]=A[n];let best=[0,0,0,0,-1];for(let x=x0+2;x<x1-1;x+=1.5)for(let z=z0+2;z<z1-1;z+=1.5)for(let k=0;k<4;k++){const y=g.map.heightAt(x,z);let d=0;while(d<14&&!g.map.stopsShot(x+Math.sin(k*1.5708)*d,y+1,z+Math.cos(k*1.5708)*d)&&Math.abs(g.map.heightAt(x+Math.sin(k*1.5708)*d,z+Math.cos(k*1.5708)*d)-y)<.1)d+=.5;if(g.map.areaAt(x,z)===n&&d>best[4])best=[x,z,k*1.5708,y,d];}f=[m,...best];}
   stand(f[1],f[2],f[3]);g.area=m==='mansion'?g.map.areaAt(f[1],f[2]):'square';if(n==='hollow')for(let i=0;i<60;i++)g.render(.05);
   const far=f[5]||15,poolAt=at(0,0,Math.min(5,far-1));out.use['floor '+n]=f;
   await sheet('floor-'+n,3,[['drops from '+Math.min(15,far-1),()=>{hide(false);clear();drops(Math.min(15,far-1),1.5);look(0,2.6,-.5,0,1.2,Math.min(15,far-1),50);}],
    ['boom, poof, bits',()=>{clear();const q=at(0,.4,Math.min(6,far-1));g.items.remote({kind:'boom',x:q.x,y:q.y,z:q.z});g.fx.poof(at(-1.5,1,Math.min(5,far-1)),0xb796e8);tick(.14);look(0,2.8,-1,0,.8,5,60);}],
    ['frost nova',()=>{hide(true);stand(f[1],f[2],f[3]);ability(.16);g.player.update(.001,{},g.map,false);}],
    ['blanket, toy',()=>{hide(false);clear();g.items.remote({kind:SH?'shield':'blanket',x:poolAt.x,y:spot[1],z:poolAt.z,life:9});g.items.remote({kind:'toy',x:poolAt.x,y:spot[1],z:poolAt.z,life:5});tick(.2,dt=>g.items.update(dt));look(0,3,-1,0,.3,4.5,60);}],
    ['shots',()=>{clear();const d=Math.min(9,far-1);[0xffd070,0xc8ff80,0xa0e8ff,0xff70d0,0x80d0ff,0xe0a060].forEach((c,i)=>g.fx.tracer(at((i-2.5)*.35,1.1,1),at((i-2.5)*1.1,.6,d),c));look(0,2.2,-1.5,0,.8,5,55);}],
    ['honey',()=>{hide(true);clear();const r=g.player.hero.root;tick(.4,dt=>g.looks.show(r,'honey',dt));look(-1.2,2.4,Math.min(4.6,far-1),0,.8,0,45);}],
   ]);g.looks.show(g.player.hero.root,null,0);
   if(Q.get('heroes')!=='0'){const c=[];for(const h of['ranger','rogue','tinker'])c.push([h,()=>{start(m,h);stand(f[1],f[2],f[3]);g.area=m==='mansion'?g.map.areaAt(f[1],f[2]):'square';ability(.35);if(h==='ranger')g.player.update(.001,{},g.map,false);else look(-1.3,1.9,5,0,.9,h==='rogue'?0:1.5,42);}]);await sheet('hero-'+n,3,c);start(m,'mage');}}}
 Math.random=rnd;out.glError=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}
await fetch('/items.json',{method:'POST',body:JSON.stringify(out)});
