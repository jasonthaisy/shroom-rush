// Funhouse Mansion monster behaviour. monsters.update calls funhouseTrick per monster by m.kind;
// models.js/animate.js call funhouseAnimate on host AND guest. Everything a guest needs to look and sound
// right lives in m.state / m.stateT (guests only receive the fixed monster tuple).
//
//   clockmouse    walk (m.special counts 3 s) -> dash (1 s, x3 speed) -> unwound (2 s, speed 0, takes x2) -> walk
//   clownsnuffle  walk (m.special = honk cooldown) -> puff (0.5 s) -> honk (0.35 s, cone hits at the start) -> walk
//   tintock       state stays 'walk'; m.stateT carries its facing angle (set in funhouseAnimate), so the front
//                 armour check in funhouseScale agrees on host and guests
//   gumball       walk -> spill (0.4 s, speed 0) each time hp crosses 75/50/25 %: 6 rolling gumball shots (funhouseHurt)
//   flutterbook   walk <-> throw (0.25 s after each paper plane); hovers 6-10 away (negative speed backs off)
//   piejester     walk; stands off and lobs pies (shot carries fx 'splat'); state stays 'walk', throw squash only
//   jackbox       shut (x0.5 damage) -> rattle 0.4 s -> lunge 5 units in 0.3 s -> open 3 s (full damage) -> shut
//   matryoshka*   plain walkers; the splitting lives in monsters.js (SPLITS / SPLIT_COUNT) and crackOpen below
import * as THREE from '../vendor/three.module.js';
import { sfx } from './audio.js';
import { DOLL_PAINT } from './funhouse-models.js';
import { part } from './models.js';

// kinds that need funhouseTrick each frame
export const FUNHOUSE_KINDS = new Set(['clockmouse', 'clownsnuffle', 'gumball', 'flutterbook', 'piejester', 'jackbox']);

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const HONK = { range: 4, half: Math.PI / 6, dmg: 8, push: 6, puff: 0.5, show: 0.35, cooldown: 4 };

// damageScale cases for the funhouse (called from monsters.damageScale)
export function funhouseScale(m, shooterPos) {
  if (m.kind === 'clockmouse' && m.state === 'unwound') return 2;
  if (m.kind === 'tintock') {
    const toShooter = Math.atan2(shooterPos.x - m.pos.x, shooterPos.z - m.pos.z);
    if (Math.abs(wrap(toShooter - m.stateT)) < Math.PI / 3) return 0.5;   // front 120 degrees
  }
  if (m.kind === 'jackbox' && m.state !== 'open') return 0.5;   // lid closed (shut, rattle, lunge)
  return 1;
}

// returns a speed multiplier
export function funhouseTrick(m, dt, player, dist, onHit, w) {
  if (m.kind === 'clockmouse') {
    if (m.state === 'walk') {
      m.special -= dt;
      if (m.special <= 0 && !m.stun) { m.state = 'dash'; m.stateT = 1; }
      return 1;
    }
    m.stateT -= dt;
    if (m.state === 'dash') {
      if (m.stateT <= 0) { m.state = 'unwound'; m.stateT = 2; }
      return 3;
    }
    if (m.stateT <= 0) { m.state = 'walk'; m.special = 3; }
    return 0;
  }

  if (m.kind === 'clownsnuffle') {
    if (m.state === 'walk') {
      m.special -= dt;
      if (m.special <= 0 && dist < HONK.range - 0.5 && !m.stun) { m.state = 'puff'; m.stateT = HONK.puff; }
      return 1;
    }
    m.stateT -= dt;
    if (m.state === 'puff') {
      if (m.stateT <= 0) { m.state = 'honk'; m.stateT = HONK.show; honk(m, player, w); }
      return 0;
    }
    if (m.stateT <= 0) { m.state = 'walk'; m.special = HONK.cooldown; }
    return 0;
  }

  if (m.kind === 'gumball') {
    if (m.state === 'spill') { m.stateT -= dt; if (m.stateT <= 0) m.state = 'walk'; return 0; }
    return 1;
  }

  if (m.kind === 'flutterbook') {
    if (m.state === 'throw' && (m.stateT -= dt) <= 0) m.state = 'walk';
    m.special -= dt;
    const g = player.lure || player.pos;
    const clear = w.clearLine(m.pos, g);
    if (clear && dist <= PLANE.range && m.special <= 0 && !m.stun) { m.special = PLANE.every; fireFlutter(m, player, w); }
    if (!clear || dist > 10) return 1;       // close in (the flow field finds a way round walls)
    return dist < 6 ? -1 : 0;                // too close: back off; in the 6-10 band: hover
  }

  if (m.kind === 'piejester') {
    m.special -= dt;
    if (dist < 13 && dist > 4 && !player.lure && w.clearLine(m.pos, player.pos)) {
      if (m.special <= 0 && !m.stun) { m.special = 2.8; m.squash = 0.8; throwPie(m, player, w); }
      return 0;                              // stand off and throw
    }
    return 1;
  }

  if (m.kind === 'jackbox') return jackbox(m, dt, player, dist, w);
  return 1;
}

