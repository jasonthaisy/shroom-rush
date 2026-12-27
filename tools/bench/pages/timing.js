// Median and 95th percentile frame time (ms, GPU finished) at five heavy spots. Run alone, alternating old and new. ?map=mansion
// ?crowd=kind,kind,... times 100 of them in front of the camera instead: everyone together, then each kind alone. Third number: draw calls
const mapId=new URLSearchParams(location.search).get('map')||'town',out={};
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,gl=R.getContext(),px=new Uint8Array(4);R.setAnimationLoop(null);g.mapId=mapId;
 g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;for(let i=0;i<60;i++)g.render(.016);const p=g.player;g.monsters.clear();const P=Math.PI,s=[p.pos.x,p.pos.z];
 const time=key=>{const t=[];for(let i=0;i<450;i++){const a=performance.now();g.render(0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(i>=50)t.push(performance.now()-a);}t.sort((a,b)=>a-b);out[key]=[+t[200].toFixed(2),+t[380].toFixed(2),R.info.render.calls];};
 const kinds=(new URLSearchParams(location.search).get('crowd')||'').split(',').filter(Boolean);
 if(!kinds.length)for(const[x,z,y]of mapId==='town'?[[0,60,P],[15,45,P/2],[0,0,0],[-79,-120,P/2],[-60,0,P/2]]:[0,1,2,3].map(k=>[...s,k*P/2])){p.pos.set(x,g.map.heightAt(x,z),z);p.yaw=y;p.camK=undefined;p.update(.001,{},g.map,false);
  time([x,z,+y.toFixed(1)]);}
 if(kinds.length){p.pos.set(s[0],g.map.heightAt(...s),s[1]);p.yaw=0;p.camK=undefined;p.update(.001,{},g.map,false);}
 for(const pool of kinds.length>1?[kinds,...kinds.map(k=>[k])]:kinds.length?[kinds]:[]){g.monsters.clear();
  for(let i=0;i<100;i++){const m=g.monsters.spawn(pool[i%pool.length],s[0]+(i%10-4.5)*.9,s[1]+4+(i/10|0)*1.6,1,1,null);m.model.root.scale.setScalar(m.model.scale);}time(pool.length>1?'all':pool[0]);}
}catch(e){out.err=e.stack}
await fetch('/timing.json',{method:'POST',body:JSON.stringify(out)});
