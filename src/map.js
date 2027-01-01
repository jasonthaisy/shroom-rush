import * as THREE from '../vendor/three.module.js';
import { part, mat } from './models.js';
import { groundTex, GROUND_TONE } from './textures.js';
import { blockOf, tagBlock, groupByBlock, cullBlocks } from './optimize.js';
import { bake, decorate, moonlit, house, fountain, runWater, wallCell, batchEntrances } from './scenery.js';
import { hasProps, prop, propShape, propPaint, leafPaint, mushroom } from './props.js';
import { HOLLOW_AREAS, HOLLOW_PATHS, HOLLOW_ROCK, HOLLOW_NAMES, HOLLOW_GATE, HOLLOW_GATES, HOLLOW_SPAWNS, HOLLOW_STATIONS, buildHollow, makeCover } from './hollow.js';
import { CREEK_AREAS, CREEK_PARTS, CREEK_NAMES, CREEK_GATES, CREEK_SPAWNS, buildCreek } from './creek.js';
import { WHEAT_AREAS, WHEAT_NAMES, WHEAT_GATES, WHEAT_SPAWNS, buildWheatfield } from './wheatfield.js';

export const CELL = 2, N = 160, HALF = 160;
export const FLOOR = 0, SOLID = 1, WALL = 2, GATE = 3, PROP = 4;
export const toCell = v => Math.floor((v + HALF) / CELL);
export const cellMid = i => -HALF + i * CELL + CELL / 2;
// the middle of the cells that block() marks for a prop `wide` across: one less than v if its edges fall between two cells
export const blockMid = (v, wide = 2) => -HALF + (toCell(v - wide / 2) + toCell(v + wide / 2)) * CELL / 2;

// world rectangles [x0, x1, z0, z1, ground colour]
export const AREAS = {
  square: [-18, 18, -18, 18, 0x8a8674],
  mill: [-18, 18, -76, -20, 0x9a8a4a],
  grove: [-18, 18, 20, 76, 0x4f7a3a],
  garden: [20, 76, -18, 18, 0x66705a],
  mine: [-76, -20, -18, 18, 0x6e5c4c],
  patch: [20, 64, -64, -20, 0x8a6638],
  pond: [-64, -20, 20, 64, 0xdce8ee],
  ...HOLLOW_AREAS,
  ...CREEK_AREAS,
  ...WHEAT_AREAS,
};
export const AREA_NAMES = [['square', 'Village Square'], ['mill', 'Old Mill'], ['grove', 'Mushroom Grove'], ['garden', 'Lantern Graveyard'], ['mine', 'Crystal Mine'], ['patch', 'Pumpkin Patch'], ['pond', 'Frosty Pond'], ...HOLLOW_NAMES, ...CREEK_NAMES, ...WHEAT_NAMES];
export const areaAt = (x, z) => {
  const k = Object.keys(AREAS).find(k => { const [x0, x1, z0, z1] = AREAS[k]; return x >= x0 && x <= x1 && z >= z0 && z <= z1; });
  return CREEK_PARTS[k] || k;
};

// what the ground is made of; a surface later in the list grows over the earlier ones
const SURFACES = ['dirt', 'cobble', 'soil', 'grass', 'snow'];
const GROUND = { 0x4f7a3a: 'grass', 0x33502c: 'grass', 0x66705a: 'grass', 0x9a8a4a: 'grass', 0x3a5a4a: 'grass', 0x5a6a3a: 'grass', 0x8a8674: 'cobble', 0x55557a: 'cobble', 0x8a6638: 'soil', 0xc4a04c: 'soil', 0xdce8ee: 'snow' };
const surface = hex => GROUND[hex] || 'dirt';

