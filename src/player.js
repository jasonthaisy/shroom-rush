import * as THREE from '../vendor/three.module.js';
import { makeGun } from './models.js';
import { makeHero, createHeroAnimator } from './characters.js';
import { heroInfo } from './classes.js';

export function createPlayer(scene, camera, heroId) {
  const info = heroInfo(heroId);
  const hero = makeHero(info.id);
  scene.add(hero.root);
  const p = {
    pos: new THREE.Vector3(0, 0, 7), yaw: 0, pitch: -0.12, vy: 0,
    hp: info.hp || 100, maxHp: info.hp || 100, info, sinceHurt: 99, moving: 0, sprint: false, aim: 0, run: 0,
    perks: {}, hero, gunMesh: null,
  };
  p.equip = id => {
    if (p.gunMesh) hero.hand.remove(p.gunMesh);
    p.gunMesh = makeGun(id);
    hero.hand.add(p.gunMesh);
  };
  const anim = createHeroAnimator(hero);
  p.hurt = n => { p.hp = Math.max(0, p.hp - n); p.sinceHurt = 0; };
  p.kick = power => anim.kick(power);
  p.cheer = () => anim.cheer();
  p.sleep = dt => anim.sleep(dt);
  p.dispose = () => { anim.stop(); scene.remove(hero.root); };

  p.update = (dt, keys, map, aiming, reload = 0) => {
    const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    const r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    p.sprint = !!(keys.ShiftLeft || keys.ShiftRight) && f > 0 && !aiming;
    p.chill = Math.max(0, (p.chill || 0) - dt);
    let speed = 6 * (info.speed || 1) * (p.chill ? 0.6 : 1) * (p.boost || 1) * (p.perks.swift ? 1.25 : 1) * (p.sprint ? 1.55 : 1) * (aiming ? 0.6 : 1);
    const len = Math.hypot(f, r);
    p.moving = len ? speed : 0;
    if (p.dash) {                         // a charge overrides the controls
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
    if (keys.Space && p.pos.y <= 0) p.vy = 7;
    p.vy -= 20 * dt;
    p.pos.y = Math.max(0, p.pos.y + p.vy * dt);
    if (p.pos.y === 0) p.vy = 0;

    p.sinceHurt += dt;
    if (p.sinceHurt > 4) p.hp = Math.min(p.maxHp, p.hp + 25 * dt);

    hero.root.position.copy(p.pos);
    hero.root.rotation.y = p.yaw;
    anim.update(dt, {
      speed: p.moving, charge: !!p.dash, forward: p.dash ? 1 : len ? f / len : 0, side: len ? r / len : 0, sprint: p.sprint, aiming, reload,
      pitch: p.pitch, air: p.pos.y, vy: p.vy, hurt: p.sinceHurt < 0.3, gun: p.gunMesh,
    });

    // over-the-shoulder camera, pulled in when a wall is in the way
    p.aim += ((aiming ? 1 : 0) - p.aim) * Math.min(1, dt * 12);
    const dir = p.lookDir();
    const right = new THREE.Vector3(-Math.cos(p.yaw), 0, Math.sin(p.yaw));
    const pivot = p.pos.clone().add(new THREE.Vector3(0, 2.0, 0));
    const want = pivot.clone().addScaledVector(right, 1.4 - p.aim * 0.4).addScaledVector(dir, -(5.5 - p.aim * 2.6));
    const cam = pivot.clone();
    for (let k = 1; k <= 20; k++) {
      const q = pivot.clone().lerp(want, k / 20);
      if (map.stopsShot(q.x, q.y, q.z) || q.y < 0.3) break;
      cam.copy(q);
    }
    camera.position.copy(cam);
    camera.lookAt(cam.clone().add(dir));
    // ease the wider sprint view in and out instead of snapping to it
    p.run += ((p.sprint ? 1 : 0) - p.run) * (1 - Math.exp(-dt * 6));
    const fov = 70 - p.aim * 22 + p.run * 6;
    if (Math.abs(camera.fov - fov) > 0.001) { camera.fov = fov; camera.updateProjectionMatrix(); }
  };
  p.lookDir = () => new THREE.Vector3(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch));
  return p;
}
