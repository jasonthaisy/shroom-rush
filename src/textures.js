import * as THREE from '../vendor/three.module.js';

// Tiny greyscale textures painted in code. The material colour tints them.
const cache = {};
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function tex(kind) {
  if (cache[kind]) return cache[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  const rect = (v, a, b, w, h) => { x.fillStyle = grey(v); x.fillRect(a, b, w, h); };
  const speckle = (n, lo, hi, w, h) => { for (let i = 0; i < n; i++) rect(lo + rnd() * (hi - lo), rnd() * 64 | 0, rnd() * 64 | 0, w, h); };
  rect(232, 0, 0, 64, 64);
  if (kind === 'noise') speckle(260, 200, 255, 4, 4);
  if (kind === 'stone') {
    for (let row = 0; row < 4; row++) for (let k = -1; k < 3; k++) {
      const a = k * 32 + (row % 2) * 16, b = row * 16;
      rect(195 + rnd() * 55, a, b, 32, 16);
      rect(255, a + 1, b + 1, 29, 2);
      rect(125, a, b + 14, 32, 2);
      rect(125, a + 30, b, 2, 16);
    }
    speckle(130, 150, 250, 2, 2);
  }
  if (kind === 'planks') {
    for (let k = 0; k < 4; k++) { rect(200 + rnd() * 50, k * 16, 0, 16, 64); rect(120, k * 16, 0, 2, 64); rect(255, k * 16 + 2, 0, 1, 64); }
    speckle(90, 160, 215, 1, 9);
  }
  if (kind === 'cobble') {
    rect(150, 0, 0, 64, 64);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const a = i * 16 + (j % 2) * 6, b = j * 16, v = 195 + rnd() * 60;
      for (const o of [0, -64]) { rect(v, a + o + 2, b + 1, 12, 14); rect(v, a + o + 1, b + 3, 14, 10); rect(255, a + o + 3, b + 2, 8, 2); }
    }
  }
  if (kind === 'grass') { speckle(240, 190, 225, 3, 3); speckle(200, 240, 255, 1, 4); speckle(150, 165, 200, 1, 3); }
  if (kind === 'dirt') { speckle(220, 200, 250, 4, 3); speckle(50, 150, 190, 3, 2); speckle(40, 250, 255, 2, 2); }
  if (kind === 'shingle') {
    for (let row = 0; row < 8; row++) for (let k = -1; k < 8; k++) {
      const a = k * 8 + (row % 2) * 4;
      rect(190 + rnd() * 65, a, row * 8, 8, 8);
      rect(115, a, row * 8 + 6, 8, 2);
      rect(140, a, row * 8, 1, 8);
    }
  }
  if (kind === 'leaves') { rect(195, 0, 0, 64, 64); for (let i = 0; i < 170; i++) { const a = rnd() * 64 | 0, b = rnd() * 64 | 0; rect(200 + rnd() * 55, a, b, 6, 3); rect(140, a + 1, b + 3, 4, 1); } }
  if (kind === 'water') { rect(215, 0, 0, 64, 64); speckle(60, 235, 255, 10, 2); speckle(40, 180, 205, 8, 2); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  return cache[kind] = t;
}
