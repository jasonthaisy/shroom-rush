import * as THREE from '../vendor/three.module.js';
import { part, mat } from './models.js';
import { blockOf, tagBlock, groupByBlock, solidMaterial, blank, pour, toGeometry } from './optimize.js';
import { N, CELL, HALF, FLOOR, toCell } from './map.js';
import { hasProps, prop, propShape, propPaint, bakeProps } from './props.js';

// Merge a group of still meshes into one mesh per material, to save draw calls.
export function bake(group) {
  group.updateMatrixWorld(true);
  const sets = new Map(), meshes = [], noise = mat(0xffffff).map;
  group.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.material !== propPaint) meshes.push(o); });
  for (const m of meshes) {
    const e = m.matrixWorld.elements, block = blockOf(e[12], e[14]);
    const material = m.material.transparent ? m.material : solidMaterial(m.material.map || noise);
    const id = material.uuid + '|' + block;
    if (!sets.has(id)) sets.set(id, { material, block, data: blank() });
    pour(sets.get(id).data, m, m.matrixWorld);
    m.removeFromParent();
  }
  for (const s of sets.values()) {
    const mesh = new THREE.Mesh(toGeometry(s.data), s.material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(tagBlock(mesh, s.block));
  }
  bakeProps(group);
}

// Monster entrances: the still parts join the baked scenery, the boards become one instanced mesh per material.
// Pass the map's own scenery group and the still parts are baked along with it, and the boards split per map block.
// Returns setBoards(spawn, count).
export function batchEntrances(scene, spawns, scenery) {
  scene.updateMatrixWorld(true);
  const rims = scenery || new THREE.Group(), sets = new Map(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  scene.add(rims);
  for (const s of spawns) {
    const parent = s.meshes[0].parent;
    s.slots = s.meshes.map(m => {
      const block = scenery && blockOf(s.x, s.z), key = m.material.uuid + '|' + block;
      if (!sets.has(key)) sets.set(key, { geo: m.geometry, material: m.material, block, list: [] });
      const set = sets.get(key), slot = { set, i: set.list.length, matrix: m.matrixWorld.clone() };
      set.list.push(slot); m.removeFromParent();
      return slot;
    });
    s.meshes = [];
    rims.attach(parent);
  }
  bake(rims);
  for (const set of sets.values()) {
    const mesh = set.mesh = new THREE.InstancedMesh(set.geo, set.material, set.list.length);
    set.list.forEach(l => mesh.setMatrixAt(l.i, l.matrix));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    mesh.computeBoundingSphere();
    if (set.block) tagBlock(mesh, set.block);
  }
  return (s, n) => { s.boards = n; s.slots.forEach((l, k) => { l.set.mesh.setMatrixAt(l.i, k < n ? l.matrix : none); l.set.mesh.instanceMatrix.needsUpdate = true; }); };
}

// One cell of the stone walls: a face for every side that meets no other wall, and the top. open(dx, dz) asks about a neighbour.
export function wallCell(g, x, z, open) {
  const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dz], k) => open(dx, dz) && k).filter(k => k !== false);
  const ivy = Math.max(Math.abs(x), Math.abs(z)) < 20;   // not on the rock in the mineshaft
  for (const k of sides) {
    const look = [0, 1, 0, 2, 1][Math.abs(x * 5 + z * 3 + k * 7) % 5] % (ivy ? 3 : 2);
    for (const piece of ['', '_trim']) prop(g, `wall${look}${piece}`, x, 0, z).rotation.y = k * Math.PI / 2;
  }
  prop(g, sides.length ? 'wall_top' : 'wall_inside', x, 0, z);
}

