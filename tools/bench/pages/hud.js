// The HUD: blocks of health and shield, coins, every gun and hero, reloading, no second gun; and how long one update takes.
// run.sh <workdir> new hud   (miss: names instead of pictures). "bad" must be empty.
const out={errors:[],bad:[]};
for(const k of['error','warn'])console[k]=(...a)=>{const t=a.map(x=>x?.stack||String(x)).join(' ');if(!t.startsWith('No sculpted'))out.errors.push(k+' '+t.slice(0,250));};
addEventListener('error',e=>out.errors.push('page '+e.message));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,$=id=>document.getElementById(id),{GUNS,newGun}=await import('./src/weapons.js'),{HEROES}=await import('./src/classes.js');g.renderer.setAnimationLoop(null);
 await new Promise(r=>setTimeout(r,500));await document.fonts.ready;
 const art=out.art=['guns-ok','icons-ok'].map(c=>$('hud').classList.contains(c)),missing=new URLSearchParams(location.search).get('tag')==='miss';
 const is=(what,got,want)=>{if(String(got)!==String(want))out.bad.push(`${what}: ${got}, not ${want}`);},show=()=>g.ui.update(.016,g),seen=id=>$(id).getBoundingClientRect().width>0;
 const start=hero=>{g.ui.hero=hero;g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;show();};
 // the whole width of the filled blocks, as health and as shield
 const sum=blue=>[...$('hpbar').children].filter(d=>d.classList.contains('shield')===blue).map(d=>parseFloat(d.firstChild.style.width)).reduce((a,b)=>a+b,0);
 is('pictures',art,missing?'false,false':'true,true');
 const inside=what=>{for(const id of['leftstack','rightstack','ability','wavebox','fpsbox','mapbox']){const r=$(id).getBoundingClientRect();if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)out.bad.push(what+': '+id+' leaves the window');}
  if($('hpbar').getBoundingClientRect().right>$('ability').getBoundingClientRect().left)out.bad.push(what+': bar meets ability');};
 for(const h of HEROES){start(h.id);const p=g.player,n=Math.ceil(p.maxHp/25);is(h.id+' blocks',$('hpbar').children.length,n);is(h.id+' full',sum(false),n*100);is(h.id+' second gun',seen('slot2'),false);is(h.id+' icon',seen('abicon'),!missing);is(h.id+' ability name',seen('abname'),missing);
  p.hp=p.maxHp=210;p.maxShield=210;p.shield=210;show();is(h.id+' most blocks',$('hpbar').children.length,18);inside(h.id+' most');
  p.shield=30.2;show();is(h.id+' shield',$('shieldtext').textContent,'+31');is(h.id+' shield blocks',document.querySelectorAll('#hpbar .shield').length,2);p.shield=0;show();is(h.id+' no shield',$('shieldtext').textContent+document.querySelectorAll('#hpbar .shield').length,'0');}
 start('mage');g.player.hp=62.5;show();is('half a block',sum(false),250);is('health',$('hptext').textContent,63);
 {const p=g.player,was=p.maxHp;p.hp=p.maxHp=1e9;show();if($('hpbar').children.length>41)out.bad.push('too many blocks');p.hp=p.maxHp=was;show();}
 is('no gain at the start',$('gain').style.opacity,'0');g.coins+=45;show();g.coins+=5;show();is('gain',$('gain').textContent,'+50');g.coins-=300;show();is('coins',$('coins').textContent,(g.coins).toLocaleString('en-US'));
 for(let i=0;i<150;i++)show();is('gain fades',$('gain').style.opacity,'0');
 for(const id in GUNS){g.guns=[newGun(id),newGun('acorn')];for(const s of[0,1]){g.slot=s;show();is(id+' name',$('gunname').textContent,GUNS[s?'acorn':id].name);is(id+' picture '+s,seen('gun1'),!missing);is(id+' picture of the other '+s,seen('gun2'),!missing);is(id+' name of the other '+s,seen('gun2name'),missing);}g.slot=0;show();inside(id);}
 g.reloading=1;show();is('reloading',$('clip').textContent,'Reloading');g.reloading=0;
 g.ability.wait=6.2;show();is('cooldown',$('abstate').textContent,7);g.ability.wait=0;show();is('ready',$('abstate').textContent+$('ability').className,'ready');
 const T=performance.now();for(let i=0;i<2000;i++){g.player.hp=50+i%50;show();}out.update=+((performance.now()-T)/2000).toFixed(3)+' ms';
}catch(e){out.errors.push(e.stack)}
await fetch('/hud.json',{method:'POST',body:JSON.stringify(out)});
