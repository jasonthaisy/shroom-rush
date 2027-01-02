// Funhouse Mansion monster behaviour. monsters.update calls funhouseTrick per monster by m.kind;
// models.js/animate.js call funhouseAnimate on host AND guest. Everything a guest needs to look and sound
// right lives in m.state / m.stateT (guests only receive the fixed monster tuple).
//
//   clockmouse    walk (m.special counts 3 s) -> dash (1 s, x3 speed) -> unwound (2 s, speed 0, takes x2) -> walk
//                 grumpy: dash (1 s, x2.7) -> unwound (1 s) -> dash (1 s, x2.7) -> walk
//   clownsnuffle  walk (m.special = honk cooldown) -> puff (0.5 s) -> honk (0.35 s, cone hits at the start) -> walk
//   tintock       state stays 'walk'; m.stateT carries its facing angle (set in funhouseAnimate), so the front
//                 armour check in funhouseScale agrees on host and guests
//   gumball       walk -> spill (0.4 s, speed 0) each time hp crosses 75/50/25 %: 6 rolling gumball shots (funhouseHurt)
//   flutterbook   walk <-> throw (0.25 s after each paper plane); hovers 6-10 away (negative speed backs off)
//   piejester     walk; stands off and lobs pies (shot carries fx 'splat'); state stays 'walk', throw squash only
//   jackbox       shut (x0.5 damage) -> rattle 0.4 s -> lunge 5 units in 0.3 s -> open 3 s (full damage) -> shut
//   ticktock      boss: walk -> chime (sends three rings, see shockwaves.js) | rewindcue (2.4 s, then everybody goes back
//                 eight places, see rewind.js). Never both at once. Grumpy: the rings come back, and he rewinds more often
//   mirage        boss: walk -> glare (1.5 s, takes 0, gun shooters get 25% back, see main.js) | swapcue (1.5 s, then trades
//                 places with the nearest player she can see; co-op with nobody near: shufflecue, 1.8 s, then all players
//                 trade places) | split (0.8 s: she and her new clones, 2 or grumpy 3, slide out from one spot).
//                 Timers only count in 'walk'. Clones are real monsters (fake: true, hp 1, owner = her) that shatter when hit
//                 or when she dies, and copy her states. Her blob shadow is her one tell, and grumpy clones have it too
//   matryoshka*   plain walkers; the splitting lives in monsters.js (SPLITS / SPLIT_COUNT) and crackOpen below
import * as THREE from '../vendor/three.module.js';
import { sfx } from './audio.js';
import { DOLL_PAINT } from './funhouse-models.js';
import { part } from './models.js';
import { snowball, thornball } from './hazards.js';
import { WAVE, WAVE_TIME } from './shockwaves.js';
import { REWIND_CUE } from './rewind.js';
import { hasProps, propPaint, propShape } from './props.js';
import { WALK_SPEED } from './player.js';

// kinds that need funhouseTrick each frame
export const CONFETTI = [0xff4fd0, 0xffd23c, 0x4fd8ff, 0x7fe84a, 0xa060e0, 0xffffff];
export const FUNHOUSE_KINDS = new Set(['clockmouse', 'clownsnuffle', 'tintock', 'gumball', 'flutterbook', 'piejester', 'jackbox', 'ticktock', 'mirage', 'mirageclone']);

// for bursts that everybody sees, guests too (monsters.js hands it over)
let sparkle = null;
export const funhouseFx = fx => { sparkle = fx; };

// ---------- shot looks ----------
// Every monster shot has a `look` string; hosts build the mesh from it and guests draw the same one from the snapshot.
const pieMats = { crust: 0xe0a860, cream: 0xfffaf0, cherry: 0xe83a48 };
const shardGeo = new THREE.OctahedronGeometry(0.2, 0);
shardGeo.scale(0.7, 0.7, 1.9);
const shardMat = new THREE.MeshLambertMaterial({ color: 0xdff4ff, emissive: 0x5a86b0, flatShading: true });

