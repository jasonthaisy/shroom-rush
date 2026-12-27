import * as THREE from '../vendor/three.module.js';
import { part, mat } from './models.js';
import { blockOf, tagBlock, groupByBlock, solidMaterial, blank, pour, toGeometry } from './optimize.js';
import { N, CELL, HALF, FLOOR, toCell } from './map.js';
import { hasProps, prop, propShape, propPaint, leafPaint, bakeProps, softDots } from './props.js';
import { inWater } from './creek.js';

// Merge a group of still meshes into one mesh per material, to save draw calls.
export function bake(group, paint) {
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
  bakeProps(group, paint);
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
      const block = scenery && blockOf(s.x, s.z), key = [m.material.uuid, m.geometry.uuid, block].join('|');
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
    (scenery || scene).add(mesh);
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

// Three plump clouds painted one above the other: puffs from back to front, white on top and bluish underneath.
function cloudTex() {
  const size = 512, high = size / 3, data = new Uint8Array(size * size * 4), step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const clouds = [   // puffs: [x, y, radius]
    [[250, 96, 66], [165, 76, 52], [345, 78, 56], [98, 54, 38], [420, 56, 40], [205, 58, 48], [300, 56, 50], [130, 46, 32], [385, 46, 34]],
    [[205, 94, 64], [300, 76, 54], [122, 66, 46], [385, 54, 40], [250, 54, 46], [165, 50, 42], [335, 46, 36]],
    [[315, 92, 62], [225, 80, 54], [140, 58, 42], [400, 60, 44], [270, 54, 46], [350, 50, 40], [185, 48, 38]],
  ];
  clouds.forEach((puffs, n) => {
    for (let y = 0; y < Math.floor(high); y++) for (let x = 0; x < size; x++) {
      let alpha = 0, light = 1;
      for (const [cx, cy, r] of puffs) {
        const dx = (x - cx) / r, dy = (y - cy) / r, d = Math.hypot(dx, dy), k = step(1.015, 0.955, d) * step(20, 34, y + dx * dx * 6);   // round above, flatter below
        const lit = 0.55 * step(18, 100, y) + 0.45 * step(-0.9, 0.7, dy - dx * 0.35);
        light += (lit - light) * k * step(1.0, 0.8, d);
        alpha = Math.max(alpha, k);
      }
      const at = ((n * high + y | 0) * size + x) * 4;
      data[at] = 186 + 69 * light; data[at + 1] = 203 + 50 * light; data[at + 2] = 230 + 16 * light; data[at + 3] = alpha * 255;
    }
  });
  const t = new THREE.DataTexture(data, size, size);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = t.needsUpdate = true;
  return t;
}

// Everything here stays put around the camera. sky.userData.stars(k) fades the stars in, 0 to 1.
export function makeSky() {
  const sky = new THREE.Group(), c = new THREE.Color(), d = new THREE.Color();
  const add = (data, material) => {
    const g = new THREE.BufferGeometry();
    for (const k in data) g.setAttribute(k, new THREE.Float32BufferAttribute(data[k], k === 'uv' ? 2 : 3));
    const m = new THREE.Mesh(g, material);
    sky.add(m);
    return m;
  };
  // the dome, from the haze over the horizon to deep blue
  const geo = new THREE.SphereGeometry(180, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), p = geo.attributes.position, col = [];
  const steps = [[0, 0xc3d6cf], [0.16, 0xb4d5da], [0.42, 0x84b7da], [1, 0x4f86c6], [9, 0x4f86c6]];
  for (let i = 0; i < p.count; i++) {
    const h = Math.max(0, p.getY(i) / 100), n = steps.findIndex(s => s[0] > h);
    c.setHex(steps[n - 1][1]).lerp(d.setHex(steps[n][1]), (h - steps[n - 1][0]) / (steps[n][0] - steps[n - 1][0]));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sky.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));

  // clouds: flat pictures turned to the camera
  const cloud = { position: [], uv: [] };
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4, r = 130 + (k % 3) * 8, y = 38 + (k * 13) % 40, w = 19 + (k * 7 % 4) * 2.5, h = w / 3, flip = k % 2 ? 1 : -1;
    const spot = (s, t) => [Math.cos(a) * (r - t * h * y / r) - Math.sin(a) * s * w, y + t * h, Math.sin(a) * (r - t * h * y / r) + Math.cos(a) * s * w];
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      cloud.position.push(...spot(s, t));
      cloud.uv.push(0.5 + s * flip * 0.5, (k % 3 + 0.5 + t * 0.49) / 3);
    }
  }
  add(cloud, new THREE.MeshBasicMaterial({ map: cloudTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));

  // two rows of rounded blue mountains, lit from one side, their feet lost in the haze
  const hills = { position: [], color: [] }, haze = new THREE.Color(0xc3d6cf), cols = 12;
  for (let k = 0; k < 40; k++) {
    const far = k % 2, a = k / 40 * Math.PI * 2, h = 14 + (k * 29) % 22, r = far ? 160 : 150, wide = 17 + (k * 17) % 7, lean = ((k * 11) % 5 - 2) * 0.06;
    const point = (i, j) => {   // i across, j up
      const u = i / cols * 2 - 1, top = (1 - Math.abs(u - lean * (1 - u * u)) ** 1.35) * (0.93 + 0.07 * Math.cos(u * 9 + k)), v = [0, 0.55, 1][j] * Math.max(0, top);
      const b = a + Math.asin(u * wide / r);
      c.setHex(far ? 0x87a6b4 : 0x739486).lerp(d.setHex(far ? 0xb3cbd2 : 0xa3bfa6), Math.max(0, v - 0.35) * 0.9);
      c.multiplyScalar(1 - 0.16 * Math.max(0, Math.min(1, (u - lean + Math.sin(v * 7 + k) * 0.13) * 3 + 0.5)) * Math.min(1, v * 3));
      c.lerp(haze, 0.85 * Math.max(0, 1 - (v * h) / 13));
      return [[Math.cos(b) * r, v * h - 3, Math.sin(b) * r], [c.r, c.g, c.b]];
    };
    for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) for (const [x, y] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) {
      const [at, paint] = point(i + x, j + y);
      hills.position.push(...at); hills.color.push(...paint);
    }
  }
  add(hills, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));

  // a few stars over the Hollow
  const stars = new THREE.Points(new THREE.BufferGeometry(), softDots(new THREE.PointsMaterial({ color: 0xfff4d8, size: 2.6, transparent: true, fog: false })));
  stars.geometry.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 170 }, (_, k) => {
    const y = 0.16 + 0.8 * (Math.abs(Math.sin(k * 127.1) * 437.5) % 1), a = Math.sin(k * 311.7) * 1758.5, w = Math.sqrt(1 - y * y);
    return [Math.cos(a) * w * 172, y * 172, Math.sin(a) * w * 172];
  }).flat(), 3));
  sky.add(stars);
  sky.userData.stars = k => { stars.visible = k > 0.02; stars.material.opacity = k; };
  return sky;
}

