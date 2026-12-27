// The mansion's entrances in the walls: a monster waits inside, walks out and ends up on the entrance's spot. Every one of them measured,
// kills on the way out, and pictures: a row per entrance (waiting, boards gone, half way, out).
const out={errors:[],walls:0,bad:[],times:[]};
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
addEventListener('error',e=>out.errors.push('page '+e.message));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,cam=g.camera;R.setAnimationLoop(null);g.mapId='mansion';g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();
 const M=g.monsters,p=g.player,map=g.map,walls=map.spawns.filter(s=>s.wall);out.walls=walls.length;p.hero.root.visible=false;p.maxHp=p.hp=1e9;
 const place=(s,far=9)=>{const w=s.wall;p.pos.set(s.x+w.nx*(far-w.gap),0,s.z+w.nz*(far-w.gap));p.pos.y=map.heightAt(p.pos.x,p.pos.z);};
 const come=(type,s,boss)=>{const m=M.spawn(type,s.x,s.z,1,1,boss?null:s);m.hpScale=1;M.comeOut(m,s);return m;};
 const deep=(m,s)=>(m.pos.x-s.x)*s.wall.nx+(m.pos.z-s.z)*s.wall.nz+s.wall.gap;   // distance from the wall
 const until=(m,f)=>{let t=0;while(!f()&&t<12){g.step(.016);t+=.016;}return t;};
 for(const[i,s]of walls.entries())for(const[type,boss]of[['cottonsheep'],['gumball'],['flutterbook'],['ticktock',true]]){
  M.clear();map.setBoards(s,4);s.timer=0;place(s);const m=come(type,s,boss),n=i+' '+type;let step=0,last=m.pos.clone();
  if(!boss){g.step(.016);if(deep(m,s)>0.36)out.bad.push(n+' waits at '+deep(m,s));const t=until(m,()=>!s.boards);if(Math.abs(t-6.4)>.3)out.bad.push(n+' boards took '+t);}
  let t=0;while(m.out&&t<6){last.copy(m.pos);g.step(.016);t+=.016;step=Math.max(step,last.distanceTo(m.pos));}
  out.times.push(+t.toFixed(2));if(m.out)out.bad.push(n+' never came out');if(step>.3)out.bad.push(n+' jumped '+step);
  if(Math.hypot(m.pos.x-s.x,m.pos.z-s.z)>.3)out.bad.push(n+' ended '+Math.hypot(m.pos.x-s.x,m.pos.z-s.z)+' off');if(map.solidAt(m.pos.x,m.pos.z))out.bad.push(n+' ended in a wall');
  const from=m.pos.clone();for(let k=0;k<30;k++)g.step(.016);if(type!=='flutterbook'&&m.pos.distanceTo(from)<.3)out.bad.push(n+' does not walk on');}
 // three at one hole; killed inside the wall: the little ones and the drop belong in the room
 out.kills=[];const luck=Math.random;for(const s of walls){M.clear();map.setBoards(s,4);place(s);const ms=[0,1,2].map(()=>come('matryoshka',s));g.step(.016);
  if(new Set(ms.map(m=>m.out.side)).size<3)out.bad.push('three on one spot');const old=g.drops.length;Math.random=()=>0;for(const m of ms)g.hitMonster(m,1e6);Math.random=luck;
  const kids=M.list.filter(m=>m.type==='matryoshkamid'),stuck=[...kids.map(k=>k.pos),...g.drops.slice(old).map(d=>d.mesh.position)].filter(v=>map.solidAt(v.x,v.z));
  out.kills.push([kids.length,g.drops.length-old]);if(stuck.length)out.bad.push('left in the wall: '+stuck.length);}
 // a shot from the room at one that waits
 {const s=walls[0];M.clear();map.setBoards(s,4);place(s);const m=come('cottonsheep',s);g.step(.016);const c=m.bodyPos();let v=c.clone();v.x+=s.wall.nx*m.bodyR;v.z+=s.wall.nz*m.bodyR;out.shootable=!map.stopsShot(v.x,v.y,v.z);}
 const rows=[['hole',walls[0],'cottonsheep'],['golem',walls[4],'gumball'],['boss',walls[6],'ticktock',true],['window',walls[9],'flutterbook'],['window2',walls[8],'jackbox'],['flap',walls.find(s=>s.x===-79.5),'clownsnuffle'],['bunker',walls.at(-1),'tintock']];
 const W=480,H=300,c=document.createElement('canvas');c.width=W*4;c.height=H*rows.length;const x=c.getContext('2d');R.setSize(W*2,H*2,false);cam.aspect=W/H;cam.fov=55;cam.updateProjectionMatrix();
 for(const[r,[name,s,type,boss]]of rows.entries()){M.clear();for(const d of g.drops.splice(0))g.scene.remove(d.mesh);map.setBoards(s,boss?0:4);s.timer=0;place(s);const m=come(type,s,boss),w=s.wall,y=map.heightAt(s.x,s.z);for(let i=0;i<40;i++)g.fx.update(.05);
  const shot=k=>{for(let i=0;i<3;i++){cam.position.set(s.x+w.nx*4.6+w.nz*2.6,y+2.4,s.z+w.nz*4.6-w.nx*2.6);cam.lookAt(s.x-w.nx*1.5,y+1.7,s.z-w.nz*1.5);g.render(.3);}x.drawImage(R.domElement,k*W,r*H,W,H);x.fillStyle='#fff';x.font='16px sans-serif';x.fillText(name+' '+k,k*W+8,r*H+20);};
  if(!boss)for(let i=0;i<40;i++)g.step(.016);shot(0);map.setBoards(s,0);for(let i=0;i<18;i++)g.step(.016);shot(1);until(m,()=>!m.out||m.out.d>1.1);shot(2);until(m,()=>!m.out);shot(3);}
 await fetch('/entrances.png',{method:'POST',body:c.toDataURL()});
 out.time=[Math.min(...out.times),Math.max(...out.times)];delete out.times;out.glError=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}
await fetch('/entrances.json',{method:'POST',body:JSON.stringify(out)});
