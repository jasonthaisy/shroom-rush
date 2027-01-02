// The lists on the menu, pause and game over screens: bar on the chosen item; mouse, Tab, arrow keys and Enter; host, guest, same hero; copying the room code.
// run.sh <workdir> new lists local     "bad" must be empty.
const out={errors:[],bad:[],n:0},wait=ms=>new Promise(r=>setTimeout(r,ms));
if(!new URLSearchParams(location.search).has('inner')){
addEventListener('error',e=>out.errors.push(e.message));
const until=async(f,n)=>{const T=performance.now();while(!f()){if(performance.now()-T>20000)throw Error('waiting for '+n);await wait(30);}};
const is=(what,got,want)=>{out.n++;if(String(got)!==String(want))out.bad.push(`${what}: ${got}, not ${want}`);};
const list=w=>[...w.document.querySelectorAll('.list')].find(x=>x.checkVisibility({visibilityProperty:true}));
const on=w=>{const l=list(w),x=l.querySelector('.on');if(!x)return l.classList.contains('none')?'none':'lost';const shown=[...l.children].filter(e=>e.getBoundingClientRect().height);return x.textContent.trim()+(+l.style.getPropertyValue('--n')===shown.indexOf(x)?'':' (bar elsewhere)')+(l.classList.contains('off')?' off':'');};
const key=(w,k)=>(w.document.activeElement||w.document.body).dispatchEvent(new w.KeyboardEvent('keydown',{key:k,code:k,bubbles:true,cancelable:true}));
const over=(w,id,type='pointerenter')=>w.document.getElementById(id).dispatchEvent(new w.PointerEvent(type));
const leave=w=>list(w).dispatchEvent(new w.PointerEvent('pointerleave'));
try{await until(()=>window.game&&window.booted,'host');const g=window.game,$=id=>document.getElementById(id),W=window;
 is('start',on(W),'Play solo');over(W,'host');is('mouse',on(W),'Host co-op');leave(W);is('mouse gone',on(W),'Host co-op');
 key(W,'ArrowDown');is('down',on(W),'Join');is('focus',document.activeElement.id,'join');key(W,'ArrowDown');is('round',on(W),'Play solo');key(W,'ArrowUp');is('up',on(W),'Join');
 over(W,'start');is('mouse after keys',on(W),'Play solo');is('no old focus',document.activeElement===document.body,true);
 $('code').focus();is('typing',on(W),'Join');$('code').value='AB';key(W,'Enter');is('short code',$('netnote').textContent,'Room codes have 5 letters.');$('code').value='';$('code').blur();
 document.querySelector('#menu .soundbtn').click();key(W,'ArrowDown');is('no keys behind sound',document.activeElement.closest?.('.list'),null);$('sounddone').click();
 over(W,'host');key(W,'Enter');await until(()=>g.coop.code&&g.coop.host(),'room by Enter');is('host',on(W),'Start co-op');is('two items',[...list(W).children].filter(e=>e.getBoundingClientRect().height).length,2);
 const hero=document.querySelector('.hero[data-hero=mage]');hero.focus();hero.dispatchEvent(new MouseEvent('click',{detail:1,bubbles:true}));is('a click leaves no focus',document.activeElement===document.body,true);
 // the room code: copied by a click, and what it says when that is not allowed
 let got='',allow=true;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{if(!allow)throw Error('no');got=t;}}});const says=()=>$('copycode').textContent.replace(g.coop.code,'');
 is('five letters',g.coop.code.length,5);$('copycode').click();await wait(50);is('copied',got,g.coop.code);is('says so',says()+$('copycode').classList.contains('copied'),'Copiedtrue');await wait(1700);is('sign back',says()+$('copycode').classList.contains('copied'),'false');
 allow=false;$('copycode').click();await wait(50);is('not allowed',says(),'Could not copy');is('marked instead',getSelection().toString().trim(),g.coop.code);getSelection().removeAllRanges();delete navigator.clipboard;
 const f=document.createElement('iframe');f.src=location.pathname+'?debug&local&inner';f.style.cssText='position:fixed;left:0;top:0;width:1366px;height:700px;z-index:99;border:0';document.body.append(f);await until(()=>f.contentWindow.game&&f.contentWindow.booted,'frame');const G=f.contentWindow,D=G.document;
 over(W,'leave');D.getElementById('code').value=g.coop.code;D.getElementById('code').focus();key(G,'Enter');await until(()=>G.game.coop.seats[G.game.coop.myId()],'join by Enter');
 is('somebody came: choice stays',on(W),'Leave room');is('guest',on(G),'none');D.activeElement.blur();key(G,'Enter');is('Enter leaves nothing',G.game.coop.on(),true);
 over(G,'leave');is('guest, mouse',on(G),'Leave room');leave(G);is('guest, mouse gone',on(G),'none');key(G,'ArrowDown');is('guest, key',on(G),'Leave room');D.activeElement.blur();await wait(20);is('guest, blur',on(G),'none');
 over(W,'start');D.querySelector('.hero[data-hero=mage]').click();await until(()=>g.coop.clashes().length&&G.game.coop.clashes().length,'clash');
 is('same hero',on(W),'Start co-op off');key(W,'Enter');is('cannot start',g.state,'menu');key(W,'ArrowDown');is('past the grey one',on(W),'Leave room');is('guest told',D.getElementById('waiting').textContent,'The host can start once the heroes differ…');
 document.activeElement.blur();D.querySelector('.hero[data-hero=guard]').click();await until(()=>!g.coop.clashes().length,'no clash');over(W,'start');is('again',on(W),'Start co-op');
 key(W,'Enter');is('runs by Enter',g.state,'playing');await until(()=>G.game.state==='playing','guest plays');is('no list in play',list(W),undefined);
 G.game.setState('paused');is('pause',on(G),'Resume');key(G,'ArrowDown');is('pause down',on(G),'Sound');key(G,'ArrowDown');is('pause down',on(G),'Main menu');
 G.game.setState('over');D.getElementById('again').classList.add('hidden');G.game.setState('over');is('over, guest',on(G),'none');
 g.setState('over');is('over, host',on(W),'Play again');document.activeElement.blur();over(W,'tomenu');key(W,'Enter');is('to menu',g.state,'menu');is('to menu',on(W),'Start co-op');
 await until(()=>G.game.state==='menu','guest back');is('guest back',on(G),'none');D.getElementById('leave').click();is('guest left',on(G),'Play solo');
 is('start label',$('start').textContent,'Start co-op');$('leave').click();is('label',$('start').textContent,'Play solo');is('left',on(W),'Play solo');
}catch(e){out.errors.push(e.stack)}
await fetch('/lists.json',{method:'POST',body:JSON.stringify(out)});}
