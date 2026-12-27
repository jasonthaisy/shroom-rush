// Moonlit Hollow: the second half of the world, hidden until wave 10 is cleared.
import * as THREE from '../vendor/three.module.js';
import { part } from './models.js';
import { hasProps, prop, mushroom } from './props.js';

export const HOLLOW_AREAS = {
  hollow: [-30, 30, -132, -82, 0x55557a],
  caverns: [-96, -32, -136, -82, 0x453c5c],
  orchard: [32, 96, -136, -82, 0x3a5a4a],
  forge: [-42, 42, -158, -134, 0x60423a],
  mineshaft: [-152, -98, -152, -84, 0x4a3e34],
  market: [98, 152, -150, -86, 0x55557a],
};
// rock pillars that turn the mineshaft into a ring tunnel and a middle tunnel, each 10 wide
export const HOLLOW_ROCK = [[-142, -108, -142, -122], [-142, -108, -112, -94]];
// openings that join the four areas, and the passage up from the Old Mill
export const HOLLOW_PATHS = [[-4, 4, -82, -76], [-32, -30, -112, -100], [30, 32, -112, -100], [-6, 6, -134, -132]];
export const HOLLOW_NAMES = [['hollow', 'Moonlit Hollow'], ['caverns', 'Glow Caverns'], ['orchard', 'Sunken Orchard'], ['forge', 'Ember Forge'], ['mineshaft', 'Deep Mineshaft'], ['market', 'Mushroom Market']];
export const HOLLOW_GATE = { x0: -4, x1: 4, z0: -80, z1: -78, cost: 3000, name: 'Moonlit Hollow', sealed: true };
export const HOLLOW_SPAWNS = [[-26, -126], [26, -126], [-26, -88], [26, -88], [-90, -130], [-90, -88], [-50, -130], [90, -130], [90, -88], [50, -130],
  [-147, -147], [-147, -89], [-125, -147], [-140, -117],
  [148, -90], [148, -146], [104, -146], [125, -146]];
// appended after the older gates, since co-op syncs gates by index
export const HOLLOW_GATES = [
  { x0: -98, x1: -96, z0: -112, z1: -104, cost: 2500, name: 'Deep Mineshaft' },
  { x0: 96, x1: 98, z0: -112, z1: -104, cost: 2500, name: 'Mushroom Market' },
];
export const HOLLOW_STATIONS = [
  { type: 'gun', gun: 'honey', cost: 3000, x: -18, z: -144 },
  { type: 'gun', gun: 'spark', cost: 3500, x: -62, z: -108 },
  { type: 'gun', gun: 'drill', cost: 4000, x: 62, z: -108 },
  { type: 'gun', gun: 'comet', cost: 5000, x: 18, z: -144 },
  { type: 'chest', cost: 950, x: 0, z: -122 },
  { type: 'chest', cost: 950, x: -125, z: -117 },
  { type: 'gun', gun: 'ironbark', cost: 1500, x: -147, z: -105 },
  { type: 'perk', perk: 'quick', name: 'Nimble Tea (faster reload)', cost: 2000, x: -125, z: -89 },
  { type: 'chest', cost: 950, x: 124, z: -109 },
  { type: 'perk', perk: 'hearty', name: 'Hearty Stew (more health)', cost: 2500, x: 146, z: -118 },
  { type: 'perk', perk: 'swift', name: 'Breeze Berry (faster run)', cost: 2000, x: 110, z: -118 },
];

