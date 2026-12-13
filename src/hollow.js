// Moonlit Hollow: the second half of the world, hidden until wave 10 is cleared.
import * as THREE from '../vendor/three.module.js';
import { part } from './models.js';

export const HOLLOW_AREAS = {
  hollow: [-30, 30, -132, -82, 0x55557a],
  caverns: [-96, -32, -136, -82, 0x453c5c],
  orchard: [32, 96, -136, -82, 0x3a5a4a],
  forge: [-42, 42, -158, -134, 0x60423a],
};
// openings that join the four areas, and the passage up from the Old Mill
export const HOLLOW_PATHS = [[-4, 4, -82, -76], [-32, -30, -112, -100], [30, 32, -112, -100], [-6, 6, -134, -132]];
export const HOLLOW_NAMES = [['hollow', 'Moonlit Hollow'], ['caverns', 'Glow Caverns'], ['orchard', 'Sunken Orchard'], ['forge', 'Ember Forge']];
export const HOLLOW_GATE = { x0: -4, x1: 4, z0: -80, z1: -78, cost: 3000, name: 'Moonlit Hollow', sealed: true };
export const HOLLOW_SPAWNS = [[-26, -126], [26, -126], [-26, -88], [26, -88], [-90, -130], [-90, -88], [-50, -130], [90, -130], [90, -88], [50, -130]];
export const HOLLOW_STATIONS = [
  { type: 'gun', gun: 'honey', cost: 3000, x: -18, z: -144 },
  { type: 'gun', gun: 'spark', cost: 3500, x: -62, z: -108 },
  { type: 'gun', gun: 'drill', cost: 4000, x: 62, z: -108 },
  { type: 'gun', gun: 'comet', cost: 5000, x: 18, z: -144 },
  { type: 'chest', cost: 950, x: 0, z: -122 },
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
}

// the wall of trees that hides the gate
export function makeCover(scene) {
  const cover = new THREE.Group();
  scene.add(cover);
  for (const x of [-3, -1, 1, 3]) {
    part(cover, 'cyl', 0x6b4626, 0.7, 2.6, 0.7, x, 1.3, -77);
    part(cover, 'cone', 0x2f5a2a, 3, 4.5, 3, x, 4.4, -77 - Math.abs(x % 2) * 0.4, { tex: 'leaves' });
    part(cover, 'round', 0x3a6a30, 2.2, 1.8, 1.8, x, 0.9, -76.8, { tex: 'leaves' });
  }
  return cover;
}
