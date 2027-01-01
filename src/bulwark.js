// Thornguard's Bulwark Charge: the wide shield, pushing what it touches, the slide after it and the dizzy stars.
// Who moves what: the host moves every monster. A guest who charges moves their own copies at once and tells the host where they are
// (coop.js); the host follows, and the guest looks at the host's again when the slide is over.
import * as THREE from '../vendor/three.module.js';
import { hasProps, prop } from './props.js';
import { part } from './models.js';
import { poofStar, laneTile, laneArrow } from './effects.js';

// half: half the width of the shield. ahead: how far its front is from the player. After the shield a monster keeps its speed for
// `coast` seconds and then slows down by `brake` per second; its last `stun` seconds only start when it stands still.
// deep: how far in front of the shield the pile may reach. Whoever is pushed farther slips off to the side, `spill` units a second.
export const BULWARK = { half: 2.2, ahead: 1, speed: 17, time: 1.1, coast: 0.12, brake: 34, stun: 1, deep: 3, spill: 11 };
const OPEN = 0.22, CLOSE = 0.18;   // seconds to fold the shield out and away
const CATCH = 12;     // how fast a monster found behind the front of the shield is brought to it, so that nothing jumps
const SETTLE = 0.5;   // a guest waits this long after a slide before looking at the host's place for it again
const SILENT = 0.5;   // the host lets go of a guest's monster if it hears nothing about it for this long

const flies = m => m.fly && m.kind !== 'flutterbook';   // above walls and props
const radius = m => Math.min(m.r, 0.9);

// ---------- the look ----------
const WING = [0.75, 1.45];   // where a wing is hinged, how long it is
function shieldMesh() {
  const g = new THREE.Group();
  if (hasProps('bulwark_mid')) {
    prop(g, 'bulwark_mid', 0, 0, 0);
    return { g, wings: [prop(g, 'bulwark_wing_L', WING[0], 0, -0.04), prop(g, 'bulwark_wing_R', -WING[0], 0, -0.04)] };
  }
  part(g, 'box', 0x3f6ae0, 1.44, 1, 0.1, 0, 0.62, 0);
  part(g, 'box', 0xffc63c, 0.4, 0.4, 0.14, 0, 0.65, 0);
  return { g, wings: [1, -1].map(s => {
    const w = new THREE.Group();
    w.position.set(s * WING[0], 0, -0.04);
    part(w, 'box', 0x3f6ae0, 1.4, 0.75, 0.1, s * 0.72, 0.55, 0);
    g.add(w);
    return w;
  }) };
}

// The wide shield of one hero, me or a teammate. state: 0 away, 1 ready, 2 charging
export function wideShield(root) {
  let made = null, open = 0, brace = 0, t = 0, near = 0;
  const bend = [0, 0];
  return {
    update(dt, state, map, pos, yaw) {
      open = Math.max(0, Math.min(1, open + (state ? dt / OPEN : -dt / CLOSE)));
      if (made) made.g.visible = open > 0;
      if (!open) { brace = 0; return; }
      if (!made) { made = shieldMesh(); root.add(made.g); }
      t += dt;
      const ease = Math.min(1, dt * 14), sin = Math.sin(yaw), cos = Math.cos(yaw), { g, wings } = made;
      brace += ((state === 2 ? 1 : 0) - brace) * ease;
      // in a narrow place the wings fold back, and close to a wall he holds it closer, so it does not stick through
      near += ((map.solidAt(pos.x + sin * 1.1, pos.z + cos * 1.1) ? 0.4 : 0) - near) * ease;
      const swing = 1 + 2.2 * (open - 1) ** 3 + 1.2 * (open - 1) ** 2;   // unfolds a little too far, then settles
      const front = 0.45 + 0.45 * open + 0.1 * brace - near;
      wings.forEach((w, i) => {
        const s = i ? -1 : 1;
        let fold = 0;
        for (; fold < 1.5; fold += 0.3) {
          const x = s * (WING[0] + WING[1] * Math.cos(fold)), z = front - WING[1] * Math.sin(fold);
          if (!map.solidAt(pos.x + cos * x + sin * z, pos.z - sin * x + cos * z)) break;
        }
        bend[i] += (fold - bend[i]) * ease;
        w.rotation.y = s * ((1 - swing) * 2.7 + bend[i]);
        w.scale.setScalar(0.5 + 0.5 * open);
      });
      g.scale.setScalar(0.35 + 0.65 * open);
      g.position.set(0, 0.35 * (1 - open) - 0.06 * open + 0.06 * brace + Math.sin(t * (state === 2 ? 38 : 2.4)) * 0.015, front);
      g.rotation.x = -0.1 + 0.24 * brace;
    },
  };
}