export function buildHollow(g, house, block) {
  const glow = (color) => ({ emissive: color });
  for (const [x, z] of [[-18, -96], [18, -96], [-18, -118], [18, -118]]) { house(g, x, z, 0x3a3a78); block(x, z, 6, 6); }
  // moon well
  part(g, 'cyl', 0x8888a8, 5, 0.9, 5, 0, 0.45, -106, { tex: 'stone' });
  part(g, 'ball', 0xdce8ff, 1.6, 1.6, 1.6, 0, 2.4, -106, glow(0x8899cc));
  block(0, -106, 4, 4);
  for (const x of [-8, 8]) for (let z = -88; z >= -128; z -= 10) {
    part(g, 'cyl', 0x3a3040, 0.2, 3, 0.2, x, 1.5, z);
    part(g, 'ball', 0xffd070, 0.7, 0.8, 0.7, x, 3.2, z, glow(0xcc8820));
  }
  // caverns: tall glowing crystals
  let k = 0;
  for (let x = -88; x <= -42; x += 15) for (const z of [-124, -94]) {
    const c = [0x70f0e0, 0xd080ff, 0x80ff90][k++ % 3];
    part(g, 'ball', 0x40384c, 3, 2, 3, x, 0.6, z);
    for (const s of [-1, 0, 1]) part(g, 'cone', c, 0.7, 4 - Math.abs(s), 0.7, x + s * 0.8, 2.4, z, glow(0x335566)).rotation.z = -s * 0.3;
    block(x, z, 2, 2);
  }
  // orchard: fruit trees standing in pools
  for (let x = 44; x <= 88; x += 14) for (const z of [-124, -94]) {
    part(g, 'cyl', 0x3a78a0, 6, 0.06, 6, x, 0.04, z, { tex: 'water' });
    part(g, 'cyl', 0x5a3a2a, 0.9, 3, 0.9, x, 1.5, z, { tex: 'planks' });
    part(g, 'round', 0x3f7058, 4.4, 3, 4.4, x, 4, z, { tex: 'leaves' });
    for (let f = 0; f < 5; f++) part(g, 'round', 0xff8a70, 0.5, 0.5, 0.5, x + Math.cos(f * 1.26) * 2, 3.4, z + Math.sin(f * 1.26) * 2, glow(0x883322));
    block(x, z, 2, 2);
  }
  // forge: furnaces and anvils
  for (const x of [-34, 34]) {
    part(g, 'box', 0x5a5058, 6, 4, 4, x, 2, -152, { tex: 'stone' });
    part(g, 'box', 0xff7a20, 2.4, 1.6, 0.3, x, 1.2, -149.9, glow(0xcc4400));
    part(g, 'box', 0x5a5058, 1.6, 4, 1.6, x, 6, -153, { tex: 'stone' });
    block(x, -152, 6, 4);
  }
  for (const x of [-8, 8]) {
    part(g, 'box', 0x2c2e33, 0.8, 0.8, 0.8, x, 0.4, -148);
    part(g, 'box', 0x4c5258, 2, 0.5, 1, x, 1.05, -148);
    block(x, -148);
  }
  buildMineshaft(g, block);
  buildMarket(g, block);
}

// a crystal cluster on a rock base
function crystals(g, x, z, c, glow) {
  part(g, 'ball', 0x40384c, 2.6, 1.6, 2.2, x, 0.5, z);
  for (const s of [-1, 0, 1]) part(g, 'cone', c, 0.6, 3 - Math.abs(s), 0.6, x + s * 0.7, 2, z, glow(0x335566)).rotation.z = -s * 0.3;
}

