// What an ability puts into the world while it runs: the falling arrows, the decoy and the turret. Your own (abilities.js) and a teammate's
// (coop.js) are the same. Only looks: what they hit is decided by the game of the player who used it.
// Each: (scene, map, x, z, yaw) -> { root, turn(yaw), update(dt), end() }
import * as THREE from '../vendor/three.module.js';
import { part, label, freeLabels } from './models.js';
import { blastDome, rainRing, buddyTurret } from './effects.js';
import { props, makeDecoy } from './characters.js';

function put(scene, map, root, x, z, lift = 0) {
  root.position.set(x, map.heightAt(x, z) + lift, z);
  scene.add(root);
  return root;
}

function rain(scene, map, x, z) {
  const root = put(scene, map, rainRing(), x, z, 0.08), drops = [];
  return {
    root, turn() {},
    update(dt) {
      for (let k = 0; k < 2; k++) {
        const arrow = props.arrow.clone();
        const r = Math.sqrt(Math.random()) * 5, ang = Math.random() * 6.283;
        arrow.position.set(x + Math.cos(ang) * r, root.position.y + 9, z + Math.sin(ang) * r);
        arrow.rotation.x = Math.PI / 2;     // tip down
        arrow.scale.setScalar(3);
        scene.add(arrow);
        drops.push(arrow);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        drops[i].position.y -= 26 * dt;
        if (drops[i].position.y < root.position.y + 0.3) { scene.remove(drops[i]); drops.splice(i, 1); }
      }
    },
    end() { scene.remove(root); for (const d of drops) scene.remove(d); drops.length = 0; },
  };
}

// there is only one decoy figure, which is enough: nobody shares a hero during a run
function decoy(scene, map, x, z, yaw) {
  const root = put(scene, map, new THREE.Group(), x, z), figure = makeDecoy();
  if (figure) { figure.root.rotation.y = yaw; root.add(figure.root); }
  else for (const [shape, c, sx, sy, y] of [['pill', 0x4a3a78, 0.7, 0.6, 0.7], ['round', 0x6a54a8, 0.8, 0.75, 1.6]]) part(root, shape, c, sx, sy, sx, 0, y, 0, { transparent: true, opacity: 0.75 });
  const tag = label('Decoy', '#c8a8ff');
  tag.position.y = 2.4;
  tag.scale.set(2.6, 0.5, 1);
  root.add(tag);
  return { root, turn() {}, update(dt) { figure?.wave(dt); }, end() { scene.remove(root); freeLabels(root); } };
}

function turret(scene, map, x, z, yaw) {
  const root = put(scene, map, buddyTurret(), x, z), { head } = root.userData;
  let t = 0;
  head.rotation.y = yaw;
  return {
    root,
    turn(to) { head.rotation.y = to; },
    update(dt) {   // a small pop as it turns solid
      t = Math.min(1, t + dt / 0.25);
      root.scale.setScalar(1 + 0.22 * Math.sin(t * Math.PI));
    },
    end() { scene.remove(root); },
  };
}

export const castLook = { ranger: rain, rogue: decoy, tinker: turret };

// the moment an ability goes off: a dome that grows to its reach, and bits
export const BLASTS = { nova: { radius: 12, color: 0x9ae8ff, icy: true }, decoy: { radius: 7, color: 0xb088ff } };
export function showBlast(game, kind, x, z) {
  const { radius, color, icy } = BLASTS[kind], y = game.map.heightAt(x, z), shell = blastDome(color, icy);
  shell.position.set(x, y + 0.3, z);
  game.fx.play(shell, 0.45, it => {
    const t = 1 - it.life / it.max;
    shell.scale.set(radius * t + 0.2, radius * t * 0.45 + 0.2, radius * t + 0.2);
    shell.material.opacity = 0.55 * (1 - t);
  });
  game.fx.burst(new THREE.Vector3(x, y + 0.4, z), [color, 0xffffff], 30, radius * 1.2, 0.25);
}
