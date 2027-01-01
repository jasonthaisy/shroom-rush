import * as THREE from '../vendor/three.module.js';
import { part, label, freeLabels } from './models.js';
import { blastDome, rainRing, buddyTurret } from './effects.js';
import { heroInfo } from './classes.js';
import { props, heldShield, makeDecoy } from './characters.js';
import { sfx } from './audio.js';
import { raySphere } from './weapons.js';

const RAIN_REACH = 22;

export function createAbility(game, id) {
  const info = heroInfo(id).ability;
  const a = { ...info, wait: 0, active: false, aiming: false, shield: false, charge: false, lure: null, turret: null };
  let time = 0, tick = 0, prop = null, decoy = null, shield = null, center = null, onMonster = null, touched = new Set();
  const drops = [];

  // abilities grow with the waves so they stay useful
  const power = () => 1 + 0.14 * Math.max(0, game.waves.wave - 1);
  const floor = pos => game.map.heightAt(pos.x, pos.z);   // effects are drawn on the floor they happen on; what they hit does not depend on height
  const within = (pos, radius) => game.monsters.list.filter(m => !m.hidden && Math.hypot(m.pos.x - pos.x, m.pos.z - pos.z) < radius + m.r);
  const blast = (pos, radius, damage, color, icy, grow = power()) => {
    if (damage) for (const m of within(pos, radius)) game.hitMonster(m, damage * grow);
    const shell = blastDome(color, icy);
    shell.position.set(pos.x, floor(pos) + 0.3, pos.z);
    game.fx.play(shell, 0.45, it => {
      const t = 1 - it.life / it.max;
      shell.scale.set(radius * t + 0.2, radius * t * 0.45 + 0.2, radius * t + 0.2);
      shell.material.opacity = 0.55 * (1 - t);
    });
    game.fx.burst(pos.clone().setY(floor(pos) + 0.4), [color, 0xffffff], 30, radius * 1.2, 0.25);
  };

  // walk forward from the player until a wall, up to `distance`
  const ahead = distance => {
    const p = game.player, spot = p.pos.clone().setY(0);
    for (let d = 0; d < distance; d += 0.5) {
      const x = spot.x + Math.sin(p.yaw) * 0.5, z = spot.z + Math.cos(p.yaw) * 0.5;
      if (game.map.solidAt(x, z)) break;
      spot.set(x, 0, z);
    }
    return spot;
  };

  // the same, but with the player's whole body: `ahead` looks at a single point, which slips through where two walls or a gate only meet at a corner
  const blink = distance => {
    const p = game.player, to = ahead(distance), spot = p.pos.clone();
    const n = Math.ceil(Math.hypot(to.x - spot.x, to.z - spot.z) / 0.25), dx = (to.x - spot.x) / n, dz = (to.z - spot.z) / n;
    for (let k = 0; k < n; k++) {
      spot.x += dx; spot.z += dz;
      game.map.collide(spot, 0.45);
      spot.y = Math.max(spot.y, floor(spot));   // up the stairs
    }
    return spot;
  };

  // Where the arrow rain falls: on the first monster under the crosshair, else where the crosshair meets the floor or a wall.
  // It starts level with the player, like a shot. A look over the walls stops at them too, and at low ceilings, so it never falls behind one.
  const rainSpot = () => {
    const { player: p, map, camera } = game, d = p.lookDir();
    const o = camera.position.clone().addScaledVector(d, camera.position.distanceTo(p.pos.clone().setY(p.pos.y + 1.6)));
    const spot = p.pos.clone().setY(0), home = floor(p.pos);
    let end = 0;
    for (; end < 60; end += 0.2) {
      const x = o.x + d.x * end, z = o.z + d.z * end, y = Math.min(o.y + d.y * end, Math.max(home, floor(spot)) + 2.5);
      if (Math.hypot(x - p.pos.x, z - p.pos.z) > RAIN_REACH) break;
      if (map.stopsShot(x, y, z) || y >= map.ceilingAt(x, z)) break;
      if (!map.solidAt(x, z)) spot.set(x, 0, z);
    }
    let best = null, near = end;
    for (const m of game.monsters.list) {
      if (m.hidden) continue;
      const t = Math.min(raySphere(o, d, m.headPos(), m.headR), raySphere(o, d, m.bodyPos(), m.bodyR));
      if (t < near) { best = m; near = t; }
    }
    // it stays on a monster for a moment, so the circle does not flicker at its edge
    if (best) onMonster = { m: best, t: 0.15 };
    else if (onMonster && (onMonster.t <= 0 || onMonster.m.hidden || !game.monsters.list.includes(onMonster.m))) onMonster = null;
    return onMonster ? onMonster.m.pos.clone().setY(0) : spot;
  };
  const aim = () => {
    center = rainSpot();
    prop.position.set(center.x, floor(center) + 0.08, center.z);
  };

  function end() {
    a.aiming = false;
    onMonster = null;
    a.active = a.shield = a.charge = false;
    a.lure = a.turret = null;
    game.player.dash = null;
    shield?.removeFromParent();
    if (prop) { game.scene.remove(prop); freeLabels(prop); }
    for (const d of drops) game.scene.remove(d);
    drops.length = 0;
    prop = shield = decoy = null;
  }

  const cast = {
    guard() {
      const p = game.player;
      time = 1.1;
      a.shield = a.charge = true;
      p.dash = { x: Math.sin(p.yaw), z: Math.cos(p.yaw), speed: 17 };
      shield = heldShield();
      p.hero.model.armL.add(shield);
    },
    ranger() {
      time = 3;   // `center` is where the circle was when you clicked
      prop = rainRing();
      prop.position.set(center.x, floor(center) + 0.08, center.z);
      game.scene.add(prop);
    },
    mage() {
      const p = game.player;
      // it freezes rather than hurts: its damage grows much slower than the monsters' health
      blast(p.pos, 12, 30, 0x9ae8ff, true, 1 + 0.05 * Math.max(0, game.waves.wave - 1));
      for (const m of within(p.pos, 12)) game.stunMonster(m, m.boss ? 1.5 : 4.5, true);
      time = 0.5;
    },
    rogue() {
      const p = game.player;
      const from = p.pos.clone().setY(0), to = blink(10);
      time = 3;
      prop = new THREE.Group();
      prop.position.copy(from).setY(floor(from));
      decoy = makeDecoy();
      if (decoy) { decoy.root.rotation.y = p.yaw; prop.add(decoy.root); }
      else for (const [shape, c, sx, sy, y] of [['pill', 0x4a3a78, 0.7, 0.6, 0.7], ['round', 0x6a54a8, 0.8, 0.75, 1.6]]) part(prop, shape, c, sx, sy, sx, 0, y, 0, { transparent: true, opacity: 0.75 });
      const tag = label('Decoy', '#c8a8ff');
      tag.position.y = 2.4;
      tag.scale.set(2.6, 0.5, 1);
      prop.add(tag);
      game.scene.add(prop);
      a.lure = from;
      game.flowTimer = 0;
      game.fx.burst(from.clone().setY(floor(from) + 1), [0x8a6ad0, 0xffffff], 22, 5, 0.2);
      p.pos.copy(to);
      game.fx.burst(p.pos.clone().setY(floor(p.pos) + 1), [0x8a6ad0, 0xffffff], 22, 5, 0.2);
    },
    tinker() {
      const spot = ahead(2);
      time = 10;
      prop = buddyTurret();
      prop.position.copy(spot).setY(floor(spot));
      game.scene.add(prop);
      a.turret = prop;
    },
  };

  const run = {
    guard() {
      const p = game.player;
      const x = Math.sin(p.yaw), z = Math.cos(p.yaw), dust = [0xd8c8a0, 0xffffff];
      if (p.dash) { p.dash.x = x; p.dash.z = z; }   // it goes where you look
      // everyone near is shoved along, once per charge. It only hurts when you play alone
      for (const m of within(p.pos, 4)) if (!touched.has(m)) {
        touched.add(m);
        if (!game.coop?.on()) game.hitMonster(m, 220 * 0.45 * power());
        if (!game.monsters.list.includes(m)) continue;
        game.pushMonster(m, x * 6, z * 6, 1.5, true);
      }
      game.fx.burst(p.pos.clone().setY(floor(p.pos) + 0.2), dust, 2, 2, 0.15);
      const side = new THREE.Vector3(p.pos.x, 0, p.pos.z);   // dust on both sides shows how wide it reaches
      side.x += z * (tick < 0 ? 3.4 : -3.4); side.z -= x * (tick < 0 ? 3.4 : -3.4);
      if (tick < 0) tick = 0.04;
      game.fx.burst(side.setY(floor(side) + 0.2), dust, 1, 1.5, 0.15);
    },
    ranger(dt) {
      if (tick <= 0) {
        tick = 0.45;
        for (const m of within(center, 5)) game.hitMonster(m, 75 * power());
      }
      // falling arrows
      for (let k = 0; k < 2; k++) {
        const arrow = props.arrow.clone();
        const r = Math.sqrt(Math.random()) * 5, ang = Math.random() * 6.283;
        arrow.position.set(center.x + Math.cos(ang) * r, prop.position.y + 9, center.z + Math.sin(ang) * r);
        arrow.rotation.x = Math.PI / 2;     // tip down
        arrow.scale.setScalar(3);
        game.scene.add(arrow);
        drops.push(arrow);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        drops[i].position.y -= 26 * dt;
        if (drops[i].position.y < prop.position.y + 0.3) { game.scene.remove(drops[i]); drops.splice(i, 1); }
      }
    },
    mage() {},
    rogue(dt) { decoy?.wave(dt); },
    tinker() {
      if (tick > 0) return;
      const from = prop.position.clone().setY(0.85);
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
      prop.userData.head.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      game.fx.tracer(from.clone().setY(prop.position.y + 0.85), to, 0x60f0ff);
      sfx.shot(640);
      game.hitMonster(best, 30 * power());
    },
  };

  // Q: most abilities start at once, the arrow rain is aimed first. Q again puts it away at no cost
  a.use = () => {
    if (a.aiming) { end(); return false; }
    if (a.wait > 0 || a.active || game.state !== 'playing') return false;
    if (id !== 'ranger') return start();
    if (game.player.down) return false;
    a.aiming = true;
    prop = rainRing(true);
    game.scene.add(prop);
    aim();
    sfx.tick();
    game.ui.message('Click to let it rain, Q to cancel', 2);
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
    if (a.aiming) { if (onMonster) onMonster.t -= dt; aim(); }
    if (!a.active) return;
    time -= dt;
    tick -= dt;
    run[id](dt);
    if (time <= 0) {
      if (id === 'rogue') {   // the decoy hurts nobody: it marks them, for everyone's shots
        blast(prop.position, 7, 0, 0xb088ff);
        sfx.pop();
        for (const m of within(prop.position, 7)) game.markMonster(m, 0.5, 3.5);
      }
      end();
      game.flowTimer = 0;
    }
  };
  a.clear = end;
  return a;
}