// 'snow' | 'thorn' | 'gumball0'..'gumball5' | 'plane' | 'planeHoming' | 'pie' | 'shard' | 'cork'. Planes and shards point along +z: lookAt them.
// Sculpted in tools/blender/mansion_monsters_b.py (assets/props/shots.glb), with the simple shapes as fallback.
export function lookMesh(look = 'snow') {
  if (look === 'thorn') return thornball();
  const gum = look.startsWith('gumball') && GUM_COLORS[(+look.slice(7) || 0) % GUM_COLORS.length], shape = `shot_${gum ? 'gumball' : look}`;
  if (hasProps(shape)) {
    const mesh = new THREE.Mesh(propShape(shape, gum || undefined), propPaint);
    mesh.castShadow = look === 'pie';   // its shadow helps to dodge it
    return mesh;
  }
  if (look.startsWith('gumball')) return new THREE.Mesh(gumGeo, gumMats[(+look.slice(7) || 0) % gumMats.length]);
  if (look === 'plane') return new THREE.Mesh(planeGeo, planeMat);
  if (look === 'planeHoming') return new THREE.Mesh(planeGeo, planeHomingMat);
  if (look === 'cork') return new THREE.Mesh(corkGeo, corkMat);
  if (look === 'shard') return new THREE.Mesh(shardGeo, shardMat);
  if (look === 'pie') {
    const mesh = new THREE.Group();
    part(mesh, 'cyl', pieMats.crust, 0.44, 0.14, 0.44, 0, 0, 0);
    part(mesh, 'round', pieMats.cream, 0.4, 0.2, 0.4, 0, 0.12, 0, { flatShading: false });
    part(mesh, 'round', pieMats.cherry, 0.1, 0.1, 0.1, 0, 0.24, 0, { flatShading: false });
    return mesh;
  }
  return snowball();
}

const corkGeo = new THREE.CylinderGeometry(0.1, 0.13, 0.32, 8);
corkGeo.rotateX(Math.PI / 2);
const corkMat = new THREE.MeshLambertMaterial({ color: 0xd8a868, emissive: 0x4a3010 });
const planeHomingMat = new THREE.MeshLambertMaterial({ color: 0xffb0b0, emissive: 0x802030, flatShading: true });   // still chasing (a shot plane turns back to cream)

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
  if (m.state === 'split') return 0;                              // Mirage and her clones while they slide apart
  if (m.kind === 'mirage' && m.state === 'glare') return 0;       // too bright to hurt (main.js hitMonster bounces gun bullets back)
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
      if (m.stateT <= 0) {
        if (!m.grumpy) { m.state = 'unwound'; m.stateT = 2; }
        else if (!m.dashed) { m.dashed = true; m.state = 'unwound'; m.stateT = 1; }   // grumpy: a short unwind, then dashes again
        else { m.dashed = false; m.state = 'walk'; m.special = 3; }
      }
      return m.grumpy ? 2.7 : 3;
    }
    if (m.stateT <= 0) {
      if (m.dashed) { m.state = 'dash'; m.stateT = 1; }
      else { m.state = 'walk'; m.special = 3; }
    }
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

  if (m.kind === 'tintock') {
    if (!m.grumpy) return 1;
    m.special -= dt;                           // grumpy: a cork straight at the nearest player every 3 s
    const g = player.lure || player.pos;
    if (m.special <= 0 && dist < CORK.range && !m.stun && w.clearLine(m.pos, g)) { m.special = CORK.every; corkShot(m, player, w); }
    return 1;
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
    if (clear && dist <= PLANE.range && m.special <= 0 && !m.stun) {
      // grumpy: no volley while HOMING_CAP or more homing planes are alive (11 still fires, making 14); it tries again as soon as one is gone
      if (!m.grumpy || w.homingCount() < HOMING_CAP) { m.special = PLANE.every; fireFlutter(m, player, w); }
    }
    if (!clear || dist > 10) return 1;       // close in (the flow field finds a way round walls)
    return dist < 6 ? -1 : 0;                // too close: back off; in the 6-10 band: hover
  }

  if (m.kind === 'piejester') {
    m.special -= dt;
    if (dist < 13 && dist > 4 && !player.lure && w.clearLine(m.pos, player.pos)) {
      if (m.special <= 0 && !m.stun) {
        m.special = 2.8; m.squash = 0.8;
        for (const deg of m.grumpy ? [-14, 0, 14] : [0]) throwPie(m, player, w, deg * Math.PI / 180);   // grumpy: a fan of 3
      }
      return 0;                              // stand off and throw
    }
    return 1;
  }

  if (m.kind === 'jackbox') return jackbox(m, dt, player, dist, w);
  if (m.kind === 'ticktock') return ticktock(m, dt, w);
  if (m.kind === 'mirage') return mirage(m, dt, player, dist, w);
  if (m.kind === 'mirageclone') {
    const her = m.owner;
    if (COPIED[her?.state]) {
      m.state = her.state; m.stateT = her.stateT;
      if (m.state === 'split') slideOut(m);
      return 0;
    }
    m.state = 'walk';
    if (m.grumpy && (m.special -= dt) <= 0 && throwShard(m, player, dist, w, m.dmg * MIR.shardDmg * 2)) m.special = MIR.shardEvery;
    return 1;
  }
  return 1;
}