// Trees and grass in the Moonlit Hollow (z below -80) turn a cool blue-green.
const moon = new THREE.Color(0.3, 0.52, 0.95), dim = new THREE.Color(), white = new THREE.Color(0xffffff);
export const moonlit = (color, z) => color.multiply(dim.copy(white).lerp(moon, Math.min(1, Math.max(0, (-78 - z) / 8))));

// Adds small non-blocking details and returns the per-frame animation function.
export function decorate(scene, props, { grid, colors, blades, bare }) {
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
    } else if (rnd() < 0.14) spots.pebble.push([...at(), hex]);
    if (hex === 0x6e5c4c && rnd() < 0.12) spots.shard.push(at());
  }
  const posts = [28, 42, 56, 68].flatMap(d => [[4.6, -d], [-4.6, d], [d, 4.6], [-d, -4.6]]).filter(([x, z]) => free(x, z));
  bare.push(...posts.map(p => [...p, 0.4]));
  // scatter leaves out what would poke through water, burrows, shops and rails; the random calls stay the same
  const covered = (x, z) => inWater(x, z, 0.6) || bare.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r)
    || [[-6, -75.5, -23.5], [-121, -142, -108], [-151, -150, -108]].some(([rz, x0, x1]) => Math.abs(z - rz) < 1 && x > x0 && x < x1);
  // place(block, its spots as [x, z, turn, size, ground colour])
  const scatter = (list, sizes, place) => {
    for (const [block, spotsHere] of groupByBlock(list, s => [s[0], s[1]])) {
      const kept = spotsHere.map(([x, z, hex]) => [x, z, rnd() * 6, sizes[0] + rnd() * sizes[1], hex]).filter(([x, z]) => !covered(x, z));
      if (kept.length) place(block, kept);
    }
  };
  const copies = (geo, material, y, tint) => (block, items) => {
    const m = new THREE.InstancedMesh(geo, material, items.length), d = new THREE.Object3D(), c = new THREE.Color();
    items.forEach(([x, z, turn, size, hex], k) => {
      d.position.set(x, y, z);
      d.rotation.y = turn;
      d.scale.setScalar(size);
      d.updateMatrix();
      m.setMatrixAt(k, d.matrix);
      if (tint) m.setColorAt(k, tint(c, z, hex, k));
    });
    m.receiveShadow = true;
    scene.add(tagBlock(m, block));
  };
  // a tuft is three leaning blades
  const blade = (lean, turn) => new THREE.ConeGeometry(0.055, 0.34, 3).translate(0, 0.17, 0).rotateZ(lean).rotateY(turn);
  const blades3 = [blade(0.45, 0), blade(-0.4, 1.1), blade(0.1, 2.3)];
  const tuft = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) tuft.setAttribute(k, new THREE.Float32BufferAttribute(blades3.flatMap(b => [...b.toNonIndexed().attributes[k].array]), k === 'uv' ? 2 : 3));
  if (hasProps('tuft')) scatter(spots.tuft, [0.6, 0.7], copies(propShape('tuft'), propPaint, 0, (c, z, hex) => moonlit(c.setRGB(...hex === 0x9a8a4a ? [1.2, 1.02, 0.8] : hex === 0x66705a ? [0.9, 0.95, 0.95] : [1, 1, 1]), z)));
  else scatter(spots.tuft, [0.6, 0.7], copies(tuft, mat(0x6d9440), 0));
  if (hasProps('flower_trim')) {
    // the sculpted ones are joined into one mesh per block
    const small = new THREE.Group(), c = new THREE.Color();
    scene.add(small);
    const lay = (name, color) => (_, items) => items.forEach(([x, z, turn, size, hex], k) => {
      const m = prop(small, typeof name === 'string' ? name : name(k), x, 0, z, color(z, hex));
      m.rotation.y = turn;
      m.scale.setScalar(size);
    });
    scatter(spots.shard, [0.5, 0.9], lay('shard_trim', () => undefined));
    for (const [kind, color] of [['red', 0xf2584e], ['yellow', 0xffd23e], ['white', 0xfffaf4]]) scatter(spots[kind], [0.8, 0.5], lay('flower_trim', () => color));
    scatter(spots.pebble, [0.5, 1], lay(k => `pebble${k % 2}_trim`, (z, hex) => c.setHex(hex).lerp(white, 0.42).getHex()));   // stones take after their ground
    bakeProps(small, leafPaint);
  } else {
    scatter(spots.shard, [0.5, 0.9], copies(new THREE.ConeGeometry(0.14, 0.55, 4), mat(0x80d8e8), 0.2));
    for (const [kind, color] of [['red', 0xe0524a], ['yellow', 0xf4d040], ['white', 0xf0ecf8]]) scatter(spots[kind], [0.8, 0.5], copies(new THREE.OctahedronGeometry(0.12), mat(color), 0.22));
    scatter(spots.pebble, [0.5, 1], copies(new THREE.IcosahedronGeometry(0.16, 0), mat(0x8a8478), 0.03));
  }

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
  for (const [x, z] of posts) torch(x, z, 2.4);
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
  const dust = new THREE.Points(moteGeo, softDots(new THREE.PointsMaterial({ color: 0xfff2a8, size: 0.13, transparent: true, opacity: 0.85 })));
  dust.frustumCulled = false;
  scene.add(dust);
  // smoke: soft puffs, one set of points for all four chimneys. `puff` is each one's width and how solid it is.
  const smoke = [[-9.4, -12.4], [12.6, -12.4], [-9.4, 9.6], [12.6, 9.6]].flatMap(([x, z]) => [0, 1, 2, 3].map(k => ({ x, z, phase: k / 4 })));
  const smokeGeo = new THREE.BufferGeometry(), smokeMat = new THREE.PointsMaterial({ color: 0xf0ece6, size: 1, transparent: true, opacity: 0.9, depthWrite: false });
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(smoke.length * 3), 3));
  smokeGeo.setAttribute('puff', new THREE.BufferAttribute(new Float32Array(smoke.length * 2), 2));
  smokeMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 puff; varying float vSolid;').replace('gl_PointSize = size;', 'gl_PointSize = size * puff.x; vSolid = puff.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSolid;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        vec2 at = gl_PointCoord - 0.5;
        gl_FragColor.rgb *= 1.0 - 0.3 * smoothstep(-0.25, 0.4, at.y - at.x * 0.4);   // shaded underneath
        gl_FragColor.a *= vSolid * smoothstep(0.5, 0.32, length(at));`);
  };
  const smokePts = new THREE.Points(smokeGeo, smokeMat);
  smokeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(2, 8, -1), 19);
  scene.add(smokePts);

  const water = mat(0x4ab0e0, { tex: 'water' }).map;
  return (t, dt, focus) => {
    blades.rotation.z += dt * 0.6;
    water.offset.set(Math.sin(t * 0.5) * 0.15, t * 0.08 % 1);
    flicker(t);
    dust.position.set(focus.x, Math.sin(t * 0.7) * 0.3, focus.z);
    dust.rotation.y = t * 0.02;
    smoke.forEach(({ x, z, phase }, i) => {
      const k = (t * 0.25 + phase) % 1;
      smokeGeo.attributes.position.setXYZ(i, x + k * 1.4, 6.2 + k * 3, z);
      smokeGeo.attributes.puff.setXY(i, 0.6 + k * 1.5, Math.min(1, k * 6) * (1 - k * k));
    });
    smokeGeo.attributes.position.needsUpdate = smokeGeo.attributes.puff.needsUpdate = true;
  };
}
