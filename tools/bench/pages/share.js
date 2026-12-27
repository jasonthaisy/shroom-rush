// The picture that chat apps show with a link to the game: heroes and monsters in the square, with the title.
// run.sh <workdir> new share, then: sips -s format jpeg -s formatOptions 85 <workdir>/new/share.png --out assets/icon/share.jpg
import{makeGun}from'./src/models.js';import{makeHero,createHeroAnimator}from'./src/characters.js';import{animateMonster}from'./src/animate.js';
const out={errors:[]},W=1200,H=630;
for(const k of['error','warn'])console[k]=(...a)=>out.errors.push(a.map(x=>x?.stack||String(x)).join(' ').slice(0,300));
try{while(!window.game||!window.booted)await new Promise(r=>setTimeout(r,50));
 const g=window.game,R=g.renderer,cam=g.camera;R.setAnimationLoop(null);g.mapId='town';g.newGame();g.setState('playing');g.waves.empty=true;g.waves.active=true;g.monsters.clear();
 for(let i=0;i<60;i++)g.render(.016);
 g.player.pos.set(0,0,9);g.player.hero.root.visible=false;g.scene.traverse(o=>{if(o.isSprite)o.visible=false;});   // no price labels
 const eye={x:0,y:2.7,z:18.2};
 const HEROES=[['guard',-3.3,10.6,'acorn'],['ranger',-1.65,11.1,'longreach'],['rogue',0,11.4,'acorn'],['mage',1.65,11.1,'thunder'],['tinker',3.3,10.6,'ironbark']];
 for(const[id,x,z,gun]of HEROES){const h=makeHero(id,true),a=createHeroAnimator(h);h.hand.add(makeGun(gun));for(let t=0;t<.4;t+=.02)a.update(.02,{speed:0,forward:0,side:0,sprint:false,reload:0,pitch:0,air:0,vy:0});h.root.position.set(x,0,z);h.root.rotation.y=Math.atan2(eye.x-x,eye.z-z)*.8;g.scene.add(h.root);}
 const MONSTERS=[['kingslime',-6.4,3.2,.2],['king',6.5,.8,.35],['slime',-3.1,6.4,.3],['puffcap',-.95,8.6,.25],['jelly',.95,8.6,.2],['snowdrop',2.75,8.2,.1],['stump',4.4,7.4,.3],['piglet',-5.0,9.6,.2],['peekamole',5.0,9.6,.2],['puffbee',-1.5,6.5,.1,2.7],['puffbee',1.9,6.2,.3,2.8]];
 for(const[t,x,z,age,y=0]of MONSTERS){const m=g.monsters.spawn(t,x,z,1,1,null);m.age=age;m.blink=2;for(let i=0;i<40;i++){m.age=age;animateMonster(m,.016,eye);}m.pos.set(x,y,z);}
 R.setPixelRatio?.(1);R.setSize(W*2,H*2,false);cam.clearViewOffset();cam.aspect=W/H;cam.fov=42;cam.updateProjectionMatrix();
 for(let i=0;i<6;i++){cam.position.set(eye.x,eye.y,eye.z);cam.lookAt(0,2.05,8);g.render(0);}
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.filter='saturate(1.12) contrast(1.04)';x.drawImage(R.domElement,0,0,W,H);x.filter='none';
 // the title, in the look of the main menu
 x.font="bold 112px 'Trebuchet MS'";x.textAlign='center';x.letterSpacing='10px';x.lineJoin='round';x.lineWidth=16;x.strokeStyle=x.fillStyle='#5b2a12';
 x.strokeText('SHROOM RUSH',W/2+5,125);x.strokeText('SHROOM RUSH',W/2+5,118);x.fillStyle='#ffd83d';x.fillText('SHROOM RUSH',W/2+5,118);
 await fetch('/share.png',{method:'POST',body:c.toDataURL()});
}catch(e){out.errors.push(e.stack)}
await fetch('/share.json',{method:'POST',body:JSON.stringify(out)});