// ---------- gumball ----------
const SPILL_AT = [0.75, 0.5, 0.25];
const gumGeo = new THREE.IcosahedronGeometry(0.3, 1);
const GUM_COLORS = [0xe0463c, 0x3a78d0, 0xf0b030, 0x3fae4a, 0xe86ab8, 0xa060e0];
const gumMats = GUM_COLORS.map(c => new THREE.MeshLambertMaterial({ color: c, emissive: 0x222222 }));

// called from monsters.damage() whenever a monster survives a hit (host side: own hits and claimed guest hits)
export function funhouseHurt(m, w) {
  if (m.kind !== 'gumball' || !m.maxHp || m.tun) return;   // not while it is squeezing through a Big Top tunnel (the next hit catches up)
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
    const mesh = lookMesh('gumball' + i % gumMats.length);
    mesh.position.set(m.pos.x + dx * (m.r + 0.2), floor + 0.3, m.pos.z + dz * (m.r + 0.2));
    w.scene.add(mesh);
    w.addShot({ mesh, v: new THREE.Vector3(dx * 6, 0, dz * 6), dmg: 10, life: 2.5, grav: 0, chill: 0, look: 'gumball' + i % gumMats.length, bounce: m.grumpy ? 1 : 0 });   // grumpy: one bounce off a wall
  }
}

// ---------- flutterbook ----------
const PLANE = { range: 16, every: 2.5, speed: 12, dmg: 14 };
// Grumpy Flutterbook: 3 homing planes at 1.3x the walk speed, 20 damage each. Turn rate (rad/s) is set in monsters.js (PLANE_TURN).
export const HOMING_CAP = 12;            // no volley while this many (or more) planes are still homing, over every flutterbook
const HOMING = { spread: [-15, 0, 15], speed: WALK_SPEED * 1.3, dmg: 20, life: 6, delay: 0.35 };
const UP = new THREE.Vector3(0, 1, 0);
const planeGeo = new THREE.ConeGeometry(0.16, 0.7, 3);
planeGeo.rotateX(Math.PI / 2);          // nose along +z so lookAt points it
planeGeo.scale(1.8, 0.35, 1);           // wide and flat like a paper dart
const planeMat = new THREE.MeshLambertMaterial({ color: 0xfff6e0, emissive: 0x444038, flatShading: true });

// One straight paper plane from `m` along the unit vector `dir`. Phase 5 passes extra shot fields
// (homing, shootable, onShot, dmg, speed, life) through `extra`.
export function paperPlane(w, m, dir, extra = {}) {
  const mesh = lookMesh(extra.look || 'plane');
  mesh.position.set(m.pos.x + dir.x * 0.5, m.pos.y + 0.8 + dir.y * 0.5, m.pos.z + dir.z * 0.5);
  mesh.lookAt(mesh.position.clone().add(dir));
  w.scene.add(mesh);
  const { speed = PLANE.speed, ...rest } = extra;
  return w.addShot({ mesh, v: dir.clone().multiplyScalar(speed), dmg: PLANE.dmg, life: 3, grav: 0, chill: 0, look: 'plane', ...rest });
}

