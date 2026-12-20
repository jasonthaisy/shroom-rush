import * as THREE from '../vendor/three.module.js';
import { sfx } from './audio.js';

export const GUNS = {
  acorn: { name: 'Acorn Pistol', dmg: 30, rate: 0.24, mag: 10, reserve: 80, reload: 1.1, spread: 0.008, kick: 0.012, auto: false, color: 0xffd070, sound: 520 },
  bramble: { name: 'Bramble SMG', dmg: 22, rate: 0.075, mag: 36, reserve: 216, reload: 1.6, spread: 0.035, kick: 0.006, auto: true, color: 0xc8ff80, sound: 420 },
  ironbark: { name: 'Ironbark Rifle', dmg: 48, rate: 0.12, mag: 30, reserve: 180, reload: 1.9, spread: 0.014, kick: 0.01, auto: true, color: 0xffe0a0, sound: 300 },
  thunder: { name: 'Thunder Scattergun', prank: 'shove', dmg: 28, rate: 0.7, mag: 6, reserve: 48, reload: 2.2, spread: 0.075, kick: 0.05, auto: false, pellets: 9, color: 0xffa060, sound: 180 },
  longreach: { name: 'Longreach Marksman', prank: 'chill', dmg: 180, rate: 0.55, mag: 8, reserve: 48, reload: 2.3, spread: 0.001, kick: 0.04, auto: false, pierce: 4, color: 0xa0e8ff, sound: 700 },
  bubble: { name: 'Bubble Blaster', prank: 'bubble', dmg: 220, rate: 0.6, mag: 12, reserve: 60, reload: 2.4, spread: 0.01, kick: 0.025, auto: true, splash: 3.5, color: 0x8fe4ff, sound: 900 },
};
Object.assign(GUNS, {
  honey: { name: 'Honey Cannon', prank: 'honey', dmg: 90, rate: 0.35, mag: 12, reserve: 84, reload: 2, spread: 0.01, kick: 0.02, auto: true, splash: 2.8, root: 2.2, color: 0xffc030, sound: 240 },
  spark: { name: 'Spark Coil', prank: 'zap', dmg: 70, rate: 0.18, mag: 40, reserve: 240, reload: 1.9, spread: 0.015, kick: 0.006, auto: true, chain: 3, color: 0x80d0ff, sound: 1100 },
  drill: { name: 'Drill Popper', dmg: 130, rate: 0.22, mag: 24, reserve: 144, reload: 2, spread: 0.006, kick: 0.012, auto: true, pierce: 5, drill: true, color: 0xff8850, sound: 360 },
  comet: { name: 'Comet Launcher', prank: 'launch', dmg: 520, rate: 0.9, mag: 4, reserve: 32, reload: 2.6, spread: 0.004, kick: 0.05, auto: false, splash: 5, color: 0xff70d0, sound: 130 },
});
// Funhouse only (no chest has it): hold to wind, release to fire. charge 0..1 sets damage, pierce and knockback.
GUNS.popper = { name: 'Wind-Up Popper', prank: 'cork', dmg: 150, rate: 0.35, mag: 6, reserve: 48, reload: 2.4, spread: 0.004, kick: 0.04, auto: false, windup: 1.2, maxDmg: 900, maxPierce: 6, push: 4, color: 0xe0a060, sound: 200 };
// Mansion mystery chest only: one pull launches a volley of small homing firework rockets. One "ammo" is one volley.
GUNS.pinwheel = { name: 'Pinwheel Barrage', prank: 'shove', dmg: 75, rate: 0.8, mag: 4, reserve: 24, reload: 2.4, spread: 0, kick: 0.03, auto: false, splash: 2.0,
  volley: 5, fan: 0.12, rocketSpeed: 26, turn: 4, seekRange: 30, seekCone: 35, fuse: 1.6, color: 0xff70d0, sound: 260 };
