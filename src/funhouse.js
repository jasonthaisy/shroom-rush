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
//   ticktock      boss: walk -> sweep (2.4 s) | chime (3.6 s) | cuckoo (1.5 s) -> walk, one move per ~5 s; grumpy adds
//                 a second hand and 'rewindcue' (1.6 s) every 14 s. stateT counts down; guests rebuild hands and rings
//                 from state + stateT alone (see tickHands / tickRings) and play every sound from the state change
//   mirage        boss: walk -> glare (1.5 s, takes 0, gun shooters get 25% back, see main.js) | swapcue (1.5 s, then trades
//                 places with the nearest player she can see) every ~9 / ~12 s, and 2 mirageclone every 14 s (max 2, grumpy 4).
//                 Timers only count in 'walk'. Clones are real monsters (fake: true, hp 1, owner = her) that shatter when hit
//                 or when she dies; grumpy clones also throw glass shards. Real one only has the blob shadow (models).
//   matryoshka*   plain walkers; the splitting lives in monsters.js (SPLITS / SPLIT_COUNT) and crackOpen below
import * as THREE from '../vendor/three.module.js';
import { sfx } from './audio.js';
import { DOLL_PAINT } from './funhouse-models.js';
import { part } from './models.js';
import { snowball, thornball } from './hazards.js';
import { hasProps, propPaint, propShape } from './props.js';
import { WALK_SPEED } from './player.js';

// kinds that need funhouseTrick each frame
export const CONFETTI = [0xff4fd0, 0xffd23c, 0x4fd8ff, 0x7fe84a, 0xa060e0, 0xffffff];
export const FUNHOUSE_KINDS = new Set(['clockmouse', 'clownsnuffle', 'tintock', 'gumball', 'flutterbook', 'piejester', 'jackbox', 'ticktock', 'mirage', 'mirageclone']);

// the funhouse needs the map for wall checks on guests too (monsters.js hands it over)
let world = null;
export const funhouseWorld = map => { world = map; };

// ---------- shot looks ----------
// Every monster shot has a `look` string; hosts build the mesh from it and guests draw the same one from the snapshot.
const pieMats = { crust: 0xe0a860, cream: 0xfffaf0, cherry: 0xe83a48 };
const beakGeo = new THREE.ConeGeometry(0.07, 0.3, 5);
beakGeo.rotateX(Math.PI / 2);
const peckGeo = new THREE.IcosahedronGeometry(0.17, 1);
const peckMat = new THREE.MeshLambertMaterial({ color: 0xffd23c, emissive: 0x6a5000 });
const beakMat = new THREE.MeshLambertMaterial({ color: 0xff8a3c, emissive: 0x552200 });
const shardGeo = new THREE.OctahedronGeometry(0.2, 0);
shardGeo.scale(0.7, 0.7, 1.9);
const shardMat = new THREE.MeshLambertMaterial({ color: 0xdff4ff, emissive: 0x5a86b0, flatShading: true });

