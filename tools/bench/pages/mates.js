// Teammates in a run: the names over their heads and their marks on the map, with a host and two guests. Pictures: mates.png (from the host), mates-q.png (the three capital Qs).
// The query must contain local, or the page would contact the public co-op server; the inner frames get it too. "bad" and "errors" must be empty.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],bad:[]},wait=ms=>new Promise(r=>setTimeout(r,ms));
const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>{const t=a.map(x=>x?.stack||String(x)).join(' ');if(!/No sculpted|THREE.Clock/.test(t))out.errors.push(n+' '+t.slice(0,250));};w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');
const is=(what,got,want)=>{if(String(got)!==String(want))out.bad.push(`${what}: ${got}, not ${want}`);};
try{const until=async(f,n)=>{const T=performance.now();while(!f()){if(performance.now()-T>20000)throw Error('waiting for '+n);await wait(30);}};
 await until(()=>window.game&&window.booted,'host');
 const {mateColor}=await import('./src/mates.js'),g=game,all=[g];g.renderer.setAnimationLoop(null);localStorage.removeItem('shroomrush.name');
 const add=async hero=>{const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;z-index:99;border:0';document.body.append(f);
  await until(()=>f.contentWindow.game&&f.contentWindow.booted,'guest');const w=f.contentWindow;hook(w,hero);w.game.renderer.setAnimationLoop(null);
  w.document.querySelector(`.hero[data-hero=${hero}]`).click();w.document.getElementById('code').value=g.coop.code;w.document.getElementById('join').click();await until(()=>w.game.coop.seats[w.game.coop.myId()],'seat');all.push(w.game);return w;};
 const run=async n=>{for(let i=0;i<n;i++){for(const x of all){x.step(.05);x.render(.016);}await wait(15);}};
 const names=w=>[...w.document.querySelectorAll('#mates div')].map(e=>e.textContent).sort().join();
 const shown=w=>[...w.document.querySelectorAll('#mates div:not(.hidden)')].length;
 // how many pixels of the map have this colour
 const count=(w,hex)=>{const c=w.document.getElementById('minimap'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));let n=0;for(let i=0;i<d.length;i+=4)if(Math.abs(d[i]-v[0])+Math.abs(d[i+1]-v[1])+Math.abs(d[i+2]-v[2])<6)n++;return n;};
 // alone: no names, no colours
 document.querySelector('.hero[data-hero=mage]').click();document.getElementById('host').click();await until(()=>g.coop.host(),'room');
 const A=await add('tinker'),B=await add('rogue');
 is('names in the lobby',names(window),'');
 document.getElementById('grief').checked=true;document.getElementById('start').click();await until(()=>all.every(x=>x.state==='playing'),'start');
 for(const x of all){x.waves.empty=true;x.waves.active=true;x.player.maxHp=x.player.hp=1e9;}
 const put=(x,px,pz,yaw)=>{x.player.pos.set(px,x.map.heightAt(px,pz),pz);x.player.yaw=yaw;x.player.pitch=-.08;};
 const place=()=>{put(g,0,16,Math.PI);put(A.game,-2.5,9,Math.PI);put(B.game,3,8,Math.PI/2);};
 place();await run(20);place();await run(8);
 is('host sees',names(window),'Quickfinger,Tinker');is('Tinker sees',names(A),'Quickfinger,Starcaller');is('on the screen',shown(window),2);
 for(const[w,n]of[[window,'host'],[A,'Tinker'],[B,'Quickfinger']])for(const h of['mage','tinker','rogue'])if(count(w,mateColor(h))<20)out.bad.push(`${h} is not on the map of ${n}`);
 const tagOf=(w,t)=>[...w.document.querySelectorAll('#mates div')].find(e=>e.textContent===t);
 is('colour',getComputedStyle(tagOf(window,'Tinker')).color,'rgb(255, 143, 208)');is('upright',getComputedStyle(tagOf(window,'Tinker')).fontStyle,'normal');
 // the name is right over the head
 {const b=tagOf(window,'Tinker').getBoundingClientRect(),m=[...g.coop.mates.values()].find(m=>m.hero==='tinker'),v=m.pos.clone();v.y+=2.35;v.project(g.camera);out.off=[+(b.left+b.width/2-(v.x+1)/2*innerWidth).toFixed(1),+(b.bottom-(1-v.y)/2*innerHeight).toFixed(1)];if(Math.hypot(...out.off)>3)out.bad.push('name is off by '+out.off);}
 const mini=()=>document.getElementById('minimap').toDataURL(),pics=[mini()];
 // asleep: the mark changes and turning round keeps the letters upright
 B.game.player.down=true;await run(10);pics.push(mini());put(g,0,16,Math.PI/2);await run(4);pics.push(mini());
 if(count(window,mateColor('rogue'))<20)out.bad.push('no Zz on the map');
 // behind the camera: no name
 put(g,0,16,0);await run(6);is('names behind me',shown(window),0);
 put(g,0,16,Math.PI);await run(6);
 // the picture: the game, the names, the map, each enlarged
 g.render(0);const shot=g.renderer.domElement.toDataURL();
 const draw=async(src,x,...r)=>{const i=new Image();i.src=src;await i.decode();x.imageSmoothingEnabled=false;x.drawImage(i,...r);};
 const c=document.createElement('canvas');c.width=1440;c.height=480+810;const x=c.getContext('2d');for(let i=0;i<3;i++)await draw(pics[i],x,i*480,0);
 await draw(shot,x,0,480,1440,810);
 await fetch('/mates.png',{method:'POST',body:c.toDataURL()});
 {const q=document.createElement('canvas');q.width=900;q.height=130;const y=q.getContext('2d');y.fillStyle='#1a1f2a';y.fillRect(0,0,900,130);y.fillStyle='#fff';let X=20;for(const f of["italic 700 80px 'Barlow Condensed'","700 80px 'Barlow Condensed'","500 80px Barlow"]){await document.fonts.load(f,'QO');y.font=f;y.fillText('QOQuee',X,90);X+=300;}await fetch('/mates-q.png',{method:'POST',body:q.toDataURL()});}
 // someone leaves: their name goes
 B.game.coop.leave();all.pop();await until(()=>{for(const x of all){x.step(.05);x.render(.016);}return g.coop.mates.size===1;},'leaving');is('after leaving',names(window),'Tinker');
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/mates.json',{method:'POST',body:JSON.stringify(out)});}
