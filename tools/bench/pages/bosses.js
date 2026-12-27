// Mansion bosses. ?do=acts: every attack in real play with the same random numbers on both sides, so old and new must give the same numbers; pictures; memory.
// ?do=twin: Mirage and her clone at the same spot, every pixel compared (differentPixels must be all 0; withBlob: with her round floor shadow, her one tell)
const todo=(new URLSearchParams(location.search).get('do')||'acts,twin').split(',');
const out={errors:[]};for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(String).join(' ').slice(0,200));
if(todo.includes('acts')){
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
const g=window.game,R=g.renderer,cam=g.camera;R.setAnimationLoop(null);g.mapId='mansion';g.newGame();g.setState('playing');const M=g.monsters;g.waves.empty=true;g.waves.active=true;const p=g.player;p.maxHp=p.hp=1e9;p.yaw=0;
const real=Math.random,seed=n=>{let s=n;Math.random=()=>{if(new Error().stack.includes('generateUUID'))return real();s=(s*16807)%2147483647;return s/2147483647;};};
const tick=(n=1)=>{for(let i=0;i<n;i++){g.step(.016);g.render(.016);}};seed(3);tick(40);const S=p.pos.clone();
const shot=async n=>{g.render(0);g.render(0);await fetch('/act-'+n+'.png',{method:'POST',body:R.domElement.toDataURL()});};
const see=async(n,m,d=10,h=4,ly=1.8,side=.35)=>{const o=cam.position.clone(),q=cam.quaternion.clone(),v=p.hero.root.visible;p.hero.root.visible=false;const y=m.model.root.rotation.y+side;cam.position.set(m.pos.x+Math.sin(y)*d,m.pos.y+h,m.pos.z+Math.cos(y)*d);cam.lookAt(m.pos.x,m.pos.y+ly,m.pos.z);await shot(n);cam.position.copy(o);cam.quaternion.copy(q);p.hero.root.visible=v;};
const F=v=>+v.toFixed(3);
const only=(t,dz,o={})=>{seed(7);M.clear();p.pos.copy(S);p.hp=1e9;p.pushX=p.pushZ=0;const m=M.spawn(t,p.pos.x+.4,p.pos.z+dz,1,1,null);Object.assign(m,o);return m;};
const log=(m,n)=>{const L=[];let hp=p.hp;for(let i=0;i<n;i++){tick();if(p.hp!==hp){L.push([i,F(hp-p.hp)]);hp=p.hp;}}return L;};
for(const q of['','g-']){
 // which attacks come, when, for how long, and what they do to someone who stands still
 let m=only(q+'ticktock',6);const seq=[];let st='walk',hp=p.hp;for(let i=0;i<3600;i++){tick();if(m.state!==st){st=m.state;seq.push([i,st,F(m.stateT),F(m.pos.x-S.x),F(m.pos.z-S.z)]);}if(p.hp!==hp){seq.push([i,'hurt',F(hp-p.hp)]);hp=p.hp;}}out[q+'clock']=seq;
 // what each hand and ring looks like, and where
 for(const[s,T,at]of[['sweep',2.4,[.5,.88,1.3,2.0]],['chime',3.6033,[.35,.9,1.5,2.6]],['cuckoo',1.5,[.35,.75,1.0]],...(q?[['rewindcue',1.6,[.6]]]:[])]){m=only(q+'ticktock',8);tick(60);m.special=99;p.pos.x+=0;m.state=s;m.stateT=T;m.tt={last:'',rewind:14,hit:new Map(),marks:[],fired:false};let i=0;for(const e of at){while(T-m.stateT<e-1e-6&&m.state===s&&i++<400)tick();const A=m.model.arena;A.group.updateMatrixWorld(true);out[q+s+e]=[F(m.stateT),A.hands.map(h=>[h.pivot.visible,F(h.pivot.rotation.y),F(h.bar.scale.z),F(h.tip.position.z)]),A.rings.map(r=>r.visible)];await see(q+s+at.indexOf(e),m,s==='cuckoo'?8:13,s==='cuckoo'?4.2:7,s==='cuckoo'?2.4:1,s==='cuckoo'?.5:.35);if(e===at[1]&&s!=='cuckoo')await shot(q+s+'-play');}}
 // Mirage: clones, glare, swap
 m=only(q+'mirage',8);const s2=[];st='walk';hp=p.hp;let n=0;for(let i=0;i<4200;i++){tick();const k=M.list.filter(o=>o.fake).length;if(k!==n){s2.push([i,'clones',k]);n=k;}if(m.state!==st){st=m.state;s2.push([i,st,F(m.stateT),F(m.pos.x-S.x),F(m.pos.z-S.z)]);}if(p.hp!==hp){s2.push([i,'hurt',F(hp-p.hp)]);hp=p.hp;}}out[q+'mirror']=s2;
 for(const[s,at]of[['glare',[.1,.6,1.1]],['swapcue',[.5,1.1,1.4]]]){m=only(q+'mirage',8);tick(60);m.mm={clone:99,glare:99,swap:99};m.state=s;m.stateT=1.5;for(const e of at){let i=0;while(1.5-m.stateT<e&&m.state===s&&i++<200)tick();await see(q+s+at.indexOf(e),m,8.5,3.4,1.9);}}
 m=only(q+'mirage',9);tick(60);m.mm={clone:0,glare:99,swap:99};tick(50);out[q+'cloneAt']=M.list.map(o=>[o.kind,F(o.pos.x-S.x),F(o.pos.z-S.z)]);await see(q+'clones',m,13,5,1.6,0);if(q){let i=0;while(!M.shots.length&&i++<300)tick();tick(6);out.shards=M.shots.map(s=>s.look);await see('g-shards',m,13,5,1.6,.3);}
 const k=M.list.find(o=>o.fake);g.hitMonster(k,1);tick();out[q+'broke']=!M.list.includes(k)&&!k.model.root.parent;g.hitMonster(m,m.maxHp*9);tick(2);out[q+'left']=[M.list.length];await see(q+'mirrorend',m,9,3,1.8);tick(120);out[q+'goneM']=!m.model.root.parent;
 m=only(q+'ticktock',7);tick(60);m.state='chime';m.stateT=2.6;m.special=9;m.tt={last:'',rewind:14,hit:new Map(),marks:[]};tick(10);g.hitMonster(m,m.maxHp*9);tick(2);out[q+'endT']=[m.model.arena.group.visible,M.list.length];await see(q+'clockend',m,9,3,1.8);tick(120);out[q+'goneT']=!m.model.root.parent;
}
// repeated fights: memory
const I=R.info,mem=[];for(let k=0;k<6;k++){for(const t of['ticktock','g-ticktock','mirage','g-mirage']){const m=only(t,7);tick(20);if(t.includes('tick')){m.state='sweep';m.stateT=2.4;m.tt={last:'',rewind:14,hit:new Map(),marks:[]};tick(80);m.state='chime';m.stateT=3.6;tick(120);}else{m.mm={clone:0,glare:99,swap:99};tick(20);m.state='glare';m.stateT=1.5;tick(60);}g.hitMonster(m,1e9);tick(90);}M.clear();tick(120);mem.push([I.memory.geometries,I.memory.textures,g.scene.children.length,I.programs.length]);}out.mem=mem;
Math.random=real;out.gl=R.getContext().getError();
}catch(e){out.errors.push(e.stack);}}
if(todo.includes('twin')){
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
const g=window.game,R=g.renderer,cam=g.camera;R.setAnimationLoop(null);g.mapId='mansion';g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;const p=g.player,M=g.monsters;for(let i=0;i<40;i++)g.render(.016);M.clear();p.hero.root.visible=false;
const{animateMonster,farewell}=await import('./src/animate.js');const x=0,z=28,y=g.map.heightAt(x,z),S=g.scene,gl=R.getContext(),W=R.domElement.width,H=R.domElement.height;R.shadowMap.autoUpdate=true;
const read=()=>{R.shadowMap.needsUpdate=true;R.render(S,cam);const a=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
const shot=async n=>{R.render(S,cam);await fetch('/twin-'+n+'.png',{method:'POST',body:R.domElement.toDataURL()});};
const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n;};
const poses={walk:{},step:{age:.35},blink:{blink:-.05},bump:{squash:1},born:{born:.2},bonk:{cool:.95},squash:{squash:.6},stun:{stun:1},shrunk:{sink:.4}};
const looks={front:[0,1],side:[1,.05],back:[0,-1],slant:[.7,.7]};
for(const q of['','g-']){const r=[],b=[];for(const pn in poses)for(const ln in looks){
 const one=(t)=>{M.clear();const m=M.spawn(q+t,x,z,1,1,null);Object.assign(m,{born:1,age:1,blink:3,cool:0,squash:0,state:'walk',special:9},poses[pn]);const L=looks[ln];animateMonster(m,0,{x:x+L[0]*50,z:z+L[1]*50});if(m.sink)m.model.root.scale.multiplyScalar(m.sink);return m;};
 cam.position.set(x+1,y+2.6,z+6);cam.lookAt(x,y+1.8,z);
 let m=one('mirage');const blob=m.model.shadow;blob.visible=false;const A=read();blob.visible=true;const A2=read();if(ln==='slant'&&pn==='walk')await shot(q+'real');m=one('mirageclone');const B=read();if(ln==='slant'&&pn==='walk')await shot(q+'clone');r.push(diff(A,B));b.push(diff(A2,B));}
 M.clear();const none=read();const m=M.spawn(q+'mirageclone',x,z,1,1,null);m.born=1;animateMonster(m,0,{x,z:99});out[q+'seen']=diff(none,read());out[q+'differentPixels']=r;out[q+'withBlob']=[Math.min(...b),Math.max(...b)];
 let c=[];for(const t of['mirage','mirageclone']){M.clear();const m=M.spawn(q+t,x,z,1,1,null),L=[];m.model.root.traverseVisible(o=>{if(o.isMesh)L.push(o.castShadow,o.receiveShadow,o.renderOrder,o.geometry.uuid.slice(0,4));});c.push(L.length/4+':'+L.filter((v,i)=>i%4===0&&v).length+' casting');}out[q+'meshes']=c;}
out.gl=gl.getError();
}catch(e){out.errors.push(e.stack);}}
await fetch('/bosses.json',{method:'POST',body:JSON.stringify(out)});
