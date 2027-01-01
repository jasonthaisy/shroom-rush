// Used by missing.sh: plays both maps with every monster, gun, item, ability and the Rubber Band Fizz; collision fingerprints, errors
import{TYPES}from'./src/monsters.js';import{GUNS}from'./src/weapons.js';import{makeGun}from'./src/models.js';import{ITEMS}from'./src/items.js';const THIRD=ITEMS.shield?'shield':'picnic';
const out={errors:[],did:0};for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(k+' '+a.map(x=>x?.message||String(x)).join(' ').slice(0,300));
addEventListener('error',e=>out.errors.push('page '+e.message));
try{const T0=performance.now();while(!window.game||!window.booted){if(performance.now()-T0>9000)throw Error('no boot');await new Promise(r=>setTimeout(r,50));}
 const g=window.game,R=g.renderer;R.setAnimationLoop(null);
 const grid=()=>{let h=0,n=0;for(let x=-139;x<140;x+=2)for(let z=-139;z<155;z+=2){const s=g.map.solidAt(x,z)?1:0;n+=s;h=(h*31+s)>>>0;}return n+':'+h;};
 const heroes=['guard','ranger','mage','rogue','tinker'];
 for(const map of['town','mansion'])for(let h=0;h<5;h++){if(map==='mansion'&&h>1)break;g.mapId=map;g.ui.hero=heroes[h];g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.player.maxHp=g.player.hp=1e9;for(let i=0;i<8;i++)g.render(.016);
  if(!h)out[map]=grid();const p=g.player,s=n=>{for(let i=0;i<n;i++){g.step(.016);if(i%8===0)g.render(.016);}};
  g.ability.use();g.ability.aiming&&g.ability.fire();s(20);g.items.give(['sticky','squeak',THIRD,'sticky','squeak'][h]);g.items.use();s(20);
  if(h<2){for(const t in TYPES){if((h===1)!==t.startsWith('g-'))continue;g.monsters.clear();const m=g.monsters.spawn(t,p.pos.x,p.pos.z-6,1,1,null);if(!m)continue;m.born=1;out.did++;s(12);if(!m.boss)g.monsters.fizzHit(m,p);s(6);g.hitMonster(m,1e6);s(3);}
   for(const id in GUNS){makeGun(id);p.equip(id);g.guns=[{id,...GUNS[id],clip:GUNS[id].mag,ammo:99}];g.slot=0;g.mouse.fire=g.mouse.clicked=true;s(6);g.mouse.fire=false;}
   for(const t of['sticky','squeak',THIRD,'feather',undefined,undefined])g.drop(p.pos,t);s(8);}}
 for(const x of g.map.gates.filter(x=>!x.sealed&&!x.open))g.map.openGate(x);out.open=grid();out.gl=R.getContext().getError();
}catch(e){out.errors.push(e.stack)}
await fetch('/missing.json',{method:'POST',body:JSON.stringify(out)});
