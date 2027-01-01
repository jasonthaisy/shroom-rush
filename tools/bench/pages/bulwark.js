// Thornguard's Bulwark Charge. Solo, then a guest who charges (inner frame): run.sh <workdir> new bulwark local
// Every entry of `checks` must be true. `step`: the farthest any monster moved in one frame (1/60 s), host and guest. `apart`: how far
// the guest's and the host's places for the monsters are from each other after the slide. Pictures: bulwark-solo.png, -lane.png, -gap.png, -coop-host.png, -coop-guest.png.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
// ?lag=80: every co-op message arrives that many ms late, both ways
const lag=+Q.get('lag')||0;if(lag){const P=BroadcastChannel.prototype,send=P.postMessage;P.postMessage=function(d){const c=structuredClone(d);setTimeout(()=>send.call(this,c),lag);};}
if(!Q.has('inner')){
const out={errors:[],checks:{},seen:{}},C=out.checks,S=out.seen;const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');const wait=ms=>new Promise(r=>setTimeout(r,ms)),f2=v=>+v.toFixed(2);
try{const until=async(f,n)=>{const T=performance.now();while(!f()){if(performance.now()-T>20000)throw Error('waiting for '+n);await wait(20);}};
 await until(()=>window.game&&window.booted,'host');const g=game,cv=g.renderer.domElement;g.renderer.setAnimationLoop(null);Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>cv});
 const key=(w=window)=>w.dispatchEvent(new w.KeyboardEvent('keydown',{code:'KeyQ'})),mouse=(t,w=window)=>w.dispatchEvent(new w.MouseEvent(t,{button:0}));
 const quiet=()=>{g.waves.empty=true;g.waves.active=true;g.monsters.clear();};
 const begin=(map,hero='guard')=>{g.mapId=map;g.ui.hero=hero;g.newGame();g.setState('playing');quiet();};
 const lane=(M,w,long)=>{for(let r=0;r<90;r+=2)for(let x=-r;x<=r;x+=2)for(const z of[-r,r]){let ok=true;for(let d=-4;d<=long&&ok;d++)for(let e=-w;e<=w&&ok;e++)ok=!M.solidAt(x+e,z-d)&&Math.abs(M.heightAt(x+e,z-d))<.01;if(ok)return{x,z};}};
 const stand=(p,L,yaw=Math.PI)=>{p.pos.set(L.x,0,L.z);p.yaw=yaw;p.pitch=-.16;p.camK=undefined;};
 const spawn=(k,x,z,hp=5000)=>{const m=g.monsters.spawn(k,x,z,1,1,null);m.hp=m.maxHp=hp;m.born=9;m.speed=0;return m;};
 const pic=async(n,G=g)=>{G.render(.016);G.render(0);await fetch(`/bulwark-${n}.png`,{method:'POST',body:G.renderer.domElement.toDataURL()});};
 const dt=1/60;let far=0;const step=(list,n=1,f)=>{for(let i=0;i<n;i++){const a=list.map(m=>m.pos.clone());g.player.hp=g.player.maxHp;g.step(dt);list.forEach((m,k)=>{if(g.monsters.list.includes(m))far=Math.max(far,Math.hypot(m.pos.x-a[k].x,m.pos.z-a[k].z));});f?.();}};
 // keys
 begin('town');const L=lane(g.map,5,30);stand(g.player,L);const gun=g.guns[0],clip=gun.clip,a=g.ability;
 key();step([],20);C.ready=a.aiming&&!a.active&&a.wait===0&&!a.shield&&!g.player.hero.hand.visible;key();step([],20);C.away=!a.aiming&&a.wait===0&&g.player.hero.hand.visible;
 key();step([],3);g.setState('paused');C.pausePutsAway=!a.aiming;g.setState('playing');step([],20);
 // one charge into a crowd: small ones with their real health, a tough one, a boss, a flyer, one beside the lane
 const m1=spawn('puffcap',L.x-1,L.z-6,70),m2=spawn('piglet',L.x+1,L.z-6.5,80),tough=spawn('stump',L.x,L.z-9),boss=spawn('king',L.x,L.z-13),bee=spawn('puffbee',L.x+1.6,L.z-8),beside=spawn('puffcap',L.x+4,L.z-9);
 const all=[m1,m2,tough,bee,beside],b0=boss.pos.clone(),s0=beside.pos.clone();
 key();step([],15);mouse('mousedown');mouse('mouseup');C.charges=a.active&&a.wait>15;far=0;let early=false,stop=0,woke=0,end=0,t=0,hp0=tough.hp,hurtAt=0,was=null,shots=0;const gone={};
 step(all,260,()=>{t+=dt;if(t>.8&&!shots++)S.leaning=f2(tough.lean);if(Math.abs(t-1)<.01)out.pic=1;
  for(const m of[m1,m2])if(!g.monsters.list.includes(m)&&!gone[m.type]){gone[m.type]=f2(t);if(m.slide&&Math.hypot(m.slide.x,m.slide.z)>0)early=true;}
  const v=was?Math.hypot(tough.pos.x-was.x,tough.pos.z-was.z)/dt:0;was=tough.pos.clone();if(t>1.1&&!stop&&v<.01)stop=t;if(!hurtAt&&tough.hp<hp0){hurtAt=t;if(v>.01)early=true;}if(stop&&!woke&&!tough.stun)woke=t;if(!a.active&&!end)end=t;});
 Object.assign(S,{step:f2(far),end:f2(end),stop:f2(stop),hurtAt:f2(hurtAt),woke:f2(woke),gone,pushed:f2(L.z-9-tough.pos.z),damage:f2(hp0-tough.hp)});
 C.smooth=far<.6;C.hurtAfterStop=!early&&hurtAt>=stop-.02&&S.damage===99;C.smallOnesGo=!!gone.puffcap&&!!gone.piglet;C.stunAfterStop=woke-stop>.95&&woke-stop<1.4;C.bossStands=boss.pos.distanceTo(b0)<.01&&!boss.slide;C.besideUntouched=beside.pos.distanceTo(s0)<.1&&!beside.dizzy;C.noShot=gun.clip===clip;C.flyer=bee.dizzy!==undefined;
 // shot while it slides: the goodbye slides on
 quiet();stand(g.player,L);a.wait=0;const m3=spawn('puffcap',L.x,L.z-4,70);key();step([],15);mouse('mousedown');mouse('mouseup');step([],68);while(a.active)step([]);step([],2);const z1=m3.pos.z;g.hitMonster(m3,1e6);let jump=0,zz=z1;for(let i=0;i<12;i++){g.step(dt);g.fx.update(dt);jump=Math.max(jump,Math.abs(m3.pos.z-zz));zz=m3.pos.z;}S.glide=f2(z1-zz);C.goodbyeSlides=S.glide>1&&jump<.6;
 // a long train: the pile on the shield stays short, the rest slips off to both sides, and all are dizzy and hurt
 quiet();stand(g.player,L);a.wait=0;const train=[];for(let r=0;r<9;r++)for(let k=0;k<3;k++)train.push(spawn(['puffcap','piglet','bramble','jelly'][(r+k)%4],L.x+(k-1)*1.45+Math.sin(r*5+k)*.25,L.z-5-r*1.5));
 const deep=ms=>Math.max(0,...ms.filter(m=>m.slide?.on).map(m=>(m.pos.x-g.player.pos.x)*Math.sin(g.player.yaw)+(m.pos.z-g.player.pos.z)*Math.cos(g.player.yaw)-1-m.r)),load=ms=>ms.filter(m=>m.slide?.on).length;
 key();step([],15);const shown=()=>{let n=0;g.scene.traverseVisible(o=>{if(o.isInstancedMesh&&o.parent?.children.length===2&&o.parent.parent===g.scene&&o.count)n++;});return n;};C.lane=shown()===2;g.camera.position.y+=0;await pic('lane');
 mouse('mousedown');mouse('mouseup');C.laneGone=shown()===0;far=0;let D=0,N=0;step(train,67,()=>{D=Math.max(D,deep(train));N=Math.max(N,load(train));});
 const sides=train.filter(m=>m.slide?.side||Math.abs(m.pos.x-L.x)>2.6);step(train,140);Object.assign(S,{trainDeep:f2(D),trainLoad:N,trainStep:f2(far),left:train.filter(m=>m.pos.x<L.x-2.6).length,right:train.filter(m=>m.pos.x>L.x+2.6).length,trainHurt:train.filter(m=>m.hp<5000).length});
 C.pileShort=D<4&&N<20;C.spillsBothWays=S.left>2&&S.right>2;C.trainSmooth=far<.7;C.trainHurt=S.trainHurt===27;
 // the same in a corridor, where there is no room at the sides
 {const M=g.map,was=[M.blocked,M.solidAt],cell=v=>Math.floor((v+160)/2),c0=cell(L.x),wall=i=>Math.abs(i-c0)===2;   // pretend walls: a corridor 6 wide, 3 cells
  M.blocked=function(i,j){return wall(i)||was[0].call(this,i,j);};M.solidAt=function(x,z){return wall(cell(x))||was[1].call(this,x,z);};
  const mid=c0*2-159;quiet();stand(g.player,{x:mid,z:L.z});a.wait=0;const c=[];for(let r=0;r<8;r++)for(const k of[-1.4,0,1.4])c.push(spawn('puffcap',mid+k+Math.sin(r*3)*.2,L.z-4-r*1.5));
  key();step([],15);mouse('mousedown');mouse('mouseup');let E=0,F=0;far=0;step(c,67,()=>{E=Math.max(E,deep(c));F=Math.max(F,load(c));});step(c,140);Object.assign(S,{corridorDeep:f2(E),corridorLoad:F,corridorStep:f2(far),corridorStuck:c.filter(m=>m.slide||Math.abs(m.pos.x-mid)>3).length});
  C.corridor=E<5&&!S.corridorStuck&&far<1;M.blocked=was[0];M.solidAt=was[1];}
 // never into a wall or through one: charges from many places in all directions, both maps
 out.walls={};for(const id of['town','mansion']){begin(id);const M=g.map,c=v=>Math.floor((v+160)/2),seen=new Uint8Array(25600),q0=c(g.player.pos.z)*160+c(g.player.pos.x),q=[q0];seen[q0]=1;
  for(const k of q)for(const[i,j]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=k%160+i,v=(k/160|0)+j;if(u<0||v<0||u>159||v>159||M.blocked(u,v)||seen[v*160+u])continue;seen[v*160+u]=1;q.push(v*160+u);}
  const R=out.walls[id]={charges:0,pushed:0,inside:0,through:0,step:0,first:[]};
  for(let n=0;n<48;n++){const k=q[Math.floor((n+.5)*q.length/48)],x=(k%160)*2-159,z=(k/160|0)*2-159,yaw=n*2.4,p=g.player;quiet();p.pos.set(x,M.heightAt(x,z),z);p.yaw=yaw;
   const ms=[];for(const[d,s]of[[2.5,-1.4],[3,0],[2.5,1.4],[5,.6],[5,-.8]]){const X=x+Math.sin(yaw)*d+Math.cos(yaw)*s,Z=z+Math.cos(yaw)*d-Math.sin(yaw)*s;if(!M.solidAt(X,Z)&&seen[c(Z)*160+c(X)])ms.push(spawn('puffcap',X,Z));}
   if(!ms.length)continue;step(ms,1);a2();function a2(){g.ability.clear();g.ability.wait=0;g.ability.use();g.ability.fire();}R.charges++;far=0;
   step(ms,115,()=>{p.yaw+=(n%3-1)*.02;});for(const m of ms){if(m.dizzy||m.slide)R.pushed++;const bad=M.solidAt(m.pos.x,m.pos.z),out2=!seen[c(m.pos.z)*160+c(m.pos.x)];if(bad)R.inside++;if(out2)R.through++;if((bad||out2)&&R.first.length<6)R.first.push([x,z,f2(yaw),f2(m.pos.x),f2(m.pos.z)]);}R.step=Math.max(R.step,f2(far));}
 }
 C.walls=Object.values(out.walls).every(r=>!r.inside&&!r.through&&r.step<.9);
 // pictures
 begin('town');const P=lane(g.map,5,30);stand(g.player,P);[['puffcap',-1.5,5],['bramble',0,5.5],['piglet',1.4,5],['stump',.4,8]].forEach(([k,x,d])=>spawn(k,P.x+x,P.z-d));g.ability.use();step([],15);g.ability.fire();step([],40);await pic('solo');
 // a gap 2 wide: the wings fold back
 {const M=g.map;let N=null;for(let x=-89;x<90&&!N;x+=2)for(let z=-89;z<90;z+=2)if(M.solidAt(x-2,z)&&M.solidAt(x+2,z)&&[-4,-2,0,2,4,6].every(d=>!M.solidAt(x,z+d))){N={x,z};break;}S.gap=N;if(N){g.monsters.clear();g.ability.clear();step([],20);stand(g.player,{x:N.x,z:N.z+1});g.ability.wait=0;g.ability.use();step([],40);const c=g.camera;c.position.set(N.x+.5,6,N.z+6);c.lookAt(N.x,.5,N.z);g.render(0);await fetch('/bulwark-gap.png',{method:'POST',body:cv.toDataURL()});}}
 // up the stairs of the mansion
 begin('mansion');{const M=g.map;let U=null;for(let x=-89;x<90&&!U;x+=2)for(let z=89;z>-80;z-=2)if(M.heightAt(x,z)===0&&M.heightAt(x,z-12)>3&&[...Array(15).keys()].every(d=>!M.solidAt(x,z-d)&&!M.solidAt(x-2,z-d)&&!M.solidAt(x+2,z-d)&&Math.abs(M.heightAt(x,z-d)-M.heightAt(x,z-d-1))<1.1)){U={x,z:z+1};break;}S.stairs=U;if(U){stand(g.player,U);g.ability.use();step([],30);await pic('stairs');
  // the Big Top takes a floor more than 1 above your feet for a wall, so everything has to climb along
  g.scene.traverseVisible(o=>{if(o.isInstancedMesh&&o.parent?.children.length===2&&o.parent.parent===g.scene)S.laneTiles=Math.max(S.laneTiles||0,o.count);});
  g.ability.clear();const s1=spawn('puffcap',U.x,U.z-3);g.ability.wait=0;g.ability.use();step([],15);g.ability.fire();let top=0;step([s1],150,()=>{top=Math.max(top,s1.pos.y);});S.stairsPushed=[f2(U.z-3-s1.pos.z),f2(top)];
  const{shoveCame}=await import('./src/bulwark.js');const s2=spawn('puffcap',U.x,U.z-1);step([],2);shoveCame([s2],[[s2.id,s2.pos.x,s2.pos.z,0,-17,.5]]);step([s2],120);S.stairsGuest=[f2(U.z-1-s2.pos.z),f2(s2.pos.y)];
  C.stairs=S.laneTiles>12&&S.stairsPushed[0]>8&&S.stairsPushed[1]>2&&S.stairsGuest[0]>8&&S.stairsGuest[1]>2;}}
 begin('town');
 // co-op: the guest is Thornguard
 quiet();g.setState('menu');const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner&lag='+lag;f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
 const G=()=>f.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest');const h=G().game;h.renderer.setAnimationLoop(null);Object.defineProperty(G().document,'pointerLockElement',{configurable:true,get:()=>h.renderer.domElement});
 document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');document.querySelector('.hero[data-hero=tinker]').click();
 const gd=G().document;gd.getElementById('code').value=g.coop.code;gd.getElementById('join').click();await until(()=>g.coop.mates.size===1,'join');
 gd.querySelector('.hero[data-hero=guard]').click();await until(()=>!g.coop.clashes().length,'another hero');
 document.getElementById('start').click();await until(()=>h.state==='playing','start');quiet();
 stand(h.player,P);g.player.pos.set(P.x+4.5,0,P.z-6);const go=[['puffcap',-1.5,6],['bramble',0,6.5],['piglet',1.3,6],['stump',.4,9],['puffcap',-.8,8]].map(([k,x,d])=>spawn(k,P.x+x,P.z-d));
 const both=async(n,f)=>{for(let i=0;i<n;i++){g.player.hp=1e9;h.player.hp=h.player.maxHp;const A=go.map(m=>m.pos.clone()),B=h.monsters.list.map(m=>[m,m.pos.clone()]);g.step(dt);h.step(dt);
  go.forEach((m,k)=>S.hostStep=Math.max(S.hostStep||0,Math.hypot(m.pos.x-A[k].x,m.pos.z-A[k].z)));B.forEach(([m,p])=>S.guestStep=Math.max(S.guestStep||0,Math.hypot(m.pos.x-p.x,m.pos.z-p.z)));f?.(i);await wait(dt*1000-2);}};
 await both(50);S.hostStep=S.guestStep=0;key(G());await both(20);const mate=[...g.coop.mates.values()][0];C.mateShows=mate.bulwark===1;mouse('mousedown',G());mouse('mouseup',G());
 const hps=go.map(m=>m.hp);let gap=0,hostDizzy=false;await both(50);{const c=g.camera,q=mate?.pos;c.position.set(q.x+4,3,q.z-6);c.lookAt(q.x,.8,q.z);g.render(0);await fetch('/bulwark-coop-host.png',{method:'POST',body:cv.toDataURL()});}await pic('coop-guest',h);C.mateCharges=mate.bulwark===2;
 await both(75,()=>{if(go[3].dizzy)hostDizzy=true;});const pairs=go.map(m=>[m,h.monsters.list.find(x=>x.id===m.id)]);S.pushedBy=pairs.map(([m])=>f2(P.z-m.pos.z));S.dizzy=pairs.map(([m,y])=>[!!m.dizzy,!!y.dizzy]);S.apart=f2(Math.max(...pairs.map(([m,y])=>Math.hypot(m.pos.x-y.pos.x,m.pos.z-y.pos.z))));
 await both(110);C.woke=go.every(m=>!m.stun&&!m.slide&&!m.dizzy)&&h.monsters.list.every(m=>!m.slide&&!m.dizzy);S.hostStep=f2(S.hostStep);S.guestStep=f2(S.guestStep);
 C.coopPushed=S.pushedBy.every(v=>v>19);C.coopDizzy=S.dizzy.every(x=>x[0]&&x[1]);C.coopSmooth=S.hostStep<1&&S.guestStep<.7;C.coopAgree=S.apart<1;C.coopNoDamage=go.every((m,i)=>m.hp===hps[i]);C.mateAway=mate.bulwark===0;
 // the guest against a long train: it spills for both of them alike
 quiet();await both(30);go.length=0;h.ability.wait=0;stand(h.player,P);for(let r=0;r<7;r++)for(let k=0;k<3;k++)go.push(spawn('puffcap',P.x+(k-1)*1.45+Math.sin(r*5+k)*.25,P.z-5-r*1.5));
 g.player.pos.set(P.x+12,0,P.z);await both(40);S.hostStep=S.guestStep=0;key(G());await both(18);mouse('mousedown',G());mouse('mouseup',G());await both(170);
 const two=go.map(m=>[m,h.monsters.list.find(x=>x.id===m.id)]);Object.assign(S,{coopSides:[go.filter(m=>m.pos.x<P.x-2.6).length,go.filter(m=>m.pos.x>P.x+2.6).length],trainApart:f2(Math.max(...two.map(([m,y])=>Math.hypot(m.pos.x-y.pos.x,m.pos.z-y.pos.z)))),trainHost:f2(S.hostStep),trainGuest:f2(S.guestStep)});
 C.coopSpills=S.coopSides.every(n=>n>1);C.coopTrainAgrees=S.trainApart<1&&S.trainHost<1.2&&S.trainGuest<.9;
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/bulwark.json',{method:'POST',body:JSON.stringify(out)});}
