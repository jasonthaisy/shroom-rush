import * as THREE from '../vendor/three.module.js';
import { part, label, freeLabels } from './models.js';
import { heroInfo } from './classes.js';
import { props, heldShield } from './characters.js';
import { sfx } from './audio.js';

const bubble = new THREE.SphereGeometry(1, 16, 10);

export function createAbility(game, id) {
  const info = heroInfo(id).ability;
  const a = { ...info, wait: 0, active: false, shield: false, charge: false, lure: null, turret: null };
  let time = 0, tick = 0, prop = null, shield = null, center = null, touched = new Set();
  const drops = [];

  // abilities grow with the waves so they stay useful
  const power = () => 1 + 0.14 * Math.max(0, game.waves.wave - 1);
  const within = (pos, radius) => game.monsters.list.filter(m => !m.hidden && Math.hypot(m.pos.x - pos.x, m.pos.z - pos.z) < radius + m.r);
  const blast = (pos, radius, damage, color) => {
    for (const m of within(pos, radius)) game.hitMonster(m, damage * power());
    const shell = new THREE.Mesh(bubble, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    shell.position.set(pos.x, 0.3, pos.z);
    game.fx.play(shell, 0.45, it => {
      const t = 1 - it.life / it.max;
      shell.scale.set(radius * t + 0.2, radius * t * 0.45 + 0.2, radius * t + 0.2);
      shell.material.opacity = 0.55 * (1 - t);
    });
    game.fx.burst(pos.clone().setY(0.4), [color, 0xffffff], 30, radius * 1.2, 0.25);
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

  function end() {
    a.active = a.shield = a.charge = false;
    a.lure = a.turret = null;
    game.player.dash = null;
    shield?.removeFromParent();
    if (prop) { game.scene.remove(prop); freeLabels(prop); }
    for (const d of drops) game.scene.remove(d);
    drops.length = 0;
    prop = shield = null;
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
      const p = game.player, d = p.lookDir();
      // where the crosshair meets the ground, within reach
      const reach = d.y < -0.05 ? Math.min(22, game.camera.position.y / -d.y - 4) : 22;
      center = ahead(Math.max(4, reach));
      time = 3;
      prop = new THREE.Group();
      prop.position.set(center.x, 0.08, center.z);
      for (let k = 0; k < 24; k++) part(prop, 'box', 0xb8f060, 0.7, 0.06, 0.2, Math.cos(k / 24 * 6.283) * 5, 0, Math.sin(k / 24 * 6.283) * 5).rotation.y = -k / 24 * 6.283 + Math.PI / 2;
      game.scene.add(prop);
    },
    mage() {
      const p = game.player;
      blast(p.pos, 12, 90, 0x9ae8ff);
      for (const m of within(p.pos, 12)) m.stun = m.boss ? 1.5 : 4.5;
      time = 0.5;
    },
    rogue() {
      const p = game.player;
      const from = p.pos.clone().setY(0), to = ahead(10);
      time = 4;
      prop = new THREE.Group();
      prop.position.copy(from);
      for (const [shape, c, sx, sy, y] of [['pill', 0x4a3a78, 0.7, 0.6, 0.7], ['round', 0x6a54a8, 0.8, 0.75, 1.6]]) part(prop, shape, c, sx, sy, sx, 0, y, 0, { transparent: true, opacity: 0.75 });
      const tag = label('Decoy', '#c8a8ff');
      tag.position.y = 2.4;
      tag.scale.set(2.6, 0.5, 1);
      prop.add(tag);
      game.scene.add(prop);
      a.lure = from;
      game.flowTimer = 0;
      game.fx.burst(from.clone().setY(1), [0x8a6ad0, 0xffffff], 22, 5, 0.2);
      p.pos.x = to.x;
      p.pos.z = to.z;
      game.map.collide(p.pos, 0.45);
      game.fx.burst(p.pos.clone().setY(1), [0x8a6ad0, 0xffffff], 22, 5, 0.2);
    },
    tinker() {
      const spot = ahead(2);
      time = 10;
      prop = new THREE.Group();
      prop.position.copy(spot);
      for (const s of [-1, 1]) part(prop, 'box', 0x5a6472, 0.14, 0.7, 0.14, s * 0.3, 0.35, 0).rotation.z = s * 0.4;
      part(prop, 'box', 0x5a6472, 0.14, 0.7, 0.14, 0, 0.35, -0.3).rotation.x = 0.4;
      const head = new THREE.Group();
      head.position.y = 0.85;
      part(head, 'box', 0xf0b838, 0.6, 0.45, 0.6, 0, 0, 0);
      part(head, 'box', 0x2c2e33, 0.16, 0.16, 0.7, 0, 0, 0.55);
      part(head, 'ball', 0x60f0ff, 0.2, 0.2, 0.2, 0, 0.3, 0, { emissive: 0x2288aa });
      prop.add(head);
      prop.userData.head = head;
      game.scene.add(prop);
      a.turret = prop;
    },
  };

  const run = {
    guard() {
      const p = game.player;
      for (const m of within(p.pos, 1.6)) if (!touched.has(m)) {
        touched.add(m);
        game.hitMonster(m, 220 * power());
        if (!m.boss && !m.airborne) {      // knock them back
          m.pos.x += Math.sin(p.yaw) * 3;
          m.pos.z += Math.cos(p.yaw) * 3;
          game.map.collide(m.pos, Math.min(m.r, 0.9));
          m.stun = 1.2;
        }
      }
      game.fx.burst(p.pos.clone().setY(0.2), [0xd8c8a0, 0xffffff], 2, 2, 0.15);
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
        arrow.position.set(center.x + Math.cos(ang) * r, 9, center.z + Math.sin(ang) * r);
        arrow.rotation.x = Math.PI / 2;     // tip down
        arrow.scale.setScalar(3);
        game.scene.add(arrow);
        drops.push(arrow);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        drops[i].position.y -= 26 * dt;
        if (drops[i].position.y < 0.3) { game.scene.remove(drops[i]); drops.splice(i, 1); }
      }
    },
    mage() {},
    rogue() {},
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
      game.fx.tracer(from, to, 0x60f0ff);
      sfx.shot(640);
      game.hitMonster(best, 30 * power());
    },
  };

  a.use = () => {
    if (a.wait > 0 || a.active || game.state !== 'playing') return false;
    a.wait = a.cooldown;
    a.active = true;
    touched = new Set();
    tick = 0;
    sfx.buy();
    game.ui.message(`${info.name}!`, 1.2);
    cast[id]();
    return true;
  };

  a.update = dt => {
    a.wait = Math.max(0, a.wait - dt);
    if (!a.active) return;
    time -= dt;
    tick -= dt;
    run[id](dt);
    if (time <= 0) {
      if (id === 'rogue') blast(prop.position, 7, 240, 0xb088ff);
      end();
      game.flowTimer = 0;
    }
  };
  a.clear = end;
  return a;
}