// The way the charge would go if you did not turn: shown while the shield is ready, only to its owner. Two draw calls
const TILES = Math.ceil(BULWARK.speed * BULWARK.time) + 1, ARROWS = 8, GAP = 2.6, LIFT = 0.07;
let lane = null;
export function chargeLane(scene) {
  let t = 0;
  const place = new THREE.Matrix4(), step = new THREE.Vector3(), feet = new THREE.Vector3();
  return {
    hide() { if (lane) lane.visible = false; },
    update(dt, map, p) {
      if (!lane) {
        lane = new THREE.Group();
        for (const [m, n] of [[laneTile(), TILES], [laneArrow(), ARROWS]]) {
          const many = new THREE.InstancedMesh(m.geometry, m.material, n);
          many.frustumCulled = false;
          lane.add(many);
        }
        lane.children[1].renderOrder = 1;   // the arrows on top of the floor
      }
      if (lane.parent !== scene) scene.add(lane);
      if (!lane.visible) t = 0;
      lane.visible = true;
      t += dt;
      const x = Math.sin(p.yaw), z = Math.cos(p.yaw), max = BULWARK.speed * BULWARK.time;
      // walk it with his whole body, until a wall stops him
      let far = 0;
      feet.copy(p.pos);
      for (; far < max; far += 0.25) {
        const ax = feet.x, az = feet.z;
        feet.x += x * 0.25; feet.z += z * 0.25;
        feet.y = map.heightAt(ax, az);
        map.collide(feet, 0.45);
        if ((feet.x - ax) * x + (feet.z - az) * z < 0.12) break;
      }
      const from = BULWARK.ahead, end = Math.max(from + 0.5, Math.min(far, max) + BULWARK.ahead), ground = d => map.heightAt(p.pos.x + x * Math.min(d, far), p.pos.z + z * Math.min(d, far));
      // over the edges of the steps, never through them: the highest floor within one unit, except off a ledge
      const high = d => {
        const here = ground(d);
        let top = here;
        for (const e of [-1, -0.5, 0.5, 1]) { const h = ground(Math.max(0, d + e)); if (h - here <= 1.2) top = Math.max(top, h); }
        return top;
      };
      // a piece from a to b along the way, slanted to follow stairs; off a ledge it stays level
      const lay = (mesh, i, d, long, wide, tall, a, b) => {
        let rise = high(b) - high(a);
        if (Math.abs(rise) > 1.2) rise = 0;
        step.set(x * long, rise / (b - a) * long, z * long);
        place.set(z * wide, 0, step.x, p.pos.x + x * d, 0, tall, step.y, high(a) + rise * (d - a) / (b - a) + LIFT, -x * wide, 0, step.z, p.pos.z + z * d, 0, 0, 0, 1);
        mesh.setMatrixAt(i, place);
      };
      const [tiles, arrows] = lane.children, n = Math.min(TILES, Math.ceil(end - from)), long = (end - from) / n;
      for (let i = 0; i < n; i++) lay(tiles, i, from + i * long, long, 1, 1, from + i * long, from + (i + 1) * long);
      tiles.count = n;
      let k = 0;
      for (let d = from + 0.6 + t * 4 % GAP; d < end - 0.4 && k < ARROWS; d += GAP) {   // they grow at the start and shrink at the end
        const size = Math.min(1, (d - from) / 1.5, (end - d) / 1.5);
        lay(arrows, k++, d, size, size, 1, d - 0.5, d + 0.5);
      }
      arrows.count = k;
      tiles.instanceMatrix.needsUpdate = arrows.instanceMatrix.needsUpdate = true;
    },
  };
}