// a homing plane that stops chasing turns back to cream
export function calmPlane(s) {
  const { geometry, material } = lookMesh('plane');
  s.homing = false; s.look = 'plane';
  Object.assign(s.mesh, { geometry, material });
}

// Fires the flutterbook's volley at the player's chest. Phase 5: branch on m.grumpy here for the homing spread of 3
// (call paperPlane three times with fanned `dir`s and { homing, shootable, ... }).
export function fireFlutter(m, player, w) {
  const g = player.lure || player.pos;
  const dir = new THREE.Vector3(g.x - m.pos.x, g.y + 1.2 - (m.pos.y + 0.8), g.z - m.pos.z).normalize();
  if (m.grumpy) {
    for (const deg of HOMING.spread) {
      const plane = paperPlane(w, m, dir.clone().applyAxisAngle(UP, deg * Math.PI / 180), {
        speed: HOMING.speed, dmg: HOMING.dmg, life: HOMING.life, look: 'planeHoming', homing: true, homeDelay: HOMING.delay, target: player, shootable: true,
        // being shot stops the chase; the plane flies on straight and still hurts
        onShot: s => { s.shootable = false; calmPlane(s); },
      });
      plane.speed = HOMING.speed;
    }
  } else paperPlane(w, m, dir);
  m.state = 'throw';
  m.stateT = 0.25;
}

// ---------- tintock ----------
const CORK = { every: 3, range: 14, speed: 13, dmg: 0.5, life: 1.6 };
function corkShot(m, player, w) {
  const g = player.lure || player.pos;
  const from = new THREE.Vector3(m.pos.x, w.map.heightAt(m.pos.x, m.pos.z) + 1.0, m.pos.z);
  const dir = new THREE.Vector3(g.x - from.x, g.y + 1.2 - from.y, g.z - from.z).normalize();
  from.addScaledVector(dir, 0.9);
  const mesh = lookMesh('cork');
  mesh.position.copy(from);
  mesh.lookAt(from.clone().add(dir));
  w.scene.add(mesh);
  m.squash = 0.6;
  sfx.pop();
  w.addShot({ mesh, v: dir.multiplyScalar(CORK.speed), dmg: m.dmg * CORK.dmg, life: CORK.life, grav: 0, chill: 0, look: 'cork' });
}

// ---------- piejester ----------
function throwPie(m, player, w, yaw = 0) {
  const mesh = lookMesh('pie');
  const startY = w.map.heightAt(m.pos.x, m.pos.z) + 1.1;
  mesh.position.set(m.pos.x, startY, m.pos.z);
  w.scene.add(mesh);
  const time = Math.max(0.55, Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z) / 11);
  const v = new THREE.Vector3((player.pos.x - m.pos.x) / time, 0, (player.pos.z - m.pos.z) / time);
  v.y = (player.pos.y + 1 - startY) / time + 6 * time;
  if (yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), x = v.x; v.x = x * c + v.z * s; v.z = v.z * c - x * s; }
  w.addShot({ mesh, v, dmg: m.dmg, life: 3, grav: 12, chill: 0, fx: 'splat', look: 'pie' });
}


// ---------- Grandpa Tick-Tock ----------
// The waves are in shockwaves.js, the rewind in rewind.js; here is only when he does what.
const TICK = { first: 4, rest: 4, waveDmg: 0.6, rewindEvery: 20, rewindEveryGrumpy: 14, restAfter: 2 };

