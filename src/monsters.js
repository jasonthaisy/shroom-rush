import * as THREE from '../vendor/three.module.js';
import { makeMonster } from './models.js';
import { CELL, N, toCell, cellMid } from './map.js';
import { sfx } from './audio.js';
import { animateMonster, farewell } from './animate.js';
import { discard, fizzBand } from './effects.js';
import { frost, markLook, thawLook } from './frost.js';
import { SPORES, BOMB, PATCH, CONFETTI_BOMB, SLIME, poolMesh, warnRing } from './hazards.js';
import { slide, dizzyLook, dizzyStars } from './bulwark.js';
import { createShockwaves } from './shockwaves.js';
import { addGrumpTypes, grumpyTrick, snowWallMesh } from './grumpy.js';
import { CONFETTI, FUNHOUSE_KINDS, funhouseTrick, funhouseScale, funhouseHurt, crackOpen, funhouseFx, lookMesh, calmPlane } from './funhouse.js';

export const TYPES = {
  puffcap: { hp: 70, speed: 2.4, dmg: 14, r: 0.6, head: [1.0, 0.55], body: [0.4, 0.45], color: 0xa98ad8, coins: 60 },
  cottonsheep: { hp: 70, speed: 2.4, dmg: 14, r: 0.6, head: [0.78, 0.46], body: [0.6, 0.55], color: 0xffb6da, coins: 60 },   // Funhouse Mansion's first monster: a Puffcap's twin
  bramble: { hp: 90, speed: 3.3, dmg: 21, r: 0.55, head: [1.1, 0.45], body: [0.45, 0.45], color: 0x2f8c86, coins: 70 },
  jelly: { hp: 100, speed: 2.8, dmg: 14, r: 0.55, head: [0.95, 0.3], body: [0.45, 0.5], color: 0xf58ac0, coins: 80 },
  jellykid: { hp: 30, speed: 4.0, dmg: 8, r: 0.3, head: [0.52, 0.18], body: [0.25, 0.3], color: 0xf58ac0, coins: 20 },
  slime: { hp: 420, speed: 1.9, dmg: 26, r: 0.95, head: [1.6, 0.55], body: [0.75, 0.9], color: 0x8ee878, coins: 120 },
  slimemid: { hp: 130, speed: 2.8, dmg: 16, r: 0.58, head: [0.95, 0.3], body: [0.45, 0.52], color: 0x8ee878, coins: 50 },
  slimekid: { hp: 36, speed: 3.9, dmg: 8, r: 0.3, head: [0.52, 0.18], body: [0.25, 0.3], color: 0x8ee878, coins: 20 },
  piglet: { hp: 80, speed: 3.0, dmg: 12, r: 0.55, head: [0.85, 0.45], body: [0.5, 0.5], color: 0xffc49c, coins: 60 },
  stump: { hp: 260, speed: 1.6, dmg: 28, r: 0.65, head: [1.25, 0.45], body: [0.6, 0.6], color: 0x7c5230, coins: 100 },   // in no wave for now
  puffbee: { hp: 80, speed: 3.4, dmg: 14, r: 0.45, head: [0.75, 0.3], body: [0.5, 0.45], color: 0xffd23c, coins: 70, fly: true },
  snowdrop: { hp: 110, speed: 2.4, dmg: 12, r: 0.5, head: [1.05, 0.38], body: [0.48, 0.48], color: 0xdaf2ff, coins: 80 },
  peekamole: { hp: 150, speed: 2.6, dmg: 20, r: 0.55, head: [1.0, 0.42], body: [0.48, 0.52], color: 0xa9744f, coins: 90 },
  // Funhouse Mansion (behaviour in funhouse.js, models in funhouse-models.js)
  clockmouse: { hp: 80, speed: 3.0, dmg: 14, r: 0.45, head: [0.95, 0.4], body: [0.42, 0.4], color: 0xcfc4e8, coins: 70 },
  clownsnuffle: { hp: 80, speed: 3.0, dmg: 12, r: 0.55, head: [0.85, 0.45], body: [0.5, 0.5], color: 0xffc4d0, coins: 60 },
  matryoshka: { hp: 100, speed: 2.6, dmg: 14, r: 0.55, head: [1.1, 0.4], body: [0.5, 0.48], color: 0xe0463c, coins: 40 },
  matryoshkamid: { hp: 50, speed: 3.3, dmg: 10, r: 0.4, head: [0.82, 0.3], body: [0.38, 0.36], color: 0xf0b030, coins: 30 },
  matryoshkakid: { hp: 25, speed: 4.0, dmg: 6, r: 0.28, head: [0.57, 0.2], body: [0.26, 0.25], color: 0x3fae7a, coins: 20 },
  gumball: { hp: 420, speed: 1.9, dmg: 26, r: 0.95, head: [1.9, 0.6], body: [1.0, 0.85], color: 0xe0463c, coins: 120 },
  flutterbook: { hp: 80, speed: 3.4, dmg: 14, r: 0.45, head: [1.1, 0.4], body: [0.85, 0.5], color: 0xc8483c, coins: 70, fly: true },
  piejester: { hp: 110, speed: 2.4, dmg: 12, r: 0.5, head: [1.05, 0.4], body: [0.48, 0.48], color: 0xfff0e0, coins: 80 },
  jackbox: { hp: 150, speed: 2.2, dmg: 20, r: 0.55, head: [0.95, 0.4], body: [0.45, 0.5], color: 0x8a4fd0, coins: 90 },
  tintock: { hp: 260, speed: 1.6, dmg: 28, r: 0.65, head: [1.0, 0.45], body: [0.45, 0.45], color: 0x2f5fc0, coins: 100 },
  ticktock: { hp: 1900, speed: 2.0, dmg: 35, r: 1.5, head: [2.4, 1.15], body: [0.95, 1.0], color: 0x8a5230, coins: 500, boss: true },
  mirage: { hp: 2900, speed: 2.1, dmg: 40, r: 1.4, head: [2.3, 1.15], body: [0.95, 0.95], color: 0xcfe0ff, coins: 900, boss: true },
  mirageclone: { hp: 1, speed: 2.1, dmg: 20, r: 1.4, head: [2.3, 1.15], body: [0.95, 0.95], color: 0xcfe0ff, coins: 0, fake: true },   // a Mirage's mirror clone: one hit shatters it
  king: { hp: 1800, speed: 2.0, dmg: 35, r: 1.7, head: [3.1, 1.6], body: [1.2, 1.4], color: 0xd9a62e, coins: 500, boss: true },
  kingslime: { hp: 2900, speed: 2.1, dmg: 40, r: 1.8, head: [2.8, 1.55], body: [1.35, 1.75], color: 0x5fd8a0, coins: 900, boss: true },
};