// three little stars circling over every dizzy monster, all in one mesh
const MAX = 120, at = new THREE.Object3D();
let stars = null;
export function dizzyStars(scene, list) {
  let n = 0;
  for (const m of list) {
    if (!m.dizzy || m.hidden || !(m.stun > 0 || m.slide) || n > MAX - 3) continue;
    if (!stars) {
      const { geometry, material } = poofStar();
      stars = new THREE.InstancedMesh(geometry, material, MAX);
      stars.frustumCulled = false;
    }
    const size = 0.45 * (m.slide ? 1 : Math.min(1, m.stun * 5)) * (1 - 0.5 * (m.lean || 0));
    for (let k = 0; k < 3; k++) {
      const a = m.age * 5 + k * 2.094;
      at.position.set(m.pos.x + Math.cos(a) * 0.5, m.pos.y + m.head[0] + m.headR + 0.22 + Math.sin(a * 2) * 0.05, m.pos.z + Math.sin(a) * 0.5);
      at.rotation.y = -a;
      at.scale.setScalar(size);
      at.updateMatrix();
      stars.setMatrixAt(n++, at.matrix);
    }
  }
  if (!stars) return;
  if (stars.parent !== scene) scene.add(stars);
  stars.visible = n > 0;
  stars.count = n;
  stars.instanceMatrix.needsUpdate = true;
}

// pushed: it leans back and raises dust. Standing: it wobbles. Called after the normal animation
export function dizzyLook(m, dt, fx) {
  const v = m.slide || m.drift, speed = v ? Math.hypot(v.x, v.z) : 0, body = m.model.body;
  if (!m.dizzy && !m.lean) return;
  m.lean = (m.lean || 0) + (Math.min(1, speed / BULWARK.speed) - (m.lean || 0)) * Math.min(1, dt * 14);
  if (speed > 0.5) m.leanTo = Math.atan2(v.x, v.z);
  if (!m.dizzy && m.lean < 0.01) { m.lean = 0; return; }
  const a = (m.leanTo || 0) - m.model.root.rotation.y, still = 1 - m.lean;
  body.position.y *= still;
  body.rotation.x = body.rotation.x * still + Math.cos(a) * 0.45 * m.lean;
  body.rotation.z = (m.dizzy ? Math.sin(m.age * 16) * 0.22 : body.rotation.z) * still - Math.sin(a) * 0.45 * m.lean;
  if (speed > 3 && Math.random() < dt * 22) fx.burst(m.pos.clone().setY(m.pos.y + 0.12), [0xd8c8a0, 0xffffff], 1, 1.6, 0.17);
}

// ---------- the rules ----------
// bosses stand firm; whoever is in the air or still on its way through a hole stays there
export const canShove = m => !m.boss && !m.airborne && !m.hidden && !m.out && !m.tun && !m.stuck && !(m.entry?.boards > 0);

// small steps, so nothing skips through a wall
function move(map, pos, m, x, z) {
  const n = Math.ceil(Math.hypot(x, z) / 0.3) || 1;
  for (let i = 0; i < n; i++) {
    const ox = pos.x, oz = pos.z;
    pos.x += x / n; pos.z += z / n;
    if (flies(m)) continue;
    pos.y = Math.max(pos.y, map.heightAt(ox, oz));   // up the stairs: the Big Top takes a floor far above its feet for a wall
    map.collide(pos, radius(m));
    if (map.solidAt(pos.x, pos.z)) { pos.x = ox; pos.z = oz; return; }   // a gap too tight for it: stop in front
  }
}