function ticktock(m, dt, w) {
  const t = m.tt ||= { waves: TICK.first, rewind: m.grumpy ? TICK.rewindEveryGrumpy : TICK.rewindEvery };
  t.rewind -= dt;
  if (m.state === 'walk') {
    if (w.shock.of(m)) return 1;                     // one thing at a time: the next move waits until his rings are gone
    t.waves -= dt;
    if (m.stun || !(w.awake || []).length) return 1;
    if (t.rewind <= 0) { m.state = 'rewindcue'; m.stateT = REWIND_CUE; return 0; }
    if (t.waves <= 0) { m.state = 'chime'; m.stateT = WAVE_TIME; w.shock.start(m, m.dmg * TICK.waveDmg); return 0; }
    return 1;
  }
  if ((m.stateT -= dt) <= 0) {
    if (m.state === 'rewindcue') { t.rewind = m.grumpy ? TICK.rewindEveryGrumpy : TICK.rewindEvery; t.waves = Math.max(t.waves, TICK.restAfter); }
    else t.waves = TICK.rest;
    m.state = 'walk';
  }
  return 0;
}
const dist2 = (m, p) => Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z);

// a player is on this boss's floor and standing, not mid-air
const onFloor = (p, w, floorY) => Math.abs(w.map.heightAt(p.pos.x, p.pos.z) - floorY) < 1;

// ----- looks (host and guest): the dial -----
function tickAnimate(m, dt, rig, fun, body) {
  const st = m.state, rewind = st === 'rewindcue';
  // the clock hands: ticking, running on while he sends his waves, backwards for the rewind
  fun.min.rotation.z += (rewind ? 14 : st === 'walk' ? -0.7 : -2) * dt;
  fun.hour.rotation.z += (rewind ? 1.2 : -0.06) * dt;
  fun.pend.rotation.z = Math.sin(m.age * (rewind ? -9 : 3)) * (rewind ? 0.8 : 0.5);
  if (rewind) body.rotation.z += Math.sin(m.age * 30) * 0.03;
  if (st !== 'chime') return;
  // elapsed time; a guest only learns stateT 15 times a second, so count on locally in between
  if (m.fnLast !== m.stateT) { m.fnLast = m.stateT; m.fnAge = 0; } else m.fnAge = Math.min(0.12, (m.fnAge || 0) + dt);
  const e = WAVE_TIME - m.stateT + m.fnAge - WAVE.wind;
  if (e < 0) {                                       // he braces: down, and up with the first bell
    const k = 1 + e / WAVE.wind;
    body.scale.x *= 1 + 0.14 * k; body.scale.y *= 1 - 0.2 * k;
  } else if (e < WAVE.count * WAVE.gap) {
    const pulse = Math.max(0, 1 - (e % WAVE.gap) / 0.3);
    body.scale.x *= 1 + 0.12 * pulse; body.scale.y *= 1 - 0.08 * pulse;
  }
}

// ---------- Madame Mirage ----------
// GLARE_BACK is read by main.js hitMonster: a gun bullet that hits her during glare hurts its shooter for this share
// of the unscaled damage, at most REFLECT_CAP per bullet.
export const GLARE_BACK = 0.25, REFLECT_CAP = 15;
const MIR = {
  range: 18, cloneRange: 25, cloneEvery: 14, glareEvery: 9, swapEvery: 12, glare: 1.5, cue: 1.5, gap: 1.5,
  near: 12, shuffle: 1.8, shuffleEvery: 20,   // co-op: with nobody this near, everyone's places are shuffled
  clones: 2, clonesGrumpy: 3, split: 0.8, spread: 4.2, afterSwap: 1, shardEvery: 3, shardRange: 16, shardSpeed: 11, shardLife: 2.2, shardDmg: 0.25,
};
const CUES = { swapcue: MIR.cue, shufflecue: MIR.shuffle };
const COPIED = { glare: 1, swapcue: 1, shufflecue: 1, split: 1 };   // what her clones do along with her, so they do not give her away

