// Wheatfield: the golden grain field that feeds the Old Mill, in the north-west corner of the town.
import * as THREE from '../vendor/three.module.js';
import { part } from './models.js';
import { hasProps, prop, propShape, propPaint } from './props.js';
import { bake } from './scenery.js';
import { tagBlock, groupByBlock } from './optimize.js';

export const WHEAT_AREAS = { wheat: [-64, -20, -64, -20, 0xc4a04c] };
export const WHEAT_NAMES = [['wheat', 'Wheatfield']];
// appended after the creek gates, since co-op syncs gates by index
export const WHEAT_GATES = [
  { x0: -48, x1: -40, z0: -20, z1: -18, cost: 1000, name: 'Wheatfield' },
  { x0: -20, x1: -18, z0: -48, z1: -40, cost: 1000, name: 'Wheatfield' },
];
export const WHEAT_SPAWNS = [[-60, -26], [-26, -60], [-38, -34]];

const MILL = [-53, -53];
const SACKS = [[-47, -55], [-59, -57]];
const HAY = [[-31, -57], [-57, -27], [-33, -37], [-59, -37]];
const COOP = [-28, -30];

// the simple clump: three stalks with their colours in the vertices
function simpleClump() {
  const stalks = [];
  for (const [lean, turn, dx, dz] of [[0.12, 0, -0.12, 0], [-0.1, 2.1, 0.12, 0.05], [0.06, 4.2, 0, -0.12]]) {
    const stem = new THREE.ConeGeometry(0.03, 1.0, 3).translate(0, 0.5, 0);
    const head = new THREE.IcosahedronGeometry(0.1, 0).scale(1, 2.6, 1).translate(0, 1.05, 0);
    for (const [geo, color] of [[stem, 0xb89a40], [head, 0xe6bc44]]) {
      geo.rotateZ(lean).rotateY(turn).translate(dx, 0, dz);
      const flat = geo.index ? geo.toNonIndexed() : geo;
      const c = new THREE.Color(color), n = flat.attributes.position.count, col = [];
      for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b);
      flat.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      stalks.push(flat);
    }
  }
  const clump = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'color']) clump.setAttribute(k, new THREE.Float32BufferAttribute(stalks.flatMap(s => [...s.attributes[k].array]), k === 'uv' ? 2 : 3));
  return clump;
}