export function fountain(g, x, y, z) {
  if (!hasProps('fountain')) {
    part(g, 'cyl', 0x9a948a, 5.6, 0.8, 5.6, x, y + 0.4, z, { tex: 'stone' });
    part(g, 'cyl', 0x4ab0e0, 4.6, 0.1, 4.6, x, y + 0.82, z, { tex: 'water' });
    part(g, 'cyl', 0x9a948a, 0.8, 2.4, 0.8, x, y + 1.4, z);
    part(g, 'ball', 0x7ac8e8, 1.2, 1.2, 1.2, x, y + 2.8, z);
    return;
  }
  for (const piece of ['fountain', 'fountain_trim']) prop(g, piece, x, y, z);
  runWater(prop(g, 'fountain_water', x, y, z), 0.25);
}

// Lay the scrolling water texture over a piece painted for it: flat on the pools, running down the spouts.
export function runWater(water, scale) {
  const shape = water.geometry = water.geometry.clone();
  const { position: p, normal: n } = shape.attributes, uv = [];
  for (let i = 0; i < p.count; i++) uv.push(...n.getY(i) > 0.95 ? [p.getX(i) * scale, p.getZ(i) * scale] : [Math.atan2(p.getX(i), p.getZ(i)) * 1.5, p.getY(i) * 0.12]);
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  water.material = mat(0xffffff, { tex: 'water', emissive: 0x1c4258 });
}

// a triangular prism: a pitched roof of width 1, height 1, depth 1
function prism() {
  const a = [-0.5, 0, 0.5], b = [0.5, 0, 0.5], c = [0, 1, 0.5], d = [-0.5, 0, -0.5], e = [0.5, 0, -0.5], f = [0, 1, -0.5];
  const tris = [[a, b, c, [0, 0, 1, 0, .5, 1]], [e, d, f, [0, 0, 1, 0, .5, 1]],
    [d, a, c, [0, 0, 3, 0, 3, 2]], [d, c, f, [0, 0, 3, 2, 0, 2]],
    [b, e, f, [0, 0, 3, 0, 3, 2]], [b, f, c, [0, 0, 3, 2, 0, 2]]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap(t => [...t[0], ...t[1], ...t[2]]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(tris.flatMap(t => t[3]), 2));
  g.computeVertexNormals();
  return g;
}

// timber-framed cottage, 5.6 wide
export function house(g, x, z, roofColor) {
  if (hasProps('house')) { prop(g, 'house', x, 0, z); prop(g, 'house_trim', x, 0, z, roofColor); return; }
  const box = (c, sx, sy, sz, dx, y, dz, extra) => part(g, 'box', c, sx, sy, sz, x + dx, y, z + dz, extra);
  const beam = 0x5a3a22;
  box(0x8d877a, 5.9, 0.7, 5.9, 0, 0.35, 0, { tex: 'stone' });
  box(0xe4d2a6, 5.6, 2.6, 5.6, 0, 1.9, 0);
  for (const a of [-2.8, 2.8]) for (const b of [-2.8, 0, 2.8]) {
    box(beam, 0.26, 2.6, 0.26, a, 1.9, b, { tex: 'planks' });
    box(beam, 0.26, 2.6, 0.26, b, 1.9, a, { tex: 'planks' });
  }
  for (const y of [0.75, 3.15]) {
    for (const a of [-2.8, 2.8]) { box(beam, 5.8, 0.22, 0.24, 0, y, a); box(beam, 0.24, 0.22, 5.8, a, y, 0); }
  }
  const roof = new THREE.Mesh(prism(), mat(roofColor, { tex: 'shingle' }));
  roof.scale.set(6.8, 2.8, 6.4);
  roof.position.set(x, 3.2, z);
  g.add(roof);
  box(beam, 0.24, 0.24, 6.6, 0, 6.0, 0);
  box(0x8d877a, 0.8, 2.6, 0.8, 1.6, 4.8, -1.4, { tex: 'stone' });
  for (const face of [-1, 1]) {
    box(0x4a2e1a, 1.2, 1.9, 0.16, 0, 0.95, face * 2.9, { tex: 'planks' });
    box(0xe0b840, 0.1, 0.1, 0.1, 0.35, 1.0, face * 3.0);
    for (const w of [-1.45, 1.45]) {
      box(0xffd880, 0.8, 0.8, 0.1, w, 2.0, face * 2.83, { emissive: 0x8a6010 });
      box(beam, 0.95, 0.1, 0.16, w, 2.43, face * 2.85);
      box(beam, 0.95, 0.1, 0.16, w, 1.57, face * 2.85);
      box(beam, 0.07, 0.8, 0.14, w, 2.0, face * 2.86);
      box(0x7a5030, 0.9, 0.22, 0.3, w, 1.4, face * 2.95);
      for (let k = -1; k <= 1; k++) box(k ? 0xe86a80 : 0xffe060, 0.18, 0.18, 0.18, w + k * 0.28, 1.6, face * 2.98);
    }
  }
}

export function makeSky() {
  const sky = new THREE.Group();
  const geo = new THREE.SphereGeometry(180, 24, 16);
  const top = new THREE.Color(0x4f86c6), horizon = new THREE.Color(0xc3d6cf), c = new THREE.Color(), col = [];
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    c.copy(horizon).lerp(top, Math.min(1, Math.max(0, p.getY(i) / 90)));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sky.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  const flat = color => new THREE.MeshBasicMaterial({ color, fog: false });
  const puff = new THREE.IcosahedronGeometry(1, 1), cloud = flat(0xf4f2e6);
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4, r = 130 + (k % 3) * 8, y = 34 + (k * 13) % 40;
    for (let n = 0; n < 4; n++) {
      const m = new THREE.Mesh(puff, cloud);
      m.position.set(Math.cos(a) * r + (n - 1.5) * 7, y + (n % 2) * 2.5, Math.sin(a) * r);
      m.scale.set(8, 3.5 + (n % 2) * 2, 6);
      sky.add(m);
    }
  }
  // distant blue mountains
  const peak = new THREE.ConeGeometry(1, 1, 5), far = flat(0x87a6b4), near = flat(0x739486);
  for (let k = 0; k < 40; k++) {
    const a = k / 40 * Math.PI * 2, h = 16 + (k * 29) % 22, m = new THREE.Mesh(peak, k % 2 ? far : near);
    const r = k % 2 ? 160 : 150;
    m.position.set(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r);
    m.scale.set(22, h, 22);
    sky.add(m);
  }
  // clouds and mountains never move: one mesh per colour
  const by = new Map();
  for (const m of sky.children.slice(1)) { m.updateMatrix(); const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix); if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(...g.attributes.position.array); }
  sky.children.length = 1;
  for (const [material, pos] of by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sky.add(new THREE.Mesh(g, material)); }
  return sky;
}

