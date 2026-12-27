// Mansion: heights, collision, spring pads, pendulums and gears at fixed clock times, as numbers and pictures. Old and new must agree, except the gears (their start angle is random)
const out={errors:[]};for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,200));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
const T=await import('./vendor/three.module.js');let now=1.7e12;Date.now=()=>now;const g=window.game,R=g.renderer;R.setAnimationLoop(null);g.mapId='mansion';g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;for(let i=0;i<30;i++)g.render(.016);g.monsters.clear();const p=g.player,m=g.map,f=v=>+v.toFixed(4);
R.setSize(1280,720,false);g.camera.aspect=16/9;
const pads=[];for(let x=-81;x<-58;x+=.5)for(let z=-41;z<56;z+=.5){const q=m.springAt(x,z);if(q&&!pads.includes(q))pads.push(q);}out.pads=pads.length;
let hh=0,ch=0;for(let x=-139;x<140;x+=.7)for(let z=-139;z<154;z+=.7){hh=(hh*31+Math.round(m.heightAt(x,z)*100))|0;const q={x,z,y:m.heightAt(x,z)};if((Math.round(x*10)+Math.round(z*10))%3===0){m.collide(q,.45);ch=(ch*31+Math.round(q.x*1000)*7+Math.round(q.z*1000))|0;}for(const y of[-2,1,4,7,11])hh=(hh*31+(m.stopsShot(x,y,z)?1:0))|0;}out.heights=hh;out.collide=ch;
out.pend=[];out.hits=[];out.pad=[];out.gear=[];
const w=new T.Vector3();
for(let i=0;i<40;i++){now+=217;for(const q of pads)if(i%5===0)q.squash=1;g.render(.05);g.scene.updateMatrixWorld();
 out.pend.push(m.shaft.pendulums.map(q=>{q.swing.localToWorld(w.set(0,-q.L,0));return[f(w.x),f(w.y),f(w.z),q.swing.visible];}));
 out.gear.push(m.shaft.gears.map(s=>f(s.spin.rotation.z)));out.pad.push(pads.map(q=>[f(q.coil.scale.x),f(q.coil.scale.y),f(q.drum.position.y),q.x,q.z,q.top,f(q.size)]));
 for(const q of m.shaft.pendulums)for(let x=39;x<53.5;x+=.5)for(const dy of[0,1]){q.cool=0;for(const o of m.shaft.pendulums)o.cool=0;const pl={pos:new T.Vector3(x,m.heightAt(x,q.z)+dy,q.z+(x*10%3-1)*.6),vy:0};out.hits.push(m.hazard(pl,0)?[f(pl.knock.x),pl.vy]:0);}}
out.nHits=out.hits.filter(Boolean).length;
// a real player standing in the way, and one falling on a pad
out.live=[];p.pos.set(46,m.heightAt(46,60),60);p.vy=0;p.knock=null;now=1.7e12;for(let i=0;i<120;i++){now+=33;g.monsters.clear();g.step(.033);if(i%6===0)out.live.push(p.pos.toArray().map(f));}
out.jump=[];const q=pads[3];p.pos.set(q.x,q.top+2,q.z);p.vy=0;p.grounded=false;for(let i=0;i<90;i++){now+=33;g.monsters.clear();g.step(.033);if(i%5===0)out.jump.push([...p.pos.toArray().map(f),f(q.squash)]);}
g.player.hero.root.visible=false;g.map.gates.length;
let n=0;for(const[x,y,z,a,b,c]of[[44,2.8,54,46,3,75],[-69,3.5,-36,-71,4.5,-28]])for(const ms of[0,500,1100]){now=1.7e12+ms;p.pos.set(x,m.heightAt(x,z),z);g.area=m.areaAt(x,z);g.camera.fov=70;g.camera.updateProjectionMatrix();for(let i=0;i<8;i++)g.render(.3);for(const q of pads)q.squash=[.9,.5,.2][n%3];g.camera.position.set(x,y,z);g.camera.lookAt(a,b,c);g.render(.001);g.camera.position.set(x,y,z);g.camera.lookAt(a,b,c);g.render(0);await fetch('/mv-'+(n++)+'.png',{method:'POST',body:R.domElement.toDataURL()});}
out.gl=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}await fetch('/moves.json',{method:'POST',body:JSON.stringify(out)});
