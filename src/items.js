// Held items: rare monster drops you carry (one at a time) and use with F.
import * as THREE from '../vendor/three.module.js';
import { part } from './models.js';
import { heroInfo } from './classes.js';
import { sfx } from './audio.js';

export const ITEMS = {
  sticky: { name: 'Sticky Spore Bomb', icon: '💣', color: 0x9ad040, weight: 40 },
  squeak: { name: 'Squeaky Toy', icon: '🧸', color: 0xffa0c8, weight: 30 },
  picnic: { name: 'Picnic Blanket', icon: '🧺', color: 0xe05050, weight: 25 },
  feather: { name: 'Wake-up Feather', icon: '🪶', color: 0xfff4c0, weight: 5 },
};
const FUSE = 1.6, TOY_TIME = 7, BLANKET_TIME = 12, BLANKET_R = 3.5, SUB = 0.02;
const shellGeo = new THREE.SphereGeometry(1, 16, 10);
const blinkOn = new THREE.MeshBasicMaterial({ color: 0xff2020 }), blinkOff = new THREE.MeshBasicMaterial({ color: 0x601010 });
let checks = null;
const checkTexture = () => {
  if (checks) return checks;
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const x = c.getContext('2d');
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.fillStyle = (i + j) % 2 ? '#f4f0e8' : '#d83a3a'; x.fillRect(i, j, 1, 1); }
  checks = new THREE.CanvasTexture(c);
  checks.magFilter = THREE.NearestFilter;
  checks.colorSpace = THREE.SRGBColorSpace;
  return checks;
};

export function createItems(game) {
  const it = { held: null, lure: null };
  let bombs = [], toys = [], blankets = [];

  const remove = o => { o.mesh.removeFromParent(); o.mat?.dispose(); };
  const shell = (pos, radius, color) => {
    const s = new THREE.Mesh(shellGeo, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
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
  const toyMesh = () => {
    const g = new THREE.Group();
    part(g, 'round', 0xffa0c8, 0.6, 0.5, 0.7, 0, 0, 0);
    part(g, 'round', 0xffa0c8, 0.4, 0.4, 0.4, 0, 0.38, 0.18);
    part(g, 'box', 0xff9020, 0.22, 0.09, 0.2, 0, 0.34, 0.42);
    part(g, 'ball', 0x1a1410, 0.07, 0.07, 0.07, -0.1, 0.46, 0.36);
    part(g, 'ball', 0x1a1410, 0.07, 0.07, 0.07, 0.1, 0.46, 0.36);
    g.scale.setScalar(1.4);
    return g;
  };
  const blanketAt = (x, z, life, yaw = 0) => {
    const y = game.map.heightAt(x, z) + 0.03;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    const material = new THREE.MeshLambertMaterial({ map: checkTexture(), transparent: true });
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(7, 0.04, 7), material);
    cloth.receiveShadow = true;
    g.add(cloth);
    const basket = new THREE.Group();
    basket.position.set(1.4, 0.2, -1.2);
    part(basket, 'box', 0x9a6a30, 0.8, 0.4, 0.55);
    part(basket, 'ring', 0x7a4a20, 0.6, 0.6, 0.6, 0, 0.3, 0).rotation.x = Math.PI / 2;
    g.add(basket);
    game.scene.add(g);
    blankets.push({ mesh: g, mat: material, basket, x, z, y, life, heal: 0 });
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
    for (const o of [...bombs, ...toys, ...blankets]) remove(o);
    bombs = []; toys = []; blankets = [];
    it.held = null;
    it.lure = null;
  };

  const throwIt = (kind) => {
    const p = game.player;
    const o = {
      kind, t: 0, fuse: FUSE, state: 'fly', target: null, off: new THREE.Vector3(), life: TOY_TIME, sq: 0, floor: 0, blink: 0, on: false,
      pos: new THREE.Vector3(p.pos.x, p.pos.y + 1.6, p.pos.z),
      vel: p.lookDir().multiplyScalar(15).add(new THREE.Vector3(0, 4, 0)),
    };
    if (kind === 'sticky') {
      o.mesh = new THREE.Group();
      part(o.mesh, 'ball', 0x9ad040, 0.45, 0.45, 0.45);
      o.light = part(o.mesh, 'ball', 0xff2020, 0.18, 0.18, 0.18, 0, 0.22, 0);
      o.light.material = blinkOff;
      o.light.castShadow = false;
      bombs.push(o);
    } else {
      o.mesh = toyMesh();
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
      const asleep = [...(game.coop?.mates.values() || [])].filter(m => m.down);
      if (!game.coop?.on() || !asleep.length) { game.ui.message('Nobody needs waking', 1.5); return; }
      const m = asleep[Math.random() * asleep.length | 0];
      game.coop.wakeMate(m.id);
      game.fx.burst(p.pos.clone().setY(p.pos.y + 1.2), [0xffe070, 0xffffff], 26, 4, 0.2);
      game.ui.message(`You woke ${heroInfo(m.hero).name}!`, 2);
      sfx.buy();
    } else if (kind === 'picnic') {
      const x = p.pos.x + Math.sin(p.yaw) * 1.5, z = p.pos.z + Math.cos(p.yaw) * 1.5;
      blanketAt(x, z, BLANKET_TIME, p.yaw);
      game.coop?.itemFx({ t: 'itemfx', kind: 'blanket', x, y: game.map.heightAt(x, z), z, life: BLANKET_TIME });
      sfx.buy();
    } else throwIt(kind);
    it.held = null;
  };

  // other players' effects, drawn here (the thrower already did the damage)
  it.remote = d => {
    const pos = new THREE.Vector3(d.x, d.y, d.z);
    if (d.kind === 'boom') boomFx(pos);
    else if (d.kind === 'blanket') blanketAt(d.x, d.z, d.life);
    else if (d.kind === 'toy') {
      const mesh = toyMesh();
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
    // bombs
    for (const b of bombs) {
      b.fuse -= dt;
      if (b.state === 'fly') fly(b, dt);
      else if (b.target) {
        if (game.monsters.list.includes(b.target)) b.pos.copy(b.target.pos).add(b.off);
        else b.target = null;
      }
      b.mesh.position.copy(b.pos);
      b.blink -= dt;
      if (b.blink <= 0) {
        b.on = !b.on;
        b.blink = 0.05 + 0.2 * Math.max(0, b.fuse) / FUSE;
        b.light.material = b.on ? blinkOn : blinkOff;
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

    // blankets heal whoever of us is standing on them
    const p = game.player;
    for (const b of blankets) {
      b.life -= dt;
      const fade = Math.min(1, b.life);
      b.mat.opacity = Math.max(0, fade);
      b.basket.scale.setScalar(Math.max(0.01, fade));
      if (p.down || Math.hypot(p.pos.x - b.x, p.pos.z - b.z) > BLANKET_R || Math.abs(p.pos.y - b.y) > 2.2) continue;
      if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 20 * dt);
      if ((b.heal -= dt) <= 0) { b.heal = 0.4; game.fx.burst(p.pos.clone().setY(p.pos.y + 1.7), [0x70e070, 0xc0ffc0], 3, 1.2, 0.22); }
    }
    for (const b of blankets) if (b.life <= 0) remove(b);
    blankets = blankets.filter(b => b.life > 0);
  };

  return it;
}
