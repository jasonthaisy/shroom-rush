// Draw calls and triangles at the same spots and headings on either side, then pictures.
// ?map=mansion  ?pics=0  ?cam=name,x,y,z,lookx,looky,lookz;name2,...  (extra or custom pictures)
// ?rooms=bigtop,shaft&step=6 counts at a dense grid inside those areas instead (the standard spots leave out the Big Top)  ?now=1.7e12 stops the wall clock, and so the pendulums
const Q=new URLSearchParams(location.search),mapId=Q.get('map')||'town',out={errors:[],map:mapId,rows:[]};
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(k+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,400));
addEventListener('error',e=>out.errors.push('page '+e.message));
if(Q.get('now')){const now=+Q.get('now');Date.now=()=>now;}
try{const T0=performance.now();while(!window.game||!window.booted){if(performance.now()-T0>8000)throw Error('no boot');await new Promise(r=>setTimeout(r,50));}
 const g=window.game,R=g.renderer,I=R.info,cam=g.camera;R.setAnimationLoop(null);g.mapId=mapId;
 const t0=performance.now();g.newGame();out.newGameMs=Math.round(performance.now()-t0);g.setState('playing');g.waves.empty=true;g.waves.active=true;for(let i=0;i<60;i++)g.render(.016);g.monsters.clear();
 const p=g.player,town=mapId==='town';p.hero.root.visible=false;I.autoReset=false;
 const one=()=>{I.reset();g.render(0);return[I.render.calls,I.render.triangles];};
 // the shadow pass runs every second frame
 const at=(x,z)=>{for(let k=0;k<4;k++){p.pos.set(x,g.map.heightAt(x,z),z);p.yaw=k*Math.PI/2;p.camK=undefined;p.update(.001,{},g.map,false);const a=one(),b=one(),s=a[0]>b[0]?a:b,n=a[0]>b[0]?b:a;out.rows.push([x,z,k,n[0],s[0]-n[0],n[1],s[1]]);}};
 if(Q.get('rooms')){const step=+(Q.get('step')||6);for(const n of Q.get('rooms').split(','))for(let x=-81;x<140;x+=step)for(let z=-139;z<154;z+=step)if(g.map.areaAt(x,z)===n&&!g.map.solidAt(x,z))at(x,z);}
 else if(town){for(let x=-60;x<=60;x+=20)for(let z=-60;z<=60;z+=15)if(!g.map.solidAt(x,z))at(x,z);for(const[x,z]of[[79,-120],[-79,-120],[0,-108],[124,-105],[86,0],[50,30]])at(x,z);}
 else for(let x=-57;x<=57;x+=14)for(let z=-57;z<=132;z+=13)if(!g.map.solidAt(x,z))at(x,z);
 I.autoReset=true;
 const V=town?{square:[1.5,2.6,14,-2,1.6,0],house:[-4,2.3,-3.5,-11,2.6,-11],gate:[2.5,2.2,-11,0,1.6,-19],mill:[0,2.6,-28,-11,4,-40],graveyard:[24,2.6,0,48,1.5,-10],mine:[-22,2.6,0,-48,1.5,-10],pumpkins:[24,2.6,-24,46,1.5,-46],pond:[-24,2.6,22,-46,1.5,46],wheat:[-22,2.6,-22,-46,2.5,-46],grove:[4,2.6,24,-6,2.2,40],shrine:[2,2.2,-64.5,0,1.4,-70],chest:[-52.5,2.1,3,-56,.9,0],creek:[52,2.6,30,70,2.5,30],hollow:[2,2.6,-90,-14,2,-108],caverns:[-40,2.6,-92,-70,2,-115],market:[124,2.8,-104,124,3,-118]}:{};
 if(!town){const{MANSION_AREAS:A}=await import('./src/mansion.js');for(const n in A){const[x0,x1,z0,z1]=A[n],x=(x0+x1)/2,z=z0+3,h=g.map.heightAt(x,z);V[n]=[x+2,h+2.6,z,x,h+1.6,z1];}}
 for(const c of(Q.get('cam')||'').split(';').filter(Boolean)){const[n,...v]=c.split(',');V[n]=v.map(Number);}
 if(Q.get('pics')!=='0'){R.setSize(1600,900,false);cam.aspect=16/9;cam.fov=70;cam.updateProjectionMatrix();
  for(const n in V){const v=V[n];p.pos.set(v[0],g.map.heightAt(v[0],v[2]),v[2]);for(let i=0;i<4;i++){cam.position.set(v[0],v[1],v[2]);cam.lookAt(v[3],v[4],v[5]);g.render(.3);}await fetch('/'+mapId+'-'+n+'.png',{method:'POST',body:R.domElement.toDataURL()});}}
 g.newGame();for(let i=0;i<10;i++)g.render(.016);out.glError=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}
await fetch('/tour.json',{method:'POST',body:JSON.stringify(out)});
