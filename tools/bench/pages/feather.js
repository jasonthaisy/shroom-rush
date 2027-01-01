// The Wake-up Feather with a host and two guests (inner frames): every pairing, the text and the chime, 3 seconds of safety, and waking with E as before.
// The query must contain local, or the page would contact the public co-op server; the inner frames get it too. Every check must be true.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],checks:{},info:{}},ck=out.checks,T=performance.now();const hook=(w,n)=>{for(const k of['error','warn']){w.console[k]=(...a)=>out.errors.push(n+' '+a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));}w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,n)=>{while(!f()){if(performance.now()-T>150000)throw Error('waiting for '+n);await wait(20);}};
try{await until(()=>window.game&&window.booted,'host');
 const g=game,all=[g];g.renderer.setAnimationLoop(null);
 const run=async sec=>{for(let i=0;i<sec/.05-1e-6;i++){for(const x of all)x.step(.05);await wait(5);}};
 const settle=async f=>{for(let k=0;k<80&&!f();k++){await run(.05);await wait(10);}return !!f();};
 const calm=x=>{x.waves.empty=true;x.waves.active=true;};
 const add=async hero=>{const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:960px;height:540px;border:0';document.body.append(f);
  const G=()=>f.contentWindow;await until(()=>G().game&&G().booted,'guest');hook(G(),'guest '+hero);const m=g.coop.mates.size,d=G().document;d.getElementById('code').value=g.coop.code;d.getElementById('join').click();await until(()=>g.coop.mates.size===m+1,'join');d.querySelector(`.hero[data-hero=${hero}]`).click();await until(()=>!g.coop.clashes().length,'hero');return G();};
 document.getElementById('host').click();await until(()=>g.coop.code&&g.coop.host(),'room');
 const A=await add('tinker'),B=await add('rogue');document.getElementById('start').click();
 await until(()=>A.game.state==='playing'&&B.game.state==='playing','start');const a=A.game,b=B.game;
 for(const x of[a,b]){x.renderer.setAnimationLoop(null);all.push(x);}all.forEach(calm);g.monsters.clear();await run(.5);
 const W=new Map([[g,window],[a,A],[b,B]]),N=new Map([[g,'host'],[a,'guestA'],[b,'guestB']]);
 const key=(x,code='KeyF')=>{const w=W.get(x);w.dispatchEvent(new w.KeyboardEvent('keydown',{code,bubbles:true}));w.dispatchEvent(new w.KeyboardEvent('keyup',{code,bubbles:true}));};
 const msg=x=>W.get(x).document.getElementById('msg').textContent;
 const sleepNow=async x=>{x.player.shield=0;x.hurt(1e6);await run(.05);return settle(()=>x.player.down&&all.filter(y=>y!==x).every(y=>[...y.coop.mates.values()].some(m=>m.down)));};
 const reset=async()=>{for(const x of all){x.setState('playing');if(x.player.down)x.coop.host()?g.coop.wake('host'):g.coop.wake([...g.coop.mates.values()].find(m=>m.hero===x.player.info.id).id);x.items.held=null;}await settle(()=>all.every(x=>!x.player.down&&[...x.coop.mates.values()].every(m=>!m.down)));for(const x of all)x.player.hp=x.player.maxHp;};
 // who hears the chime, and every text shown
 const heard=new Map(),said=new Map();for(const x of all){const w=W.get(x),{sfx}=await w.eval("import(new URL('src/audio.js',location.href).href)");heard.set(x,0);said.set(x,[]);const was=sfx.feather,show=x.ui.message;sfx.feather=()=>{heard.set(x,heard.get(x)+1);was();};x.ui.message=(m,...r)=>{said.get(x).push(m);show(m,...r);};}
 const fresh=()=>all.forEach(x=>{heard.set(x,0);said.set(x,[]);}),NAME=new Map([[g,'Thornguard'],[a,'Tinker'],[b,'Quickfinger']]);
 const place=spots=>all.forEach((x,i)=>{const[px,pz]=spots[i];x.player.pos.set(px,x.map.heightAt(px,pz),pz);x.player.safe=0;});
 const far=[[0,10],[6,10],[-6,10]];
 for(const user of all)for(const s of all)if(user!==s){await reset();place(far);await run(.4);const n=N.get(user)+' wakes '+N.get(s);
  ck[n+': asleep']=await sleepNow(s);g.drop({x:user.player.pos.x,y:user.player.pos.y,z:user.player.pos.z},'feather');
  ck[n+': picked up']=await settle(()=>user.items.held==='feather');await run(.2);fresh();
  key(user);key(user);ck[n+': awake']=await settle(()=>!s.player.down)&&Math.abs(s.player.hp-s.player.maxHp/2)<1e-6;const safe=s.player.safe;ck[n+': safe']=safe>2.8&&safe<=3;
  const line=NAME.get(user)+' revived '+NAME.get(s)+'!';ck[n+': text for all, once']=await settle(()=>all.every(x=>said.get(x).length))&&(await run(.4),all.every(x=>said.get(x).join()===line));
  ck[n+': chime for the two']=all.every(x=>heard.get(x)===(x===user||x===s?1:0));ck[n+': used up']=user.items.held===null&&!user.items.waking;
  s.hurt(1e6);ck[n+': no damage']=!s.player.down&&s.player.hp>0;s.player.safe=0;ck[n+': then damage']=await sleepNow(s);}
 // a real crowd around the sleeper: nothing for 3 seconds, then it hurts again
 for(const who of[g,a]){await reset();g.monsters.clear();const u=who===g?a:g;place([[0,10],[3,10],[-25,10]]);await run(.3);await sleepNow(who);
  for(let i=0;i<8;i++){const k=i/8*6.28,m=g.monsters.spawn('slime',who.player.pos.x+Math.cos(k)*1.5,who.player.pos.z+Math.sin(k)*1.5,12,1,null);if(m)m.born=1;}
  const max=u.player.maxHp;u.player.maxHp=u.player.hp=1e9;await run(.3);u.items.give('feather');key(u);await settle(()=>!who.player.down);const hp=who.player.hp;let t=0,first=0;while(t<12&&!who.player.down){await run(.05);t+=.05;if(!first&&who.player.hp<hp)first=t;}
  out.info['crowd '+N.get(who)]={firstHit:+first.toFixed(2),asleep:+t.toFixed(2)};ck['crowd '+N.get(who)]=first>=2.85;u.player.maxHp=u.player.hp=max;}
 g.monsters.clear();
 // waking with E, and at the end of a wave: as before, no safety and no chime
 for(const[user,s]of[[g,a],[a,g],[b,a]]){const n='E: '+N.get(user)+' wakes '+N.get(s);await reset();place(far);s.player.pos.copy(user.player.pos);s.player.pos.x+=1;await run(.5);await sleepNow(s);await run(.3);fresh();
  const w=W.get(user);w.dispatchEvent(new w.KeyboardEvent('keydown',{code:'KeyE'}));let t=0;while(t<4&&s.player.down){await run(.05);t+=.05;}w.dispatchEvent(new w.KeyboardEvent('keyup',{code:'KeyE'}));
  ck[n]=!s.player.down&&!(s.player.safe>0)&&said.get(s).join()==='You are awake again!'&&all.every(x=>!heard.get(x));const hp=s.player.hp;s.hurt(5);ck[n+', can be hurt']=s.player.hp===hp-5;}
 await reset();await sleepNow(a);g.coop.wake([...g.coop.mates.values()].find(m=>m.hero==='tinker').id);ck.waveEnd=await settle(()=>!a.player.down)&&!(a.player.safe>0);
 // two asleep: one of them, at random
 const won={host:0,guestB:0};for(let i=0;i<16;i++){await reset();g.player.safe=b.player.safe=0;place(far);g.hurt(1e6);b.hurt(1e6);await settle(()=>[...a.coop.mates.values()].every(m=>m.down));a.items.give('feather');key(a);await settle(()=>!a.items.held);await run(.3);if(g.player.down===b.player.down)out.errors.push('not exactly one woken');won[g.player.down?'guestB':'host']++;}
 out.info.random=won;ck.random=won.host>0&&won.guestB>0;
 // kept when it wakes nobody: nobody asleep, or someone else was faster
 await reset();a.items.give('feather');fresh();key(a);ck.keptIfNobody=a.items.held==='feather'&&said.get(a).join()==='Nobody needs waking';
 g.player.safe=0;await sleepNow(g);g.coop.wake('host');fresh();key(a);await run(.5);ck.keptIfTooLate=a.items.held==='feather'&&all.every(x=>!said.get(x).length);
 await run(3);g.player.safe=0;await sleepNow(g);key(a);ck.worksAgain=await settle(()=>!g.player.down&&!a.items.held);
 // a pause screen on the sleeper does not stop it
 await reset();a.player.safe=0;await sleepNow(a);a.setState('paused');g.items.give('feather');key(g);ck.sleeperPaused=await settle(()=>!a.player.down);a.setState('playing');
}catch(e){out.errors.push('test '+e.stack);}
out.failed=Object.keys(ck).filter(k=>ck[k]!==true);out.seconds=Math.round((performance.now()-T)/1000);await fetch('/feather.json',{method:'POST',body:JSON.stringify(out,null,1)});}
