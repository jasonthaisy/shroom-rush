// King's ground stomp and Rubber Band Fizz hop: feet must rise with the body
const out={rows:[],errors:[]};console.error=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' '));
try{while(!window.game||!window.booted) await new Promise(r=>setTimeout(r,50));
 const g=window.game;g.renderer.setAnimationLoop(null);g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.player.hp=g.player.maxHp=1e9;
 const cam=g.camera;for(let i=0;i<30;i++)g.render(.016);
 for(const t of['king','g-king']){g.monsters.clear();const m=g.monsters.spawn(t,g.player.pos.x,g.player.pos.z-7,1,1,null);m.special=0.6;let charged=0,shot=0,after=0;
  for(let i=0;i<260&&after<12;i++){g.step(.016);const r=m.model,b=r.body.position.y,f=r.feet.map(f=>+(f.position.y-f.userData.y).toFixed(3));
   if(m.state==='charge'){charged++;if(charged%10===0)out.rows.push([t,'charge',+b.toFixed(3),...f]);
    if(b>1.15&&!shot){shot=1;cam.position.set(m.pos.x+3,3,m.pos.z+13);cam.lookAt(m.pos.x,3.4,m.pos.z);g.player.hero.root.visible=false;g.render(0);g.render(0);await fetch('/stomp-'+t+'.png',{method:'POST',body:g.renderer.domElement.toDataURL()});}}
   else if(charged){after++;if(after%6===0)out.rows.push([t,'walk',+b.toFixed(3),...f]);}
   g.render(.016);}}
 // fizz hop on a small one
 g.monsters.clear();const p=g.monsters.spawn('puffcap',g.player.pos.x,g.player.pos.z+3,1,1,null);for(let i=0;i<40;i++)g.step(.016);
 out.fizz=!!g.monsters.fizzHit(p,g.player);let mx=0,gap=0;for(let i=0;i<14;i++){g.step(.016);const d=p.model.feet[0].position.y-p.model.feet[0].userData.y;mx=Math.max(mx,d);}out.fizzFeet=+mx.toFixed(2);
}catch(e){out.errors.push(e.stack)}
await fetch('/stomp.json',{method:'POST',body:JSON.stringify(out)});