// One material for all of it. `look`: this surface, the neighbour's, how much of the neighbour shows here, and who is on top.
let paint = null;
function groundPaint() {
  if (paint) return paint;
  paint = new THREE.MeshLambertMaterial({ vertexColors: true, map: groundTex() });
  paint.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 color2; attribute vec4 look;
      varying vec3 vColor2; varying vec2 vEdge; varying vec4 vOwn, vOther;
      // the share of each pattern: dirt, cobbles, soil, grass, and snow, which is a faint mix of two
      vec4 pattern(float k) { return k < 0.5 ? vec4(0, 1, 0, 0) : k < 1.5 ? vec4(0, 0, 1, 0) : k < 2.5 ? vec4(0, 0, 0, 1) : k < 3.5 ? vec4(1, 0, 0, 0) : vec4(0.12, 0.22, 0, 0); }`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvColor2 = color2; vEdge = look.zw; vOwn = pattern(look.x); vOther = pattern(look.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vColor2; varying vec2 vEdge; varying vec4 vOwn, vOther;')
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `vec4 marks = texture2D(map, vMapUv) - TONE;
        float over = vEdge.y * (0.5 - vEdge.x) - marks.r * 0.35;   // above 0: the upper surface
        float mine = smoothstep(-0.012, 0.012, over * vEdge.y);
        float tone = mix(dot(marks, vOther), dot(marks, vOwn), mine);
        diffuseColor.rgb = mix(vColor2, vColor, mine) * (TONE + tone);
        diffuseColor.rgb *= vec3(1.0 + tone * 0.25, 1.0, 1.0 - tone * 0.35);   // light strokes lean warm, dark ones cool
        diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(-0.1, 0.0, over) * (1.0 - smoothstep(-0.01, 0.01, over)) + 0.12 * smoothstep(0.0, 0.012, over) * (1.0 - smoothstep(0.012, 0.06, over));   // a soft shade under the edge, a light rim on it`)
      .replaceAll('TONE', GROUND_TONE.toFixed(2));
  };
  return paint;
}

// where the one Mystery Chest can be; it starts at the first. late: only once the Hollow is revealed
const CHEST_SPOTS = [
  { x: -56, z: 0 },      // Crystal Mine
  { x: 64.8, z: 26.5 },   // Toadstool Creek, between a rock and a small toadstool, clear of the trees
  { x: -28, z: 42 },     // Frosty Pond
  { x: 10, z: -54 },     // Old Mill
  { x: -125, z: -117, late: true },   // Deep Mineshaft
  { x: 124, z: -109, late: true },    // Mushroom Market
];
// shops: wall guns, mystery chest, perk shrines
const STATIONS = [
  { type: 'gun', gun: 'bramble', cost: 1000, x: 0, z: -15.5 },
  { type: 'gun', gun: 'thunder', cost: 1200, x: 34, z: 0 },
  { type: 'gun', gun: 'ironbark', cost: 1500, x: 0, z: 72 },
  { type: 'gun', gun: 'longreach', cost: 1500, x: 46, z: -46 },
  { type: 'chest', cost: 1200, ...CHEST_SPOTS[0], spots: CHEST_SPOTS },
  { type: 'perk', perk: 'hearty', name: 'Hearty Stew (more health)', cost: 2500, x: 0, z: -70 },
  { type: 'perk', perk: 'quick', name: 'Nimble Tea (faster reload)', cost: 2000, x: 68, z: 0 },
  { type: 'perk', perk: 'swift', name: 'Breeze Berry (faster run)', cost: 2000, x: -10, z: 46 },
];
// monster entrances
const SPAWNS = [
  [-16, -15], [16, 15], [-15, 16], [15, -16],
  [-16, -24], [16, -30], [-16, -72], [16, -72],
  [32, -16], [72, -14], [72, 14], [32, 16],
  [-30, -16], [-72, -14], [-72, 14], [-52, 12],
  [-16, 24], [-16, 72], [16, 72], [16, 40],
  [60, -60], [60, -24], [24, -60],
  [-60, 60], [-24, 60], [-60, 24],
  ...HOLLOW_SPAWNS,
  ...CREEK_SPAWNS,
  ...WHEAT_SPAWNS,
];