// 'snow' | 'thorn' | 'gumball0'..'gumball5' | 'plane' | 'planeHoming' | 'pie' | 'peck' | 'shard' | 'cork'. Planes, pecks and shards point along +z: lookAt them.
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
  if (look === 'peck') {
    const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(peckGeo, peckMat));
    const beak = new THREE.Mesh(beakGeo, beakMat);
    beak.position.z = 0.2;
    mesh.add(beak);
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
  if (m.kind === 'ticktock') return ticktock(m, dt, player, dist, w);
  if (m.kind === 'mirage') return mirage(m, dt, player, dist, w);
  if (m.kind === 'mirageclone') {
    if (!m.grumpy) return 1;
    m.special -= dt;                           // grumpy clones throw a glass shard every 3 s
    const g = player.lure || player.pos;
    if (m.special <= 0 && dist < MIR.shardRange && !m.stun && w.clearLine(m.pos, g)) { m.special = MIR.shardEvery; shardShot(m, player, w); }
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
const TICK = {
  every: 5, range: 18, minRest: 1.5,
  wind: 0.8, turn: 1.6, grow: 0.15, reach: 7, shin: 0.35, handHit: 0.6, handWide: 0.25, feet: 0.6,
  bong: 0.6, rings: 3, ringSpeed: 6, ringMax: 14, band: 0.5, ringDmg: 0.6,
  cuckoo: 1.5, peckAt: 0.8, peckSpeed: 16, peckDmg: 0.6,
  rewindEvery: 14, rewind: 1.6, rewindRange: 30,
};
// how long each state lasts (stateT counts down from this; guests work out elapsed time as total - stateT)
const TICK_LEN = { sweep: TICK.wind + TICK.turn, chime: (TICK.rings - 1) * TICK.bong + TICK.ringMax / TICK.ringSpeed + 0.07, cuckoo: TICK.cuckoo, rewindcue: TICK.rewind };
const TICK_MOVES = ['sweep', 'chime', 'cuckoo'];
const tickStart = m => (m.id * 2.4) % (Math.PI * 2);   // where the sweep starts: fixed per boss so guests agree

// How far a hand reaches along angle `a` before a wall (the bar is 0.5 wide, so three parallel lines are checked).
export function handReach(map, pos, a) {
  const sx = Math.sin(a), sz = Math.cos(a);
  let best = TICK.reach;
  for (const o of [-TICK.handWide - 0.05, 0, TICK.handWide + 0.05]) {   // a little wider than the bar
    for (let d = 0.125; d <= TICK.reach + 0.125; d += 0.125) {
      if (d - 0.325 >= best) break;
      if (map.solidAt(pos.x + sx * d + sz * o, pos.z + sz * d - sx * o)) { best = Math.max(0, d - 0.325); break; }
    }
  }
  return best;
}

// the hands at elapsed time `e` of a sweep: [{ a: world angle (0 = +z), len }]. Grumpy has a second hand turning the other way.
export function tickHands(m, e) {
  if (e < TICK.wind) return [];
  const k = Math.min(1, (e - TICK.wind) / TICK.turn), grow = Math.min(1, (e - TICK.wind) / TICK.grow);
  const a0 = tickStart(m), turn = k * Math.PI * 2;
  const hands = [{ a: a0 + turn }];
  if (m.grumpy) hands.push({ a: a0 + Math.PI - turn });
  for (const h of hands) h.len = Math.min(TICK.reach * grow, world ? handReach(world, m.pos, h.a) : TICK.reach);
  return hands;
}

// rings at elapsed time `e` of a chime: radii of the rings that are out (0 < r <= 14)
export function tickRings(e) {
  const out = [];
  for (let i = 0; i < TICK.rings; i++) {
    const r = (e - i * TICK.bong) * TICK.ringSpeed;
    out.push(r > 0 && r <= TICK.ringMax ? r : 0);
  }
  return out;
}

// is there a wall between a and b? (a point ray, unlike clearLine's wide one)
function seen(map, a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  for (let t = 0.5; t < d; t += 0.5) if (map.solidAt(a.x + (b.x - a.x) * t / d, a.z + (b.z - a.z) * t / d)) return false;
  return true;
}

function ticktock(m, dt, player, dist, w) {
  const t = m.tt ||= { last: '', rewind: TICK.rewindEvery, hit: new Map(), marks: [] };
  const awake = w.awake || [player];
  if (m.state === 'walk') {
    m.special -= dt;
    if (m.grumpy) t.rewind -= dt;
    if (!m.stun) {
      if (m.grumpy && t.rewind <= 0) {
        const near = awake.filter(p => Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) < TICK.rewindRange);
        if (near.length) {          // the cue sound is the only warning; remember where everyone stands
          t.marks = near.map(p => [p, [Math.round(p.pos.x * 100) / 100, Math.round(p.pos.y * 100) / 100, Math.round(p.pos.z * 100) / 100]]);
          m.state = 'rewindcue'; m.stateT = TICK_LEN.rewindcue;
          return 0;
        }
      }
      if (m.special <= 0 && dist < TICK.range) {
        const options = TICK_MOVES.filter(s => s !== t.last);
        t.last = m.state = options[Math.floor(Math.random() * options.length)];
        m.stateT = TICK_LEN[m.state];
        t.hit = new Map();
        t.fired = false;
        return 0;
      }
    }
    return 1;
  }
  const total = TICK_LEN[m.state], before = total - m.stateT;
  m.stateT -= dt;
  const e = Math.min(total, total - m.stateT);
  const floorY = w.map.heightAt(m.pos.x, m.pos.z);
  if (m.state === 'sweep') sweepHits(m, t, before, e, awake, w, floorY);
  else if (m.state === 'chime') chimeHits(m, t, e, awake, w, floorY);
  else if (m.state === 'cuckoo' && !t.fired && e >= TICK.peckAt) {
    t.fired = true;
    const target = awake.length ? awake.reduce((a, b) => dist2(m, b) < dist2(m, a) ? b : a) : null;
    if (target) peck(m, target, w);
  }
  if (m.stateT <= 0) {
    if (m.state === 'rewindcue') {
      for (const [p, at] of t.marks) if (!p.down && awake.includes(p)) w.hit(p, 0, 0, null, 0, { rewind: at });
      t.marks = [];
      t.rewind = TICK.rewindEvery;
    }
    m.state = 'walk';
    m.special = Math.max(TICK.minRest, TICK.every - total);
  }
  return 0;
}
const dist2 = (m, p) => Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z);

