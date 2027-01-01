// Held items: rare monster drops you carry (one at a time) and use with F.
import * as THREE from '../vendor/three.module.js';
import { blastDome, stickyBomb, squeakyToy } from './effects.js';
import { heroInfo } from './classes.js';
import { sfx } from './audio.js';

const SHIELD = 100;   // what a Shield takes before your health does
export const ITEMS = {
  sticky: { name: 'Sticky Spore Bomb', icon: '💣', color: 0x9ad040, weight: 42 },
  squeak: { name: 'Squeaky Toy', icon: '🧸', color: 0xffa0c8, weight: 15 },
  shield: { name: 'Shield', icon: '🛡️', color: 0x4aa0f4, weight: 42 },   // also in the Mystery Chest
  feather: { name: 'Wake-up Feather', icon: '🪶', color: 0xfff4c0, weight: 5 },
};
const WAKE_WAIT = 3;   // seconds to wait for the answer to a feather before F works again
const FUSE = 1.6, TOY_TIME = 9, SUB = 0.02;

export function createItems(game) {
  const it = { held: null, lure: null, waking: 0 };   // waking: a feather is on its way to a teammate
  let bombs = [], toys = [];

  const remove = o => { o.mesh.removeFromParent(); o.mat?.dispose(); };
  const shell = (pos, radius, color) => {
    const s = blastDome(color);
    s.position.copy(pos);
    game.fx.play(s, 0.45, f => {
      const t = 1 - f.life / f.max;
      s.scale.set(radius * t + 0.2, radius * t * 0.6 + 0.2, radius * t + 0.2);
      s.material.opacity = 0.55 * (1 - t);
    });
  };
  const boomFx = pos => {
    shell(pos, 5, 0x9ad040);
    game.fx.burst(pos.clone(), [0x9ad040, 0xff6040, 0xffe070], 36, 7, 0.28);
    sfx.boom();
  };
  // someone put a shield on: a blue bubble around them; pos is at their feet
  const shieldFx = pos => {
    shell(pos.clone().setY(pos.y + 0.9), 1.9, 0x62b8ff);
    game.fx.burst(pos.clone().setY(pos.y + 1), [0x62d4ff, 0xe4faff, 0xffd050], 22, 4, 0.18);
  };

  it.roll = () => {
    const kinds = Object.keys(ITEMS).filter(k => k !== 'feather' || game.coop?.on());
    let r = Math.random() * kinds.reduce((s, k) => s + ITEMS[k].weight, 0);
    for (const k of kinds) if ((r -= ITEMS[k].weight) < 0) return k;
    return kinds[0];
  };
  it.give = kind => {
    if (!ITEMS[kind]) return;
    it.held = kind;
    game.ui.message(`${ITEMS[kind].name}! [F] to use`, 2);
    sfx.buy();
  };
  it.clear = () => {
    for (const o of [...bombs, ...toys]) remove(o);
    bombs = []; toys = [];
    it.held = null;
    it.waking = 0;
    it.lure = null;
  };

  const throwIt = (kind) => {
    const p = game.player;
    const o = {
      kind, t: 0, fuse: FUSE, state: 'fly', target: null, off: new THREE.Vector3(), life: TOY_TIME, sq: 0, floor: 0, wait: 0, on: false,
      pos: new THREE.Vector3(p.pos.x, p.pos.y + 1.6, p.pos.z),
      vel: p.lookDir().multiplyScalar(15).add(new THREE.Vector3(0, 4, 0)),
    };
    if (kind === 'sticky') {
      Object.assign(o, stickyBomb());
      bombs.push(o);
    } else {
      o.mesh = squeakyToy();
      toys.push(o);
    }
    o.mesh.position.copy(o.pos);
    game.scene.add(o.mesh);
    sfx.pop();
  };

  it.use = () => {
    const p = game.player, kind = it.held;
    if (!kind || p.down) return;
    if (kind === 'feather') {
      if (it.waking > 0) return;
      const asleep = [...(game.coop?.mates.values() || [])].filter(m => m.down);
      if (!game.coop?.on() || !asleep.length) { game.ui.message('Nobody needs waking', 1.5); return; }
      const m = asleep[Math.random() * asleep.length | 0];
      it.waking = WAKE_WAIT;
      game.coop.featherWake(m.id);
      return;   // kept until they are really awake (see it.revived)
    } else if (kind === 'shield') {
      if (p.shield >= SHIELD) { game.ui.message('Your shield is already full', 1.5); return; }   // kept for later
      p.shield = SHIELD;   // the same for every hero; a second one only fills it up
      shieldFx(p.pos.clone());
      game.coop?.itemFx({ t: 'itemfx', kind: 'shield', x: p.pos.x, y: p.pos.y, z: p.pos.z });
      sfx.shieldOn();
    } else throwIt(kind);
    it.held = null;
  };

  // a feather woke someone: everyone reads it, the two of them also hear it. by, who: player ids
  it.revived = ({ by, hero, who, whoHero }) => {
    const me = game.coop.myId(), p = game.player;
    game.ui.message(`${heroInfo(hero).name} revived ${heroInfo(whoHero).name}!`, 2.5);
    if (by === me || who === me) sfx.feather();
    if (by !== me) return;
    if (it.held === 'feather') it.held = null;
    it.waking = 0;
    game.fx.burst(p.pos.clone().setY(p.pos.y + 1.2), [0xffe070, 0xffffff], 26, 4, 0.2);
  };

  // other players' effects, drawn here (the thrower already did the damage)
  it.remote = d => {
    const pos = new THREE.Vector3(d.x, d.y, d.z);
    if (d.kind === 'boom') boomFx(pos);
    else if (d.kind === 'shield') shieldFx(pos);
    else if (d.kind === 'toy') {
      const mesh = squeakyToy();
      mesh.position.copy(pos);
      game.scene.add(mesh);
      toys.push({ kind: 'squeak', remote: true, state: 'down', mesh, pos, floor: d.y, life: d.life, sq: 0, t: 0 });
    }
  };

  function explode(b) {
    const dmg = 600 * (1 + 0.14 * (game.waves.wave - 1));
    for (const m of [...game.monsters.list]) if (!m.hidden && m.bodyPos().distanceTo(b.pos) < 5 + m.r) game.hitMonster(m, dmg);
    boomFx(b.pos);
    game.coop?.itemFx({ t: 'itemfx', kind: 'boom', x: b.pos.x, y: b.pos.y, z: b.pos.z });
    remove(b);
  }
  function land(b) {
    b.floor = game.map.heightAt(b.pos.x, b.pos.z);
    b.pos.y = Math.max(b.pos.y, b.floor + 0.2);
    b.state = 'down';
    if (b.kind === 'squeak') game.coop?.itemFx({ t: 'itemfx', kind: 'toy', x: b.pos.x, y: b.floor, z: b.pos.z, life: b.life });
  }
  function fly(b, dt) {
    let left = dt;
    while (left > 0 && b.state === 'fly') {
      const h = Math.min(SUB, left), prev = b.pos.clone();
      left -= h;
      b.t += h;
      b.vel.y -= 20 * h;
      b.pos.addScaledVector(b.vel, h);
      if (b.kind === 'sticky') {
        const m = game.monsters.list.find(m => !m.hidden && m.bodyPos().distanceTo(b.pos) < m.r + 0.35);
        if (m) { b.state = 'stuck'; b.target = m; b.off.copy(b.pos).sub(m.pos); break; }
      }
      // the floor first: stopsShot also counts it as a wall
      if (b.pos.y <= game.map.heightAt(b.pos.x, b.pos.z)) { land(b); break; }
      if (game.map.stopsShot(b.pos.x, b.pos.y, b.pos.z)) {
        b.pos.copy(prev);
        if (b.kind === 'sticky') { b.state = 'stuck'; break; }
        b.vel.x = b.vel.z = 0;
        b.vel.y = Math.min(b.vel.y, 0);
        continue;
      }
      if (b.t > 3) { land(b); break; }
    }
  }

  it.update = dt => {
    it.waking = Math.max(0, it.waking - dt);
    // bombs
    for (const b of bombs) {
      b.fuse -= dt;
      if (b.state === 'fly') fly(b, dt);
      else if (b.target) {
        if (game.monsters.list.includes(b.target)) b.pos.copy(b.target.pos).add(b.off);
        else b.target = null;
      }
      b.mesh.position.copy(b.pos);
      b.wait -= dt;
      if (b.wait <= 0) {
        b.on = !b.on;
        b.wait = 0.05 + 0.2 * Math.max(0, b.fuse) / FUSE;
        b.blink(b.on);
        if (b.on) sfx.beep();
      }
      if (b.fuse <= 0) explode(b);
    }
    bombs = bombs.filter(b => b.fuse > 0);

    // toys
    for (const b of toys) {
      if (b.state === 'fly') {
        fly(b, dt);
        if (b.state === 'fly') b.mesh.rotation.x += dt * 8;
        else b.mesh.rotation.x = 0;
      } else {
        b.life -= dt;
        b.t += dt;
        const phase = b.t % 0.6;
        b.pos.y = b.floor + 0.2 + Math.sin(phase / 0.6 * Math.PI) * 0.35;
        if (phase < dt + 1e-6 || b.sq === 0) { sfx.squeak(); b.sq = 1; }
        if (b.life <= 0) game.fx.burst(b.pos.clone().setY(b.floor + 0.4), [0xffa0c8, 0xffffff], 12, 3, 0.18);
      }
      b.mesh.position.copy(b.pos);
    }
    for (const b of toys) if (b.life <= 0) remove(b);
    toys = toys.filter(b => b.life > 0);
    const mine = toys.find(b => !b.remote && b.state === 'down');
    if (!!mine !== !!it.lure) game.flowTimer = 0;
    if (mine) { if (!it.lure) it.lure = new THREE.Vector3(); it.lure.set(mine.pos.x, 0, mine.pos.z); }
    else it.lure = null;
  };

  return it;
}