export function buildMap(scene) {
  const grid = new Uint8Array(N * N).fill(SOLID);
  const colors = new Array(N * N).fill(0x33502c);
  const set = (x0, x1, z0, z1, type, color) => {
    for (let j = toCell(z0); j < toCell(z1); j++) for (let i = toCell(x0); i < toCell(x1); i++) {
      grid[j * N + i] = type;
      if (color !== undefined) colors[j * N + i] = color;
    }
  };
  for (const [x0, x1, z0, z1, c] of Object.values(AREAS)) set(x0, x1, z0, z1, FLOOR, c);
  // cross-shaped dirt roads
  set(-4, 4, -76, 76, FLOOR, 0xa08a5c);
  set(-76, 76, -4, 4, FLOOR, 0xa08a5c);
  set(-18, 18, -20, -18, WALL, 0x55504a);
  set(-18, 18, 18, 20, WALL, 0x55504a);
  set(18, 20, -18, 18, WALL, 0x55504a);
  set(-20, -18, -18, 18, WALL, 0x55504a);

  for (const [x0, x1, z0, z1] of HOLLOW_PATHS) set(x0, x1, z0, z1, FLOOR, 0x6a5a70);
  for (const [x0, x1, z0, z1] of HOLLOW_ROCK) set(x0, x1, z0, z1, WALL, 0x3a3430);
  const gates = [
    { ...HOLLOW_GATE },
    { x0: -4, x1: 4, z0: -20, z1: -18, cost: 750, name: 'Old Mill' },
    { x0: 18, x1: 20, z0: -4, z1: 4, cost: 750, name: 'Lantern Graveyard' },
    { x0: -4, x1: 4, z0: 18, z1: 20, cost: 1000, name: 'Mushroom Grove' },
    { x0: -20, x1: -18, z0: -4, z1: 4, cost: 1000, name: 'Crystal Mine' },
    { x0: 18, x1: 20, z0: -48, z1: -40, cost: 1250, name: 'Pumpkin Patch' },
    { x0: 40, x1: 48, z0: -20, z1: -18, cost: 1250, name: 'Pumpkin Patch' },
    { x0: -48, x1: -40, z0: 18, z1: 20, cost: 1500, name: 'Frosty Pond' },
    { x0: -20, x1: -18, z0: 40, z1: 48, cost: 1500, name: 'Frosty Pond' },
    ...HOLLOW_GATES.map(g => ({ ...g })),
    ...CREEK_GATES.map(g => ({ ...g })),
    ...WHEAT_GATES.map(g => ({ ...g })),
  ];
  for (const g of gates) {
    set(g.x0, g.x1, g.z0, g.z1, GATE, 0x6a5a40);
    g.open = false;
    g.x = (g.x0 + g.x1) / 2; g.z = (g.z0 + g.z1) / 2;
    g.mesh = new THREE.Group();
    g.mesh.position.set(g.x, 0, g.z);
    const along = g.x1 - g.x0 > g.z1 - g.z0;
    const len = along ? g.x1 - g.x0 : g.z1 - g.z0;
    if (hasProps('gate8')) for (const piece of ['', '_trim']) prop(g.mesh, `gate${len}${piece}`, 0, 0, 0).rotation.y = along ? 0 : Math.PI / 2;
    else for (let k = 0; k < len; k++) {
      const o = k - len / 2 + 0.5;
      part(g.mesh, 'box', k % 2 ? 0x7a5028 : 0x8c5c30, along ? 0.8 : 0.6, 2.6 + (k % 2) * 0.3, along ? 0.6 : 0.8, along ? o : 0, 1.3, along ? 0 : o, { tex: 'planks' });
    }
    if (!hasProps('gate8')) for (const y of [0.7, 2]) part(g.mesh, 'box', 0x3c3c40, along ? len : 0.75, 0.2, along ? 0.75 : len, 0, y, 0);
    scene.add(g.mesh);
  }

  // ground: painted tiles, one mesh per block. Where two surfaces meet, each tile also knows its neighbour,
  // and the shader lets one grow over the other along a ragged edge (see groundPaint).
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const layers = {}, c = new THREE.Color();
  const W = N + 1, shade = new Array(W * W).fill(0).map(() => 0.86 + rnd() * 0.28);
  // the random shades, softened into broad light and dark patches
  const patch = shade.map((_, k) => {
    let sum = 0, n = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const i = k % W + a, j = (k / W | 0) + b; if (i >= 0 && j >= 0 && i < W && j < W) { sum += shade[j * W + i]; n++; } }
    return 1 + (sum / n - 1) * 3.4;
  });
  const inside = v => Math.min(N - 1, Math.max(0, v)), near = (i, j) => tiles[inside(j) * N + inside(i)];
  // strips one tile wide (under walls and gates) are too narrow for a ragged edge on both sides, so they take the ground
  // next to them: first those with the same ground on either side, then the rest
  let tiles = colors;
  for (const same of [true, false]) tiles = tiles.map((hex, k) => {
    const i = k % N, j = k / N | 0;
    for (const [a, b] of [[near(i, j - 1), near(i, j + 1)], [near(i - 1, j), near(i + 1, j)]]) if (a !== hex && b !== hex && (a === b || !same)) return b;
    return hex;
  });
  const share = (i, j, hex) => ((near(i - 1, j - 1) === hex) + (near(i, j - 1) === hex) + (near(i - 1, j) === hex) + (near(i, j) === hex)) / 4;   // around a corner
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -HALF + i * CELL, z = -HALF + j * CELL, own = near(i, j), votes = new Map();
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const h = near(i + a, j + b); if (h !== own) votes.set(h, (votes.get(h) || 0) + (a && b ? 1 : 3)); }
    const other = [...votes].sort((p, q) => q[1] - p[1])[0]?.[0] ?? own;
    const over = SURFACES.indexOf(surface(own)) - SURFACES.indexOf(surface(other)) || own - other, side = over < 0 ? -1 : 1;   // which one grows over the other
    const l = layers[blockOf(x, z)] ||= { position: [], color: [], uv: [], color2: [], look: [] };
    for (const [dx, dz] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) {
      const k = (j + dz) * W + i + dx, light = patch[k] * 0.9 / GROUND_TONE;
      l.position.push(x + dx * CELL, 0, z + dz * CELL);
      for (const [to, hex] of [[l.color, own], [l.color2, other]]) { c.setHex(hex).multiplyScalar(light); to.push(c.r, c.g, c.b); }
      l.uv.push((x + dx * CELL) / 8, -(z + dz * CELL) / 8);
      const shown = other === own ? 0 : share(i + dx, j + dz, other);
      l.look.push(SURFACES.indexOf(surface(own)), SURFACES.indexOf(surface(other)), shown && shown + side * (shade[k] - 1) * 0.9, side);
    }
  }
  const size = { uv: 2, look: 4 };
  for (const [block, l] of Object.entries(layers)) {
    const gg = new THREE.BufferGeometry();
    for (const k in l) gg.setAttribute(k, new THREE.Float32BufferAttribute(l[k], size[k] || 3));
    gg.setAttribute('normal', new THREE.Float32BufferAttribute(l.position.map((_, k) => +(k % 3 === 1)), 3));
    const ground = new THREE.Mesh(gg, groundPaint());
    ground.receiveShadow = true;
    scene.add(tagBlock(ground, block));
  }

  // instanced walls and forest
  const walls = [], trees = [];
  const open = (i, j) => i >= 0 && j >= 0 && i < N && j < N && (grid[j * N + i] === FLOOR || grid[j * N + i] === GATE);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = grid[j * N + i];
    if (t === WALL) walls.push([i, j]);
    if (t === SOLID) {
      let near = false;
      for (let dj = -3; dj <= 3 && !near; dj++) for (let di = -3; di <= 3; di++) if (open(i + di, j + dj)) { near = true; break; }
      if (near && ((i + j * 3) % 2 === 0 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => open(i + a, j + b)))) trees.push([i, j]);
    }
  }
  const inst = (geometry, material, list, place, colour) => {
    const d = new THREE.Object3D();
    const numbered = list.map((cell, k) => [cell, k]);
    for (const [block, part_] of groupByBlock(numbered, ([cell]) => [cellMid(cell[0]), cellMid(cell[1])])) {
      const m = new THREE.InstancedMesh(geometry, material, part_.length);
      part_.forEach(([cell, k], n) => { d.scale.set(1, 1, 1); d.rotation.set(0, 0, 0); place(d, cellMid(cell[0]), cellMid(cell[1]), k); d.updateMatrix(); m.setMatrixAt(n, d.matrix); if (colour) m.setColorAt(n, colour(k, cellMid(cell[1]))); });
      m.castShadow = m.receiveShadow = true;
      scene.add(tagBlock(m, block));
    }
  };
  if (!hasProps('wall_top')) {
    inst(new THREE.BoxGeometry(CELL, 2.4, CELL), mat(0x9a9284, { tex: 'stone' }), walls, (d, x, z) => d.position.set(x, 1.2, z));
    inst(new THREE.BoxGeometry(CELL * 1.08, 0.25, CELL * 1.08), mat(0x7a7366, { tex: 'stone' }), walls, (d, x, z) => d.position.set(x, 2.5, z));
    inst(new THREE.BoxGeometry(0.8, 0.5, 0.8), mat(0x8d877a, { tex: 'stone' }), walls, (d, x, z) => d.position.set(x, 2.85, z));
  }
  const pines = trees.filter((_, k) => k % 3), oaks = trees.filter((_, k) => !(k % 3));
  const sized = (y) => (d, x, z, k) => { d.position.set(x, y + (k % 3) * 0.3, z); d.rotation.y = k; d.scale.setScalar(0.85 + (k % 5) * 0.09); };
  if (hasProps('pine')) {
    // every tree gets its own size, turn and shade of green
    const grown = (d, x, z, k) => { const s = 0.85 + (k % 5) * 0.09; d.position.set(x, 0, z); d.rotation.y = k; d.scale.set(s, s * (0.95 + (k % 3) * 0.07), s); };
    const leaf = new THREE.Color(), green = (k, z) => moonlit(leaf.setRGB(0.88 + (k * 7 % 5) * 0.06, 0.9 + (k * 3 % 4) * 0.05, 0.85 + (k * 5 % 6) * 0.05), z);
    inst(propShape('pine'), leafPaint, pines, grown, green);
    inst(propShape('oak'), propPaint, oaks, grown, green);
  } else {
    const leaves = { tex: 'leaves' };
    inst(new THREE.CylinderGeometry(0.22, 0.45, 2.4, 6), mat(0x6b4626, { tex: 'planks' }), trees, (d, x, z) => d.position.set(x, 1.2, z));
    inst(new THREE.ConeGeometry(1.6, 2.1, 7), mat(0x33602c, leaves), pines, sized(2.4));
    inst(new THREE.ConeGeometry(1.25, 1.9, 7), mat(0x42762f, leaves), pines, sized(3.4));
    inst(new THREE.ConeGeometry(0.85, 1.6, 7), mat(0x549038, leaves), pines, sized(4.4));
    inst(new THREE.IcosahedronGeometry(1.5, 0), mat(0x4a7c30, leaves), oaks, sized(3.0));
    inst(new THREE.IcosahedronGeometry(0.95, 0), mat(0x63963a, leaves), oaks, sized(4.1));
  }

  // landmarks and props; block() marks their cells as obstacles
  const block = (x, z, w = 2, d = 2) => set(x - w / 2, x + w / 2, z - d / 2, z + d / 2, PROP);
  const g = new THREE.Group(), square = new THREE.Group();   // square: walls, fountain and houses in the middle
  scene.add(g, square);
  const box = (color, sx, sy, sz, x, y, z, extra) => part(g, 'box', color, sx, sy, sz, x, y, z, extra);
  // sculpted pieces that stand in one spot, turned and leaning together
  const pieces = (names, x, z, turn = 0, color = undefined, lean = 0) => { for (const n of names) prop(g, n, x, 0, z, color).rotation.set(0, turn, lean); };
  if (hasProps('wall_top')) for (const [i, j] of walls) wallCell(Math.max(Math.abs(cellMid(i)), Math.abs(cellMid(j))) < 20 ? square : g, cellMid(i), cellMid(j), (di, dj) => grid[(j + dj) * N + i + di] !== WALL);
  fountain(square, 0, 0, 0);
  block(0, 0, 4, 4);
  for (const [x, z, roof] of [[-11, -11, 0xb04a32], [11, -11, 0x3f7090], [-11, 11, 0x74508f], [11, 11, 0xb04a32]]) {
    house(square, x, z, roof);
    block(x, z, 6, 6);
  }
  // mill
  if (hasProps('mill')) for (const piece of ['mill', 'mill_trim']) prop(g, piece, -11, 0, -41);
  else {
    part(g, 'cyl', 0xbfae8a, 6, 7, 6, -11, 3.5, -41, { tex: 'stone' });
    part(g, 'cone', 0x8a3a28, 7, 3, 7, -11, 8.5, -41, { tex: 'shingle' });
  }
  const blades = tagBlock(new THREE.Group(), blockOf(-11, -37.6));   // a group: the game stops moving lone tagged meshes
  blades.position.set(-11, 6, -37.6);
  if (hasProps('blades')) prop(blades, 'blades', 0, 0, 0);
  else for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group();
    arm.rotation.z = k * Math.PI / 2;
    part(arm, 'box', 0xe8dcc0, 1, 4.2, 0.12, 0.4, 2.4, 0);
    part(arm, 'box', 0x5a3a22, 0.18, 4.8, 0.18, 0, 2.4, 0);
    blades.add(arm);
  }
  g.add(blades);
  block(-11, -41, 6, 6);
  const hay = (x, z, turn, wide, high) => {   // turn: 1.57 shows a wound end to the road, 0 the side
    if (hasProps('hay')) for (const piece of ['hay', 'hay_trim']) { const m = prop(g, piece, x, 0, z); m.scale.set(wide / 1.7, high / 1.4, wide / 1.7); m.rotation.y = turn; }
    else part(g, 'cyl', 0xd8b848, wide, high, wide, x, high / 2, z);
    block(x, z);
  };
  for (const [x, z, turn] of [[9, -31, 1.4], [11, -31, 0.15], [9, -33, 0.25], [13, -47, 1.2], [-9, -27, 1.9], [13, -39, 0.3]]) hay(x, z, turn, 1.7, 1.4);
  // graveyard: three kinds of headstone, facing the road, each leaning its own way
  const headstone = (x, z) => {
    if (!hasProps('grave0')) {
      box(0x9a9a94, 1.1, 1.3, 0.35, x, 0.65, z);
      part(g, 'cyl', 0x9a9a94, 1.1, 0.35, 1.1, x, 1.3, z).rotation.x = Math.PI / 2;
      return;
    }
    const n = Math.abs(x * 3 + z * 5);
    pieces(['', '_trim'].map(t => `grave${(x + Math.abs(z)) % 3}${t}`), x, z, (z < 0 ? 0 : Math.PI) + (n % 5 - 2) * 0.09, undefined, (n % 7 - 3) * 0.025);
  };
  for (let x = 27; x <= 47; x += 5) for (const z of [-11, -7, 9, 13]) headstone(x, z);
  for (const [x, z] of [[25, -15], [51, -15], [25, 15], [51, 15]]) {
    if (hasProps('lantern')) pieces(['lantern', 'lantern_trim'], x, z, x * z * 0.01);
    else {
      box(0x3c3428, 0.3, 3, 0.3, x, 1.5, z);
      box(0xffc850, 0.7, 0.8, 0.7, x, 3.2, z, { emissive: 0xaa7700 });
    }
    block(x, z);
  }
  // crystal mine
  const crystals = (x, z, c2, rock) => {
    if (hasProps('crystals')) { pieces(['crystals'], x, z, (x * z % 7) * 0.1, c2); return; }
    part(g, rock, 0x5e564e, 2.4, 1.4, 2.4, x, 0.4, z);
    for (let k = 0; k < 3; k++) part(g, 'cone', c2, 0.6, 2.4 - k * 0.5, 0.6, x + (k - 1) * 0.6, 1.4 - k * 0.2, z, { emissive: 0x223344 }).rotation.z = (1 - k) * 0.35;
  };
  for (const [x, z, c2] of [[-31, -11, 0x70e0f0], [-45, -9, 0xc080f0], [-37, 11, 0x70e0f0], [-51, 7, 0xc080f0], [-25, 13, 0x80f0a0], [-49, -15, 0x80f0a0]]) {
    crystals(x, z, c2, 'ball');
    block(x, z);
  }
  // giant grove mushrooms
  for (const [x, z, h, c2] of [[-11, 29, 4, 0xc0503c], [11, 41, 6, 0x8a5ac0], [-9, 49, 3, 0xe09030], [13, 25, 3, 0x3a90a8]]) {
    if (hasProps('cap')) { mushroom(g, x, z, h, c2); block(x, z); continue; }
    part(g, 'cyl', 0xf0e4c8, 1.5, h, 1.5, x, h / 2, z);
    part(g, 'dome', c2, 6, 4, 6, x, h, z);
    block(x, z);
  }

  // pumpkin patch
  for (let x = 26; x <= 58; x += 8) for (let z = -58; z <= -26; z += 8) {
    const big = (x + z) % 3 === 0, px = big ? blockMid(x) : x, pz = big ? blockMid(z) : z;   // the big ones block a cell
    if (hasProps('pumpkin')) {
      const kind = big ? 'pumpkin' : 'pumpkin_small', asleep = big && x % 16 === 10;   // some of the big ones have a face, turned to the gates
      pieces([kind, `${kind}_trim`, ...asleep ? ['pumpkin_face_trim'] : []], px, pz, asleep ? -0.8 + (z % 3) * 0.2 : x * 2 + z);
    } else {
      part(g, 'round', 0xe8802a, big ? 2 : 1.2, big ? 1.5 : 0.9, big ? 2 : 1.2, px, big ? 0.7 : 0.42, pz);
      part(g, 'cyl', 0x5a8a30, 0.2, 0.5, 0.2, px, big ? 1.55 : 0.95, pz);
    }
    if (big) block(x, z);
  }
  for (const [x, z] of [[33, -37], [51, -53]]) {
    if (hasProps('scarecrow')) pieces(['scarecrow', 'scarecrow_trim'], x, z, -0.7);
    else {
      box(0x6a4a2a, 0.25, 2.6, 0.25, x, 1.3, z);
      box(0x6a4a2a, 2, 0.2, 0.2, x, 1.9, z);
      box(0xa83830, 0.9, 1, 0.5, x, 1.7, z);
      part(g, 'round', 0xe8c070, 0.8, 0.8, 0.8, x, 2.6, z);
      part(g, 'cone', 0x8a6a30, 1.4, 0.6, 1.4, x, 3.1, z);
    }
    block(x, z);
  }
  // frosty pond with snow friends
  if (hasProps('pond_water')) {
    pieces(['pond_trim'], -42, 42);
    runWater(prop(g, 'pond_water', -42, 0, 42), 0.1);
  } else part(g, 'cyl', 0x9ad4f0, 20, 0.06, 20, -42, 0.04, 42, { tex: 'water' });
  for (const [x, z] of [[-27, 25], [-59, 29], [-31, 57], [-57, 55]]) {
    if (hasProps('snowman')) pieces(['snowman', 'snowman_trim'], x, z, Math.atan2(-42 - x, 42 - z), x === -59 || x === -31 ? 0x4f9fd8 : 0xe0504a);   // watching the pond
    else {
      part(g, 'round', 0xf4f8ff, 2, 1.8, 2, x, 0.8, z);
      part(g, 'round', 0xf4f8ff, 1.3, 1.3, 1.3, x, 2.1, z);
      part(g, 'cone', 0xf08830, 0.25, 0.7, 0.25, x, 2.1, z + 0.85).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) part(g, 'round', 0x201820, 0.18, 0.2, 0.12, x + s * 0.24, 2.35, z + 0.6);
      part(g, 'cyl', 0x3a3a48, 0.8, 0.6, 0.8, x, 2.95, z);
    }
    block(x, z);
  }
  // extra scenery for the longer arms of the map
  for (const [x, z, turn] of [[-13, -67, 1.1], [11, -63, 0.35]]) hay(x, z, turn, 2.4, 2);
  for (const [x, z, h, c2] of [[-13, 65, 5, 0x3a90a8], [11, 59, 4, 0xc0503c]]) {
    if (hasProps('cap')) { mushroom(g, x, z, h, c2); block(x, z); continue; }
    part(g, 'cyl', 0xf0e4c8, 1.5, h, 1.5, x, h / 2, z);
    part(g, 'dome', c2, 6, 4, 6, x, h, z);
    block(x, z);
  }
  for (let x = 57; x <= 67; x += 5) for (const z of [-11, 11]) headstone(x, z);
  for (const [x, z, c2] of [[-63, -11, 0xc080f0], [-69, 11, 0x70e0f0]]) {
    crystals(x, z, c2, 'round');
    block(x, z);
  }

  buildHollow(scene, house, block);
  const creekAnimate = buildCreek(scene, g, block);
  const wheatAnimate = buildWheatfield(scene, g, block);

  // round spots where nothing small may grow: [x, z, radius]
  const bare = [[0, 0, 3.2], [-42, 42, 10.8], [0, -106, 3.2], [146, -118, 1], ...SPAWNS.map(s => [...s, 1.7]), ...[...STATIONS, ...HOLLOW_STATIONS, ...CHEST_SPOTS].map(s => [s.x, s.z, 1])];
  for (let x = 44; x <= 88; x += 14) for (const z of [-124, -94]) bare.push([blockMid(x), blockMid(z), 3.4]);   // orchard pools
  const townAnimate = decorate(scene, g, { grid, colors, blades, bare });
  const animate = (t, dt, focus) => { townAnimate(t, dt, focus); creekAnimate(t, dt, focus); wheatAnimate(t, dt, focus); };
  g.remove(blades);
  scene.add(blades);
  const blocks = [];

  gates[0].mesh.visible = false;
  const cover = makeCover(scene);

  const inGrid = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
  const map = {
    grid, gates, animate, cull: (focus, range) => cullBlocks(blocks, focus, range),
    blocked(i, j) { if (!inGrid(i, j)) return true; const t = grid[j * N + i]; return t !== FLOOR; },
    solidAt(x, z) { return this.blocked(toCell(x), toCell(z)); },
    heightAt: () => 0,   // the town is flat
    ceilingAt: () => Infinity,   // and open to the sky
    // blocks bullets: everything except floor, but low props only below 1.6
    stopsShot(x, y, z) {
      const i = toCell(x), j = toCell(z);
      if (y < 0) return true;
      if (!inGrid(i, j)) return true;
      const t = grid[j * N + i];
      return t === FLOOR ? false : y < (t === PROP ? 1.6 : 2.8);
    },
    // the trees part once the first ten waves are done
    reveal() {
      const g = gates[0];
      if (!g.sealed) return false;
      g.sealed = false;
      g.mesh.visible = true;
      cover.visible = false;
      return true;
    },
    openGate(gate) {
      gate.open = true;
      set(gate.x0, gate.x1, gate.z0, gate.z1, FLOOR);
      scene.remove(gate.mesh);
    },
    // push a circle out of blocked cells
    collide(p, r) {
      for (let pass = 0; pass < 2; pass++) {
        const ci = toCell(p.x), cj = toCell(p.z);
        for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
          if (!this.blocked(i, j)) continue;
          const x0 = -HALF + i * CELL, z0 = -HALF + j * CELL;
          const nx = Math.max(x0, Math.min(p.x, x0 + CELL)), nz = Math.max(z0, Math.min(p.z, z0 + CELL));
          const dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
          if (d >= r) continue;
          if (d > 1e-6) { p.x += dx / d * (r - d); p.z += dz / d * (r - d); }
          else {
            const ox = p.x - (x0 + CELL / 2), oz = p.z - (z0 + CELL / 2);
            if (Math.abs(ox) > Math.abs(oz)) p.x = x0 + CELL / 2 + Math.sign(ox || 1) * (CELL / 2 + r);
            else p.z = z0 + CELL / 2 + Math.sign(oz || 1) * (CELL / 2 + r);
          }
        }
      }
    },
    // breadth-first distances from the player's cell, used by all monsters
    flow: new Int16Array(N * N),
    updateFlow(x, z) {
      const f = this.flow.fill(-1);
      const start = toCell(z) * N + toCell(x);
      if (start < 0 || start >= N * N) return;
      const q = [start];
      f[start] = 0;
      for (let h = 0; h < q.length; h++) {
        const k = q[h], i = k % N, j = (k / N) | 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = i + di, b = j + dj, n = b * N + a;
          if (this.blocked(a, b) || f[n] >= 0) continue;
          f[n] = f[k] + 1;
          q.push(n);
        }
      }
    },
  };

  // monster entrances: a burrow or broken fence with 4 repairable boards
  map.spawns = SPAWNS.map(([x, z]) => {
    const s = { x, z, boards: 4, timer: 0, meshes: [] };
    const hole = new THREE.Group();
    hole.position.set(x, 0, z);
    if (hasProps('burrow_trim')) prop(hole, 'burrow_trim', 0, 0, 0).rotation.y = x + z;
    else {
      part(hole, 'cyl', 0x2a1c10, 2.2, 0.06, 2.2, 0, 0.04, 0);
      for (let k = 0; k < 6; k++) part(hole, 'ball', 0x6a4a2a, 0.7, 0.4, 0.7, Math.cos(k) * 1.15, 0.1, Math.sin(k) * 1.15);
    }
    for (let k = 0; k < 4; k++) {
      const at = [0, 0.3 + k * 0.05, -0.65 + k * 0.43];
      const b = hasProps('board') ? prop(hole, 'board', ...at) : part(hole, 'box', 0xb08048, 2.2, 0.12, 0.34, ...at);
      b.rotation.y = (k % 2 ? 1 : -1) * 0.12;
      s.meshes.push(b);
    }
    scene.add(hole);
    return s;
  });
  // the square's trim is joined on its own, so a view past the square need not draw it
  for (const o of [...square.children]) if (o.castShadow) g.add(o);
  bake(square);
  map.setBoards = batchEntrances(scene, map.spawns, g);   // bakes the scenery in g as well
  scene.traverse(o => { if (o.userData.block) blocks.push(o); });

  // shops: wall guns, mystery chest, perk shrines
  map.stations = [...STATIONS, ...HOLLOW_STATIONS].map(s => ({ ...s }));
  for (const s of map.stations) {
    s.mesh = new THREE.Group();
    s.mesh.position.set(s.x, 0, s.z);
    scene.add(s.mesh);
  }
  return map;
}
