// The entrances in the floor, one map (?map=mansion or town): a monster waits just under the boards, floats up once they are gone and ends up on
// the entrance's spot. Every hole measured, kills in the hole, a guest's copy, and pictures: a row per kind (waiting, boards gone, coming up, highest, out).
const out={errors:[],holes:0,bad:[],times:[]},town=new URLSearchParams(location.search).get('map')!=='mansion';
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
addEventListener('error',e=>out.errors.push('page '+e.message));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,cam=g.camera;R.setAnimationLoop(null);g.mapId=town?'town':'mansion';g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();
 const M=g.monsters,p=g.player,map=g.map,holes=map.spawns.filter(s=>!s.wall);out.holes=holes.length;p.hero.root.visible=false;p.maxHp=p.hp=1e9;
 const place=s=>{for(let r=9;r>2;r-=.5)for(let a=0;a<16;a++){const x=s.x+Math.sin(a*.3927)*r,z=s.z+Math.cos(a*.3927)*r;if(!map.solidAt(x,z)&&Math.abs(map.heightAt(x,z)-map.heightAt(s.x,s.z))<.1){p.pos.set(x,map.heightAt(x,z),z);p.vy=0;p.knock=null;return;}}out.bad.push('no place to stand');};
 const come=(type,s,boss)=>{const m=M.spawn(type,s.x,s.z,1,1,boss?null:s);m.hpScale=1;M.comeOut(m,s);return m;};
 const until=(m,f)=>{let t=0;while(!f()&&t<12){g.step(.016);t+=.016;}return t;};
 const kinds=town?[['puffcap'],['stump'],['puffbee',true],['king',true]]:[['cottonsheep'],['gumball'],['flutterbook'],['ticktock',true]];
 for(const[i,s]of holes.entries())for(const[type,free]of kinds){   // free: does not wait for the boards
  M.clear();map.setBoards(s,4);s.timer=0;place(s);const m=come(type,s,free&&type!=='puffbee'),n=i+' '+type,y=map.heightAt(s.x,s.z);let step=0,top=0;const last=m.pos.clone(),end={x:s.x,z:s.z,y};map.collide(end,Math.min(m.r,.9));const shoved=Math.hypot(end.x-s.x,end.z-s.z);   // a boss is pushed clear of a wall close by
  
  if(m.pos.y>y-.3)out.bad.push(n+' starts at '+(m.pos.y-y));
  if(!free){g.step(.016);const w=m.pos.y;if(m.bodyPos().y<y)out.bad.push(n+' cannot be aimed at');const t=until(m,()=>!s.boards);if(Math.abs(t-6.4)>.3)out.bad.push(n+' boards took '+t);if(Math.abs(m.pos.y-w)>.05)out.bad.push(n+' moved while waiting');}
  let t=0;while(m.out&&t<6){last.copy(m.pos);g.step(.016);t+=.016;step=Math.max(step,last.distanceTo(m.pos));top=Math.max(top,m.pos.y-y);}
  out.times.push(+t.toFixed(2));if(m.out)out.bad.push(n+' never came out');if(step>.3+shoved)out.bad.push(n+' jumped '+step);if(top<.4)out.bad.push(n+' floated only '+top);
  if(Math.hypot(m.pos.x-s.x,m.pos.z-s.z)>.3+shoved)out.bad.push(n+' ended off its spot');if(map.solidAt(m.pos.x,m.pos.z))out.bad.push(n+' ended in a wall');
  const from=m.pos.clone();for(let k=0;k<40;k++)g.step(.016);if(!m.fly&&(m.pos.distanceTo(from)<.3||Math.abs(m.pos.y-map.heightAt(m.pos.x,m.pos.z))>1.6))out.bad.push(n+' does not walk on');}
 // three in one hole, sent home in there: the goodbye and the little ones are above the floor
 const split=town?['slime','slimemid']:['matryoshka','matryoshkamid'];
 for(const s of holes.slice(0,8)){M.clear();map.setBoards(s,4);place(s);const y=map.heightAt(s.x,s.z),ms=[0,1,2].map(()=>come(split[0],s));g.step(.016);if(new Set(ms.map(m=>m.out.side)).size<3)out.bad.push('three on one spot');
  for(const m of ms)g.hitMonster(m,1e6);if(ms.some(m=>m.pos.y<y-.01))out.bad.push('goodbye under the floor');const kids=M.list.filter(m=>m.type===split[1]);if(!kids.length||kids.some(k=>k.pos.y<y-.01))out.bad.push('little ones under the floor');}
 // a guest's copy of one that waits: drawn where the host has it
 {const s=holes[0];M.clear();place(s);const m=come(kinds[0][0],s);g.step(.016);m.want=m.pos.clone();const y=m.pos.y;M.follow(.016,p.pos);if(Math.abs(m.pos.y-y)>.01||!m.out)out.bad.push('guest copy moved');M.vanish(m);if(m.pos.y<map.heightAt(s.x,s.z)-.01)out.bad.push('guest goodbye under the floor');}
 const at=(x,z)=>holes.reduce((a,b)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(a.x-x,a.z-z)?b:a);
 const rows=town?[[holes[0],'puffcap'],[holes[1],'g-puffcap'],[holes[6],'stump'],[holes[3],'puffbee',true],[holes[4],'peekamole'],[holes[5],'king',true]]:[[at(-29,-8),'cottonsheep'],[at(-50,-52),'gumball'],[at(-79,-6),'clownsnuffle'],[at(12,141),'tintock'],[at(-8,-52),'flutterbook'],[at(-52,-30),'ticktock',true]];
 const W=400,H=260,c=document.createElement('canvas');c.width=W*5;c.height=H*rows.length;const x=c.getContext('2d');R.setSize(W*2,H*2,false);cam.aspect=W/H;cam.fov=50;cam.updateProjectionMatrix();
 for(const[r,[s,type,free]]of rows.entries()){M.clear();map.setBoards(s,4);s.timer=0;place(s);const m=come(type,s,free),y=map.heightAt(s.x,s.z),dx=p.pos.x-s.x,dz=p.pos.z-s.z,l=Math.hypot(dx,dz);for(let i=0;i<40;i++)g.fx.update(.05);
  const shot=k=>{for(let i=0;i<3;i++){cam.position.set(s.x+dx/l*4.6,y+2.6,s.z+dz/l*4.6);cam.lookAt(s.x,y+.6,s.z);g.render(i?0:.001);}x.drawImage(R.domElement,k*W,r*H,W,H);x.fillStyle='#fff';x.font='16px sans-serif';x.fillText(type+' '+k,k*W+8,r*H+20);};
  if(!free)for(let i=0;i<40;i++)g.step(.016);shot(0);if(!free){map.setBoards(s,0);for(let i=0;i<4;i++)g.step(.016);}shot(1);until(m,()=>!m.out||m.out.d>-.4);shot(2);until(m,()=>!m.out||m.out.d>.45);shot(3);until(m,()=>!m.out);shot(4);}
 await fetch('/holes.png',{method:'POST',body:c.toDataURL()});
 out.time=[Math.min(...out.times),Math.max(...out.times)];delete out.times;out.glError=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}
await fetch('/holes.json',{method:'POST',body:JSON.stringify(out)});