function mirage(m, dt, player, dist, w) {
  const t = m.mm ||= { clone: 6, glare: 9, swap: 12, shard: MIR.shardEvery };
  if (m.state === 'walk') {
    t.clone -= dt; t.glare -= dt; t.swap -= dt;       // the clocks only run while she walks
    if (m.grumpy && (t.shard -= dt) <= 0 && throwShard(m, player, dist, w, m.dmg * MIR.shardDmg)) t.shard = MIR.shardEvery;
    if (m.stun) return 1;
    const ready = [], team = (w.awake || []).length > 1;
    if (t.clone <= 0 && dist < MIR.cloneRange) ready.push(['clone', t.clone]);
    if (t.glare <= 0 && dist < MIR.range) ready.push(['glare', t.glare]);
    if (t.swap <= 0 && (team || dist < MIR.range)) ready.push(['swap', t.swap]);
    ready.sort((a, b) => a[1] - b[1]);                // the most overdue goes first, never two at once
    const go = ready[0]?.[0];
    if (go === 'clone') { spawnClones(m, player, w); m.state = 'split'; m.stateT = MIR.split; return 0; }
    else if (go === 'glare') { m.state = 'glare'; m.stateT = MIR.glare; return 0; }
    else if (go === 'swap') {
      m.state = team && !inSight(m, w, player).some(p => dist2(m, p) < MIR.near) ? 'shufflecue' : 'swapcue';
      m.stateT = CUES[m.state];
      return 0;
    }
    return 1;
  }
  m.stateT -= dt;
  if (m.state === 'split') slideOut(m);
  if (m.stateT <= 0) {
    if (m.state === 'swapcue') { swapPlaces(m, w, player); t.swap = MIR.swapEvery; }
    else if (m.state === 'shufflecue') { shufflePlaces(w); t.swap = MIR.shuffleEvery; }
    else if (m.state === 'split') t.clone = MIR.cloneEvery;
    else t.glare = MIR.glareEvery;
    hold(t);
    m.state = 'walk';
  }
  return 0;
}
// after anything she does, the other clocks wait a moment so moves never pile up
const hold = t => { t.clone = Math.max(t.clone, MIR.gap); t.glare = Math.max(t.glare, MIR.gap); t.swap = Math.max(t.swap, MIR.gap); };

// New clones start inside her, and all slide out to the corners of a triangle (grumpy: a diamond) at once. Which corner
// is hers is chance. What is left of the last clones breaks first.
function spawnClones(m, player, w) {
  for (const o of [...w.list]) if (o.owner === m) w.shatter(o);
  const n = 1 + (m.grumpy ? MIR.clonesGrumpy : MIR.clones), all = [m];
  for (let i = 1; i < n; i++) {
    const kid = w.spawn(m.grumpy ? 'g-mirageclone' : 'mirageclone', m.pos.x, m.pos.z, 1, 1, null);
    kid.speed = m.speed;                                         // the same pace as her
    kid.dmg = m.dmg * 0.5;
    kid.hp = kid.maxHp = 1;                                      // never scaled by wave or grumpy
    kid.hpScale = 1;
    kid.owner = m;
    kid.state = 'split'; kid.stateT = MIR.split;
    all.push(kid);
  }
  const g = player.lure || player.pos, a0 = Math.atan2(g.x - m.pos.x, g.z - m.pos.z), first = Math.floor(Math.random() * n);
  all.forEach((o, i) => {
    const a = a0 + (i + first) % n / n * Math.PI * 2;
    const r = room(w.map, m.pos, a);
    o.from = { x: m.pos.x, z: m.pos.z, dx: Math.sin(a) * r, dz: Math.cos(a) * r };
    o.cool = Math.max(o.cool, MIR.split + 0.3);                  // no bumping on the way out
  });
}
// how far one can slide that way: up to `spread`, less at a wall or a ledge
function room(map, pos, a) {
  const y = map.heightAt(pos.x, pos.z), far = MIR.spread + 1;
  for (let d = 0.5; d <= far; d += 0.25) {
    const x = pos.x + Math.sin(a) * d, z = pos.z + Math.cos(a) * d;
    if (map.solidAt(x, z) || Math.abs(map.heightAt(x, z) - y) > 1) return Math.max(0, d - 1.25);
  }
  return MIR.spread;
}
function slideOut(m) {
  const k = Math.min(1, 1 - m.stateT / MIR.split), e = 1 - (1 - k) ** 2;
  if (m.from) { m.pos.x = m.from.x + m.from.dx * e; m.pos.z = m.from.z + m.from.dz * e; }
}

