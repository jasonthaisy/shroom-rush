// Toadstool Creek: a shallow creek lane from the Mushroom Grove round the Lantern Graveyard to the Pumpkin Patch.
import * as THREE from '../vendor/three.module.js';
import { part, mat } from './models.js';
import { hasProps, prop, mushroom, softDots, leafPaint } from './props.js';
import { bake, runWater } from './scenery.js';
import { blockMid } from './map.js';
import { tagBlock, groupByBlock } from './optimize.js';

// an L-shaped lane, 12 wide, in three overlapping rectangles
export const CREEK_AREAS = {
  creek: [20, 92, 24, 36, 0x5a6a3a],
  creek_e: [80, 92, -50, 36, 0x5a6a3a],
  creek_n: [66, 92, -50, -38, 0x5a6a3a],
};
// the extra rectangles all report as the one area
export const CREEK_PARTS = { creek_e: 'creek', creek_n: 'creek' };
export const CREEK_NAMES = [['creek', 'Toadstool Creek']];
// appended after the Hollow gates, since co-op syncs gates by index
export const CREEK_GATES = [
  { x0: 18, x1: 20, z0: 24, z1: 36, cost: 1250, name: 'Toadstool Creek' },
  { x0: 64, x1: 66, z0: -50, z1: -38, cost: 1250, name: 'Toadstool Creek' },
];
export const CREEK_SPAWNS = [[56, 33], [89.5, 10], [89.5, -26], [74, -41]];

// the three stretches of water, 3 wide, down the middle of the lane
const WATER = [[20, 87.5, 28.5, 31.5], [84.5, 87.5, -45.5, 28.5], [66, 84.5, -45.5, -42.5]];
// centre lines: [axis the water runs along, fixed coordinate, from, to]
const LEGS = [['x', 30, 20, 87.5], ['z', 86, -44, 30], ['x', -44, 66, 87.5]];
const BRIDGES = [[79, 30], [79, -44]];
const BIG = [[30, 25, 5, 0xc0503c], [44, 35, 3.5, 0x8a5ac0], [58, 25, 6, 0xe09030], [70, 35, 4, 0x3a90a8],
  [81, 18, 4.5, 0xc0503c], [91, 4, 6.5, 0x8a5ac0], [81, -10, 3.5, 0xe09030], [91, -24, 5, 0x3a90a8], [81, -36, 6, 0xc0503c],
  [71, -49, 4, 0x8a5ac0], [77, -39, 5.5, 0xe09030]];
const CAPS = [0xc0503c, 0x8a5ac0, 0xe09030, 0x3a90a8, 0xd86a8a, 0xe8d050];

// the sculpted stream along the same lines: [piece, x, z, turn, length]; it flows from the west gate round to the north one
const STREAM = [['creek_end', 22.1, 30, Math.PI / 2], ['creek_bend', 86, 30, 0], ['creek_bend', 86, -44, Math.PI / 2], ['creek_end', 68.1, -44, Math.PI / 2]];
for (const [x0, z0, x1, z1] of [[22.1, 30, 83.6, 30], [86, 27.6, 86, -41.6], [83.6, -44, 68.1, -44]]) {
  const length = Math.hypot(x1 - x0, z1 - z0), n = Math.round(length / 5);
  for (let k = 0; k < n; k++) STREAM.push(['creek', x0 + (x1 - x0) * (k + 0.5) / n, z0 + (z1 - z0) * (k + 0.5) / n, Math.atan2(x1 - x0, z1 - z0), length / n / 4]);
}

export const inWater = (x, z, pad = 0) => WATER.some(([x0, x1, z0, z1]) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad);
const nearBridge = (x, z, r = 3.4) => BRIDGES.some(([bx, bz]) => Math.abs(x - bx) < r && Math.abs(z - bz) < 5);
const nearBig = (x, z, r) => BIG.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < r);
const inLane = (x, z) => Object.values(CREEK_AREAS).some(([x0, x1, z0, z1]) => x > x0 + 0.8 && x < x1 - 0.8 && z > z0 + 0.8 && z < z1 - 0.8);