// ---------- gumball ----------
const SPILL_AT = [0.75, 0.5, 0.25];
const gumGeo = new THREE.IcosahedronGeometry(0.3, 1);
const gumMats = [0xe0463c, 0x3a78d0, 0xf0b030, 0x3fae4a, 0xe86ab8, 0xa060e0].map(c => new THREE.MeshLambertMaterial({ color: c, emissive: 0x222222 }));

// called from monsters.damage() whenever a monster survives a hit (host side: own hits and claimed guest hits)
export function funhouseHurt(m, w) {
  if (m.kind !== 'gumball' || !m.maxHp) return;
  m.spills ||= 0;
  while (m.spills < SPILL_AT.length && m.hp / m.maxHp <= SPILL_AT[m.spills]) { m.spills++; spillGumballs(m, w); }
}

// 6 gumballs roll outward along the floor, evenly spread; jump them
function spillGumballs(m, w) {
  m.state = 'spill';
  m.stateT = 0.4;
  const floor = w.map.heightAt(m.pos.x, m.pos.z), phase = Math.random() * Math.PI / 3;
  for (let i = 0; i < 6; i++) {
    const a = phase + i * Math.PI / 3, dx = Math.sin(a), dz = Math.cos(a);
    const mesh = new THREE.Mesh(gumGeo, gumMats[i % gumMats.length]);
    mesh.position.set(m.pos.x + dx * (m.r + 0.2), floor + 0.3, m.pos.z + dz * (m.r + 0.2));
    w.scene.add(mesh);
    w.addShot({ mesh, v: new THREE.Vector3(dx * 6, 0, dz * 6), dmg: 10, life: 2.5, grav: 0, chill: 0 });
  }
}

// ---------- flutterbook ----------
const PLANE = { range: 16, every: 2.5, speed: 12, dmg: 14 };
const planeGeo = new THREE.ConeGeometry(0.16, 0.7, 3);
planeGeo.rotateX(Math.PI / 2);          // nose along +z so lookAt points it
planeGeo.scale(1.8, 0.35, 1);           // wide and flat like a paper dart
const planeMat = new THREE.MeshLambertMaterial({ color: 0xfff6e0, emissive: 0x444038, flatShading: true });

// One straight paper plane from `m` along the unit vector `dir`. Phase 5 passes extra shot fields
// (homing, shootable, onShot, dmg, speed, life) through `extra`.
export function paperPlane(w, m, dir, extra = {}) {
  const mesh = new THREE.Mesh(planeGeo, planeMat);
  mesh.position.set(m.pos.x + dir.x * 0.5, m.pos.y + 0.8 + dir.y * 0.5, m.pos.z + dir.z * 0.5);
  mesh.lookAt(mesh.position.clone().add(dir));
  w.scene.add(mesh);
  const { speed = PLANE.speed, ...rest } = extra;
  return w.addShot({ mesh, v: dir.clone().multiplyScalar(speed), dmg: PLANE.dmg, life: 3, grav: 0, chill: 0, ...rest });
}

// Fires the flutterbook's volley at the player's chest. Phase 5: branch on m.grumpy here for the homing spread of 3
// (call paperPlane three times with fanned `dir`s and { homing, shootable, ... }).
export function fireFlutter(m, player, w) {
  const g = player.lure || player.pos;
  const dir = new THREE.Vector3(g.x - m.pos.x, g.y + 1.2 - (m.pos.y + 0.8), g.z - m.pos.z).normalize();
  paperPlane(w, m, dir);
  m.state = 'throw';
  m.stateT = 0.25;
}

