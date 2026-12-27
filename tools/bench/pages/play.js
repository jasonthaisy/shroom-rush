// Town rules: collision grid fingerprint (must match the old side), gates open and return, memory over four new games, mansion start counts
const Q=new URLSearchParams(location.search),tag=Q.get('tag');const out={errors:[]};
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(k+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,250));
addEventListener('error',e=>out.errors.push('page '+e.message));
try{const T0=performance.now();while(!window.game||!window.booted){if(performance.now()-T0>8000)throw Error('no boot');await new Promise(r=>setTimeout(r,50));}
 const g=window.game,R=g.renderer,I=R.info,cam=g.camera;R.setAnimationLoop(null);
 const grid=()=>{let h=0,n=0;for(let x=-139;x<140;x+=2)for(let z=-139;z<140;z+=2){const s=g.map.solidAt(x,z)?1:0;n+=s;h=(h*31+s)>>>0;}return n+':'+h;};
 const start=()=>{g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;for(let i=0;i<20;i++)g.render(.016);};
 const mem=[];for(let i=0;i<4;i++){start();mem.push([I.memory.geometries,I.memory.textures]);}out.mem=mem;
 for(const map of['town','mansion']){g.mapId=map;start();g.render(0);g.scene.traverse(o=>{if(o.isMesh&&![].concat(o.material).every(m=>m?.isMaterial))out.errors.push('a mesh without a real material is invisible: '+map+' '+(o.name||o.geometry.type));});}g.mapId='town';start();
 out.grid=grid();out.gates=g.map.gates.length;out.sealed=g.map.gates.filter(x=>x.sealed).length;
 const all=g.map.gates.filter(x=>!x.sealed&&!x.open),before=all.map(x=>!!x.mesh.parent);for(const x of all)g.map.openGate(x);
 out.opened=all.length;out.shownBefore=before.every(Boolean);out.goneAfter=all.every(x=>!x.mesh.parent);out.gridOpen=grid();
 for(let i=0;i<20;i++){g.step(.016);g.render(.016);}
 start();out.gatesBack=g.map.gates.every(x=>x.sealed||x.mesh.parent);out.gridAgain=grid();
 g.mapId='mansion';start();I.autoReset=false;const c=()=>{I.reset();g.render(0);return[I.render.calls,I.render.triangles]};const rows=[];for(let k=0;k<4;k++){g.player.yaw=k*Math.PI/2;g.player.camK=undefined;g.player.update(.001,{},g.map,false);const a=c(),b=c();rows.push([Math.min(a[0],b[0]),Math.max(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[1],b[1])]);}out.mansion=rows;I.autoReset=true;
 g.mapId='town';start();out.glError=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}
await fetch('/play.json',{method:'POST',body:JSON.stringify(out)});
