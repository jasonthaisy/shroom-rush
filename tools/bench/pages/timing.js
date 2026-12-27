// Median and 95th percentile frame time (ms, GPU finished) at five heavy spots. Run alone, alternating old and new. ?map=mansion
const mapId=new URLSearchParams(location.search).get('map')||'town',out={};
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,gl=R.getContext(),px=new Uint8Array(4);R.setAnimationLoop(null);g.mapId=mapId;
 g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;for(let i=0;i<60;i++)g.render(.016);const p=g.player;g.monsters.clear();const P=Math.PI,s=[p.pos.x,p.pos.z];
 for(const[x,z,y]of mapId==='town'?[[0,60,P],[15,45,P/2],[0,0,0],[-79,-120,P/2],[-60,0,P/2]]:[0,1,2,3].map(k=>[...s,k*P/2])){p.pos.set(x,g.map.heightAt(x,z),z);p.yaw=y;p.camK=undefined;p.update(.001,{},g.map,false);
  const t=[];for(let i=0;i<450;i++){const a=performance.now();g.render(0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(i>=50)t.push(performance.now()-a);}t.sort((a,b)=>a-b);out[[x,z,+y.toFixed(1)]]=[+t[200].toFixed(2),+t[380].toFixed(2)];}
}catch(e){out.err=e.stack}
await fetch('/timing.json',{method:'POST',body:JSON.stringify(out)});