// ---------- piejester ----------
const pieMats = { crust: 0xe0a860, cream: 0xfffaf0, cherry: 0xe83a48 };
function throwPie(m, player, w) {
  const mesh = new THREE.Group();
  part(mesh, 'cyl', pieMats.crust, 0.44, 0.14, 0.44, 0, 0, 0);
  part(mesh, 'round', pieMats.cream, 0.4, 0.2, 0.4, 0, 0.12, 0, { flatShading: false });
  part(mesh, 'round', pieMats.cherry, 0.1, 0.1, 0.1, 0, 0.24, 0, { flatShading: false });
  const startY = w.map.heightAt(m.pos.x, m.pos.z) + 1.1;
  mesh.position.set(m.pos.x, startY, m.pos.z);
  w.scene.add(mesh);
  const time = Math.max(0.55, Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z) / 11);
  const v = new THREE.Vector3((player.pos.x - m.pos.x) / time, 0, (player.pos.z - m.pos.z) / time);
  v.y = (player.pos.y + 1 - startY) / time + 6 * time;
  w.addShot({ mesh, v, dmg: m.dmg, life: 3, grav: 12, chill: 0, fx: 'splat' });
}

// ---------- jackbox ----------
const BOX = { rattle: 0.4, lunge: 0.3, reach: 5, open: 3, rest: 1 };
function jackbox(m, dt, player, dist, w) {
  if (m.state === 'walk') m.state = 'shut';   // spawn state
  if (m.state === 'shut') {
    m.boxRest = (m.boxRest || 0) - dt;
    if (dist < 4 && m.boxRest <= 0 && !m.stun) { m.state = 'rattle'; m.stateT = BOX.rattle; }
    return 1;
  }
  m.stateT -= dt;
  if (m.state === 'rattle') {
    if (m.stateT <= 0) {
      const g = player.lure || player.pos, d = Math.hypot(g.x - m.pos.x, g.z - m.pos.z) || 1;
      m.lunge = { x: (g.x - m.pos.x) / d, z: (g.z - m.pos.z) / d, hit: false };
      m.state = 'lunge'; m.stateT = BOX.lunge;
      m.cool = Math.max(m.cool, 1);          // the lunge does its own hitting; no second bump from the contact check
    }
    return 0;
  }
  if (m.state === 'lunge') {
    const step = BOX.reach / BOX.lunge * dt, L = m.lunge;
    const nx = m.pos.x + L.x * step, nz = m.pos.z + L.z * step;
    if (!w.map.solidAt(nx, nz)) { m.pos.x = nx; m.pos.z = nz; }
    if (!L.hit) for (const p of w.awake || [player]) {
      if (Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) < m.r + 0.6 && Math.abs(p.pos.y - m.pos.y) < 1.4) { L.hit = true; m.cool = 1.1; w.hit(p, m.dmg); break; }
    }
    if (m.stateT <= 0) { m.state = 'open'; m.stateT = BOX.open; }
    return 0;
  }
  if (m.state === 'open' && m.stateT <= 0) { m.state = 'shut'; m.boxRest = BOX.rest; }
  return 1;
}

// 60 degree cone, 4 long, aimed at the player it is chasing; shoves everyone caught in it
function honk(m, player, w) {
  const g = player.lure || player.pos;
  const aim = Math.atan2(g.x - m.pos.x, g.z - m.pos.z);
  for (const p of w.awake || [player]) {
    const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z, d = Math.hypot(dx, dz);
    if (d > HONK.range || Math.abs(p.pos.y - m.pos.y) > 2 || Math.abs(wrap(Math.atan2(dx, dz) - aim)) > HONK.half) continue;
    w.hit(p, HONK.dmg, 0, new THREE.Vector3(dx / (d || 1) * HONK.push, 0, dz / (d || 1) * HONK.push));
  }
}

// a cracking Matryoshka: wooden pop and painted shell bits instead of the usual poof. Returns true if it was one.
export function crackOpen(fx, m, at) {
  if (!m.kind.startsWith('matryoshka')) return false;
  sfx.crack();
  fx.burst(at, [...DOLL_PAINT[m.kind], 0xfff0d4, 0xf0c040], 22, 7, 0.25);
  return true;
}

const SHUT = { unwound: 1, puff: 1, honk: 1, rattle: 1 };