// deep mineshaft: timber frames, rails, crystal carts
function buildMineshaft(g, block) {
  const glow = (color) => ({ emissive: color });
  const wood = { tex: 'planks' };
  // timber frame across a tunnel: two posts by the walls and a crossbeam; lantern optional
  const frame = (x, z, alongZ, lamp) => {
    for (const s of [-4.75, 4.75]) part(g, 'box', 0x6a4a2a, 0.5, 4.4, 0.5, alongZ ? x : x + s, 2.2, alongZ ? z + s : z, wood);
    part(g, 'box', 0x6a4a2a, alongZ ? 0.45 : 10, 0.45, alongZ ? 10 : 0.45, x, 4.3, z, wood);
    if (!lamp) return;
    part(g, 'cyl', 0x3a3040, 0.06, 0.6, 0.06, x, 3.8, z);
    part(g, 'box', 0xffc040, 0.4, 0.5, 0.4, x, 3.3, z, glow(0xcc8820));
  };
  let n = 0;
  for (const x of [-138, -130, -122, -114]) for (const z of [-117, -147, -89]) frame(x, z, true, n++ % 2);
  for (const z of [-140, -132, -124, -116, -108, -100, -92]) for (const x of [-147, -103]) frame(x, z, false, n++ % 2);
  // rails: down the middle tunnel and along the north tunnel
  const rails = (x0, x1, z) => {
    for (const d of [-0.5, 0.5]) part(g, 'box', 0x5a5a62, x1 - x0, 0.12, 0.12, (x0 + x1) / 2, 0.14, z + d);
    for (let x = x0 + 0.75; x < x1; x += 1.5) part(g, 'box', 0x6a4a2a, 0.3, 0.1, 1.4, x, 0.05, z, wood);
  };
  rails(-142, -108, -121);
  rails(-150, -108, -151);
  // minecarts full of crystals
  [[-133, -121, 0x70f0e0], [-117, -121, 0xd080ff], [-125, -151, 0x70f0e0]].forEach(([x, z, c]) => {
    part(g, 'box', 0x5a4a3a, 2, 1.2, 1.4, x, 0.95, z, wood);
    for (const sx of [-0.7, 0.7]) for (const sz of [-0.75, 0.75]) part(g, 'cyl', 0x2c2e33, 0.5, 0.12, 0.5, x + sx, 0.3, z + sz).rotation.x = Math.PI / 2;
    for (const s of [-1, 0, 1]) part(g, 'cone', s ? 0xd080ff : c, 0.5, 1.8 - Math.abs(s) * 0.4, 0.5, x + s * 0.5, 2, z, glow(0x335566)).rotation.z = -s * 0.25;
    block(x, z);
  });
  // crystal clusters and ore piles against the walls (all within 1.5 of a wall, so left open)
  [[-135, -143.2, 0x70f0e0], [-118, -143.2, 0xd080ff], [-138, -121, 0x80ff90], [-150.6, -128, 0x70f0e0], [-150.6, -97, 0xd080ff], [-99.5, -92.5, 0x80ff90], [-130, -95.2, 0x70f0e0]]
    .forEach(([x, z, c]) => crystals(g, x, z, c, glow));
  for (const [x, z] of [[-151, -116], [-99.2, -125], [-112, -93.2], [-134, -112.8], [-121, -142.8]]) {
    part(g, 'ball', 0x5e564e, 1.8, 1.1, 1.6, x, 0.4, z);
    part(g, 'ball', 0x8a7a6a, 1, 0.7, 1, x + 0.5, 0.9, z + 0.2);
  }
}