// a player is on this boss's floor and standing, not mid-air
const onFloor = (p, w, floorY) => Math.abs(w.map.heightAt(p.pos.x, p.pos.z) - floorY) < 1;

// Each player is hit at most once per sweep, by whichever hand gets them first; the turn is sampled finely so a fast hand never skips someone.
function sweepHits(m, t, e0, e1, awake, w, floorY) {
  const lo = Math.max(TICK.wind, e0);
  if (e1 <= lo) return;
  const n = Math.max(1, Math.min(40, Math.ceil((e1 - lo) / TICK.turn * Math.PI * 2 * TICK.reach / 0.35)));
  for (let k = 1; k <= n; k++) {
    tickHands(m, lo + (e1 - lo) * k / n).forEach(h => {
      const sx = Math.sin(h.a), sz = Math.cos(h.a);
      for (const p of awake) {
        if (t.hit.has(p)) continue;
        if (!onFloor(p, w, floorY) || p.pos.y - w.map.heightAt(p.pos.x, p.pos.z) >= TICK.feet) continue;
        const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z;
        const u = Math.max(0, Math.min(h.len, dx * sx + dz * sz));
        if (Math.hypot(dx - sx * u, dz - sz * u) >= TICK.handHit) continue;
        t.hit.set(p, 1);
        w.hit(p, m.dmg);
      }
    });
  }
}

// Each of the three rings hurts a grounded player on its edge once.
function chimeHits(m, t, e, awake, w, floorY) {
  tickRings(e).forEach((r, i) => {
    if (!r) return;
    for (const p of awake) {
      const key = p, got = t.hit.get(key) || 0;
      if (got & 1 << i || !onFloor(p, w, floorY)) continue;
      if (Math.abs(dist2(m, p) - r) >= TICK.band || p.pos.y - w.map.heightAt(p.pos.x, p.pos.z) > 0.3 || !seen(w.map, m.pos, p.pos)) continue;
      t.hit.set(key, got | 1 << i);
      w.hit(p, m.dmg * TICK.ringDmg);
    }
  });
}

// the cuckoo bird's beak shot, straight at the chest
function peck(m, target, w) {
  const g = target.lure || target.pos;
  const from = new THREE.Vector3(m.pos.x, w.map.heightAt(m.pos.x, m.pos.z) + 4.0, m.pos.z);
  const dir = new THREE.Vector3(g.x - from.x, g.y + 1.2 - from.y, g.z - from.z).normalize();
  from.addScaledVector(dir, 0.5);
  const mesh = lookMesh('peck');
  mesh.position.copy(from);
  mesh.lookAt(from.clone().add(dir));
  w.scene.add(mesh);
  w.addShot({ mesh, v: dir.multiplyScalar(TICK.peckSpeed), dmg: m.dmg * TICK.peckDmg, life: 2.2, grav: 0, chill: 0, look: 'peck' });
}