// Funhouse only (sold in the Bunker): one click fires a burst of `burst` bullets, `burstGap` seconds apart; `rate` is the wait after the burst.
GUNS.tripop = { name: 'Tri-Pop Pistol', prank: 'shove', dmg: 70, rate: 0.35, burst: 3, burstGap: 0.07, mag: 18, reserve: 144, reload: 1.5, spread: 0.01, kick: 0.015, auto: false, color: 0xff6a7a, sound: 600 };
// Mansion only (sold in Big Top pit 2): hold to spray. Each tick is a short-range hitscan (`range` caps the ray), drawn as a stream of droplets instead of a tracer.
GUNS.seltzer = { name: 'Seltzer Squirter', prank: 'slip', dmg: 40, rate: 0.06, mag: 120, reserve: 480, reload: 2.6, spread: 0.03, kick: 0.004, auto: true, range: 9, pierce: 3, spray: true, color: 0xbfe8ff, sound: 0 };
export const newGun = id => ({ id, ...GUNS[id], clip: GUNS[id].mag, ammo: GUNS[id].reserve });

// distance along a ray to a sphere, or Infinity
function raySphere(o, d, c, r) {
  const x = c.x - o.x, y = c.y - o.y, z = c.z - o.z;
  const t = x * d.x + y * d.y + z * d.z;
  const q = x * x + y * y + z * z - t * t;
  if (q > r * r) return Infinity;
  const h = Math.sqrt(r * r - q);
  return t + h < 0 ? Infinity : Math.max(0, t - h);
}