// mushroom market: a cobbled night market round a giant mushroom
function buildMarket(g, block) {
  const glow = (color) => ({ emissive: color });
  const wood = { tex: 'planks' };
  // pavilion
  if (hasProps('cap')) mushroom(g, 124, -118, 5, 0xb8344a, 1.55, false);
  else {
    part(g, 'cyl', 0xf0e4c8, 2.4, 5, 2.4, 124, 2.5, -118);
    part(g, 'dome', 0xb8344a, 9, 7, 9, 124, 4.8, -118);
  }
  for (let k = 0; k < 8; k++) {
    const a = k * 0.785, r = k % 2 ? 2.4 : 3.4;
    part(g, 'ball', 0xfff0c0, 0.7, 0.4, 0.7, 124 + Math.cos(a) * r, 4.8 + 3.5 * Math.sqrt(1 - (r / 4.5) ** 2) + 0.05, -118 + Math.sin(a) * r, glow(0xaa8830));
  }
  block(124, -118, 4, 4);
  // stalls
  const stripes = [[0xe86a80, 0xfff0d0], [0x50b0e0, 0xfff0d0]];
  let n = 0;
  for (const z of [-99, -137]) for (const x of [108, 118, 132, 142]) {
    const [a, b] = stripes[n++ % 2];
    part(g, 'box', 0x7a5028, 3.6, 1.1, 1.6, x, 0.55, z, wood);
    for (const sx of [-1.8, 1.8]) for (const sz of [-1.2, 1.2]) part(g, 'box', 0x6a4a2a, 0.15, 2.8, 0.15, x + sx, 1.4, z + sz, wood);
    for (let k = 0; k < 6; k++) part(g, 'box', k % 2 ? b : a, 0.62, 0.12, 2.8, x - 1.55 + k * 0.62, 2.85, z);
    for (let k = 0; k < 3; k++) {
      const gx = x - 1.2 + k * 1.2;
      if ((n + k) % 3 === 0) part(g, 'cyl', 0x9ad0ff, 0.4, 0.5, 0.4, gx, 1.35, z, glow(0x3a6aa0));
      else if ((n + k) % 3 === 1) part(g, 'round', 0xff8a70, 0.4, 0.4, 0.4, gx, 1.3, z);
      else { part(g, 'cyl', 0xf0e4c8, 0.12, 0.3, 0.12, gx, 1.25, z); part(g, 'dome', 0xd04a60, 0.5, 0.4, 0.5, gx, 1.4, z); }
    }
    block(x, z, 4, 2);
  }
  // lantern strings between posts along the north and south edges
  for (const z of [-149.2, -86.8]) {
    const xs = [102, 114, 126, 138, 150];
    for (const x of xs) part(g, 'box', 0x3a3040, 0.25, 3.5, 0.25, x, 1.75, z);
    for (let i = 0; i < xs.length - 1; i++) for (let k = 1; k < 6; k++) {
      const t = k / 6, sag = Math.sin(t * Math.PI) * 0.4;
      part(g, 'ball', [0xffc060, 0xff8a70, 0x90e0ff][(i + k) % 3], 0.4, 0.4, 0.4, xs[i] + 12 * t, 3.3 - sag, z, glow(0xaa7720));
    }
  }
  // standalone lantern posts
  for (const [x, z] of [[141, -107], [111, -131], [141, -129]]) {
    part(g, 'box', 0x3a3040, 0.25, 3.4, 0.25, x, 1.7, z);
    part(g, 'box', 0xffd070, 0.6, 0.7, 0.6, x, 3.5, z, glow(0xcc8820));
    block(x, z);
  }
  // crates and barrels
  for (const [x, z] of [[113, -95], [137, -103], [113, -141], [137, -133], [147, -95], [103, -95]]) {
    part(g, 'box', 0x8a6238, 1.4, 1.4, 1.4, x, 0.7, z, wood);
    part(g, 'box', 0x7a5530, 1, 0.9, 1, x + 0.1, 1.85, z - 0.1, wood);
    block(x, z);
  }
  for (const [x, z] of [[123, -95], [147, -141], [105, -141], [127, -103]]) {
    part(g, 'cyl', 0x7a5028, 1.2, 1.5, 1.2, x, 0.75, z, wood);
    part(g, 'cyl', 0x3c3c40, 1.25, 0.12, 1.25, x, 0.5, z);
    part(g, 'cyl', 0x3c3c40, 1.25, 0.12, 1.25, x, 1.1, z);
    block(x, z);
  }
}

// the wall of trees that hides the gate
export function makeCover(scene) {
  const cover = new THREE.Group();
  scene.add(cover);
  for (const x of [-3, -1, 1, 3]) {
    if (hasProps('pine')) {
      const tree = prop(cover, 'pine', x, 0, -77 - Math.abs(x % 2) * 0.4);
      tree.rotation.y = x;
      tree.scale.setScalar(1.12);
      prop(cover, 'bush', x, 0, -76.6).rotation.y = x * 0.4;
      continue;
    }
    part(cover, 'cyl', 0x6b4626, 0.7, 2.6, 0.7, x, 1.3, -77);
    part(cover, 'cone', 0x2f5a2a, 3, 4.5, 3, x, 4.4, -77 - Math.abs(x % 2) * 0.4, { tex: 'leaves' });
    part(cover, 'round', 0x3a6a30, 2.2, 1.8, 1.8, x, 0.9, -76.8, { tex: 'leaves' });
  }
  return cover;
}