// the awake players she can see on her floor
function inSight(m, w, player) {
  const floorY = w.map.heightAt(m.pos.x, m.pos.z);
  return (w.awake || [player]).filter(p => !p.down && onFloor(p, w, floorY) && w.clearLine(m.pos, p.pos));
}

// Everyone awake takes the place of someone else: in a random circle, so nobody stays. Behind Thornguard's shield or stuck in honey one is out of it.
function shufflePlaces(w) {
  const pool = w.awake.filter(p => !p.down && p.bulwark !== 2 && (p.fx || p.prank?.fx) !== 'honey');
  if (pool.length < 2) return;
  for (let i = pool.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [pool[i], pool[k]] = [pool[k], pool[i]]; }
  const at = pool.map(p => { const q = p.want || p.pos; return [q.x, w.map.heightAt(q.x, q.z), q.z].map(v => Math.round(v * 100) / 100); });
  pool.forEach((p, i) => w.hit(p, 0, 0, null, 0, { shuffle: at[(i + 1) % at.length] }));
}

// at the end of the cue she and the nearest player she can see (same floor, awake) trade places; otherwise nothing happens
function swapPlaces(m, w, player) {
  const floorY = w.map.heightAt(m.pos.x, m.pos.z), pool = inSight(m, w, player);
  if (!pool.length) return;
  const p = pool.reduce((a, b) => dist2(m, b) < dist2(m, a) ? b : a);
  const from = [Math.round(p.pos.x * 100) / 100, Math.round(p.pos.y * 100) / 100, Math.round(p.pos.z * 100) / 100];
  const to = [Math.round(m.pos.x * 100) / 100, floorY, Math.round(m.pos.z * 100) / 100];
  w.fx.burst(new THREE.Vector3(m.pos.x, floorY + 1.5, m.pos.z), [0xdff4ff, 0xffffff, 0xa8ecff], 24, 6, 0.2);
  m.pos.set(from[0], w.map.heightAt(from[0], from[2]), from[2]);
  w.map.collide(m.pos, 0.9);
  m.pos.y = w.map.heightAt(m.pos.x, m.pos.z);
  m.cool = Math.max(m.cool, MIR.afterSwap);                     // she is dizzy: no bumping for a second
  w.fx.burst(new THREE.Vector3(m.pos.x, m.pos.y + 1.5, m.pos.z), [0xdff4ff, 0xffffff, 0xa8ecff], 24, 6, 0.2);
  w.hit(p, 0, 0, null, 0, { swap: to });
}

// a glass shard from the grumpy one or her clones, the same from each: straight at the chest. Gives true if it flew.
function throwShard(m, player, dist, w, dmg) {
  const g = player.lure || player.pos;
  if (dist >= MIR.shardRange || m.stun || !w.clearLine(m.pos, g)) return false;
  const from = new THREE.Vector3(m.pos.x, w.map.heightAt(m.pos.x, m.pos.z) + 1.9, m.pos.z);
  const dir = new THREE.Vector3(g.x - from.x, g.y + 1.2 - from.y, g.z - from.z).normalize();
  from.addScaledVector(dir, 1.2);
  const mesh = lookMesh('shard');
  mesh.position.copy(from);
  mesh.lookAt(from.clone().add(dir));
  w.scene.add(mesh);
  m.squash = 0.6;
  w.addShot({ mesh, v: dir.multiplyScalar(MIR.shardSpeed), dmg, life: MIR.shardLife, grav: 0, chill: 0, look: 'shard' });
  return true;
}