// ----- looks (host and guest): the hands, the rings, the dial -----
function tickArena(rig) {
  if (rig.arena) return rig.arena;
  const group = new THREE.Group();
  rig.root.add(group);
  const barGeo = new THREE.BoxGeometry(0.5, 0.5, 1);
  barGeo.translate(0, 0, 0.5);
  const handMat = new THREE.MeshLambertMaterial({ color: 0xf0c040, emissive: 0x7a5200 });
  const hands = [0, 1].map(() => {
    const pivot = new THREE.Group(), bar = new THREE.Mesh(barGeo, handMat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.7, 6).rotateX(Math.PI / 2), handMat);
    pivot.add(bar, tip);
    pivot.position.y = TICK.shin;
    pivot.visible = false;
    group.add(pivot);
    return { pivot, bar, tip };
  });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd860, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const rings = [0, 1, 2].map(() => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.2, 8), ringMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.1;
    mesh.visible = false;
    mesh.userData.r = -1;
    group.add(mesh);
    return mesh;
  });
  return rig.arena = { group, hands, rings };
}

// gone for good (the boss died): hide the hands and rings so they do not hang about during the goodbye
export function hideArena(m) { if (m.model?.arena) m.model.arena.group.visible = false; }

function tickAnimate(m, dt, look, rig, fun, body) {
  // elapsed time in the state; a guest only learns stateT 15 times a second, so count on locally in between
  if (m.fnLast !== m.stateT) { m.fnLast = m.stateT; m.fnAge = 0; } else m.fnAge = Math.min(0.12, (m.fnAge || 0) + dt);
  const total = TICK_LEN[m.state] || 0, e = total ? Math.min(total, total - m.stateT + m.fnAge) : 0, st = m.state;
  const near = Math.hypot(look.x - m.pos.x, look.z - m.pos.z) < 20;
  const A = tickArena(rig);
  const s = rig.root.scale.x;
  A.group.visible = s > 0.2;
  A.group.scale.setScalar(1 / Math.max(0.2, s));
  A.group.rotation.y = -rig.root.rotation.y;
  // the clock hands: ticking, whirring up for a sweep, running backwards for the rewind
  const k = st === 'sweep' ? Math.min(1, e / TICK.wind) : 0;
  fun.min.rotation.z += (st === 'rewindcue' ? 14 : st === 'sweep' ? 8 + 55 * k * k : st === 'walk' ? -0.7 : -2) * dt * (st === 'sweep' ? -1 : 1);
  fun.hour.rotation.z += (st === 'rewindcue' ? 1.2 : -0.06) * dt;
  fun.pend.rotation.z = Math.sin(m.age * (st === 'rewindcue' ? -9 : 3)) * (st === 'rewindcue' ? 0.8 : 0.5);
  if (st === 'sweep' && e < TICK.wind) { body.position.x = Math.sin(m.age * 70) * 0.04 * k; body.scale.multiplyScalar(1 + 0.06 * k); }
  // sweep hands
  const hands = st === 'sweep' ? tickHands(m, e) : [];
  A.hands.forEach((h, i) => {
    const d = hands[i];
    h.pivot.visible = !!d;
    if (!d) return;
    h.pivot.rotation.y = d.a;
    h.bar.scale.z = Math.max(0.01, d.len - 0.3);
    h.tip.position.z = d.len;
  });
  // chime rings
  const radii = st === 'chime' ? tickRings(e) : [0, 0, 0];
  A.rings.forEach((mesh, i) => {
    const r = radii[i];
    mesh.visible = r > 0;
    if (r > 0 && Math.abs(mesh.userData.r - r) > 0.03) {
      mesh.geometry.dispose();
      mesh.geometry = new THREE.RingGeometry(Math.max(0.01, r - TICK.band), r + TICK.band * 0.6, Math.min(64, 16 + Math.ceil(r * 4)));
      mesh.userData.r = r;
    }
  });
  if (st === 'chime') {
    const due = Math.min(TICK.rings, Math.floor(e / TICK.bong) + 1);
    while (m.bongs < due) { if (near) sfx.chime(); m.bongs++; }
    const pulse = Math.max(0, 1 - (e % TICK.bong) / 0.25) * (e < TICK.rings * TICK.bong ? 1 : 0);
    body.scale.x *= 1 + 0.1 * pulse; body.scale.y *= 1 - 0.06 * pulse;
  }
  // cuckoo door and bird
  const open = st === 'cuckoo' ? Math.min(1, e / 0.2) * (1 - Math.min(1, Math.max(0, (e - 1.2) / 0.25))) : 0;
  const pop = st === 'cuckoo' ? Math.min(1, Math.max(0, (e - 0.15) / 0.25)) * (1 - Math.min(1, Math.max(0, (e - 1.0) / 0.2))) : 0;
  fun.door.rotation.y += (-1.9 * open - fun.door.rotation.y) * Math.min(1, dt * 20);
  fun.bird.visible = pop > 0.02;
  fun.bird.position.set(0, 1.9 + 0.2 * pop, 0.1 + 0.2 * pop);
  fun.bird.rotation.x = e > TICK.peckAt && e < TICK.peckAt + 0.25 ? 0.7 : 0;
  if (st === 'rewindcue') body.rotation.z += Math.sin(m.age * 30) * 0.03;
}

