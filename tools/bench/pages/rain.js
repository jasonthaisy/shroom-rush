// Arrowleaf's Arrow Rain: Q shows the circle, a click lets it rain there, Q again puts it away. run.sh <workdir> new rain
// Every entry of `checks` must be true. `off` = how far the circle is from the floor spot aimed at; `pulled` = how far a monster under the crosshair moves it (must be 0). `outside` = circles in places she cannot walk to, gates shut;
// `seen` = such places in plain sight, over the low stair rails: a shot can fly to or over them too, so they are fine.
// rain-*.png: aiming at the floor, at a monster, raining, upstairs in the mansion.
const out={errors:[],checks:{},off:{},pulled:{},outside:{}},C=out.checks;for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
addEventListener('error',e=>out.errors.push('page '+e.message));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,cv=g.renderer.domElement;g.renderer.setAnimationLoop(null);Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>cv});
 const start=map=>{g.mapId=map;g.ui.hero='ranger';g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();};
 const step=(n=1)=>{for(let i=0;i<n;i++)g.step(.016);},q=()=>dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ'}));
 const mouse=(t,b=0)=>dispatchEvent(new MouseEvent(t,{button:b}));
 const ring=()=>{let r=null;g.scene.traverse(o=>{if(o.material?.opacity===.6&&o.parent&&!r)r=o;});if(!r)return null;while(r.parent!==g.scene)r=r.parent;return r.position;};
 const stand=(x,z,yaw,pitch)=>{const p=g.player;p.pos.set(x,g.map.heightAt(x,z),z);p.eyeY=p.pos.y;p.yaw=yaw;p.pitch=pitch;p.camK=undefined;g.ability.clear();g.ability.wait=0;};
 const look=(x,y,z)=>{const p=g.player;for(let i=0;i<30;i++){p.update(.001,{},g.map,false);const c=g.camera.position;p.yaw=Math.atan2(x-c.x,z-c.z);p.pitch=Math.atan2(y-c.y,Math.hypot(x-c.x,z-c.z));}};
 const shot=async n=>{g.render(.016);g.render(.016);g.render(0);const b=cv.toDataURL('image/png');await fetch(`/rain-${n}.png`,{method:'POST',body:b});};
 const spawn=(x,z)=>{const m=g.monsters.spawn('puffcap',x,z,1,1,null);m.hp=m.maxHp=5000;m.stun=99;return m;};
 // an open lane to the north: 6 wide, `long` deep, floor at height h
 const lane=(h,long)=>{const M=g.map;for(let x=-90;x<90;x+=2)for(let z=-90;z<90;z+=2){let ok=true;for(let d=-4;d<=long&&ok;d++)for(let e=-3;e<=3&&ok;e++)ok=!M.solidAt(x+e,z-d)&&Math.abs(M.heightAt(x+e,z-d)-h)<.01;if(ok)return{x,z};}};
 start('town');const P=out.lane=lane(0,18);
 // the circle against what the crosshair is on
 for(const D of[6,9,12,15]){for(const[n,h]of[['floor',0],['body',0],['head',0]]){stand(P.x,P.z,Math.PI,-.2);g.monsters.clear();const z=P.z-D;const m=n==='floor'?null:spawn(P.x,z);const y=!m?0:n==='body'?m.bodyPos().y:m.headPos().y;look(P.x,y,z);q();step();const r={...ring()};if(!m){out.off[n+D]=+Math.hypot(r.x-P.x,r.z-z).toFixed(2);continue;}g.monsters.clear();step();const e=ring();out.pulled[n+D]=+Math.hypot(r.x-e.x,r.z-e.z).toFixed(2);}}
 C.close=Object.values(out.off).every(v=>v<.6);C.noPull=Object.values(out.pulled).every(v=>v===0);
 // keys: on, off, click, no shot, cooldown
 g.monsters.clear();stand(P.x,P.z,Math.PI,-.2);step();const gun=g.guns[g.slot],clip=gun.clip;
 q();step();C.shows=!!ring()&&g.ability.aiming&&!g.ability.active&&g.ability.wait===0;await shot('floor');
 q();step();C.putAway=!ring()&&!g.ability.aiming&&g.ability.wait===0;
 mouse('mousedown');step();mouse('mouseup');C.gunFires=gun.clip===clip-1;step(30);
 const m=spawn(P.x,P.z-9);look(P.x,0,m.pos.z);q();step();await shot('monster');const at={...ring()},hp=m.hp,had=gun.clip;
 mouse('mousedown');step(3);C.rains=g.ability.active&&!g.ability.aiming&&g.ability.wait>19&&!ring();C.hits=m.hp<hp;step(20);await shot('raining');C.noShot=gun.clip===had;mouse('mouseup');
 step(200);C.over=!g.ability.active;const left=g.ability.wait;q();C.waits=!g.ability.aiming&&left>0;
 // holding fire while pressing Q, pause, nap
 g.ability.wait=0;mouse('mousedown');q();C.holdStops=!g.mouse.fire&&g.ability.aiming;mouse('mouseup');g.setState('paused');C.pausePutsAway=!g.ability.aiming&&!ring();g.setState('playing');
 g.player.down=true;q();C.notAsleep=!g.ability.aiming;g.player.down=false;
 // other heroes: still at once
 g.ui.hero='mage';g.newGame();g.setState('playing');q();C.othersAtOnce=g.ability.active&&g.ability.wait>0;
 // never where she cannot walk to
 const clear=(M,r)=>{const p=g.player,c=g.camera.position,{x,y,z}=c.clone().addScaledVector(p.lookDir(),c.distanceTo(p.pos.clone().setY(p.pos.y+1.6))),f=M.heightAt(r.x,r.z)+.3;for(let n=0;n<=6;n++){const e=f+(y-f)*n/6;let ok=true;for(let k=1;k<=200&&ok;k++){const t=k/200,X=x+(r.x-x)*t,Z=z+(r.z-z)*t,Y=y+(e-y)*t;ok=!M.stopsShot(X,Y,Z)&&Y<M.ceilingAt(X,Z);}if(ok)return true;}return false;};
 for(const id of['town','mansion']){start(id);const M=g.map,f=v=>Math.floor((v+160)/2),s=new Uint8Array(25600),b=g.player.pos.clone(),l=[f(b.z)*160+f(b.x)];s[l[0]]=1;
  for(const k of l)for(const[a,c]of[[1,0],[-1,0],[0,1],[0,-1]]){const i=k%160+a,j=(k/160|0)+c;if(i<0||j<0||i>159||j>159||M.blocked(i,j)||s[j*160+i])continue;s[j*160+i]=1;l.push(j*160+i);}
  const R=out.outside[id]={tries:0,outside:0,farthest:0,first:[]};
  for(let n=0;n<l.length;n+=Math.max(1,l.length/250|0))for(let y=0;y<8;y++)for(const pitch of[.3,0,-.1,-.3,-.7]){const x=(l[n]%160)*2-159,z=(l[n]/160|0)*2-159;stand(x,z,y*Math.PI/4+.1,pitch);g.player.update(.001,{},M,false);g.ability.use();const r=ring();g.ability.clear();R.tries++;R.farthest=Math.max(R.farthest,Math.hypot(r.x-x,r.z-z));if(!s[f(r.z)*160+f(r.x)]){if(clear(M,r)){R.seen=(R.seen||0)+1;continue;}R.outside++;if(R.first.length<8)R.first.push([x,z,y,pitch,+r.x.toFixed(1),+r.z.toFixed(1)]);}}}
 C.inside=Object.values(out.outside).every(r=>!r.outside);
 C.reach=Object.values(out.outside).every(r=>r.farthest<=22.01);
 // upstairs and in the basement: the floor spot under the crosshair
 start('mansion');const M=g.map;for(const[n,h]of[['up',5],['cellar',-4]]){const L=lane(h,10),best=L&&[L.x,L.z];
  if(!best){out.off[n]=null;continue;}stand(...best,Math.PI,-.2);look(best[0],h,best[1]-8);g.ability.use();const r=ring();out.off[n]=+Math.hypot(r.x-best[0],r.z-best[1]+8).toFixed(2);await shot(n);C[n]=out.off[n]<.6;}
}catch(e){out.errors.push(e.stack)}await fetch('/rain.json',{method:'POST',body:JSON.stringify(out)});
