import * as THREE from '../vendor/three.module.js';
import { rainRing } from './effects.js';
import { heroInfo } from './classes.js';
import { castLook, showBlast, BLASTS } from './casts.js';
import { aimLook } from './aim.js';
import { BULWARK, chargeLane, plough, wideShield } from './bulwark.js';
import { sfx } from './audio.js';

const RAIN_REACH = 22, DASH_REACH = 10, TURRET_REACH = 10, NOVA = BLASTS.nova.radius, MARK = BLASTS.decoy.radius;

export function createAbility(game, id) {
  const info = heroInfo(id).ability;
  const a = { ...info, wait: 0, active: false, aiming: false, shield: false, lure: null, turret: null };
  let look = null, time = 0, tick = 0, prop = null, show = null, yaw = 0, center = null, last = null, touched = new Set();
  const wide = id === 'guard' && wideShield(game.player.hero.root), lane = wide && chargeLane(game.scene);

  // abilities grow with the waves so they stay useful
  const power = () => 1 + 0.14 * Math.max(0, game.waves.wave - 1);
  const floor = pos => game.map.heightAt(pos.x, pos.z);   // effects are drawn on the floor they happen on; what they hit does not depend on height
  const within = (pos, radius) => game.monsters.list.filter(m => !m.hidden && Math.hypot(m.pos.x - pos.x, m.pos.z - pos.z) < radius + m.r);
  const blast = (kind, pos) => {   // the look of it, for teammates too
    showBlast(game, kind, pos.x, pos.z);
    game.coop?.blast(kind, pos.x, pos.z);
  };

  // walk from the player towards a spot, until there or at a wall
  const towards = goal => {
    const p = game.player, spot = p.pos.clone().setY(0), dx = goal.x - spot.x, dz = goal.z - spot.z, distance = Math.hypot(dx, dz);
    for (let d = 0; d < distance; d += 0.5) {
      const step = Math.min(0.5, distance - d) / distance, x = spot.x + dx * step, z = spot.z + dz * step;
      if (game.map.solidAt(x, z)) break;
      spot.set(x, 0, z);
    }
    return spot;
  };

  // the same, but with the player's whole body: `towards` looks at a single point, which slips through where two walls or a gate only meet at a corner
  const blink = goal => {
    const p = game.player, to = towards(goal), spot = p.pos.clone();
    const n = Math.ceil(Math.hypot(to.x - spot.x, to.z - spot.z) / 0.25), dx = (to.x - spot.x) / n, dz = (to.z - spot.z) / n;
    for (let k = 0; k < n; k++) {
      spot.x += dx; spot.z += dz;
      game.map.collide(spot, 0.45);
      spot.y = Math.max(spot.y, floor(spot));   // up the stairs
    }
    return spot;
  };

  // Where the arrow rain falls, the dash goes and the turret stands: where the crosshair meets the floor or a wall, up to `reach` away. Monsters do not pull it: aiming well is up to the player.
  // It starts level with the player, like a shot. A look over the walls stops at them too, and at low ceilings, so it never falls behind one.
  const crosshair = reach => {
    const { player: p, map, camera } = game, d = p.lookDir();
    const o = camera.position.clone().addScaledVector(d, camera.position.distanceTo(p.pos.clone().setY(p.pos.y + 1.6)));
    const spot = p.pos.clone().setY(0), home = floor(p.pos);
    for (let t = 0; t < 60; t += 0.2) {
      const x = o.x + d.x * t, z = o.z + d.z * t, y = Math.min(o.y + d.y * t, Math.max(home, floor(spot)) + 2.5);
      if (Math.hypot(x - p.pos.x, z - p.pos.z) > reach) break;
      if (map.stopsShot(x, y, z) || y >= map.ceilingAt(x, z)) break;
      if (!map.solidAt(x, z)) spot.set(x, 0, z);
    }
    return spot;
  };
  // not half inside a wall
  const turretSpot = () => {
    const spot = crosshair(TURRET_REACH);
    spot.y = floor(spot);
    game.map.collide(spot, 0.45);
    return spot.setY(0);
  };
  const aim = dt => {
    const p = game.player;
    if (id === 'ranger') {
      center = crosshair(RAIN_REACH);
      prop.position.set(center.x, floor(center) + 0.08, center.z);
    } else look?.update(dt, game.map, p.pos, p.yaw, id === 'rogue' ? blink(crosshair(DASH_REACH)) : id === 'tinker' ? turretSpot() : null);
  };

  function end() {
    if (lane) lane.hide();
    look?.end();
    look = null;
    a.aiming = false;
    a.active = a.shield = false;
    a.lure = a.turret = null;
    game.player.dash = null;
    if (prop) game.scene.remove(prop);
    show?.end();
    prop = show = null;
  }

  const cast = {
    guard() {
      const p = game.player;
      time = BULWARK.time;
      a.shield = true;
      last = p.pos.clone();
      p.dash = { x: Math.sin(p.yaw), z: Math.cos(p.yaw), speed: BULWARK.speed };
    },
    ranger() {
      time = 3;   // `center` is where the circle was when you clicked
      show = castLook.ranger(game.scene, game.map, center.x, center.z);
    },
    mage() {
      const p = game.player;
      // it freezes rather than hurts: its damage grows much slower than the monsters' health
      const hurt = 30 * (1 + 0.05 * Math.max(0, game.waves.wave - 1));
      for (const m of within(p.pos, NOVA)) game.hitMonster(m, hurt);
      blast('nova', p.pos);
      for (const m of within(p.pos, NOVA)) game.stunMonster(m, m.boss ? 1.5 : 4.5, true);
      time = 0.5;
    },
    rogue() {
      const p = game.player;
      const from = p.pos.clone().setY(0), to = blink(crosshair(DASH_REACH));
      time = 3;
      show = castLook.rogue(game.scene, game.map, from.x, from.z, yaw = p.yaw);
      a.lure = from;
      game.flowTimer = 0;
      game.fx.burst(from.clone().setY(floor(from) + 1), [0x8a6ad0, 0xffffff], 22, 5, 0.2);
      p.pos.copy(to);
      game.fx.burst(p.pos.clone().setY(floor(p.pos) + 1), [0x8a6ad0, 0xffffff], 22, 5, 0.2);
    },
    tinker() {
      const spot = turretSpot();
      time = 10;
      show = castLook.tinker(game.scene, game.map, spot.x, spot.z, yaw = game.player.yaw);
      a.turret = show.root;
      game.fx.burst(spot.clone().setY(floor(spot) + 0.5), [0x8fdcff, 0xffffff], 16, 4, 0.18);
    },
  };

  const run = {
    guard(dt) {
      const p = game.player, x = Math.sin(p.yaw), z = Math.cos(p.yaw), dust = [0xd8c8a0, 0xffffff];
      if (p.dash) { p.dash.x = x; p.dash.z = z; }   // it goes where you look
      for (const m of plough(game, touched, last, dt)) {
        game.fx.burst(m.bodyPos(), [0xffe070, 0xffffff], 6, 5, 0.16);
        // It only hurts when you play alone, and only once the monster stands still, one after the other:
        // nobody is sent home in the middle of a slide
        if (game.coop?.on()) continue;
        const hurt = 220 * 0.45 * power();
        m.slide.rest = 0.08 + 0.04 * Math.min(5, touched.size);
        m.slide.land = () => game.hitMonster(m, hurt);
      }
      last.copy(p.pos);
      if (tick > 0) return;
      tick = 0.03;
      for (const e of [-2.1, 2.1]) {   // dust at both ends of the shield
        const q = new THREE.Vector3(p.pos.x + x * 0.7 + z * e, 0, p.pos.z + z * 0.7 - x * e);
        game.fx.burst(q.setY(floor(q) + 0.15), dust, 1, 2, 0.2);
      }
    },
    ranger(dt) {
      if (tick <= 0) {
        tick = 0.45;
        for (const m of within(center, 5)) game.hitMonster(m, 75 * power());
      }
      show.update(dt);
    },
    mage() {},
    rogue(dt) { show.update(dt); },
    tinker(dt) {
      show.update(dt);
      if (tick > 0) return;
      const from = show.root.position.clone();
      from.y += 0.85;   // from the floor it stands on
      let best = null, far = 15;
      for (const m of game.monsters.list) {
        const d = Math.hypot(m.pos.x - from.x, m.pos.z - from.z);
        if (m.hidden || d >= far) continue;
        const to = m.bodyPos();
        let clear = true;
        for (let k = 1; k < 20 && clear; k++) { const q = from.clone().lerp(to, k / 20); clear = !game.map.stopsShot(q.x, q.y, q.z); }
        if (clear) { best = m; far = d; }
      }
      if (!best) return;
      tick = 0.28;
      const to = best.bodyPos();
      show.turn(yaw = Math.atan2(to.x - from.x, to.z - from.z));
      game.fx.tracer(from, to, 0x60f0ff);
      sfx.shot(640);
      game.hitMonster(best, 30 * power());
    },
  };

  // Q shows what the ability would do, a click does it, Q again puts it away at no cost
  a.use = () => {
    if (a.aiming) { end(); return false; }
    if (a.wait > 0 || a.active || game.state !== 'playing') return false;
    if (game.player.down) return false;
    a.aiming = true;
    if (id === 'ranger') {
      prop = rainRing(true);
      game.scene.add(prop);
    } else look = aimLook[id]?.(game.scene, NOVA);
    aim(0);
    sfx.tick();
    return true;
  };
  // the click while aiming
  a.fire = () => {
    if (!a.aiming || game.state !== 'playing') return false;
    end();
    return start();
  };
  function start() {
    a.wait = a.cooldown;
    a.active = true;
    game.player.brave = 1.5;
    touched = new Set();
    tick = 0;
    sfx.buy();
    game.ui.message(`${info.name}!`, 1.2);
    cast[id]();
    return true;
  }

  a.update = dt => {
    a.wait = Math.max(0, a.wait - dt);
    if (a.aiming) aim(dt);
    if (a.active) running(dt);
    if (wide) {
      const p = game.player;
      p.bulwark = a.active ? 2 : a.aiming ? 1 : 0;   // also sent to teammates
      wide.update(dt, p.bulwark, game.map, p.pos, p.yaw);
      if (p.bulwark === 1) lane.update(dt, game.map, p);
    }
  };
  function running(dt) {
    time -= dt;
    tick -= dt;
    run[id](dt);
    if (time <= 0) {
      if (id === 'rogue') {   // the decoy hurts nobody: it marks them, for everyone's shots
        blast('decoy', show.root.position);
        sfx.pop();
        for (const m of within(show.root.position, MARK)) game.markMonster(m, 0.5, 3.5);
      }
      end();
      game.flowTimer = 0;
    }
  }
  a.handsFull = () => id === 'guard' && (a.aiming || a.active);   // no shooting with the wide shield out
  // what teammates see of it: [x, z, heading]
  a.cast = () => show && [show.root.position.x, show.root.position.z, yaw];
  a.clear = end;
  return a;
}