export function buildWheatfield(scene, g, block) {
  let seed = 777;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wood = { tex: 'planks' };
  // a sculpted piece and its trim; the trim is joined on its own, so a view that misses the field need not draw it
  const low = new THREE.Group();
  scene.add(low);
  const pieces = (name, x, z, turn = 0) => { for (const [n, group] of [[name, g], [`${name}_trim`, low]]) prop(group, n, x, 0, z).rotation.y = turn; };

  // windmill
  const [mx, mz] = MILL;
  if (hasProps('windmill')) pieces('windmill', mx, mz);
  else {
    part(g, 'cyl', 0xbfae8a, 5, 3.6, 5, mx, 1.8, mz, { tex: 'stone' });
    part(g, 'cyl', 0xe4d2a6, 4, 2.6, 4, mx, 4.9, mz);
    part(g, 'cone', 0x8a3a28, 5, 2.6, 5, mx, 7.5, mz, { tex: 'shingle' });
    part(g, 'box', 0x4a2e1a, 1.1, 1.8, 0.2, mx, 0.9, mz + 2.45, wood);
    part(g, 'box', 0xffd880, 0.7, 0.7, 0.1, mx, 4.9, mz + 2.0, { emissive: 0x8a6010 });
    part(g, 'box', 0x5a3a22, 0.8, 0.8, 1.2, mx, 6.2, mz + 2.2, wood);
  }
  block(mx, mz, 6, 6);
  const sails = new THREE.Group();
  sails.position.set(mx, 6.2, mz + 2.9);
  if (hasProps('blades')) prop(sails, 'blades', 0, 0, 0).scale.setScalar(0.95);   // the Old Mill's, a little smaller
  else for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group();
    arm.rotation.z = k * Math.PI / 2;
    part(arm, 'box', 0x5a3a22, 0.22, 4.6, 0.2, 0, 2.3, 0, wood);
    part(arm, 'box', 0xe8dcc0, 1.1, 3, 0.08, 0.65, 2.6, 0.06);
    for (const y of [1.2, 2.6, 4]) part(arm, 'box', 0x7a5028, 1.2, 0.08, 0.1, 0.65, y, 0.1);
    sails.add(arm);
  }
  scene.add(sails);

  // flour sacks
  for (const [x, z] of SACKS) {
    if (hasProps('sacks')) pieces('sacks', x, z, x === SACKS[0][0] ? 0.25 : -0.3);
    else {
      for (const [dx, dz] of [[-0.5, -0.45], [0.5, -0.45], [-0.5, 0.45], [0.5, 0.45]]) part(g, 'ball', 0xe8dcc0, 0.9, 0.7, 0.8, x + dx, 0.35, z + dz);
      for (const dx of [-0.45, 0.45]) part(g, 'ball', 0xdccfae, 0.9, 0.7, 0.8, x + dx, 1.0, z);
      part(g, 'ball', 0xe8dcc0, 0.9, 0.7, 0.8, x, 1.6, z);
      part(g, 'box', 0xa83830, 0.5, 0.18, 0.05, x, 0.45, z + 0.8);
    }
    block(x, z);
  }
  // hay bales
  for (const [x, z] of HAY) {
    if (hasProps('bales')) pieces('bales', x, z, Math.sin(x) * 0.12);
    else for (const [y, dx] of [[0.55, 0], [1.6, 0.15]]) {
      part(g, 'box', 0xd8b050, 1.7, 1, 1.2, x + dx, y, z);
      for (const b of [-0.5, 0.5]) part(g, 'box', 0x8a6a30, 0.1, 1.04, 1.24, x + dx + b, y, z);
    }
    block(x, z);
  }
  // chicken coop with two hens
  const [cx, cz] = COOP;
  if (hasProps('coop')) pieces('coop', cx, cz);
  else {
    part(g, 'box', 0x9a4a30, 3.2, 1.6, 2.4, cx, 1.1, cz, wood);
    for (const s of [-1, 1]) for (const dz of [-1.0, 1.0]) part(g, 'box', 0x5a3a22, 0.2, 0.5, 0.2, cx + s * 1.4, 0.25, cz + dz, wood);
    for (const s of [-1, 1]) part(g, 'box', 0x6a3a28, 1.9, 0.14, 3.0, cx + s * 0.8, 2.15, cz, { tex: 'shingle' }).rotation.z = -s * 0.5;
    part(g, 'box', 0x2a1c10, 0.7, 0.8, 0.1, cx, 0.95, cz + 1.22);
    part(g, 'box', 0x7a5028, 0.8, 0.12, 1.0, cx, 0.2, cz + 1.8, wood).rotation.x = -0.15;
  }
  block(cx, cz, 4, 4);
  for (const [x, z, a] of [[cx + 2.6, cz + 2.4, 0.8], [cx - 2.4, cz + 2.8, 3.6]]) {
    if (hasProps('hen')) { pieces('hen', x, z, a); continue; }
    const hen = new THREE.Group();
    hen.position.set(x, 0, z);
    hen.rotation.y = a;
    part(hen, 'ball', 0xf4efe4, 0.7, 0.55, 0.9, 0, 0.5, 0);
    part(hen, 'ball', 0xf4efe4, 0.35, 0.4, 0.35, 0, 0.85, 0.4);
    part(hen, 'cone', 0xf0a030, 0.12, 0.2, 0.12, 0, 0.85, 0.65).rotation.x = Math.PI / 2;
    part(hen, 'box', 0xd03a30, 0.08, 0.14, 0.2, 0, 1.08, 0.4);
    part(hen, 'ball', 0xdad4c4, 0.3, 0.4, 0.5, 0, 0.62, -0.5);
    part(hen, 'cyl', 0xf0a030, 0.06, 0.3, 0.06, -0.12, 0.15, 0.05);
    part(hen, 'cyl', 0xf0a030, 0.06, 0.3, 0.06, 0.12, 0.15, 0.05);
    g.add(hen);
  }
  // a fence along the west edge and part of the north edge
  const fence = (x0, z0, x1, z1) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2);
    if (hasProps('fence_post')) {
      for (let k = 0; k <= n; k++) {
        const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n, turn = x0 === x1 ? -Math.PI / 2 : 0;
        prop(g, 'fence_post', x, 0, z);
        if (k < n) prop(g, 'fence_rail', x, 0, z).rotation.y = turn;
      }
      return;
    }
    for (let k = 0; k <= n; k++) part(g, 'box', 0x6a4a2a, 0.22, 1.3, 0.22, x0 + (x1 - x0) * k / n, 0.65, z0 + (z1 - z0) * k / n, wood);
    for (const y of [0.55, 1.0]) {
      part(g, 'box', 0x8a6238, Math.abs(x1 - x0) || 0.12, 0.14, Math.abs(z1 - z0) || 0.12, (x0 + x1) / 2, y, (z0 + z1) / 2, wood);
    }
  };
  fence(-62.8, -62, -62.8, -30);
  fence(-62, -62.8, -46, -62.8);

  bake(low);

  // the wheat: rows of clumps that sway, never blocking
  const clear = (x, z) =>
    Math.abs(x + 44) < 3.4 || Math.abs(z + 44) < 3.4 ||
    Math.hypot(x - MILL[0], z - MILL[1]) < 5.2 ||
    SACKS.some(([a, b]) => Math.hypot(x - a, z - b) < 2.6) ||
    HAY.some(([a, b]) => Math.hypot(x - a, z - b) < 2.6) ||
    (Math.abs(x - COOP[0]) < 4.2 && Math.abs(z - COOP[1]) < 4.8) ||
    WHEAT_SPAWNS.some(([a, b]) => Math.hypot(x - a, z - b) < 2.8);
  const spots = [];
  for (let z = -60; z <= -22; z += 2.2) for (let x = -60; x <= -22; x += 1.1) {
    const px = x + (rnd() - 0.5) * 0.5, pz = z + (rnd() - 0.5) * 0.4;
    if (!clear(px, pz)) spots.push({ x: px, z: pz, s: 0.8 + rnd() * 0.45, r: rnd() * 6, p: rnd() * 6 });
  }
  const sculpted = hasProps('wheat'), clump = sculpted ? propShape('wheat') : simpleClump();
  const mate = sculpted ? propPaint : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const d = new THREE.Object3D();
  const fields = [];
  for (const [blockKey, items] of groupByBlock(spots, s => [s.x, s.z])) {
    const m = new THREE.InstancedMesh(clump, mate, items.length);
    m.receiveShadow = true;
    scene.add(tagBlock(m, blockKey));
    fields.push([m, items]);
  }
  const sway = (t) => {
    for (const [m, items] of fields) {
      if (!m.visible) continue;
      items.forEach((s, n) => {
        d.position.set(s.x, 0, s.z);
        d.rotation.set(Math.sin(t * 1.4 + s.p + s.x * 0.25) * 0.07, s.r, Math.cos(t * 1.1 + s.p + s.z * 0.2) * 0.05);
        d.scale.set(1, s.s, 1);
        d.updateMatrix();
        m.setMatrixAt(n, d.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  };
  sway(0);
  fields.forEach(([m]) => m.computeBoundingSphere());

  return (t, dt) => {
    sails.rotation.z -= dt * 0.5;
    sway(t);
  };
}