export function buildCreek(scene, g, block) {
  let seed = 4242;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wood = { tex: 'planks' };
  // the water and small things are joined on their own, so a view that misses the creek need not draw them
  const low = new THREE.Group();
  scene.add(low);
  const pieces = (name, x, z, turn = 0) => { for (const [n, group] of [[name, g], [`${name}_trim`, low]]) prop(group, n, x, 0, z).rotation.y = turn; };
  const at = (leg, t, off) => (leg[0] === 'x' ? [t, leg[1] + off] : [leg[1] + off, t]);

  // the water and its banks; the simple one is short tiles, so the ripple texture is not stretched
  if (hasProps('creek_water')) for (const [piece, x, z, turn, stretch = 1] of STREAM) {
    const bank = prop(low, `${piece}_trim`, x, 0, z), water = prop(low, `${piece}_water`, x, 0, z);
    for (const m of [bank, water]) { m.rotation.y = turn; m.scale.z = stretch; }
    runWater(water, 0.25);
  } else for (const [x0, x1, z0, z1] of WATER) {
    const nx = Math.ceil((x1 - x0) / 3.5), nz = Math.ceil((z1 - z0) / 3.5);
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const w = (x1 - x0) / nx, d = (z1 - z0) / nz;
      part(g, 'box', 0x5ab4d0, w, 0.08, d, x0 + (a + 0.5) * w, 0.05, z0 + (b + 0.5) * d, { tex: 'water' });
    }
  }

  // giant toadstools: the tall ones block a cell
  for (const [bx, bz, h, c] of BIG) {
    const x = blockMid(bx), z = blockMid(bz);   // BIG itself stays: the small toadstools are strewn round it
    if (hasProps('cap')) { mushroom(g, x, z, h, c); block(x, z); continue; }
    part(g, 'cyl', 0xf0e4c8, 1.5, h, 1.5, x, h / 2, z);
    part(g, 'dome', c, 6, 4, 6, x, h, z);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + h, r = 1.7 + (k % 2) * 0.5, y = h + 2 * Math.sqrt(1 - (r / 3) ** 2);
      part(g, 'ball', 0xfff4dc, 0.8, 0.35, 0.8, x + Math.cos(a) * r, y + 0.02, z + Math.sin(a) * r);
    }
    block(x, z);
  }

  // footbridges at the two corners
  for (const [bx, bz] of BRIDGES) {
    if (hasProps('bridge')) { pieces('bridge', bx, bz); continue; }
    for (let k = -5; k <= 5; k++) part(g, 'box', 0x8c5c30, 3, 0.14, 0.52, bx, 0.3, bz + k * 0.58, wood);
    for (const s of [-1.4, 1.4]) {
      part(g, 'box', 0x5a3a22, 0.22, 0.22, 6.6, bx + s, 0.16, bz, wood);
      for (const e of [-3, 3]) {
        part(g, 'cyl', 0x5a3a22, 0.26, 1.1, 0.26, bx + s, 0.55, bz + e, wood);
        part(g, 'ball', 0xffd070, 0.3, 0.3, 0.3, bx + s, 1.2, bz + e, { emissive: 0xaa7700 });
      }
    }
    for (const e of [-3.4, 3.4]) part(g, 'box', 0x7a5028, 3, 0.1, 0.7, bx, 0.12, bz + e, wood);
  }

  // mossy rocks and frogs
  for (const [x, z] of [[26, 33], [62, 26.5], [74, 33.5], [89, 17], [82, -20], [90, -42], [70, -47], [83, -3]]) {
    if (hasProps('rock')) { pieces('rock', x, z, x * 1.7); continue; }
    part(g, 'ball', 0x6f8a5a, 1.7, 0.9, 1.3, x, 0.3, z, { tex: 'stone' });
    part(g, 'ball', 0x5a7a4a, 0.9, 0.5, 0.8, x + 0.6, 0.65, z + 0.2);
  }
  for (const [x, z, a] of [[50, 27, 0.5], [89, -8, 2], [76, -41, 4], [36, 33, 1]]) {
    if (hasProps('frog')) { pieces('frog', x, z, a); continue; }
    part(g, 'ball', 0x58a040, 0.5, 0.32, 0.42, x, 0.18, z).rotation.y = a;
    for (const s of [-1, 1]) part(g, 'ball', 0xf4f0c0, 0.14, 0.14, 0.14, x + Math.cos(a) * s * 0.14, 0.4, z - Math.sin(a) * s * 0.14);
  }

  // small things: sculpted ones are baked with the rest of the scenery, simple ones are instanced
  const inst = (piece, geo, material, list, place, tint) => {
    if (hasProps(piece)) { for (const it of list) place(prop(low, piece, 0, 0, 0, tint?.(it)), it); return; }
    const d = new THREE.Object3D(), c = new THREE.Color();
    for (const [blockKey, items] of groupByBlock(list, it => [it.x, it.z])) {
      const m = new THREE.InstancedMesh(geo, material, items.length);
      items.forEach((it, n) => {
        d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
        place(d, it);
        d.updateMatrix();
        m.setMatrixAt(n, d.matrix);
        if (tint) m.setColorAt(n, c.setHex(tint(it)));
      });
      m.receiveShadow = true;
      scene.add(tagBlock(m, blockKey));
    }
  };
  const white = mat(0xffffff);
  const along = (step, fn) => { for (const leg of LEGS) for (let t = leg[2]; t < leg[3]; t += step) fn(leg, t + rnd() * step * 0.6); };

  // reeds and cattails on both banks
  const reeds = [], tails = [];
  along(2.1, (leg, t) => {
    for (const side of [-1, 1]) {
      const [cx, cz] = at(leg, t, side * (1.9 + rnd() * 0.5));
      if (nearBridge(cx, cz) || !inLane(cx, cz)) continue;
      const tail = rnd() < 0.3;
      for (let k = 0; k < 3; k++) {
        const x = cx + (rnd() - 0.5) * 0.7, z = cz + (rnd() - 0.5) * 0.7;
        if (inWater(x, z, 0.1) || !inLane(x, z)) continue;
        (tail && k === 0 ? tails : reeds).push({ x, z, s: 0.7 + rnd() * 0.7, r: rnd() * 6, lean: (rnd() - 0.5) * 0.3 });
      }
    }
  });
  inst('reed_trim', new THREE.ConeGeometry(0.045, 1.4, 3).translate(0, 0.7, 0), mat(0x7aa04a), reeds, (d, r) => { d.position.set(r.x, 0, r.z); d.scale.set(1, r.s, 1); d.rotation.set(r.lean, r.r, r.lean * 0.6); });
  inst('cattail_trim', new THREE.CylinderGeometry(0.02, 0.03, 1.7, 4).translate(0, 0.85, 0), mat(0x6a7a3a), tails, (d, r) => { d.position.set(r.x, 0, r.z); d.scale.set(1, r.s, 1); d.rotation.set(r.lean, r.r, r.lean * 0.6); });
  if (!hasProps('cattail_trim')) inst('', new THREE.CylinderGeometry(0.075, 0.075, 0.4, 6).translate(0, 1.55, 0), mat(0x6a4a2a), tails, (d, r) => { d.position.set(r.x, 0, r.z); d.scale.set(1, r.s, 1); d.rotation.set(r.lean, r.r, r.lean * 0.6); });

  // small toadstools along the banks
  const small = [];
  along(1.1, (leg, t) => {
    if (rnd() < 0.45) return;
    const off = (rnd() < 0.5 ? -1 : 1) * (2.4 + rnd() * 3);
    const [x, z] = at(leg, t, off);
    if (inWater(x, z, 0.4) || nearBridge(x, z, 2.2) || nearBig(x, z, 2.6) || !inLane(x, z)) return;
    small.push({ x, z, h: 0.25 + rnd() * 0.8, w: 0.8 + rnd() * 0.8, c: CAPS[(rnd() * CAPS.length) | 0], r: rnd() * 6 });
  });
  inst('toadstem_trim', new THREE.CylinderGeometry(0.06, 0.09, 1, 6).translate(0, 0.5, 0), mat(0xf0e4c8), small, (d, s) => { d.position.set(s.x, 0, s.z); d.scale.set(s.w, s.h, s.w); });
  inst('toadcap_trim', new THREE.SphereGeometry(0.5, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), white, small, (d, s) => { d.position.set(s.x, s.h * 0.95, s.z); d.rotation.y = s.r; d.scale.set(0.5 * s.w + 0.25, 0.3 * s.w + 0.15, 0.5 * s.w + 0.25); }, s => s.c);

  // lily pads (a few with a flower) and stepping stones across the water
  const pads = [], flowers = [];
  along(2.6, (leg, t) => {
    const [x, z] = at(leg, t, (rnd() - 0.5) * 2.4);
    if (!inWater(x, z, -0.2) || nearBridge(x, z, 2.2)) return;
    pads.push({ x, z, s: 0.7 + rnd() * 0.7, r: rnd() * 6 });
    if (rnd() < 0.3) flowers.push({ x: x + 0.1, z });
  });
  inst('pad_trim', new THREE.CylinderGeometry(0.45, 0.45, 0.03, 8), mat(0x4a9a3a), pads, (d, p) => { d.position.set(p.x, 0.1, p.z); d.scale.set(p.s, 1, p.s); d.rotation.y = p.r; });
  inst('lily_trim', new THREE.SphereGeometry(0.13, 5, 4), mat(0xf29ac0), flowers, (d, f) => d.position.set(f.x, 0.17, f.z));
  const stones = [];
  for (const [x, z, dir] of [[36, 30, 'z'], [52, 30, 'z'], [68, 30, 'z'], [86, 12, 'x'], [86, -8, 'x'], [86, -26, 'x'], [72, -44, 'z']]) {
    for (let k = -1; k <= 1; k++) stones.push({ x: dir === 'z' ? x + (k % 2) * 0.35 : x + k * 1.05, z: dir === 'z' ? z + k * 1.05 : z + (k % 2) * 0.35, s: 0.8 + rnd() * 0.4 });
  }
  inst('step_trim', new THREE.CylinderGeometry(0.42, 0.5, 0.2, 7), mat(0x8a8a7e, { tex: 'stone' }), stones, (d, s) => { d.position.set(s.x, 0.1, s.z); d.scale.set(s.s, 1, s.s); });

  bake(low, leafPaint);

  // fireflies drifting over the lane
  const flies = [];
  for (let k = 0; k < 40; k++) {
    const leg = LEGS[k % 3], [x, z] = at(leg, leg[2] + rnd() * (leg[3] - leg[2]), (rnd() - 0.5) * 9);
    if (inLane(x, z)) flies.push([x, 0.6 + rnd() * 1.8, z, rnd() * 6]);
  }
  const fly = new Float32Array(flies.length * 3);
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(fly, 3));
  const flyPts = new THREE.Points(flyGeo, softDots(new THREE.PointsMaterial({ color: 0xe4ff7a, size: 0.24, transparent: true, opacity: 0.9 })));
  flyPts.frustumCulled = false;
  scene.add(flyPts);

  return t => {
    flies.forEach(([x, y, z, p], i) => {
      fly[i * 3] = x + Math.sin(t * 0.6 + p) * 0.8;
      fly[i * 3 + 1] = y + Math.sin(t * 1.3 + p * 2) * 0.3;
      fly[i * 3 + 2] = z + Math.cos(t * 0.5 + p) * 0.8;
    });
    flyGeo.attributes.position.needsUpdate = true;
  };
}
