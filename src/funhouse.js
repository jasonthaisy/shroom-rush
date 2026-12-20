// Funhouse Mansion monster behaviour. monsters.update calls funhouseTrick per monster by m.kind;
// models.js/animate.js call funhouseAnimate on host AND guest. Everything a guest needs to look and sound
// right lives in m.state / m.stateT (guests only receive the fixed monster tuple).
//
//   clockmouse    walk (m.special counts 3 s) -> dash (1 s, x3 speed) -> unwound (2 s, speed 0, takes x2) -> walk
//   clownsnuffle  walk (m.special = honk cooldown) -> puff (0.5 s) -> honk (0.35 s, cone hits at the start) -> walk
//   tintock       state stays 'walk'; m.stateT carries its facing angle (set in funhouseAnimate), so the front
//                 armour check in funhouseScale agrees on host and guests
//   matryoshka*   plain walkers; the splitting lives in monsters.js (SPLITS / SPLIT_COUNT) and crackOpen below
import * as THREE from '../vendor/three.module.js';
import { sfx } from './audio.js';
import { DOLL_PAINT } from './funhouse-models.js';

// kinds that need funhouseTrick each frame
export const FUNHOUSE_KINDS = new Set(['clockmouse', 'clownsnuffle']);

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const HONK = { range: 4, half: Math.PI / 6, dmg: 8, push: 6, puff: 0.5, show: 0.35, cooldown: 4 };

// damageScale cases for the funhouse (called from monsters.damageScale)
export function funhouseScale(m, shooterPos) {
  if (m.kind === 'clockmouse' && m.state === 'unwound') return 2;
  if (m.kind === 'tintock') {
    const toShooter = Math.atan2(shooterPos.x - m.pos.x, shooterPos.z - m.pos.z);
    if (Math.abs(wrap(toShooter - m.stateT)) < Math.PI / 3) return 0.5;   // front 120 degrees
  }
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

const SHUT = { unwound: 1, puff: 1, honk: 1 };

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
}