// Adds small non-blocking details and returns the per-frame animation function.
export function decorate(scene, props, { grid, colors, blades }) {
  let seed = 99;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const free = (x, z) => grid[toCell(z) * N + toCell(x)] === FLOOR;

  // grass tufts, flowers and pebbles
  const spots = { tuft: [], red: [], yellow: [], white: [], pebble: [], shard: [] };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (grid[j * N + i] !== FLOOR) continue;
    const hex = colors[j * N + i];
    const at = () => [-HALF + (i + rnd()) * CELL, -HALF + (j + rnd()) * CELL];
    if ([0x4f7a3a, 0x66705a, 0x9a8a4a, 0x3a5a4a].includes(hex)) {
      for (let k = 0; k < 3; k++) if (rnd() < 0.6) spots.tuft.push([...at(), hex]);
      if (rnd() < 0.16) spots[['red', 'yellow', 'white'][rnd() * 3 | 0]].push(at());
    } else if (rnd() < 0.14) spots.pebble.push(at());
    if (hex === 0x6e5c4c && rnd() < 0.12) spots.shard.push(at());
  }
  const scatter = (geo, material, list, y, sizes) => {
    const d = new THREE.Object3D();
    for (const [block, spotsHere] of groupByBlock(list, s => [s[0], s[1]])) {
      const m = new THREE.InstancedMesh(geo, material, spotsHere.length);
      spotsHere.forEach(([x, z], k) => {
        d.position.set(x, y, z);
        d.rotation.y = rnd() * 6;
        d.scale.setScalar(sizes[0] + rnd() * sizes[1]);
        d.updateMatrix();
        m.setMatrixAt(k, d.matrix);
      });
      m.receiveShadow = true;
      scene.add(tagBlock(m, block));
    }
  };
  // a tuft is three leaning blades
  const blade = (lean, turn) => new THREE.ConeGeometry(0.055, 0.34, 3).translate(0, 0.17, 0).rotateZ(lean).rotateY(turn);
  const blades3 = [blade(0.45, 0), blade(-0.4, 1.1), blade(0.1, 2.3)];
  const tuft = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) tuft.setAttribute(k, new THREE.Float32BufferAttribute(blades3.flatMap(b => [...b.toNonIndexed().attributes[k].array]), k === 'uv' ? 2 : 3));
  if (hasProps('tuft')) scatter(propShape('tuft'), propPaint, spots.tuft, 0, [0.6, 0.7]);
  else scatter(tuft, mat(0x6d9440), spots.tuft, 0, [0.6, 0.7]);
  scatter(new THREE.ConeGeometry(0.14, 0.55, 4), mat(0x80d8e8), spots.shard, 0.2, [0.5, 0.9]);
  scatter(new THREE.OctahedronGeometry(0.12), mat(0xe0524a), spots.red, 0.22, [0.8, 0.5]);
  scatter(new THREE.OctahedronGeometry(0.12), mat(0xf4d040), spots.yellow, 0.22, [0.8, 0.5]);
  scatter(new THREE.OctahedronGeometry(0.12), mat(0xf0ecf8), spots.white, 0.22, [0.8, 0.5]);
  scatter(new THREE.IcosahedronGeometry(0.16, 0), mat(0x8a8478), spots.pebble, 0.03, [0.5, 1]);

  // torches beside each gateway and lamp posts along the roads
  const flames = [];
  const torch = (x, z, h) => {
    if (hasProps('torch')) { prop(props, 'torch', x, h, z); flames.push([x, h + 0.12, z]); return; }
    part(props, 'cyl', 0x4a3420, 0.18, h, 0.18, x, h / 2, z, { tex: 'planks' });
    part(props, 'cyl', 0x3a3a40, 0.4, 0.22, 0.4, x, h, z);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 5), mat(0xffa030, { emissive: 0xd06000 }));
    f.position.set(x, h + 0.35, z);
    scene.add(f);
    flames.push(f);
  };
  for (const s of [-1, 1]) for (const [x, z] of [[s * 4.7, -17.4], [s * 4.7, 17.4], [17.4, s * 4.7], [-17.4, s * 4.7]]) torch(x, z, 2);
  for (const d of [28, 42, 56, 68]) for (const [x, z] of [[4.6, -d], [-4.6, d], [d, 4.6], [-d, -4.6]]) if (free(x, z)) torch(x, z, 2.4);
  const fire = hasProps('torch') && new THREE.InstancedMesh(propShape('flame'), propPaint, flames.length), pose = new THREE.Object3D();
  if (fire) scene.add(fire);
  const flicker = t => flames.forEach((f, i) => {
    const k = 1 + Math.sin(t * 13 + i * 2) * 0.15 + Math.sin(t * 23 + i) * 0.1, o = fire ? pose : f;
    o.scale.set(1, k, 1);
    o.rotation.y = t * 3 + i;
    if (!fire) return;
    pose.position.set(...f);
    pose.updateMatrix();
    fire.setMatrixAt(i, pose.matrix);
    fire.instanceMatrix.needsUpdate = true;
  });
  flicker(0);

  // mine cart track and a cart of ore
  if (hasProps('rail_trim')) {
    for (let k = 0, x = -74; x <= -24; x += 1.2, k++) prop(props, 'sleeper_trim', x, 0, -6).rotation.y = (k * 7 % 5 - 2) * 0.03;
    for (const z of [-6.55, -5.45]) prop(props, 'rail_trim', -49, 0, z).scale.x = 51;
    for (const piece of ['cart', 'cart_trim', 'cart_ore']) prop(props, piece, -73.5, 0, -6);
  } else {
    for (let x = -74; x <= -24; x += 1.2) part(props, 'box', 0x5a3e24, 0.4, 0.06, 1.7, x, 0.03, -6, { tex: 'planks' });
    for (const z of [-6.55, -5.45]) part(props, 'box', 0x8a8e96, 51, 0.08, 0.12, -49, 0.1, z);
    part(props, 'box', 0x6a4a2a, 1.6, 0.8, 1.2, -73.5, 0.7, -6, { tex: 'planks' });
    for (let k = 0; k < 5; k++) part(props, 'ball', k % 2 ? 0x70e0f0 : 0xc080f0, 0.5, 0.5, 0.5, -74 + k * 0.25, 1.15, -6 + (k % 3 - 1) * 0.3);
  }

  // banners on the square walls
  for (const [x, z, turn] of [[-11, -17.9, 0], [11, -17.9, 0], [-11, 17.9, 0], [11, 17.9, 0], [17.9, -11, 1], [17.9, 11, 1], [-17.9, -11, 1], [-17.9, 11, 1]]) {
    if (hasProps('banner_trim')) { prop(props, 'banner_trim', x, 1.55, z).rotation.y = turn ? -Math.sign(x) * Math.PI / 2 : z > 0 ? Math.PI : 0; continue; }
    const w = turn ? 0.1 : 1.1, d = turn ? 1.1 : 0.1;
    part(props, 'box', 0xa83830, w, 1.5, d, x, 1.55, z);
    part(props, 'box', 0xe0b840, turn ? 0.14 : 1.3, 0.12, turn ? 1.3 : 0.14, x, 2.32, z);
    part(props, 'ball', 0xf0e0a0, turn ? 0.14 : 0.45, 0.45, turn ? 0.45 : 0.14, x, 1.7, z);
  }

  // drifting spores around the player, and chimney smoke
  const count = 140, motes = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 3) { motes[i] = rnd() * 40 - 20; motes[i + 1] = rnd() * 6 + 0.3; motes[i + 2] = rnd() * 40 - 20; }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motes, 3));
  const dust = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xfff2a8, size: 0.09, transparent: true, opacity: 0.8 }));
  dust.frustumCulled = false;
  scene.add(dust);
  const smoke = [];
  const smokeMat = new THREE.MeshLambertMaterial({ color: 0xd8d4cc, transparent: true, opacity: 0.45 });
  const smokeGeo = new THREE.IcosahedronGeometry(0.4, 0);
  for (const [x, z] of [[-9.4, -12.4], [12.6, -12.4], [-9.4, 9.6], [12.6, 9.6]]) for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(smokeGeo, smokeMat);
    m.userData = { x, z, phase: k / 4 };
    scene.add(m);
    smoke.push(m);
  }

  const water = mat(0x4ab0e0, { tex: 'water' }).map;
  return (t, dt, focus) => {
    blades.rotation.z += dt * 0.6;
    water.offset.set(Math.sin(t * 0.5) * 0.15, t * 0.08 % 1);
    flicker(t);
    dust.position.set(focus.x, Math.sin(t * 0.7) * 0.3, focus.z);
    dust.rotation.y = t * 0.02;
    for (const m of smoke) {
      const k = (t * 0.25 + m.userData.phase) % 1;
      m.position.set(m.userData.x + k * 1.4, 6.2 + k * 3, m.userData.z);
      m.scale.setScalar(0.5 + k * 1.3);
    }
  };
}