function mirageAnimate(m, dt, rig, fun, body) {
  if (!fun.fx) return;
  // Her round shadow is the one thing that tells her from her clones; grumpy clones have one too. Nobody has it while they slide apart.
  rig.shadow.visible = m.state !== 'split' && (m.kind === 'mirage' || !!m.grumpy);
  const glare = m.state === 'glare', cue = !!CUES[m.state], on = glare || cue;
  fun.fx.visible = on;
  if (!on) return;
  const k = glare ? Math.min(1, (MIR.glare - m.stateT) / 0.2) : Math.min(1, 1 - m.stateT / CUES[m.state]);
  fun.sheenMat.color.setHex(glare ? 0xffffff : 0xa8ecff);
  fun.sheenMat.opacity = glare ? (0.5 + 0.14 * Math.sin(m.age * 28)) * k : 0.1 + 0.22 * k * (0.5 + 0.5 * Math.sin(m.age * 18));
  fun.streak.visible = glare;
  fun.streak.position.x = ((m.age * 1.7) % 1) * 1.3 - 0.65;
  fun.sparks.forEach((sp, i) => {
    const pulse = Math.max(0, Math.sin(m.age * (glare ? 15 : 8) + i * 1.9));
    sp.visible = glare || (cue && k > 0.4);
    sp.scale.setScalar(0.25 + 0.9 * pulse);
    sp.rotation.z = m.age * 3 + i;
  });
  if (glare) body.scale.multiplyScalar(1.03 + 0.02 * Math.sin(m.age * 30));
  else body.rotation.z += Math.sin(m.age * 38) * (m.state === 'shufflecue' ? 0.09 : 0.035) * k;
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
      if (Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) < m.r + 0.6 && Math.abs(p.pos.y - m.pos.y) < 1.4) { L.hit = true; m.cool = 1.1; w.hit(p, m.dmg, 0, null, 0, m.grumpy ? 'launch' : undefined); break; }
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
    w.hit(p, HONK.dmg, 0, new THREE.Vector3(dx / (d || 1) * HONK.push, 0, dz / (d || 1) * HONK.push), 0, m.grumpy ? 'flip' : undefined);   // grumpy: swapped strafe too
  }
}

// a cracking Matryoshka: wooden pop and painted shell bits instead of the usual poof. Returns true if it was one.
export function crackOpen(fx, m, at) {
  if (!m.kind.startsWith('matryoshka')) return false;
  sfx.crack();
  fx.burst(at, [...DOLL_PAINT[m.kind], 0xfff0d4, 0xf0c040], 22, 7, 0.25);
  return true;
}

// how far off a cue is heard: these two reach everyone, wherever they are
const HEARD = { rewindcue: Infinity, shufflecue: Infinity, swapcue: 32 };
const SHUT = { unwound: 1, puff: 1, honk: 1, rattle: 1 };

// runs for every funhouse monster on the host and on guests, right after animateMonster poses it
export function funhouseAnimate(m, dt, look) {
  const rig = m.model, fun = rig.fun || {}, body = rig.body;
  if (m.lastState !== m.state) {
    if (m.lastState && Math.hypot(look.x - m.pos.x, look.z - m.pos.z) < (HEARD[m.state] || 20)) stateSound(m);
    if (m.lastState && m.kind === 'mirage' && m.state === 'split') { sfx.shatter(); sparkle?.burst(m.bodyPos(), [0xdff4ff, 0xffffff, 0xbfe0ff, 0xf0c040], 34, 7, 0.25); }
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
    rig.wings?.forEach((wg, i) => wg.rotation.z = (i ? 1 : -1) * (0.3 + flap));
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
  } else if (m.kind === 'ticktock') {
    tickAnimate(m, dt, rig, fun, body);
  } else if (m.kind === 'mirage' || m.kind === 'mirageclone') {
    mirageAnimate(m, dt, rig, fun, body);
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
  if (m.kind === 'ticktock' && m.state === 'rewindcue') sfx.rewindCue();
  if (m.kind === 'mirage') { if (m.state === 'swapcue') sfx.swapCue(); else if (m.state === 'shufflecue') sfx.shuffleCue(); else if (m.state === 'glare') sfx.shine(); }
  if (m.kind === 'jackbox') { if (m.state === 'rattle') sfx.rattle(); else if (m.state === 'open') sfx.spring(); }
}

