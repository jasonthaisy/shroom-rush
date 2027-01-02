// What you see between Q and the click, for Starcaller, Quickfinger and Tinker; only on your own screen. Thornguard's lane is in bulwark.js,
// Arrowleaf's circle is rainRing in effects.js. All in the same ice blue: not used yet, a click confirms.
import * as THREE from '../vendor/three.module.js';
import { reachPiece, aimRing, aimDash, buddyTurret, ghostly } from './effects.js';
import { makeDecoy } from './characters.js';

const PIECES = 48, DASHES = 10, GAP = 0.9, LIFT = 0.07;
const place = new THREE.Matrix4();
// over the edges of the steps, never through them: the highest floor close by, except off a ledge
const high = (map, x, z) => {
  const here = map.heightAt(x, z);
  let top = here;
  for (const [a, b] of [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) { const h = map.heightAt(x + a, z + b); if (h - here <= 1.2) top = Math.max(top, h); }
  return top;
};
const many = (mesh, n) => {
  const all = new THREE.InstancedMesh(mesh.geometry, mesh.material, n);
  all.frustumCulled = false;
  return all;
};

// how far the Frost Nova reaches: a circle that goes with her and follows the floor. One draw call
let circle = null;
function reach(scene, radius) {
  let t = 0;
  circle ||= many(reachPiece(), PIECES);
  scene.add(circle);
  return {
    update(dt, map, pos) {
      t += dt;
      const r = radius * (1 - (1 - Math.min(1, t / 0.2)) ** 3), turn = 2 * Math.PI / PIECES, long = 2 * r * Math.tan(turn / 2);
      let last = null;   // each piece starts where the one before ended
      for (let i = 0; i < PIECES; i++) {
        const a = i * turn, ox = Math.cos(a), oz = Math.sin(a), x = pos.x + ox * r, z = pos.z + oz * r;
        // along the circle: x points out, z along it; slanted on stairs, level at a ledge
        const ax = x + oz * long / 2, az = z - ox * long / 2, bx = x - oz * long / 2, bz = z + ox * long / 2;
        const from = last ?? high(map, ax, az), to = last = high(map, bx, bz);
        const ledge = Math.abs(to - from) > 1.2, base = ledge ? high(map, x, z) : from;
        place.set(ox, 0, bx - ax, ax, 0, 1, ledge ? 0 : to - from, base + LIFT, oz, 0, bz - az, az, 0, 0, 0, 1);
        circle.setMatrixAt(i, place);
      }
      circle.instanceMatrix.needsUpdate = true;
    },
    end() { circle.removeFromParent(); },
  };
}

// where she lands: a see-through copy of her on a small ring, and a trail that runs there
let trail = null;
function landing(scene) {
  const g = new THREE.Group(), ring = aimRing(), copy = makeDecoy(true);
  let t = 0;
  trail ||= many(aimDash(), DASHES);
  ring.scale.setScalar(0.85);
  g.add(ring);
  if (copy) g.add(copy.root);
  scene.add(g, trail);
  return {
    update(dt, map, pos, yaw, spot) {
      t += dt;
      const dx = spot.x - pos.x, dz = spot.z - pos.z, far = Math.hypot(dx, dz), x = far ? dx / far : 0, z = far ? dz / far : 1;
      g.position.set(spot.x, map.heightAt(spot.x, spot.z), spot.z);
      ring.position.y = high(map, spot.x, spot.z) - g.position.y + LIFT;
      if (copy) {
        copy.root.visible = far > 1.2;   // not inside herself
        copy.root.rotation.y = yaw;
        copy.stand(dt);
      }
      let n = 0;
      for (let d = 0.8 + t * 3 % GAP; d < far - 0.9 && n < DASHES; d += GAP) {
        const size = Math.min(1, (d - 0.8) / 0.6, (far - 0.9 - d) / 0.6), px = pos.x + x * d, pz = pos.z + z * d;
        place.set(z * size, 0, x * size, px, 0, 1, 0, high(map, px, pz) + LIFT, -x * size, 0, z * size, pz, 0, 0, 0, 1);
        trail.setMatrixAt(n++, place);
      }
      trail.count = n;
      trail.instanceMatrix.needsUpdate = true;
    },
    end() { g.removeFromParent(); trail.removeFromParent(); },
  };
}

// where the turret will stand
function turret(scene) {
  const g = new THREE.Group(), ring = aimRing(), body = buddyTurret(), paint = ghostly(body);
  let t = 0;
  g.add(ring, body);
  scene.add(g);
  return {
    update(dt, map, pos, yaw, spot) {
      t += dt;
      paint.opacity = 0.76 + 0.1 * Math.sin(t * 5);
      g.position.set(spot.x, map.heightAt(spot.x, spot.z), spot.z);
      ring.position.y = high(map, spot.x, spot.z) - g.position.y + LIFT;
      body.userData.head.rotation.y = yaw;
    },
    end() { g.removeFromParent(); },
  };
}

export const aimLook = { mage: reach, rogue: landing, tinker: turret };