// ---------- Madame Mirage ----------
// GLARE_BACK is read by main.js hitMonster: a gun bullet that hits her during glare hurts its shooter for this share
// of the unscaled damage, at most REFLECT_CAP per bullet.
export const GLARE_BACK = 0.25, REFLECT_CAP = 15;
const MIR = {
  range: 18, cloneRange: 25, cloneEvery: 14, glareEvery: 9, swapEvery: 12, glare: 1.5, cue: 1.5, gap: 1.5,
  cloneMax: 2, cloneMaxGrumpy: 4, cloneCount: 2, afterSwap: 1, shardEvery: 3, shardRange: 16, shardSpeed: 11, shardLife: 2.2,
};

function mirage(m, dt, player, dist, w) {
  const t = m.mm ||= { clone: 6, glare: 9, swap: 12 };
  if (m.state === 'walk') {
    t.clone -= dt; t.glare -= dt; t.swap -= dt;       // the clocks only run while she walks
    if (m.stun) return 1;
    const ready = [];
    if (t.clone <= 0 && dist < MIR.cloneRange) ready.push(['clone', t.clone]);
    if (dist < MIR.range) {
      if (t.glare <= 0) ready.push(['glare', t.glare]);
      if (t.swap <= 0) ready.push(['swap', t.swap]);
    }
    ready.sort((a, b) => a[1] - b[1]);                // the most overdue goes first, never two at once
    const go = ready[0]?.[0];
    if (go === 'clone') { spawnClones(m, player, w); t.clone = MIR.cloneEvery; hold(t); }
    else if (go === 'glare') { m.state = 'glare'; m.stateT = MIR.glare; return 0; }
    else if (go === 'swap') { m.state = 'swapcue'; m.stateT = MIR.cue; return 0; }
    return 1;
  }
  m.stateT -= dt;
  if (m.stateT <= 0) {
    if (m.state === 'swapcue') { swapPlaces(m, w, player); t.swap = MIR.swapEvery; }
    else t.glare = MIR.glareEvery;
    hold(t);
    m.state = 'walk';
  }
  return 0;
}
// after anything she does, the other clocks wait a moment so moves never pile up
const hold = t => { t.clone = Math.max(t.clone, MIR.gap); t.glare = Math.max(t.glare, MIR.gap); t.swap = Math.max(t.swap, MIR.gap); };

// two clones (as many as fit under the cap) beside her, looking just like her
function spawnClones(m, player, w) {
  const max = m.grumpy ? MIR.cloneMaxGrumpy : MIR.cloneMax;
  const alive = w.list.filter(o => o.owner === m).length;
  const n = Math.min(MIR.cloneCount, max - alive);
  const g = player.lure || player.pos, d = Math.hypot(g.x - m.pos.x, g.z - m.pos.z) || 1;
  const px = (g.z - m.pos.z) / d, pz = -(g.x - m.pos.x) / d;     // sideways to the line towards the player
  for (let i = 0; i < n; i++) {
    const slot = alive + i, side = slot % 2 ? 1 : -1, far = 3.4 + Math.floor(slot / 2) * 2.6;
    let x = m.pos.x + px * side * far, z = m.pos.z + pz * side * far;
    if (w.map.solidAt(x, z)) { x = m.pos.x - px * side * far; z = m.pos.z - pz * side * far; }
    if (w.map.solidAt(x, z)) { x = m.pos.x; z = m.pos.z; }
    const kid = w.spawn(m.grumpy ? 'g-mirageclone' : 'mirageclone', x, z, 1, 1, null);
    kid.speed = m.speed;                                         // the same pace as her
    kid.dmg = m.dmg * 0.5;
    kid.hp = kid.maxHp = 1;                                      // never scaled by wave or grumpy
    kid.hpScale = 1;
    kid.owner = m;
    w.map.collide(kid.pos, 0.9);
    w.fx.burst(kid.bodyPos(), [0xdff4ff, 0xffffff, 0xf0c040], 14, 4, 0.18);
  }
}

