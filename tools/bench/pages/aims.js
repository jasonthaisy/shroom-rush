// Q of Starcaller, Quickfinger and Tinker: it shows what would happen, a click does it, Q again puts it away. run.sh <workdir> new aims
// Every entry of `checks` must be true. `off` = how far the dash or turret ends from the spot shown (0), `floor` = from the floor spot under the crosshair.
// `outside` = spots shown where one cannot walk to, gates shut; for the turret those in plain sight, over low rails, are `seen` and fine.
// `cost` = draw calls and triangles of each preview. aims-*.png: previews on grass, on stairs and upstairs, and the moment after the click.
const out={errors:[],checks:{},off:{},floor:{},outside:{},cost:{}},C=out.checks;for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
addEventListener('error',e=>out.errors.push('page '+e.message));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,cv=g.renderer.domElement;g.renderer.setAnimationLoop(null);Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>cv});
 const start=(map,hero)=>{g.mapId=map;g.ui.hero=hero;g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();};
 const step=(n=1)=>{for(let i=0;i<n;i++)g.step(.016);},q=()=>dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ'})),mouse=t=>dispatchEvent(new MouseEvent(t,{button:0}));
 const stand=(x,z,yaw,pitch)=>{const p=g.player;p.pos.set(x,g.map.heightAt(x,z),z);p.eyeY=p.pos.y;p.yaw=yaw;p.pitch=pitch;p.camK=undefined;g.ability.clear();g.ability.wait=0;p.update(.001,{},g.map,false);};
 const look=(x,y,z)=>{const p=g.player;for(let i=0;i<30;i++){p.update(.001,{},g.map,false);const c=g.camera.position;p.yaw=Math.atan2(x-c.x,z-c.z);p.pitch=Math.atan2(y-c.y,Math.hypot(x-c.x,z-c.z));}};
 const shot=async n=>{g.render(.016);g.render(.016);g.render(0);await fetch(`/aims-${n}.png`,{method:'POST',body:cv.toDataURL('image/png')});};
 const spawn=(x,z)=>{const m=g.monsters.spawn('puffcap',x,z,1,1,null);m.hp=m.maxHp=5000;m.stun=99;return m;};
 const lane=(h,long)=>{const M=g.map;for(let x=-90;x<90;x+=2)for(let z=-90;z<90;z+=2){let ok=true;for(let d=-4;d<=long&&ok;d++)for(let e=-3;e<=3&&ok;e++)ok=!M.solidAt(x+e,z-d)&&Math.abs(M.heightAt(x+e,z-d)-h)<.01;if(ok)return{x,z};}};
 // everything a preview adds to the scene
 let before=new Set();const mark=()=>before=new Set(g.scene.children),added=()=>g.scene.children.filter(o=>!before.has(o)&&!o.isPoints);
 const spot=()=>added().find(o=>o.isGroup)?.position;
 for(const hero of['mage','rogue','tinker']){start('town',hero);const P=lane(0,18),p=g.player;stand(P.x,P.z,Math.PI,-.2);look(P.x,0,P.z-7);step(3);
  const gun=g.guns[g.slot],clip=gun.clip,c=(n,v)=>C[hero+' '+n]=!!v;const near=spawn(P.x+1.6,P.z-5),far=spawn(P.x-1.5,P.z-15);step(2);mark();
  g.render(0);const cost=()=>{g.renderer.info.autoReset=true;g.renderer.render(g.scene,g.camera);return[g.renderer.info.render.calls,g.renderer.info.render.triangles];},c0=cost();
  q();c('shows',g.ability.aiming&&!g.ability.active&&g.ability.wait===0&&added().length);const mine=added();step(16);out.cost[hero]=cost().map((v,i)=>v-c0[i]);
  c('nothing yet',near.hp===5000&&near.stun>90&&Math.hypot(p.pos.x-P.x,p.pos.z-P.z)<.1&&!g.ability.lure&&!g.ability.turret);await shot(hero);
  if(hero!=='mage'){const s=spot();out.floor[hero]=+Math.hypot(s.x-P.x,s.z-P.z+7).toFixed(2);c('crosshair',out.floor[hero]<.6);}
  q();step();c('put away',!g.ability.aiming&&g.ability.wait===0&&mine.every(o=>!o.parent||!o.visible));
  mouse('mousedown');step();mouse('mouseup');c('gun fires',gun.clip===clip-1);step(30);
  look(P.x,0,P.z-7);step(2);mark();q();step(14);const s=spot()?.clone(),had=gun.clip,x0=p.pos.clone();near.stun=far.stun=0;near.pos.set(x0.x,0,x0.z-11);far.pos.set(x0.x,0,x0.z-15);
  g.ability.fire||c('fire',0);mouse('mousedown');c('goes',g.ability.active&&!g.ability.aiming&&g.ability.wait>5);
  if(hero==='mage')c('reach',near.stun>4&&!far.stun);
  else{const e=hero==='rogue'?p.pos:g.ability.turret.position;out.off[hero]=+Math.hypot(e.x-s.x,e.z-s.z).toFixed(3);c('where shown',out.off[hero]<.02);}
  step(5);c('no shot',gun.clip===had);mouse('mouseup');await shot(hero+'-after');step(40);if(hero==='tinker')c('shoots',near.hp<5000);
  g.monsters.clear();step(700);c('over',!g.ability.active);g.ability.wait=0;
  mouse('mousedown');q();c('holding fire stops',!g.mouse.fire&&g.ability.aiming);mouse('mouseup');g.setState('paused');c('pause puts away',!g.ability.aiming);g.setState('playing');
  p.down=true;q();c('not asleep',!g.ability.aiming&&!g.ability.active);p.down=false;
  // level and up: the furthest spot
  if(hero!=='mage'){stand(P.x,P.z,Math.PI,.2);mark();q();const f=spot();c('reach',Math.abs(Math.hypot(f.x-P.x,f.z-P.z)-10)<.6);}}
 // from everywhere, in all directions: never behind a wall or a closed gate
 const clear=(M,r)=>{const p=g.player,c=g.camera.position,{x,y,z}=c.clone().addScaledVector(p.lookDir(),c.distanceTo(p.pos.clone().setY(p.pos.y+1.6))),f=M.heightAt(r.x,r.z)+.3;for(let n=0;n<=6;n++){const e=f+(y-f)*n/6;let ok=true;for(let k=1;k<=200&&ok;k++){const t=k/200;ok=!M.stopsShot(x+(r.x-x)*t,y+(e-y)*t,z+(r.z-z)*t)&&y+(e-y)*t<M.ceilingAt(x+(r.x-x)*t,z+(r.z-z)*t);}if(ok)return true;}return false;};
 for(const id of['town','mansion'])for(const hero of['rogue','tinker']){start(id,hero);const M=g.map,f=v=>Math.floor((v+160)/2),b=g.player.pos.clone(),s=new Uint8Array(25600),l=[f(b.z)*160+f(b.x)];s[l[0]]=1;
  for(const k of l)for(const[a,c]of[[1,0],[-1,0],[0,1],[0,-1]]){const i=k%160+a,j=(k/160|0)+c;if(i<0||j<0||i>159||j>159||M.blocked(i,j)||s[j*160+i])continue;s[j*160+i]=1;l.push(j*160+i);}
  const R=out.outside[id+' '+hero]={tries:0,outside:0,seen:0,farthest:0,first:[]};
  for(let n=0;n<l.length;n+=Math.max(1,l.length/250|0))for(let y=0;y<8;y++)for(const pitch of[.3,-.1,-.3,-.7]){const x=(l[n]%160)*2-159,z=(l[n]/160|0)*2-159;stand(x,z,y*Math.PI/4+.1,pitch);mark();g.ability.use();const r=spot().clone();g.ability.clear();R.tries++;R.farthest=Math.max(R.farthest,+Math.hypot(r.x-x,r.z-z).toFixed(2));
   if(!s[f(r.z)*160+f(r.x)]){if(hero==='tinker'&&clear(M,r)){R.seen++;continue;}R.outside++;if(R.first.length<8)R.first.push([x,z,y,pitch,+r.x.toFixed(1),+r.z.toFixed(1)]);}}}
 C.inside=Object.values(out.outside).every(r=>!r.outside);C.within=Object.values(out.outside).every(r=>r.farthest<=10.5);
 // the mansion: at the stairs, and upstairs
 for(const hero of['mage','rogue','tinker']){start('mansion',hero);const M=g.map;let U=null;for(let x=-89;x<90&&!U;x+=2)for(let z=89;z>-80;z-=2)if(M.heightAt(x,z)===0&&M.heightAt(x,z-12)>3&&[...Array(15).keys()].every(d=>!M.solidAt(x,z-d)&&!M.solidAt(x-2,z-d)&&!M.solidAt(x+2,z-d))){U={x,z};break;}
  if(U){stand(U.x,U.z,Math.PI,.05);q();step(16);await shot(hero+'-stairs');}
  const L=lane(5,10);if(!L){out.up='no room';continue;}stand(L.x,L.z,Math.PI,-.2);look(L.x,5,L.z-6);q();step(16);await shot(hero+'-up');
  if(hero==='tinker'){const m=spawn(L.x,L.z-9);step();g.ability.fire();step(60);C['shoots upstairs']=m.hp<5000;}}
 // the turret in the basement, and never through a wall: a monster is hit only if the line from the turret's head to it is free
 {start('mansion','tinker');const M=g.map,L=lane(-4,10);if(L){stand(L.x,L.z,Math.PI,-.2);look(L.x,-4,L.z-5);const m=spawn(L.x,L.z-9);g.ability.use();g.ability.fire();step(60);C['shoots in the basement']=m.hp<5000;}else out.cellar='no room';
  const R=out.sight={tries:0,hit:0,wrong:0};for(const h of[0,5,-4]){const L=lane(h,6);if(!L)continue;for(let a=0;a<12;a++){const x=L.x+Math.sin(a*.524)*11,z=L.z+Math.cos(a*.524)*11;if(M.solidAt(x,z))continue;g.monsters.clear();stand(L.x,L.z,Math.PI,-.5);const m=spawn(x,z);g.ability.use();g.ability.fire();const t=g.ability.turret.position.clone();t.y+=.85;const to=m.bodyPos();let free=Math.hypot(to.x-t.x,to.z-t.z)<15;for(let k=1;k<20&&free;k++){const q=t.clone().lerp(to,k/20);free=!M.stopsShot(q.x,q.y,q.z);}g.ability.update(.02);R.tries++;if(m.hp<5000)R.hit++;if((m.hp<5000)!==free)R.wrong++;}}C.sight=R.tries>8&&!R.wrong;}
 C.gl=g.renderer.getContext().getError()===0;
}catch(e){out.errors.push(e.stack)}await fetch('/aims.json',{method:'POST',body:JSON.stringify(out)});
