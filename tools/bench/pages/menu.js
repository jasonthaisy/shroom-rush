// The main menu, pause, sound, controls and game over: every state at three window sizes (nothing cut off, nothing over something
// else), two players with one hero, and names in a room: changed by guest and host, too long, taken, empty, not text.
// run.sh <workdir> new menu local   (miss: without pictures). "bad" must be empty.
const Q=new URLSearchParams(location.search);
if(!Q.has('local'))throw Error('needs local');
if(!Q.has('inner')){
const out={errors:[],bad:[],calls:{}},wait=ms=>new Promise(r=>setTimeout(r,ms));
const hook=(w,n)=>{for(const k of['error','warn'])w.console[k]=(...a)=>{const t=a.map(x=>x?.stack||String(x)).join(' ');if(!/No sculpted|THREE.Clock/.test(t))out.errors.push(n+' '+t.slice(0,250));};w.addEventListener('error',e=>out.errors.push(n+' page '+e.message));};
hook(window,'host');
const until=async(f,n)=>{const T=performance.now();while(!f()){if(performance.now()-T>20000)throw Error('waiting for '+n);await wait(30);}};
const is=(what,got,want)=>{if(String(got)!==String(want))out.bad.push(`${what}: ${got}, not ${want}`);};
const add=async(w,h)=>{const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText=`position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:99;border:0`;document.body.append(f);await until(()=>f.contentWindow.game&&f.contentWindow.booted,'frame');hook(f.contentWindow,w);await f.contentDocument.fonts.ready;return f;};
try{await until(()=>window.game&&window.booted,'host');
 localStorage.removeItem('shroomrush.name');
 // ---------- layout ----------
 const PEOPLE={host:{name:'Giggly Radish',hero:'mage'},a:{name:'Sleepy Caterpillar'.slice(0,16),hero:'guard'},b:{name:'Bouncy Hedgehog',hero:'rogue'},c:{name:'Wobbly Bumblebee',hero:'ranger'},d:{name:'Speedy Pinecone',hero:'tinker'}};
 for(const[w,h]of[[1920,1080],[1366,700],[1000,560]]){const f=await add(w,h),D=f.contentDocument,g=f.contentWindow.game,$=id=>D.getElementById(id);
  const check=(what,sel)=>{const list=[...D.querySelectorAll(sel)].map(e=>[e.id||e.dataset.hero||e.textContent.trim().slice(0,18),e.getBoundingClientRect()]).filter(([,r])=>r.width&&r.height);
   if(!list.length)out.bad.push(`${w} ${what}: nothing to see`);
   for(const[n,r]of list)if(r.left<0||r.top<0||r.right>w+.5||r.bottom>h+.5)out.bad.push(`${w} ${what}: ${n} leaves the window`);
   list.forEach(([n,r],i)=>list.slice(i+1).forEach(([m,q])=>{if(r.left<q.right-1&&q.left<r.right-1&&r.top<q.bottom-1&&q.top<r.bottom-1)out.bad.push(`${w} ${what}: ${n} over ${m}`);}));};
  const MENU='h1 span,#options,#heroname,#herorole,#heroinfo>div,#heroperk,#netnote,#room,#start,#waiting,#host,#joinrow,#leave,#clash,#heroes,#extras,#players .name';
  for(const id of['guard','rogue','tinker']){$('heroes').querySelector(`[data-hero=${id}]`).click();await wait(60);check('alone as '+id,MENU);}
  out.calls[w]=g.renderer.info.render.calls;
  $('heroes').querySelector('[data-hero=mage]').click();$('host').click();await until(()=>g.coop.host(),'room');
  const room=async(what,seats)=>{g.coop.seats=seats;const c=g.coop.clashes();g.ui.cards(g.coop.others,true,c);g.ui.players(seats,'host',c);$('start').disabled=c.length>0;await wait(700);check(what,MENU);is(`${w} ${what}, names`,$('players').children.length,Object.keys(seats).length);};
  await room('two',{host:PEOPLE.host,a:PEOPLE.a});await room('five',PEOPLE);out.calls[w+' five']=g.renderer.info.render.calls;
  await room('clash',{...PEOPLE,b:{...PEOPLE.b,hero:'mage'}});is(w+' clash marks',D.querySelectorAll('#players .clash').length+' '+D.querySelectorAll('.hero.clash').length,'2 1');
  await room('two clashes',{...PEOPLE,b:{...PEOPLE.b,hero:'mage'},d:{...PEOPLE.d,hero:'guard'}});
  $('leave').click();is(w+' left',$('players').children.length,0);
  D.querySelector('#menu .soundbtn').click();check('sound','#sound>*');is(w+' menu behind sound',getComputedStyle($('menu')).visibility,'hidden');$('sounddone').click();
  $('keysbtn').click();check('controls','#controls>*');$('keysdone').click();is(w+' menu again',getComputedStyle($('menu')).visibility,'visible');
  $('start').click();await wait(150);is(w+' stage left',g.player.hero.root.visible,true);
  const HUD=',#leftstack,#rightstack,#ability,#mapbox,#wavebox,#fpsbox';
  g.setState('paused');await wait(60);check('pause','#pause>*'+HUD.replace('#ability,',''));
  g.ui.result(99,1234,99);g.setState('over');await wait(60);check('over','#over>*'+HUD.replace('#ability,',''));
  $('tomenu').click();is(w+' back',g.state,'menu');await wait(100);check('back','#start,#heroes,#heroname');
  f.remove();}
 // ---------- names ----------
 const $=id=>document.getElementById(id),g=window.game;
 $('host').click();await until(()=>g.coop.host(),'room');
 const join=async()=>{const f=await add(960,540),d=f.contentDocument,n=g.coop.mates.size;d.getElementById('code').value=g.coop.code;d.getElementById('join').click();await until(()=>f.contentWindow.game.coop.seats[f.contentWindow.game.coop.myId()]&&g.coop.mates.size===n+1,'join');return f.contentWindow;};
 const A=await join(),B=await join(),idA=A.game.coop.myId(),idB=B.game.coop.myId(),name=(w,id)=>w.game.coop.seats[id]?.name;
 // messages between the frames take longer on a busy computer, so wait for the name and note the slowest
 const comes=async(what,get,want)=>{const T=performance.now(),ok=()=>want instanceof RegExp?want.test(get()):get()===want;while(!ok()&&performance.now()-T<5000)await wait(20);out.slowest=Math.max(out.slowest||0,Math.round(performance.now()-T));if(!ok())out.bad.push(`${what}: ${get()}, not ${want}`);};
 const type=(w,text,key='Enter')=>{w.document.querySelector('#players .me .name').click();const i=w.document.getElementById('myname');i.value=text;i.dispatchEvent(new w.KeyboardEvent('keydown',{code:key,bubbles:true}));};
 is('random name',/^\w+ \w+$/.test(name(window,idA)),true);
 const was=name(window,idA);type(A,'Nope','Escape');await wait(1000);is('Escape keeps the name',name(window,idA),was);
 type(A,'Mike');for(const[n,w]of[['host',window],['A',A],['B',B]])await comes('Mike at '+n,()=>name(w,idA),'Mike');
 is('badge',[...document.querySelectorAll('.who span')].some(e=>e.textContent==='MI'),true);
 type(B,'mike');await comes('taken',()=>name(A,idB),'mike 2');
 type(window,'Mike');await comes('host, taken',()=>name(A,'host'),'Mike 3');
 type(window,'  <b>Ann</b>   Bee ');await comes('signs',()=>name(A,'host'),'bAnnb Bee');
 type(B,'');await comes('empty: random',()=>name(A,idB),/^[A-Z][a-z]+ [A-Z][a-z]+$/);
 // what the host does with names that no text field sent
 const {cleanName,initials,freeName}=await import('./src/names.js');
 is('too long',[...cleanName('x'.repeat(500))].length,16);is('no text',[null,undefined,7,{},[]].map(cleanName).join('|'),'||||');is('controls',cleanName('a\u202eb\u0000c'),'abc');
 is('initials',['Mike','Fuzzy Mushroom','x','Émile'].map(initials),'MI,FM,X,ÉM');is('long and taken',freeName('abcdefghijklmnop',['abcdefghijklmnop']),'abcdefghijklmn 2');
 // typing goes on while others come and go; and the name comes back in the next room
 A.document.querySelector('#players .me .name').click();A.document.getElementById('myname').value='Half';B.document.getElementById('leave').click();await wait(200);is('still typing',A.document.getElementById('myname')?.value,'Half');
 type(window,'Zoe');await comes('Zoe',()=>name(A,'host'),'Zoe');$('leave').click();await until(()=>A.game.coop.role===null,'room closed');is('told why',A.document.getElementById('netnote').textContent,'The host left the room.');
 $('host').click();await until(()=>g.coop.host(),'second room');is('remembered',name(window,'host'),'Zoe');$('leave').click();localStorage.removeItem('shroomrush.name');
}catch(e){out.errors.push('test '+e.stack);}
await fetch('/menu.json',{method:'POST',body:JSON.stringify(out)});}