// runs for every funhouse monster on the host and on guests, right after animateMonster poses it
export function funhouseAnimate(m, dt, look) {
  const rig = m.model, fun = rig.fun || {}, body = rig.body;
  if (m.lastState !== m.state) {
    if (m.lastState && Math.hypot(look.x - m.pos.x, look.z - m.pos.z) < 20) stateSound(m);
    m.lastState = m.state;
  }
  if (m.kind === 'clockmouse') {
    const spin = m.state === 'dash' ? 28 : m.state === 'unwound' ? 0.4 + 2.2 * Math.max(0, m.stateT) / 2 : 6;
    fun.key.rotation.z += spin * dt;
    if (m.state === 'dash') body.rotation.x = 0.4;
    if (m.state === 'unwound') {
      body.scale.y *= 0.92;
      rig.ears.forEach((e, i) => e.rotation.z += (i % 2 ? -1 : 1) * 0.45);   // ears flop
    }
  } else if (m.kind === 'clownsnuffle') {
    if (m.state === 'puff') {
      const k = Math.min(1, 1 - m.stateT / HONK.puff);
      body.scale.multiplyScalar(1 + 0.32 * k);
      body.rotation.z += Math.sin(m.age * 50) * 0.05 * k;
    }
    if (m.state === 'honk') body.scale.multiplyScalar(0.9);
    fun.cone.visible = m.state === 'honk';
    fun.cone.scale.setScalar(0.4 + 0.6 * Math.min(1, 1 - m.stateT / HONK.show + 0.2));
  } else if (m.kind === 'gumball') {
    fun.balls.rotation.y += dt * (m.state === 'spill' ? 6 : 0.8);
    if (m.state === 'spill') body.scale.multiplyScalar(1 + 0.12 * Math.sin(m.age * 40));
  } else if (m.kind === 'flutterbook') {
    const flap = Math.sin(m.age * 14) * (m.state === 'throw' ? 0.35 : 0.65);
    rig.wings.forEach((wg, i) => wg.rotation.z = (i ? 1 : -1) * (0.3 + flap));
    if (m.state === 'throw') body.rotation.x = -0.35;
  } else if (m.kind === 'piejester') {
    fun.bells.forEach((b, i) => b.rotation.z = Math.sin(m.age * 12 + i * 2) * 0.5);
    if (m.squash > 0.4) body.rotation.x = -0.25;                  // winding up the throw
  } else if (m.kind === 'jackbox') {
    const st = m.state, open = st === 'open';
    const k = open ? Math.min(1, (BOX.open - m.stateT) / 0.25) : 0;   // the spring shoots out fast
    fun.crank.rotation.x += dt * (st === 'rattle' ? 18 : open ? 2 : 5);
    fun.lid.rotation.x += (-1.9 * k - fun.lid.rotation.x) * Math.min(1, dt * 20);
    fun.spring.visible = fun.head.visible = open;
    const ext = open ? 0.35 + 0.65 * (1 - (1 - k) ** 2) : 0;
    const bob = open ? Math.sin(m.age * 7) * 0.12 : 0;
    fun.spring.scale.y = Math.max(0.05, ext + bob);
    fun.head.position.y = 0.75 + (ext + bob) * 0.75;
    fun.head.rotation.z = open ? Math.sin(m.age * 5) * 0.18 : 0;
    body.position.x = st === 'rattle' ? Math.sin(m.age * 95) * 0.06 : 0;
    if (st === 'rattle') body.rotation.z += Math.sin(m.age * 80) * 0.14;
    if (st === 'lunge') { body.rotation.x = 0.35; body.scale.z *= 1.25; body.scale.x *= 0.85; }
  } else if (m.kind.startsWith('matryoshka')) {
    body.rotation.z += Math.sin(m.age * 6.5) * 0.12;                         // waddle
  } else if (m.kind === 'tintock') {
    // facing is the one thing guests cannot work out alone: the host's copy is stateT, the guest's copy follows it
    if (m.want) rig.root.rotation.y = m.stateT;
    else m.stateT = Math.round(rig.root.rotation.y * 100) / 100;
  }
  if (SHUT[m.state] && m.kind !== 'tintock') {
    for (const e of rig.eyes.open) e.visible = false;
    for (const e of rig.eyes.shut) e.visible = true;
  }
}

function stateSound(m) {
  if (m.kind === 'clockmouse') { if (m.state === 'dash') sfx.wind(true); else if (m.state === 'unwound') sfx.wind(false); }
  if (m.kind === 'clownsnuffle') { if (m.state === 'puff') sfx.inflate(); else if (m.state === 'honk') sfx.honk(); }
  if (m.kind === 'gumball' && m.state === 'spill') sfx.clink();
  if (m.kind === 'flutterbook' && m.state === 'throw') sfx.paper();
  if (m.kind === 'jackbox') { if (m.state === 'rattle') sfx.rattle(); else if (m.state === 'open') sfx.spring(); }
}