// at the end of the cue she and the nearest player she can see (same floor, awake) trade places; otherwise nothing happens
function swapPlaces(m, w, player) {
  const floorY = w.map.heightAt(m.pos.x, m.pos.z);
  const pool = (w.awake || [player]).filter(p => !p.down && onFloor(p, w, floorY) && w.clearLine(m.pos, p.pos));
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

// a grumpy clone's glass shard: straight at the chest, half the clone's damage
function shardShot(m, player, w) {
  const g = player.lure || player.pos;
  const from = new THREE.Vector3(m.pos.x, w.map.heightAt(m.pos.x, m.pos.z) + 1.9, m.pos.z);
  const dir = new THREE.Vector3(g.x - from.x, g.y + 1.2 - from.y, g.z - from.z).normalize();
  from.addScaledVector(dir, 1.2);
  const mesh = lookMesh('shard');
  mesh.position.copy(from);
  mesh.lookAt(from.clone().add(dir));
  w.scene.add(mesh);
  m.squash = 0.6;
  w.addShot({ mesh, v: dir.multiplyScalar(MIR.shardSpeed), dmg: m.dmg * 0.5, life: MIR.shardLife, grav: 0, chill: 0, look: 'shard' });
}

function mirageAnimate(m, dt, rig, fun, body) {
  if (!fun.fx) return;
  const glare = m.state === 'glare', cue = m.state === 'swapcue', on = glare || cue;
  fun.fx.visible = on;
  if (!on) return;
  const k = glare ? Math.min(1, (MIR.glare - m.stateT) / 0.2) : Math.min(1, (MIR.cue - m.stateT) / MIR.cue);
  fun.sheenMat.color.setHex(glare ? 0xffffff : 0xa8ecff);
  fun.sheenMat.opacity = glare ? (0.42 + 0.14 * Math.sin(m.age * 28)) * k : 0.1 + 0.22 * k * (0.5 + 0.5 * Math.sin(m.age * 18));
  fun.streak.visible = glare;
  fun.streak.position.x = ((m.age * 1.7) % 1) * 1.3 - 0.65;
  fun.sparks.forEach((sp, i) => {
    const pulse = Math.max(0, Math.sin(m.age * (glare ? 15 : 8) + i * 1.9));
    sp.visible = glare || (cue && k > 0.4);
    sp.scale.setScalar(0.25 + 0.9 * pulse);
    sp.rotation.z = m.age * 3 + i;
  });
  if (glare) body.scale.multiplyScalar(1.03 + 0.02 * Math.sin(m.age * 30));
  else body.rotation.z += Math.sin(m.age * 38) * 0.035 * k;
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

const SHUT = { unwound: 1, puff: 1, honk: 1, rattle: 1 };

// runs for every funhouse monster on the host and on guests, right after animateMonster poses it
export function funhouseAnimate(m, dt, look) {
  const rig = m.model, fun = rig.fun || {}, body = rig.body;
  if (m.lastState !== m.state) {
    if (m.lastState && Math.hypot(look.x - m.pos.x, look.z - m.pos.z) < (m.state === 'rewindcue' || m.state === 'swapcue' ? 32 : 20)) stateSound(m);
    m.bongs = m.lastState ? 0 : 3;   // a boss met mid-chime does not replay the bongs it missed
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
    tickAnimate(m, dt, look, rig, fun, body);
  } else if (m.kind === 'mirage') {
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
  if (m.kind === 'ticktock') { if (m.state === 'sweep') sfx.whirr(); else if (m.state === 'cuckoo') sfx.cuckoo(); else if (m.state === 'rewindcue') sfx.rewindCue(); }
  if (m.kind === 'mirage') { if (m.state === 'swapcue') sfx.swapCue(); else if (m.state === 'glare') sfx.shine(); }
  if (m.kind === 'jackbox') { if (m.state === 'rattle') sfx.rattle(); else if (m.state === 'open') sfx.spring(); }
}