addGrumpTypes(TYPES);

// what each monster breaks into
const SPLITS = { slime: 'slimemid', slimemid: 'slimekid', kingslime: 'slime', matryoshka: 'matryoshkamid', matryoshkamid: 'matryoshkakid' };
const SPLIT_COUNT = { matryoshka: 1, matryoshkamid: 1 };   // how many pieces a split makes (default 2)

// How much of a hit a monster takes. Every bullet and ability hit goes through here (see game.hitMonster
// in main.js), on the host and on a guest who claims the hit. Default 1; new monsters add cases by m.kind
// (Clockmouse unwound, Tin Tock front armour, Jack-in-the-Box shut, Mirage glare). `shooterPos` is the
// position of whoever fired. Must only read state a guest also sees (m.state, m.pos, m.stateT, ...).
export function damageScale(m, shooterPos) {
  return funhouseScale(m, shooterPos);
}

const MAX_SUMMONED = 4;   // King Slime's summoned slimes alive at once

export function createMonsters(scene, map, fx) {
  const rules = { scrub: false };   // scrub mode: every monster goes home on its second damaging hit
  funhouseFx(fx);
  const shock = createShockwaves(scene, map);
  // Rubber Band Fizz: the shove (host only) is 2.1 units over 0.2 s with a hop; the slingshot look (0.4 s) runs everywhere
  const bands = [];
  const FIZZ_SIZE = 0.7;   // overall strength of the jolt: shove, hop and stretch
  const FIZZ_PUSH = 3 * FIZZ_SIZE, FIZZ_TIME = 0.2, BAND_LIFE = 0.35, BAND_HOLD = 0.2;
  function fizzShow(m, px, py, pz) {
    m.fizzT = 0;
    const mesh = fizzBand();
    scene.add(mesh);
    bands.push({ mesh, m, from: new THREE.Vector3(px, py + 1.1, pz), age: 0, sparked: false });
  }
  function fizzHit(m, who) {
    if (m.boss || m.kind === 'gumball' || m.airborne || m.fly || m.hidden || m.out) return null;
    const dx = m.pos.x - who.pos.x, dz = m.pos.z - who.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    m.fizzMove = { dx: dx / d, dz: dz / d, left: FIZZ_TIME };
    fizzShow(m, who.pos.x, who.pos.y, who.pos.z);
    return [who.pos.x, who.pos.y, who.pos.z];
  }
  function fizzStep(m, dt) {   // host: the collided shove
    const f = m.fizzMove;
    if (!f) return;
    const step = Math.min(dt, f.left);
    f.left -= step;
    const dist = (FIZZ_PUSH / FIZZ_TIME) * step, n = Math.max(1, Math.ceil(dist / 0.5));
    for (let i = 0; i < n; i++) { m.pos.x += f.dx * dist / n; m.pos.z += f.dz * dist / n; map.collide(m.pos, Math.min(m.r, 0.9)); }
    if (f.left <= 0) m.fizzMove = null;
  }
  // wind-up 0.08 s (1.56x along, 0.755x across at FIZZ_SIZE 0.7), snap to 0.72x / 1.21x, then a damped settle; runs after animateMonster and overrides its squash and bonk
  function fizzLook(m, dt) {
    if (m.fizzT == null) return;
    m.fizzT += dt;
    const t = m.fizzT;
    if (t > 0.4) { m.fizzT = null; return; }
    let along, across, wob = 0;
    const S = FIZZ_SIZE, A1 = 1 + 0.8 * S, C1 = 1 - 0.35 * S, A2 = 1 - 0.4 * S, C2 = 1 + 0.3 * S, W = 0.4 * S;
    if (t < 0.08) { const k = t / 0.08; along = 1 + (A1 - 1) * k; across = 1 + (C1 - 1) * k; }
    else if (t < 0.14) { const k = (t - 0.08) / 0.06; along = A1 + (A2 - A1) * k; across = C1 + (C2 - C1) * k; wob = Math.sin(t * 60) * W; }
    else { const k = (t - 0.14) / 0.26, e = Math.exp(-4 * k) * Math.cos(k * Math.PI * 3); along = 1 - 0.4 * S * e; across = 1 + 0.3 * S * e; wob = Math.sin(t * 60) * W * Math.exp(-8 * k); }
    const b = m.model.body;   // root.rotation.y faces the player, so the body's local z points at them
    b.scale.set(across, 1 + (across - 1) * 0.6, along);
    b.rotation.x = 0;
    b.rotation.z = wob;
    if (t < FIZZ_TIME) {
      const hop = Math.sin(t / FIZZ_TIME * Math.PI) * 0.6 * FIZZ_SIZE;
      b.position.y += hop;
      for (const f of m.model.feet) f.position.y += hop;
    }
  }
  function updateBands(dt) {
    for (let i = bands.length - 1; i >= 0; i--) {
      const b = bands[i];
      b.age += dt;
      const mon = new THREE.Vector3(b.m.pos.x, b.m.pos.y + 0.7, b.m.pos.z);
      if (b.age >= BAND_LIFE || !b.m.model) { scene.remove(b.mesh); discard(b.mesh.material); bands.splice(i, 1); continue; }
      if (!b.sparked && b.age >= 0.08) { b.sparked = true; fx.burst(mon, [0xff3fa4, 0xff7ab8, 0xffffff, 0xffd0e8], 12, 4, 0.16); }
      let to = mon, thick = 0.12;
      if (b.age > BAND_HOLD) {   // snap: the far end races back to the player
        const k = Math.min(1, (b.age - BAND_HOLD) / (BAND_LIFE - BAND_HOLD));
        to = mon.clone().lerp(b.from, k * k);
        thick = 0.12 * (1 - 0.5 * k);
      }
      const len = b.from.distanceTo(to);
      b.mesh.visible = len > 0.05;
      b.mesh.position.copy(b.from).lerp(to, 0.5);
      b.mesh.scale.set(thick, thick, Math.max(0.01, len));
      if (len > 0.05) b.mesh.lookAt(to);
      b.mesh.material.opacity = Math.min(1, (BAND_LIFE - b.age) / 0.1);
    }
  }
  const list = [];
  const rings = [];
  let nextId = 0;
  const walls = [];     // snow walls that stop bullets
  const shots = [];     // snowballs in the air
  const puddles = [];   // sticky slime left by the king
  const ghostShots = [];   // a guest's copies of the host's shootable shots: { id, mesh: { position } }
  let nextShotId = 0;

  // Every monster shot goes through here so it gets a stable id. A shot may also carry:
  //   shootable: true   player bullets passing within ~0.5 call onShotHit(shot)
  //   onShot(shot)      what being shot does (the spawner sets it; the shot is not removed unless it says so)
  //   fx                a player effect applied on hit ('splat', 'flip', 'launch'), see hurt() in main.js
  //   push              Vector3 shove on hit
  function addShot(shot) {
    shot.id = ++nextShotId;
    shot.look ||= shot.grav ? 'snow' : 'thorn';   // how a guest draws it: see lookMesh in funhouse.js
    shots.push(shot);
    return shot;
  }
  const shootables = () => [...shots.filter(s => s.shootable), ...ghostShots];
  function onShotHit(shot) {
    fx.burst(shot.mesh.position.clone(), [0xffffff, 0xfff0a0], 5, 3, 0.1);
    shot.onShot?.(shot);
  }

  function spawn(type, x, z, hpScale, speedScale, entry) {
    const t = TYPES[type];
    const model = makeMonster(type);
    model.root.position.set(x, map.heightAt(x, z), z);
    scene.add(model.root);
    const m = {
      id: ++nextId, type, kind: t.base || type, ...t, model, x, z, hp: t.hp * hpScale, maxHp: t.hp * hpScale, speed: t.speed * speedScale * (0.9 + Math.random() * 0.2),
      bodyR: t.body[1], headR: t.head[1], age: Math.random() * 9, born: t.fake ? 1 : 0, blink: 1 + Math.random() * 3, cool: 0, squash: 0, special: type === 'peekamole' ? 0.8 : 3, state: 'walk', stateT: 0, entry,
      pos: model.root.position,
      headPos() { return new THREE.Vector3(this.pos.x, this.pos.y + t.head[0], this.pos.z); },
      // down in a hole it still counts as just above the floor, so it can be aimed at
      bodyPos() { return new THREE.Vector3(this.pos.x, Math.max(this.pos.y + t.body[0], inPit(this) ? map.heightAt(this.out.s.x, this.out.s.z) + 0.1 : -Infinity), this.pos.z); },
    };
    list.push(m);
    return m;
  }

  function remove(m) {
    scene.remove(m.model.root);
    list.splice(list.indexOf(m), 1);
  }

  function clearLine(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const px = -(b.z - a.z) / (d || 1) * 0.5, pz = (b.x - a.x) / (d || 1) * 0.5;
    for (let t = 0; t < d; t += 0.5) {
      const x = a.x + (b.x - a.x) * t / d, z = a.z + (b.z - a.z) * t / d;
      if (map.solidAt(x + px, z + pz) || map.solidAt(x - px, z - pz)) return false;
    }
    return true;
  }

  // where to head next: straight at the player if visible, else down the flow field
  function steer(m, player) {
    const dx = player.x - m.pos.x, dz = player.z - m.pos.z;
    if (Math.hypot(dx, dz) < 14 && clearLine(m.pos, player) && !map.flowOnly?.(m.pos, player)) return [dx, dz];
    const i = toCell(m.pos.x), j = toCell(m.pos.z), f = map.flow;
    let best = f[j * N + i] < 0 ? 1e9 : f[j * N + i], to = null;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (a && b && (map.blocked(i + a, j) || map.blocked(i, j + b) || map.springAt?.(cellMid(i + a), cellMid(j)) || map.springAt?.(cellMid(i), cellMid(j + b)))) continue;   // no cutting a corner past a spring pad
      if (map.blocked(i + a, j + b)) continue;
      const v = f[(j + b) * N + i + a];
      if (v >= 0 && v < best) { best = v; to = [cellMid(i + a) - m.pos.x, cellMid(j + b) - m.pos.z]; }
    }
    if (!to && f[j * N + i] > 0) { const t = mouthAt(i, j); if (t) return [t.wx - m.pos.x, t.wz - m.pos.z]; }   // the flow ends at a tunnel mouth: head into it
    return to || [dx, dz];
  }

  // Big Top tunnels: monsters (never players) slip into a mouth and pop out of the other one
  const TUN_IN = 0.25, TUN_HIDE = 1, TUN_OUT = 0.3, TUN_IN_BIG = 0.4, TUN_OUT_BIG = 0.5, TUN_MIN = 0.1;   // bosses and Gumball Golems take longer to squeeze in and out; everyone shrinks to TUN_MIN
  const bigBody = m => m.boss || m.fake || m.kind === 'gumball';   // a clone squeezes through like Mirage herself
  const tunnels = map.tunnels || [];
  const mouthAt = (i, j) => { for (const t of tunnels) for (const o of [t.a, t.b]) if (o.cell === j * N + i) return o; return null; };
  // only states that are ability wind-ups, attacks or burrowing keep a monster out of a tunnel; anything else that walks may go in
  const NO_TUNNEL = new Set(['charge', 'crouch', 'leap', 'dig', 'under', 'rise', 'rattle', 'lunge', 'open', 'puff', 'honk', 'dash', 'unwound', 'spill', 'chime', 'rewindcue', 'swapcue', 'shufflecue', 'split', 'glare', 'throw']);
  const canTunnel = m => !m.fly && !m.airborne && !m.hidden && !m.stun && !NO_TUNNEL.has(m.state) && m.fallV === undefined && !(m.tunCool > 0);
  // hidden walkers (inside a tunnel) vanish entirely, and the host's shrink into the hole shows on the model
  function tunnelLook(m) {
    const rig = m.model;
    if (!rig.mound) rig.root.visible = !m.hidden;
    if (m.sink !== undefined && m.sink !== 1) rig.root.scale.multiplyScalar(m.sink);
    else if (m.sink === 1) m.sink = undefined;
  }
  // true while the monster is busy in a tunnel (the rest of its turn is skipped)
  function tunnelTurn(m, dt, near) {
    const t = m.tun;
    if (t) {
      t.t += dt;
      const big = bigBody(m), tin = big ? TUN_IN_BIG : TUN_IN, tout = big ? TUN_OUT_BIG : TUN_OUT;
      if (t.phase === 'in') {
        const k = Math.min(1, t.t / tin), hx = t.from.x - t.from.nx * 0.9, hz = t.from.z - t.from.nz * 0.9;
        m.pos.set(t.sx + (hx - t.sx) * k, map.heightAt(m.pos.x, m.pos.z), t.sz + (hz - t.sz) * k);   // slide from where it touched into the hole
        m.sink = 1 - (1 - TUN_MIN) * k;
        if (t.t >= tin) { t.phase = 'hide'; t.t = 0; m.hidden = true; m.sink = 1; m.pos.set(t.to.x - t.to.nx * 0.9, map.heightAt(t.to.x, t.to.z), t.to.z - t.to.nz * 0.9); }
      } else if (t.phase === 'hide') {
        if (t.t >= TUN_HIDE) { t.phase = 'out'; t.t = 0; m.hidden = false; m.squash = 1; if (near) sfx.pop(); }
      } else {
        const k = Math.min(1, t.t / tout);
        m.pos.set(t.to.x - t.to.nx * 0.9 * (1 - k), map.heightAt(t.to.x, t.to.z) + Math.sin(k * Math.PI) * 0.7, t.to.z - t.to.nz * 0.9 * (1 - k));
        m.sink = TUN_MIN + (1 - TUN_MIN) * k;
        if (k >= 1) { m.tun = null; m.sink = 1; m.tunCool = 3; m.pos.y = map.heightAt(m.pos.x, m.pos.z); m.gy = m.pos.y; }
      }
      return true;
    }
    m.tunCool = Math.max(0, (m.tunCool || 0) - dt);
    if (!tunnels.length || !canTunnel(m)) return false;
    const f = map.flow, cell = toCell(m.pos.z) * N + toCell(m.pos.x), mine = f[cell];
    for (const tn of tunnels) for (const [from, to] of [[tn.a, tn.b], [tn.b, tn.a]]) {
      if (Math.hypot(m.pos.x - from.wx, m.pos.z - from.wz) > Math.max(m.r + 0.6, 1.2)) continue;   // its body has to touch the mouth (a tiny one still counts from 1.2 away, the middle of the mouth cell)
      if (f[to.cell] < 0 || (mine >= 0 && f[to.cell] >= mine)) continue;
      m.tun = m.tunLast = { phase: 'in', t: 0, from, to, sx: m.pos.x, sz: m.pos.z };
      m.fizzMove = null;
      if (near) sfx.thump();
      return true;
    }
    return false;
  }

  // Entrances. In a wall: a monster waits inside the dark part with only its front showing, then walks out to the entrance's spot.
  // m.out: s = the entrance, d = how far its middle is from the wall (below 0: inside), side = how far beside the middle of the hole
  // A hole in the floor works the same way, upwards: it waits just under the boards, then floats up, a little too high, and settles.
  // There d is how high its feet are (below 0: under the floor), and d from 0 to RISE is that last bit in the air.
  const PEEK = 0.35, SILL = 0.7;   // how much of it shows; how far a window sill reaches
  const PEEK_UP = 0.15, RISE = 0.9, FLOAT = 0.5;   // how much shows above the floor; how high it floats
  const talls = new Map();   // type -> how tall it is, hat and all
  function tall(m) {
    if (!talls.has(m.type)) {
      const { root, body, scale } = m.model;
      root.scale.setScalar(scale);
      root.updateMatrixWorld(true);
      talls.set(m.type, Math.max(m.head[0] + m.headR, new THREE.Box3().setFromObject(body).max.y - m.pos.y));
    }
    return talls.get(m.type);
  }
  const inPit = m => !!m.out && !m.out.s.wall;
  const outFrom = (m, s) => s.wall ? PEEK - (m.boss ? 0 : Math.max(m.bodyR, m.headR)) : m.boss ? -0.6 : PEEK_UP - tall(m);
  const outEnd = s => s.wall ? s.wall.gap : RISE;
  function comeOut(m, s) {
    const n = list.filter(o => o !== m && o.out?.s === s).length;
    m.out = { s, d: outFrom(m, s), side: m.boss ? 0 : [0, -0.65, 0.65][n % 3] };   // several at one hole wait side by side
    outPlace(m);
    animateMonster(m, 0, outLook(m, { x: s.x, z: s.z + 5 }));   // already the right size and way round if it is drawn before its first turn
    outSize(m);
  }
  function outPlace(m) {
    const { s, d, side } = m.out, w = s.wall, floor = map.heightAt(s.x, s.z);
    if (!w) { m.pos.set(s.x + side, floor + (d < 0 ? d : Math.sin(Math.min(1, d / RISE) * Math.PI) * FLOAT), s.z); return; }
    const u = Math.max(0, (d - SILL) / (w.gap - SILL));   // over the sill, then a hop down
    const up = m.fly ? w.sill || 0.8 : w.sill * (1 - u * u) + (w.sill ? Math.sin(u * Math.PI) * 0.4 : 0);
    m.pos.set(s.x + w.nx * (d - w.gap) + w.nz * side, floor + up, s.z + w.nz * (d - w.gap) - w.nx * side);
  }
  // out of a wall it looks straight ahead, out of the floor at whoever it is after
  const outLook = (m, goal) => { const w = m.out?.s.wall; return !w ? goal : { x: m.pos.x + w.nx * 5, z: m.pos.z + w.nz * 5 }; };
  // bosses are bigger than the hole: they grow on the way out
  function outSize(m) {
    if (m.out && m.boss) m.model.root.scale.multiplyScalar(TUN_MIN + (1 - TUN_MIN) * Math.min(1, Math.max(0, (m.out.d - outFrom(m, m.out.s)) / (outEnd(m.out.s) - outFrom(m, m.out.s)))));
  }
  // sent home in a hole: the goodbye is above the floor, where it can be seen
  function surface(m) { if (inPit(m)) m.pos.y = Math.max(m.pos.y, map.heightAt(m.out.s.x, m.out.s.z)); }
  // true while the monster is on its way out (the rest of its turn is skipped)
  function outTurn(m, dt, goal) {
    if (!m.out) return false;
    m.stun = Math.max(0, (m.stun || 0) - dt);
    m.ice = Math.max(0, (m.ice || 0) - dt);
    m.slow = Math.max(0, (m.slow || 0) - dt);
    if (!m.stun) m.out.d = Math.min(outEnd(m.out.s), m.out.d + Math.max(2, m.speed) * (m.slow ? 0.4 : 1) * dt);
    outPlace(m);
    animateMonster(m, dt, outLook(m, goal));
    outSize(m);
    if (m.stun) m.model.body.rotation.z = Math.sin(m.age * 16) * 0.22;
    if (m.out.d >= outEnd(m.out.s)) m.out = null;
    return true;
  }
  // where things a monster leaves behind belong: never inside the wall
  const roomSpot = m => m.out ? new THREE.Vector3(m.out.s.x, map.heightAt(m.out.s.x, m.out.s.z), m.out.s.z) : m.pos.clone();

  // a red warning circle on the ground
  function stompRing(at, radius = 7) {
    const ring = warnRing(radius);
    ring.position.set(at.x, map.heightAt(at.x, at.z) + 0.06, at.z);
    scene.add(ring);
    rings.push(ring);
    return ring;
  }

  function throwSnow(m, player) {
    const mesh = lookMesh('snow');
    const startY = map.heightAt(m.pos.x, m.pos.z) + 1.1;
    mesh.position.set(m.pos.x, startY, m.pos.z);
    scene.add(mesh);
    const time = Math.max(0.55, Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z) / 11);
    const v = new THREE.Vector3((player.pos.x - m.pos.x) / time, 0, (player.pos.z - m.pos.z) / time);
    v.y = (player.pos.y + 1 - startY) / time + 6 * time;
    addShot({ mesh, v, dmg: m.dmg, life: 3, grav: 12, chill: 1.8, look: 'snow' });
  }

  // King Slime's Royal Splash: crouch, leap to where you stood, leave sticky puddles
  function royalSplash(m, dt, player, dist, onHit) {
    if (m.state === 'walk') {
      m.special -= dt;
      if (m.special <= 0 && dist < 18 && !m.stun) { m.state = 'crouch'; m.stateT = 0.8; }
      return false;
    }
    m.stateT -= dt;
    if (m.state === 'crouch') {
      if (m.stateT <= 0) {
        m.from = m.pos.clone();
        m.from.y = map.heightAt(m.from.x, m.from.z);
        m.to = player.pos.clone();
        map.collide(m.to, 0.9);
        m.to.y = map.heightAt(m.to.x, m.to.z);
        m.ring = stompRing(m.to, 5);
        m.state = 'leap';
        m.stateT = 1.3;
        m.airborne = true;
      }
      return true;
    }
    const k = Math.min(1, 1 - m.stateT / 1.3);
    m.pos.lerpVectors(m.from, m.to, k);
    m.pos.y += Math.sin(k * Math.PI) * 9;
    if (k >= 1) {
      m.pos.y = m.to.y;
      m.airborne = false;
      m.state = 'walk';
      m.special = 6;
      m.squash = 1.4;
      scene.remove(m.ring);
      m.ring = null;
      sfx.poof();
      fx.burst(m.pos.clone().setY(m.pos.y + 0.3), [m.color, 0xffffff], 50, 11, 0.4);
      if (Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z) < 5 && player.pos.y - m.pos.y < 0.5) onHit(m.dmg, 2);
      for (let i = 0; i < 3; i++) {
        const spot = new THREE.Vector3(m.pos.x + Math.cos(i * 2.1) * 3.4, 0, m.pos.z + Math.sin(i * 2.1) * 3.4);
        if (map.solidAt(spot.x, spot.z)) continue;
        spot.y = map.heightAt(spot.x, spot.z);
        const mesh = poolMesh(SLIME);
        mesh.position.set(spot.x, spot.y + 0.05 + i * 0.004, spot.z);
        scene.add(mesh);
        puddles.push({ mesh, life: 8, r: 2.2, floor: spot.y });
      }
      // the grumpy one brings two grumpy Big Slimes down with every leap, up to the limit.
      // A summoned slime counts until all of its pieces are gone.
      if (m.grumpy) for (const side of [-1, 1]) {
        if (new Set(list.filter(o => o.brood).map(o => o.brood)).size >= MAX_SUMMONED) break;
        const kid = spawn('g-slime', m.pos.x + side * 3, m.pos.z, m.hpScale || 1, 1);
        kid.hpScale = m.hpScale;
        kid.brood = kid.id;
        map.collide(kid.pos, kid.r);
      }
    }
    return true;
  }

  // Peekamole: dig down, tunnel closer, then pop up. Returns a speed multiplier.
  function burrow(m, dt, dist) {
    m.special -= dt;
    if (m.state === 'walk') {
      if (m.special <= 0 && dist > 4) { m.state = 'dig'; m.stateT = 0.5; }
      return 1;
    }
    m.stateT -= dt;
    if (m.state === 'dig') {
      if (m.stateT <= 0) { m.state = 'under'; m.stateT = 4; m.hidden = true; }
      return 0;
    }
    if (m.state === 'under') {
      if (m.grumpy && (m.stateT <= 0 || dist < 6)) {
        zone(m.pos, BOMB, 3, 1.6, { bomb: m.dmg });
        const x = m.player.pos.x - Math.sin(m.player.yaw) * 3, z = m.player.pos.z - Math.cos(m.player.yaw) * 3;
        if (!map.solidAt(x, z)) m.pos.set(x, map.heightAt(x, z), z);
        m.state = 'rise';
        m.stateT = 0.7;
        return 0;
      }
      if (m.stateT <= 0 || dist < 3.5) {
        m.state = 'rise';
        m.stateT = 0.7;
        fx.burst(m.pos.clone().setY(m.pos.y + 0.1), [0x8a5a30, 0x6a4426], 14, 4, 0.2);
      }
      return 1.9;
    }
    // rising: the shaking mound is your warning
    if (m.stateT <= 0) { m.state = 'walk'; m.hidden = false; m.special = 4 + Math.random() * 2; m.cool = 0.5; }
    return 0;
  }

  // the toolbox grumpy tricks use
  const tools = {
    list, fx, clearLine, map, scene, addShot, spawn, shock,
    shatter: m => shatterFake(m),
    grumpyPlanes: () => shots.filter(s => s.grumpy).length,   // in the air, chasing or not, for the Flutterbook cap
    thorn(at, angle, dmg) {
      const mesh = lookMesh('thorn');
      mesh.position.set(at.x, map.heightAt(at.x, at.z) + 0.8, at.z);
      scene.add(mesh);
      addShot({ mesh, v: new THREE.Vector3(Math.sin(angle) * 9, 0, Math.cos(angle) * 9), dmg, life: 1.4, grav: 0, chill: 0, look: 'thorn' });
    },
    snowWall(at, dir) {
      const wall = snowWallMesh(at, dir);
      scene.add(wall.mesh);
      walls.push(wall);
    },
    rejoin(a, b) {
      const x = (a.pos.x + b.pos.x) / 2, z = (a.pos.z + b.pos.z) / 2;
      for (const m of [a, b]) { fx.burst(m.bodyPos(), [m.color], 10, 4, 0.2); m.twin = null; }
      pendingMerge.push({ a, b, x, z });
    },
  };
  const pendingMerge = [];
  // a slowing cloud or a delayed seed bomb
  function zone(at, material, radius, life, extra) {
    const mesh = poolMesh(material);
    const floor = map.heightAt(at.x, at.z);
    mesh.position.set(at.x, floor + 0.07, at.z);
    scene.add(mesh);
    puddles.push({ mesh, life, r: radius, floor, ...extra });
  }

  // a homing paper plane turns towards its target's chest at a limited rate and keeps its speed
  const PLANE_TURN = 2.5;
  const _want = new THREE.Vector3(), _axis = new THREE.Vector3(), _dir = new THREE.Vector3();
  function homePlane(s, players, dt) {
    const t = s.target;
    if (!t || t.down || !players.includes(t)) { calmPlane(s); return; }   // nobody left to chase
    if ((s.homeDelay -= dt) > 0) return;                                                         // fan out first
    if ((s.homeTime -= dt) <= 0) { calmPlane(s); return; }                                       // then chase for a moment only
    const g = t.lure || t.pos, p = s.mesh.position;
    _want.set(g.x - p.x, g.y + 1.2 - p.y, g.z - p.z).normalize();
    _dir.copy(s.v).normalize();
    const ang = _dir.angleTo(_want);
    if (ang < 1e-4) return;
    _axis.crossVectors(_dir, _want);
    if (_axis.lengthSq() < 1e-10) _axis.set(0, 1, 0);
    _dir.applyAxisAngle(_axis.normalize(), Math.min(ang, PLANE_TURN * dt));
    s.v.copy(_dir).multiplyScalar(s.speed);
    s.mesh.lookAt(p.x + s.v.x, p.y + s.v.y, p.z + s.v.z);
  }

  function updateHazards(dt, players, onHit) {
    const each = fn => players.forEach(fn);
    for (const g of pendingMerge.splice(0)) {
      if (!list.includes(g.a) || !list.includes(g.b)) continue;
      const big = spawn('g-slime', map.solidAt(g.x, g.z) ? g.a.pos.x : g.x, map.solidAt(g.x, g.z) ? g.a.pos.z : g.z, g.a.hpScale || 1, 1);
      big.hpScale = g.a.hpScale;
      big.brood = g.a.brood;
      remove(g.a);
      remove(g.b);
    }
    for (let i = walls.length - 1; i >= 0; i--) if ((walls[i].life -= dt) <= 0) { scene.remove(walls[i].mesh); walls.splice(i, 1); }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], p = s.mesh.position;
      s.life -= dt;
      s.v.y -= s.grav * dt;
      if (s.homing) homePlane(s, players, dt);
      const ox = p.x, oz = p.z;
      p.addScaledVector(s.v, dt);
      // a shot with bounces left turns back off the first wall it meets (grumpy Gumball), on the axis it crossed
      if (s.bounce > 0 && map.stopsShot(p.x, p.y, p.z)) {
        const hitX = map.stopsShot(p.x, p.y, oz), hitZ = map.stopsShot(ox, p.y, p.z);
        if (hitX || !hitZ) s.v.x = -s.v.x;
        if (hitZ || !hitX) s.v.z = -s.v.z;
        p.x = ox; p.z = oz;
        s.bounce--;
        fx.burst(p.clone(), [0xffffff, 0xf0b030], 4, 2, 0.1);
      }
      let hit = false;
      each(player => {
        if (hit || s.life <= 0 || Math.hypot(p.x - player.pos.x, p.z - player.pos.z) >= 0.8 || p.y <= player.pos.y || p.y >= player.pos.y + 2.2) return;
        hit = true;
        onHit(player, s.dmg, s.chill, s.push, 0, s.fx);
      });
      if (hit || s.life <= 0 || map.stopsShot(p.x, p.y, p.z)) {
        fx.burst(p.clone(), [0xffffff, 0xbfe8ff], 8, 3, 0.14);
        scene.remove(s.mesh);
        shots.splice(i, 1);
      }
    }
    for (let i = puddles.length - 1; i >= 0; i--) {
      const u = puddles[i];
      u.life -= dt;
      u.mesh.scale.setScalar(u.r * Math.min(1, u.life / 1.5 + 0.2));
      if (u.bomb) {
        u.mesh.scale.setScalar(u.r * (0.85 + Math.sin(u.life * 25) * 0.15));
        if (u.life <= 0) {
          fx.burst(u.mesh.position.clone().setY(u.floor + 0.3), u.burst || [0xffa040, 0x8a5a30], 30, 9, 0.3);
          each(player => { if (Math.abs(player.pos.y - u.floor) < 3 && Math.hypot(u.mesh.position.x - player.pos.x, u.mesh.position.z - player.pos.z) < u.r) onHit(player, u.bomb); });
          scene.remove(u.mesh);
          puddles.splice(i, 1);
        }
        continue;
      }
      each(player => { if (player.pos.y - u.floor < 0.3 && Math.hypot(u.mesh.position.x - player.pos.x, u.mesh.position.z - player.pos.z) < u.r) onHit(player, 0, 0.25); });
      if (u.life <= 0) { scene.remove(u.mesh); puddles.splice(i, 1); }
    }
  }

  // keep the crowd from stacking up
  function keepApart(list) {
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const p = list[a], q = list[b];
      if (p.airborne || q.airborne || p.hidden || q.hidden || p.out || q.out || p.fly !== q.fly || (p.state === 'split' && q.state === 'split')) continue;
      const dx = q.pos.x - p.pos.x, dz = q.pos.z - p.pos.z, min = p.r + q.r, d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.01, push = (min - d) / 2;
      const ox = (dx || 0.01) / d * push, oz = dz / d * push;
      // a boss stands firm when Thornguard pushes someone against it
      const a1 = p.boss && q.slide ? 0 : q.boss && p.slide ? 2 : 1, b1 = 2 - a1;
      p.pos.x -= ox * a1; p.pos.z -= oz * a1; q.pos.x += ox * b1; q.pos.z += oz * b1;
    }
  }

  // players: [{ pos, yaw, flow, lure, down }]. A lure is a spot chased instead of its owner.
  function update(dt, players, hit) {
    const awake = players.filter(p => !p.down);
    tools.awake = awake;   // for attacks that hit everyone in range
    tools.hit = hit;
    const targets = awake.length ? awake : players, landed = [];
    for (const m of list) {
      // walkers judge distance by the way they'd have to walk, flyers by the straight line.
      // Path steps only go sideways or forwards, so 0.7 (about 1 / sqrt 2) makes them match a straight line over open ground.
      const from = m.out ? m.out.s : m.pos;   // inside a wall there is no way to anyone
      const cell = toCell(from.z) * N + toCell(from.x), flies = m.fly && m.kind !== 'flutterbook';
      const distTo = p => {
        const g = p.lure || p.pos, straight = Math.hypot(g.x - m.pos.x, g.z - m.pos.z);
        if (flies || !p.flow) return straight;
        const steps = p.flow[cell];
        return steps < 0 ? straight + 1000 : Math.max(straight, (steps - 2) * CELL * 0.7);   // no way there: only if nobody else can be reached
      };
      const player = targets.reduce((a, b) => distTo(b) < distTo(a) ? b : a);
      const lure = player.lure, goal = lure || player.pos;
      const onHit = (...args) => player.down ? 0 : hit(player, ...args);
      map.flow = player.flow;
      m.age += dt;
      m.cool -= dt;
      m.mark = Math.max(0, (m.mark || 0) - dt);
      m.squash = Math.max(0, m.squash - dt * 6);
      const s = m.model;

      if (m.fly && m.kind !== 'flutterbook') m.entry = null;   // flyers sail over the boards (a Flutterbook waits at them like a walker)

      // waiting at a boarded entrance
      if (m.entry && m.entry.boards > 0) {
        m.stun = Math.max(0, (m.stun || 0) - dt);
        m.ice = Math.max(0, (m.ice || 0) - dt);
        if (!m.stun) m.entry.timer += dt;   // frozen: no pulling at the boards
        if (m.out) outPlace(m);
        animateMonster(m, dt, outLook(m, goal));
        if (m.entry.timer > 1.6) { m.entry.timer = 0; map.setBoards(m.entry, m.entry.boards - 1); }
        continue;
      }
      m.entry = null;
      if (outTurn(m, dt, goal)) continue;

      const dist = Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z);
      if (tunnelTurn(m, dt, dist < 22)) {
        const tl = m.tunLast;   // m.tun is cleared on the last frame of the pop-out
        animateMonster(m, dt, tl.phase === 'out' ? { x: tl.to.x + tl.to.nx * 5, z: tl.to.z + tl.to.nz * 5 } : goal);
        tunnelLook(m);
        continue;
      }
      const floorY = map.heightAt(m.pos.x, m.pos.z);
      const toGoal = Math.hypot(goal.x - m.pos.x, goal.z - m.pos.z);
      m.stun = Math.max(0, (m.stun || 0) - dt);
      m.ice = Math.max(0, (m.ice || 0) - dt);
      m.slow = Math.max(0, (m.slow || 0) - dt);
      if (m.kind === 'jelly' && !m.airborne && !m.hidden) hopJelly(m, dt);
      // flyers head straight there, over walls and props
      // in the Big Top a Flutterbook flies straight over the pits and springs whenever no wall is in the way
      const air = m.fly ? map.airFloor?.(m.pos, player.pos) : undefined;
      let [dx, dz] = m.fly && (m.kind !== 'flutterbook' || (air !== undefined && clearLine(m.pos, goal))) ? [goal.x - m.pos.x, goal.z - m.pos.z] : steer(m, goal);
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      let speed = m.speed;

      if (m.kind === 'king') {
        m.special -= dt;
        if (m.state === 'walk' && m.special <= 0 && dist < 9) { m.state = 'charge'; m.stateT = 1.3; m.ring = stompRing(m.pos); }
        if (m.state === 'charge') {
          speed = 0;
          m.stateT -= dt;
          if (m.stateT <= 0) {
            fx.burst(m.pos.clone(), [0xc8b080, 0xffffff], 40, 10, 0.35);
            for (const p of awake) if (Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) < 7 && p.pos.y - floorY < 0.5) hit(p, m.dmg);
            scene.remove(m.ring);
            m.ring = null;
            m.state = 'walk';
            m.special = 5;
            if (m.grumpy) {
              m.second = !m.second;
              if (m.second) m.special = 0.3;
              else for (const s of [-1, 0, 1]) { const kid = spawn('g-puffcap', m.pos.x + s * 2.5, m.pos.z + 2, m.hpScale || 1, 1); map.collide(kid.pos, kid.r); }
            }
          }
        }
      }

      if (m.kind === 'peekamole') speed *= burrow(m, dt, dist);
      else if (m.kind === 'snowdrop') {
        m.special -= dt;
        if (dist < 13 && dist > 4 && !lure && clearLine(m.pos, player.pos)) {
          speed = 0;                                  // stand off and throw
          if (m.special <= 0 && !m.stun) { m.special = 2.8; m.squash = 0.8; throwSnow(m, player); }
        }
      } else if (m.kind === 'kingslime' && royalSplash(m, dt, player, dist, onHit)) speed = 0;
      else if (FUNHOUSE_KINDS.has(m.kind)) speed *= funhouseTrick(m, dt, player, dist, onHit, tools);
      if (m.fly) {
        // cruise high, swoop down when close
        const base = air ?? floorY;   // Big Top: the player's level, not the pit below
        let height = base + (dist < 5 ? 0.15 : 2.2);
        // a Flutterbook never swoops and stays under the ceiling (basement is only 6 tall)
        if (m.kind === 'flutterbook') height = Math.min(base + 2.0, map.ceilingAt(m.pos.x, m.pos.z) - 0.6);
        m.pos.y += (height - m.pos.y) * Math.min(1, dt * 3);
      }

      if (m.grumpy) { m.player = player; speed *= grumpyTrick(m, dt, player, dist, onHit, tools); }
      // a thieving bee runs off with your coins
      if (m.flee > 0) { m.flee -= dt; dx = -dx; dz = -dz; }

      const reach = m.r + 0.6;
      if (m.slow) speed *= 0.4;
      if (m.stun) { speed = 0; m.squash = Math.max(m.squash, 0.6); }
      if (toGoal > reach * 0.8 && speed) {
        m.pos.x += dx * speed * dt;
        m.pos.z += dz * speed * dt;
      }
      if (!m.stun && !m.hidden && !m.airborne && m.pos.y - floorY < 1 && dist < reach && player.pos.y - floorY < 1.4 && m.cool <= 0) { m.cool = 1.1; m.squash = 1; onHit(m.dmg, 0, null, 0, null, m);
        if (m.grumpy && m.kind === 'puffbee') { m.loot = (m.loot || 0) + onHit(0, 0, null, 60); m.flee = 4; }
      }

      fizzStep(m, dt);
      animateMonster(m, dt, goal);
      fizzLook(m, dt);
      tunnelLook(m);
      if (m.stun) s.body.rotation.z = Math.sin(m.age * 16) * 0.22;
      if (m.slide) { const land = slide(map, m, dt); if (land) landed.push(land); }
      else if (!m.stun) m.dizzy = false;
      dizzyLook(m, dt, fx);
    }
    keepApart(list);
    for (const land of landed) land();   // after the loop, since it may send monsters home
    for (const m of list) if (m.kind === 'flutterbook' && !m.out) map.collide(m.pos, m.r);   // flies at hover height but not through walls
    for (const m of list) if (!m.fly && !m.airborne && !m.tun && !m.out) {
      map.collide(m.pos, Math.min(m.r, 0.9));
      const gy = map.heightAt(m.pos.x, m.pos.z), want = gy + (m.hopY || 0);
      if (m.fallV === undefined && m.gy !== undefined && m.gy - gy > 1.0) m.fallV = 0;   // walked off a ledge (stairs drop 0.5 and still snap)
      if (m.fallV !== undefined) {                                                          // fall with gravity, land on the floor below
        m.fallV += 20 * dt;
        m.pos.y -= m.fallV * dt;
        if (m.pos.y <= want) { m.pos.y = want; m.fallV = undefined; }
      } else m.pos.y = want;
      m.gy = gy;
    }
    updateHazards(dt, awake, hit);
    updateBands(dt);
    frost(list, dt, fx);
    markLook(list, dt, fx);
    dizzyStars(scene, list);
  }

  // Jellybuns hop for real: a steady beat, or random heights and pace when grumpy
  function hopJelly(m, dt) {
    const hp = m.hop ||= { t: 0, dur: 0.8, h: 1.5, rest: 0.25 };
    if (m.stun > 0) { hp.t = 0; hp.rest = 0; m.hopY = (m.hopY || 0) * Math.max(0, 1 - dt * 8); return; }
    if (hp.rest > 0) { hp.rest -= dt; m.hopY = 0; return; }
    hp.t += dt;
    if (hp.t >= hp.dur) {
      hp.t = 0;
      if (m.grumpy) { hp.dur = 0.4 + Math.random() * 0.8; hp.h = 0.6 + Math.random() * 2; hp.rest = Math.random() * 0.5; }
      else hp.rest = 0.25;
      m.hopY = 0;
      return;
    }
    m.hopY = hp.h * Math.sin(Math.PI * hp.t / hp.dur);
  }

  // sent home by a shot while it was sliding: the goodbye slides on too
  function goOn(m) {
    if (!m.slide) return;
    m.slide.held = false;
    return dt => { if (m.slide) slide(map, m, dt); };
  }

  // a Mirror Clone (or any fake) breaks into glass: no poof, no farewell, no split
  function shatterFake(m) {
    sfx.shatter();
    fx.burst(m.bodyPos(), [0xdff4ff, 0xffffff, 0xbfe0ff, 0xf0c040], 30, 7, 0.25);
    scene.remove(m.model.root);
    const i = list.indexOf(m);
    if (i >= 0) list.splice(i, 1);
  }

  // returns true when the monster is sent home
  function damage(m, amount) {
    if (!list.includes(m) || m.hidden || m.state === 'split') return false;   // split: Mirage and her clones, still sliding apart
    if (rules.scrub && amount > 0) {   // one damage instance = one hit, whatever its size
      m.hits = (m.hits || 0) + 1;
      m.hp = m.hits >= 2 ? 0 : Math.max(1, m.hp - amount);
    } else m.hp -= amount;
    m.squash = 1;
    if (m.hp > 0) { funhouseHurt(m, tools); return false; }   // host-side: own hits and guests' claimed hits both land here
    if (m.fake) { shatterFake(m); return true; }
    // defeated mid-leap: settle on the landing spot so nothing ends up out of reach
    if (m.airborne) m.pos.copy(m.to);
    surface(m);
    const at = m.bodyPos(), spot = roomSpot(m);
    thawLook(m.model);
    if (!crackOpen(fx, m, at)) sfx.poof();
    if (m.ring) scene.remove(m.ring);
    list.splice(list.indexOf(m), 1);
    if (m.kind === 'mirage') for (const o of [...list]) if (o.owner === m) shatterFake(o);   // her clones go with her
    // splitters say goodbye quickly so their little ones are easy to see
    const child = SPLITS[m.kind] && (m.grumpy ? 'g-' : '') + SPLITS[m.kind];
    if (m.grumpy && m.kind === 'puffcap') zone(spot, SPORES, 2.4, 5);
    if (m.grumpy && m.kind === 'cottonsheep') zone(spot, PATCH, 2.4, 5);          // sticky pink slowing patch
    if (m.grumpy && m.kind === 'matryoshkakid') {                                       // pops like confetti: delayed bomb
      zone(spot, CONFETTI_BOMB, 2, 1.6, { bomb: m.dmg * 3, burst: CONFETTI });
      fx.burst(at, CONFETTI, 24, 8, 0.2);
    }
    farewell(fx, m, at, child ? 0.4 : 0.9, goOn(m));
    const sides = SPLIT_COUNT[m.kind] === 1 ? [0] : [-1, 1];
    const kids = [];
    if (child) for (const side of sides) {
      const gap = side * m.r * 1.1;
      const kid = spawn(child, spot.x + gap, spot.z, m.hpScale || 1, 1);
      kid.hpScale = m.hpScale;
      kid.brood = m.brood;
      map.collide(kid.pos, kid.r);
      kids.push(kid);
    }
    if (child === 'g-slimemid') { kids[0].twin = kids[1]; kids[1].twin = kids[0]; }
    return true;
  }

  // a guest's copy is removed with the same goodbye, without splitting
  function vanish(m) {
    if (m.fake) { shatterFake(m); return; }
    list.splice(list.indexOf(m), 1);
    thawLook(m.model);
    surface(m);
    if (!crackOpen(fx, m, m.bodyPos())) sfx.poof();
    farewell(fx, m, m.bodyPos(), 0.6, goOn(m));
  }

  function follow(dt, look) {
    updateBands(dt);
    for (const m of list) {
      m.age += dt;
      m.cool -= dt;
      m.squash = Math.max(0, m.squash - dt * 6);
      if (m.slide) {   // pushed by my own charge: ahead of what the host knows
        slide(map, m, dt, true);
        if (!m.fly) map.collide(m.pos, Math.min(m.r, 0.9));
        m.pos.y += ((m.fly ? m.want.y : map.heightAt(m.pos.x, m.pos.z)) - m.pos.y) * Math.min(1, dt * 12);
      } else if (m.pos.distanceToSquared(m.want) > 36) m.pos.copy(m.want);   // a swap, a lunge or a tunnel trip: snap instead of gliding across the room
      else m.pos.lerp(m.want, Math.min(1, dt * 12));
      if (m.kind === 'jelly') m.hopY = Math.max(0, m.pos.y - map.heightAt(m.pos.x, m.pos.z));
      animateMonster(m, dt, outLook(m, look));
      fizzLook(m, dt);
      dizzyLook(m, dt, fx);
      tunnelLook(m);
      outSize(m);
    }
    keepApart(list.filter(m => m.slide));
    frost(list, dt, fx);
    markLook(list, dt, fx);
    dizzyStars(scene, list);
  }

  function clear() {
    for (const m of [...list]) remove(m);
    for (const r of rings) scene.remove(r);
    for (const s of [...shots, ...puddles]) scene.remove(s.mesh);
    ghostShots.length = 0;
    for (const w of walls) scene.remove(w.mesh);
    for (const b of bands) { scene.remove(b.mesh); discard(b.mesh.material); }
    bands.length = 0;
    shock.clear();
    rings.length = shots.length = puddles.length = walls.length = pendingMerge.length = 0;
  }

  return { rules, shock, fizzHit, fizzShow, list, rings, vanish, follow, tools, shots, ghostShots, shootables, onShotHit, addShot, walls, puddles, spawn, comeOut, roomSpot, damage, update, clear };
}