// One frame of the charge: what touches the shield stays on its front. from: where the player was a frame ago.
// A monster only ever moves the way the shield faces, so in a turn it slips off the edge. Returns who was touched for the first time
export function plough(game, touched, from, dt) {
  const { player: p, map } = game, x = Math.sin(p.yaw), z = Math.cos(p.yaw), fresh = [], held = new Set();
  const moved = Math.min(BULWARK.speed * dt * 1.5, Math.max(0, (p.pos.x - from.x) * x + (p.pos.z - from.z) * z));
  const speed = Math.min(BULWARK.speed, moved / dt);
  const list = game.monsters.list.filter(canShove);
  const clear = m => {   // no pushing through a wall
    if (flies(m)) return true;
    const dx = m.pos.x - p.pos.x, dz = m.pos.z - p.pos.z, n = Math.ceil(Math.hypot(dx, dz) / 0.5);
    for (let k = 1; k < n; k++) if (map.solidAt(p.pos.x + dx * k / n, p.pos.z + dz * k / n)) return false;
    return Math.abs(map.heightAt(m.pos.x, m.pos.z) - p.pos.y) < 2;
  };
  const touch = m => { if (!touched.has(m)) { touched.add(m); fresh.push(m); m.squash = 1; } };
  const take = (m, push) => {
    touch(m);
    move(map, m.pos, m, x * push, z * push);
    m.slide = { x: x * speed, z: z * speed, coast: BULWARK.coast, held: true, on: true, land: m.slide?.land, rest: m.slide?.rest };
    m.dizzy = true;
    held.add(m);
  };
  for (const m of list) {
    const dx = m.pos.x - p.pos.x, dz = m.pos.z - p.pos.z, front = dx * x + dz * z, side = dx * z - dz * x, want = BULWARK.ahead + m.r;
    if (Math.abs(side) > BULWARK.half + m.r * 0.4 || front > want + 0.02 || front < -0.1 || !clear(m)) continue;
    take(m, Math.min(want - front, moved + CATCH * dt));
  }
  // over the top of the pile: off to the nearer side, past the end of the shield
  const spill = m => {
    touch(m);
    const s = m.slide, side = s?.side || ((m.pos.x - p.pos.x) * z - (m.pos.z - p.pos.z) * x < 0 ? -1 : 1), on = speed * 0.75, out = BULWARK.spill * side;
    m.slide = { x: x * on + z * out, z: z * on - x * out, coast: BULWARK.coast, held: false, side, land: s?.land, rest: s?.rest };
    m.dizzy = true;
  };
  // the pile: whoever is pressed against one on the shield goes along (the set grows while this runs)
  for (const q of held) for (const m of list) {
    if (held.has(m) || flies(m) !== flies(q)) continue;
    const dx = m.pos.x - q.pos.x, dz = m.pos.z - q.pos.z;
    if (dx * x + dz * z <= 0 || Math.hypot(dx, dz) >= m.r + q.r + 0.02) continue;
    if ((m.pos.x - p.pos.x) * x + (m.pos.z - p.pos.z) * z - BULWARK.ahead - m.r > BULWARK.deep) spill(m); else take(m, moved);
  }
  return fresh;
}

// One frame after (or on) the shield. slide.land is called by monsters.js when it has come to rest: that is when it hurts.
// guest: this is a guest's own copy. slide.at: where the charging guest's copy is; the host's glides after it, just like their hero does
export function slide(map, m, dt, guest) {
  const s = m.slide;
  if (!guest) m.stun = Math.max(m.stun || 0, BULWARK.stun);
  if (s.at) {
    const k = Math.min(1, dt * 12);
    m.pos.x += (s.at.x - m.pos.x) * k;
    m.pos.z += (s.at.z - m.pos.z) * k;
    if (s.held && (s.silent += dt) < SILENT) return;
  } else if (s.held) { s.held = false; return; }   // plough() says so again every frame
  s.on = false;
  const pos = s.at || m.pos, v = Math.hypot(s.x, s.z);
  if (v) {
    const { x, z } = pos;
    move(map, pos, m, s.x * dt, s.z * dt);
    if (Math.hypot(pos.x - x, pos.z - z) < v * dt * 0.4) { s.x = s.z = 0; return; }   // a wall
    if ((s.coast -= dt) > 0) return;
    const keep = Math.max(0, v - BULWARK.brake * dt) / v;
    s.x *= keep; s.z *= keep;
    return;
  }
  // standing still: a short breath, then it is over
  s.rest ??= guest ? SETTLE : 0;
  if ((s.rest -= dt) > 0) return;
  if (s.at && s.rest > -0.5 && Math.hypot(s.at.x - m.pos.x, s.at.z - m.pos.z) > 0.05) return;   // not for ever: the crowd may stand in the way
  m.slide = null;
  return s.land;
}

// ---------- co-op: a guest's charge ----------
// what the guest has to tell: everyone on the shield, and once more when it comes off
export function shoved(list) {
  const out = [], f = v => Math.round(v * 100) / 100;
  for (const m of list) {
    const s = m.slide;
    if (!s || s.told) continue;
    s.told = !s.on;
    out.push([m.id, f(m.pos.x), f(m.pos.z), f(s.x), f(s.z), s.told ? f(Math.max(0, s.coast)) : -1]);
  }
  return out;
}
export function shoveCame(list, news) {
  for (const [id, x, z, vx, vz, coast] of news) {
    const m = list.find(q => q.id === id);
    if (!m || !canShove(m)) continue;
    m.slide = { x: vx, z: vz, coast: Math.max(0, coast), held: coast < 0, silent: 0, at: new THREE.Vector3(x, m.pos.y, z) };
    m.dizzy = true;
  }
}