function wallDistance(map, o, d, max) {
  for (let t = 0; t < max; t += 0.2) if (map.stopsShot(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) return t;
  return max;
}

const TRAIL = [0xff70d0, 0x9affd0, 0xffe040, 0xffffff];
const ROCKET_COLORS = [0xff70d0, 0x7affc0, 0xffe040, 0xff70d0, 0x7affc0];
const rocketBox = new THREE.BoxGeometry(1, 1, 1);

// The fan of start directions: a small pinwheel of offsets around the aim.
export function volleyDirs(gun, base) {
  const right = new THREE.Vector3().crossVectors(base, new THREE.Vector3(0, 1, 0));
  if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
  right.normalize();
  const up = new THREE.Vector3().crossVectors(right, base).normalize();
  const turn = Math.random() * 6.283;
  return Array.from({ length: gun.volley }, (_, i) => {
    const a = turn + i / gun.volley * 6.283;
    return base.clone().addScaledVector(right, Math.cos(a) * gun.fan).addScaledVector(up, Math.sin(a) * gun.fan).normalize();
  });
}

// Pick a monster for each rocket: the nearest awake, visible ones inside the forward cone, shared out one each,
// then wrapping round (so a lone monster gets all of them).
function pickTargets(game, gun, from, base) {
  const cos = Math.cos(gun.seekCone * Math.PI / 180);
  const seen = game.monsters.list.filter(m => {
    if (m.hidden || m.fake) return false;
    const to = m.bodyPos().sub(from), dist = to.length();
    if (dist > gun.seekRange || dist < 0.01 || to.dot(base) / dist < cos) return false;
    return wallDistance(game.map, from, to.divideScalar(dist), dist) >= dist - m.bodyR - 0.3;
  }).sort((a, b) => a.pos.distanceTo(from) - b.pos.distanceTo(from));
  return Array.from({ length: gun.volley }, (_, i) => seen.length ? seen[i % seen.length] : null);
}

// Flies the rockets. `live` rockets hurt things; the copies drawn for teammates only look the part.
// aims: [{ dir, target }] where target is a monster (or null).
export function launchVolley(game, gun, from, aims, live, mates = []) {
  const { map, monsters, fx } = game;
  const hit = new Set();
  aims.forEach(({ dir, target }, i) => {
    const mesh = new THREE.Group();
    const col = ROCKET_COLORS[i % ROCKET_COLORS.length];
    const body = new THREE.Mesh(rocketBox, new THREE.MeshBasicMaterial({ color: col }));
    body.scale.set(0.14, 0.14, 0.4);
    const tip = new THREE.Mesh(rocketBox, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    tip.scale.set(0.2, 0.2, 0.12); tip.position.z = 0.24;
    mesh.add(body, tip);
    mesh.position.copy(from);
    const v = dir.clone();
    let trail = 0;
    const explode = () => {
      body.material.dispose(); tip.material.dispose();
      const at = mesh.position.clone();
      fx.burst(at, [0xff70d0, 0x7affc0, 0xffe040, 0xffffff], 22, 5, 0.16);
      fx.flash(at, 0xffffff);
      if (!live) return;
      sfx.pop();
      for (const m of mates) {
        const away = new THREE.Vector3(m.pos.x - at.x, 0, m.pos.z - at.z);
        if (!hit.has(m) && new THREE.Vector3(m.pos.x, m.pos.y + 0.9, m.pos.z).distanceTo(at) - 0.7 < gun.splash) { hit.add(m); game.coop.prank(m.id, gun.prank, away.lengthSq() > 0.25 ? away.normalize() : v); }
      }
      for (const m of [...monsters.list]) {
        const dist = m.bodyPos().distanceTo(at) - m.bodyR;
        if (dist >= gun.splash) continue;
        game.hitMonster(m, gun.dmg * (1 - Math.max(0, dist) / gun.splash * 0.5), false, false, gun);
      }
    };
    fx.play(mesh, gun.fuse, (it, dt) => {
      if (target && monsters.list.includes(target) && !target.hidden) {
        const want = target.bodyPos().sub(mesh.position);
        const angle = v.angleTo(want);
        if (angle > 1e-4) v.lerp(want.normalize(), Math.min(1, gun.turn * dt / angle)).normalize();
      }
      const steps = Math.ceil(gun.rocketSpeed * dt / 0.3), len = gun.rocketSpeed * dt / steps;
      for (let k = 0; k < steps; k++) {
        mesh.position.addScaledVector(v, len);
        const p = mesh.position;
        let stop = map.stopsShot(p.x, p.y, p.z);
        if (!stop && live) stop = monsters.list.some(m => !m.hidden && (m.bodyPos().distanceTo(p) < m.bodyR + 0.15 || m.headPos().distanceTo(p) < m.headR + 0.15));
        if (!stop && !live && target && monsters.list.includes(target)) stop = target.bodyPos().distanceTo(p) < target.bodyR + 0.15;
        if (stop) { it.life = 0; break; }
      }
      mesh.lookAt(mesh.position.clone().add(v));
      trail -= dt;
      if (trail <= 0) { trail = 0.03; fx.burst(mesh.position, TRAIL, 2, 0.6, 0.09); }
    }, explode);
  });
}

// Shots follow the crosshair, starting level with the player so nothing behind them is hit.
export function fire(game, gun, charge = 0) {
  const { camera, map, player, monsters, fx } = game;
  const base = player.lookDir();
  const skip = camera.position.distanceTo(player.pos.clone().setY(player.pos.y + 1.6));
  const origin = camera.position.clone().addScaledVector(base, skip);
  const muzzle = player.hero.hand.getWorldPosition(new THREE.Vector3()).addScaledVector(base, 0.6);
  const spread = gun.spread * (1 - player.aim * 0.6) * (player.moving ? 1.4 : 1);
  const coop = game.coop, mates = gun.prank && coop?.on() && coop.grief && !coop.lobby ? [...coop.mates.values()].filter(x => !x.down) : [];
  const wound = gun.windup ? charge : 0;   // wind-up guns: damage, pierce and knockback all grow with the wind
  const dmg = gun.windup ? gun.dmg + (gun.maxDmg - gun.dmg) * charge : gun.dmg;
  const reach = gun.windup ? 1 + Math.round((gun.maxPierce - 1) * charge) : gun.pierce || 1;
  if (gun.volley) {
    // rockets leave from the crosshair line, level with the eyes: the hand dips while walking and would start them in the floor
    const dirs = volleyDirs(gun, base), targets = pickTargets(game, gun, origin, base);
    launchVolley(game, gun, origin, dirs.map((dir, i) => ({ dir, target: targets[i] })), true, mates);
    if (coop?.on()) coop.volley(origin, dirs, targets.map(t => t?.id ?? null), gun.id);
    fx.flash(muzzle, gun.color);
    fx.burst(muzzle, TRAIL, 8, 3, 0.12);
    player.kick(Math.min(1, 0.3 + gun.kick * 14));
    sfx.shot(gun.sound);
    return;
  }
  const pranked = new Set();
  const prank = (m, dir) => {
    if (pranked.has(m)) return;
    pranked.add(m);
    if (gun.spray) { const now = performance.now(); if (now - (m.sprayed || 0) < 500) return; m.sprayed = now; }   // a spray ticks 16 times a second: tell a soaked mate twice a second, plenty to keep them slipping
    coop.prank(m.id, gun.prank, dir);
  };

  for (let n = 0; n < (gun.pellets || 1); n++) {
    const d = base.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(spread * 2)).normalize();
    let wall = wallDistance(map, origin, d, gun.range || 80);
    if (!gun.drill) for (const snow of monsters.walls) for (const spot of snow.spots) wall = Math.min(wall, raySphere(origin, d, spot, 0.75));
    const hits = [];
    for (const m of monsters.list) {
      if (m.hidden && !gun.drill) continue;   // underground
      const head = raySphere(origin, d, m.headPos(), m.headR);
      const body = raySphere(origin, d, m.bodyPos(), m.bodyR);
      const t = Math.min(head, body);
      if (t < wall) hits.push({ m, t, cap: head <= body });
    }
    for (const m of mates) {
      const t = Math.min(raySphere(origin, d, new THREE.Vector3(m.pos.x, m.pos.y + 1.6, m.pos.z), 0.45), raySphere(origin, d, new THREE.Vector3(m.pos.x, m.pos.y + 0.9, m.pos.z), 0.7));
      if (t < wall) hits.push({ m, t, mate: true });
    }
    hits.sort((a, b) => a.t - b.t);
    const taken = hits.slice(0, reach);
    const end = origin.clone().addScaledVector(d, taken.length === reach ? taken.at(-1).t : wall);
    if (gun.spray) { fx.spray(muzzle, end); if (taken.length || wall < gun.range) fx.burst(end, [0xffffff, 0xbfe8ff, 0xdff6ff], 3, 1.2, 0.1); }   // a stream, and a little foam where it lands
    else fx.tracer(muzzle, end, gun.color);
    // monster shots that can be shot (homing planes and the like): anything the ray passes within 0.5 of
    const range = origin.distanceTo(end);
    for (const s of monsters.shootables()) if (raySphere(origin, d, s.mesh.position, 0.5) <= range) game.shotHit(s);
    if (gun.splash) {
      fx.burst(end, [0x8fe4ff, 0xffffff, 0xc8a0ff], 26, 6, 0.3);
      for (const m of mates) {
        const away = new THREE.Vector3(m.pos.x - end.x, 0, m.pos.z - end.z);
        if (new THREE.Vector3(m.pos.x, m.pos.y + 0.9, m.pos.z).distanceTo(end) - 0.7 < gun.splash) prank(m, away.lengthSq() > 0.25 ? away.normalize() : base);
      }
      for (const m of [...monsters.list]) {
        const dist = m.bodyPos().distanceTo(end) - m.bodyR;
        if (dist >= gun.splash) continue;
        if (gun.root) m.stun = m.boss ? 0.4 : gun.root;
        game.hitMonster(m, gun.dmg * (1 - Math.max(0, dist) / gun.splash * 0.5), false, false, gun);
      }
    } else {
      // the teammate is shoved as far as a monster would be: the direction is flat and as long as the wind
      const flat = new THREE.Vector3(d.x, 0, d.z).normalize().multiplyScalar(charge);
      for (const h of taken) {
        if (h.mate) prank(h.m, gun.windup ? flat : base);
        else {
          if (wound > 0.05) game.pushMonster(h.m, d.x * gun.push * wound, d.z * gun.push * wound, 0.4 * wound);
          game.hitMonster(h.m, dmg * (h.cap ? 1.6 : 1), h.cap, false, gun, false, true);
        }
      }
      // lightning jumps on to the nearest neighbours
      if (gun.chain && taken.length && !taken[0].mate) {
        const zapped = new Set([taken[0].m]);
        let from = taken[0].m;
        for (let k = 0; k < gun.chain; k++) {
          const next = monsters.list.filter(m => !zapped.has(m) && !m.hidden && m.pos.distanceTo(from.pos) < 7).sort((a, b) => a.pos.distanceTo(from.pos) - b.pos.distanceTo(from.pos))[0];
          if (!next) break;
          fx.tracer(from.bodyPos(), next.bodyPos(), gun.color);
          zapped.add(next);
          game.hitMonster(next, gun.dmg * 0.7, false, false, gun);
          from = next;
        }
      }
      if (!taken.length && wall < 80 && !gun.spray) fx.burst(end, [0xc8c0a8], 3, 2, 0.08);
    }
  }
  if (!gun.spray) fx.flash(muzzle, gun.color);
  player.kick(Math.min(1, 0.3 + gun.kick * 14));
  if (gun.windup) sfx.cork(charge); else if (gun.spray) sfx.fizz(); else sfx.shot(gun.sound);
}
