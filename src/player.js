import * as THREE from '../vendor/three.module.js';
import { makeGun } from './models.js';
import { makeHero, createHeroAnimator } from './characters.js';
import { heroInfo } from './classes.js';
import { sfx } from './audio.js';

// base walking speed in units per second (the Grumpy Flutterbook's planes are 1.3x this)
export const WALK_SPEED = 6;
// sprint meter, in seconds: a full sprint, the pause before it refills, empty to full, and the wait after running out
export const SPRINT = { max: 5, pause: 1, refill: 4.5, lock: 2.5 };
const SLIP_TURN = 1.4, SLIP_FRICTION = 0.5;   // soaked: how fast the velocity eases toward the steering, and how fast it dies with no input (per second)
const SPRING_VY = 14.8;   // a spring pad launches you ~5.5 units straight up

export function createPlayer(scene, camera, heroId) {
  const info = heroInfo(heroId);
  const hero = makeHero(info.id);
  scene.add(hero.root);
  const p = {
    pos: new THREE.Vector3(0, 0, 7), yaw: 0, pitch: -0.12, vy: 0,
    hp: info.hp || 100, maxHp: info.hp || 100, shield: 0, info, sinceHurt: 99, moving: 0, sprint: false, aim: 0, run: 0,
    perks: {}, hero, gunMesh: null, grounded: true,
    stamina: SPRINT.max, sprintRest: 0, sprintLock: 0, sprintSpent: false,   // spent: ran out, so Shift must be let go first
  };
  p.equip = id => {
    if (p.gunMesh) hero.hand.remove(p.gunMesh);
    p.gunMesh = makeGun(id);
    hero.hand.add(p.gunMesh);
  };
  const anim = createHeroAnimator(hero);
  // the shield (an item) takes the damage first, and never grows back
  p.hurt = n => {
    const soaked = Math.min(p.shield, n);
    p.shield -= soaked;
    p.hp = Math.max(0, p.hp - (n - soaked));
    p.sinceHurt = 0;
  };
  p.kick = power => anim.kick(power);
  p.cheer = () => anim.cheer();
  p.sleep = dt => anim.sleep(dt);
  p.dispose = () => { anim.stop(); scene.remove(hero.root); };

  p.update = (dt, keys, map, aiming, reload = 0) => {
    const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    p.flip = Math.max(0, (p.flip || 0) - dt);   // 'flip' effect: left and right swapped
    const r = ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) * (p.flip > 0 ? -1 : 1);
    const shift = !!(keys.ShiftLeft || keys.ShiftRight);
    p.sprintLock = Math.max(0, p.sprintLock - dt);
    if (!shift) p.sprintSpent = false;
    p.sprint = shift && f > 0 && !aiming && !p.sprintLock && !p.sprintSpent;
    p.chill = Math.max(0, (p.chill || 0) - dt);
    p.immune = Math.max(0, (p.immune || 0) - dt);
    p.safe = Math.max(0, (p.safe || 0) - dt);   // after a Wake-up Feather
    if (p.prank && (p.prank.t -= dt) <= 0) p.prank = null;
    const fx = p.prank?.fx, rooted = fx === 'honey', floaty = fx === 'bubble';
    if (floaty || fx === 'zap') p.sprint = false;
    if (!p.sprint) {
      p.sprintRest += dt;
      if (p.sprintRest > SPRINT.pause) p.stamina = Math.min(SPRINT.max, p.stamina + SPRINT.max / SPRINT.refill * dt);
    } else {
      p.sprintRest = 0;
      if (!rooted && !p.dash) p.stamina = Math.max(0, p.stamina - dt);   // stuck in honey or charging costs nothing
      if (!p.stamina) { p.sprintLock = SPRINT.lock; p.sprintSpent = true; }
    }
    let speed = WALK_SPEED * (info.speed || 1) * (p.chill ? 0.6 : 1) * (floaty ? 0.7 : 1) * (fx === 'zap' ? 0.3 : 1) * (p.boost || 1) * (p.perks.swift ? 1.25 : 1) * (p.sprint ? 1.55 : 1) * (aiming ? 0.6 : 1);
    const len = rooted ? 0 : Math.hypot(f, r);
    p.moving = len ? speed : 0;
    const slip = fx === 'slip' && !p.dash;
    if (fx !== 'slip') p.slide = null;
    if (slip) {
      // soaked: acceleration-based movement. The velocity eases slowly toward where you steer, and barely slows with no input
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      const v = p.slide ||= { x: p.vel?.x || 0, z: p.vel?.z || 0 };   // starts from how I was moving, so there's no sudden stop
      if (len) {
        const k = 1 - Math.exp(-SLIP_TURN * dt);
        v.x += ((sin * f - cos * r) / len * speed - v.x) * k;
        v.z += ((cos * f + sin * r) / len * speed - v.z) * k;
      } else { const keep = Math.exp(-SLIP_FRICTION * dt); v.x *= keep; v.z *= keep; }
      const sx = p.pos.x, sz = p.pos.z, steps = Math.ceil(Math.hypot(v.x, v.z) * dt / 0.4) || 1;
      for (let k = 0; k < steps; k++) {
        p.pos.x += v.x * dt / steps;
        p.pos.z += v.z * dt / steps;
        map.collide(p.pos, 0.45);
      }
      // a wall takes the speed it stops
      if (Math.abs(p.pos.x - sx) < Math.abs(v.x * dt) * 0.5) v.x *= 0.3;
      if (Math.abs(p.pos.z - sz) < Math.abs(v.z * dt) * 0.5) v.z *= 0.3;
      p.moving = Math.hypot(v.x, v.z);
    } else p.vel = len ? { x: (Math.sin(p.yaw) * f - Math.cos(p.yaw) * r) / len * speed, z: (Math.cos(p.yaw) * f + Math.sin(p.yaw) * r) / len * speed } : { x: 0, z: 0 };
    if (slip) { /* moved above */ } else if (p.dash) {                         // a charge overrides the controls
      p.moving = p.dash.speed;
      const n = Math.ceil(p.dash.speed * dt / 0.3);
      for (let k = 0; k < n; k++) {
        p.pos.x += p.dash.x * p.dash.speed * dt / n;
        p.pos.z += p.dash.z * p.dash.speed * dt / n;
        map.collide(p.pos, 0.45);
      }
    } else if (len) {
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      // forward is (sin, cos); screen-right is (-cos, sin)
      const dx = (sin * f - cos * r) / len, dz = (cos * f + sin * r) / len;
      const steps = Math.ceil(speed * dt / 0.4);
      for (let k = 0; k < steps; k++) {
        p.pos.x += dx * speed * dt / steps;
        p.pos.z += dz * speed * dt / steps;
        map.collide(p.pos, 0.45);
      }
    }
    if (p.knock) {                        // shoved by a teammate's shot
      const n = Math.ceil(Math.hypot(p.knock.x, p.knock.z) * dt / 0.3) || 1;
      for (let k = 0; k < n; k++) {
        p.pos.x += p.knock.x * dt / n;
        p.pos.z += p.knock.z * dt / n;
        map.collide(p.pos, 0.45);
      }
      const keep = Math.exp((p.knock.glide && !p.grounded ? -0.4 : -5) * dt);   // a launch carries through the air
      p.knock.x *= keep; p.knock.z *= keep;
      if (Math.hypot(p.knock.x, p.knock.z) < 0.5) p.knock = null;
    }
    const gy = map.heightAt(p.pos.x, p.pos.z);   // the floor under my feet (stairs and upper floors)
    if (floaty) {                         // drift up inside the bubble
      p.vy = 0;
      p.pos.y += (gy + 1.7 + Math.sin(performance.now() / 400) * 0.15 - p.pos.y) * Math.min(1, dt * 3);
      p.grounded = false;
    } else {
      if (keys.Space && p.grounded && !rooted) p.vy = 7;
      if (p.grounded && p.vy <= 0 && p.pos.y > gy && p.pos.y - gy <= 0.8) p.pos.y = gy;   // walk down a step
      p.vy -= 20 * dt;
      p.pos.y += p.vy * dt;
      const top = map.ceilingAt(p.pos.x, p.pos.z) - 2;   // don't rise through a ceiling
      if (p.pos.y > top && top > gy) { p.pos.y = top; p.vy = Math.min(p.vy, 0); }
      let bounced = false;
      if (p.pos.y <= gy) {
        p.pos.y = gy;
        const pad = p.vy <= 0 ? map.springAt?.(p.pos.x, p.pos.z) : null;   // the Big Top's springs: straight up, every time
        if (pad) { p.vy = SPRING_VY; pad.squash = 1; sfx.spring(); bounced = true; } else p.vy = 0;
      }
      p.grounded = !bounced && p.pos.y <= gy + 0.001;
    }
    p.eyeY = Math.abs(p.pos.y - (p.eyeY ?? p.pos.y)) > 3 ? p.pos.y : (p.eyeY ?? p.pos.y) + (p.pos.y - (p.eyeY ?? p.pos.y)) * Math.min(1, dt * 12);   // the camera glides up stairs

    p.sinceHurt += dt;
    p.brave = Math.max(0, (p.brave || 0) - dt);   // the determined face, for a moment after an ability
    if (p.sinceHurt > 4) p.hp = Math.min(p.maxHp, p.hp + 25 * dt);

    hero.root.position.copy(p.pos);
    hero.root.rotation.y = p.yaw;
    anim.update(dt, {
      speed: p.moving, charge: !!p.dash, bulwark: p.bulwark, forward: p.dash ? 1 : len ? f / len : 0, side: len ? r / len : 0, sprint: p.sprint, aiming, reload,
      pitch: p.pitch, air: p.pos.y - gy, vy: p.vy, hurt: p.sinceHurt < 0.3, brave: p.brave > 0, gun: p.gunMesh,
    });

    // over-the-shoulder camera, pulled in when a wall is in the way
    p.aim += ((aiming ? 1 : 0) - p.aim) * Math.min(1, dt * 12);
    const dir = p.lookDir();
    const right = new THREE.Vector3(-Math.cos(p.yaw), 0, Math.sin(p.yaw));
    const pivot = new THREE.Vector3(p.pos.x, p.eyeY + 2.0, p.pos.z);
    const want = pivot.clone().addScaledVector(right, 1.4 - p.aim * 0.4).addScaledVector(dir, -(5.5 - p.aim * 2.6));
    // find how far back the camera can go before a wall, floor or ceiling is in the way, then ease it
    // back out slowly so tight corridors don't make it jump
    let clear = 1;
    for (let k = 1; k <= 40; k++) {
      const q = pivot.clone().lerp(want, k / 40);
      if (map.stopsShot(q.x, q.y, q.z) || q.y < map.heightAt(q.x, q.z) + 0.3 || q.y > map.ceilingAt(q.x, q.z) - 0.25) { clear = (k - 1) / 40; break; }
    }
    p.camK = p.camK === undefined || clear < p.camK ? clear : p.camK + (clear - p.camK) * Math.min(1, dt * 4);
    const cam = pivot.clone().lerp(want, Math.min(p.camK, clear));
    camera.position.copy(cam);
    p.shake = Math.max(0, (p.shake || 0) - dt * 3, fx === 'zap' ? 0.5 : 0);
    if (p.shake) camera.position.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(p.shake * 0.5));
    camera.lookAt(camera.position.clone().add(dir));
    // ease the wider sprint view in and out instead of snapping to it
    p.run += ((p.sprint ? 1 : 0) - p.run) * (1 - Math.exp(-dt * 6));
    const fov = 70 - p.aim * 22 + p.run * 6;
    if (Math.abs(camera.fov - fov) > 0.001) { camera.fov = fov; camera.updateProjectionMatrix(); }
  };
  p.lookDir = () => new THREE.Vector3(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch));
  return p;
}
