import * as THREE from '../vendor/three.module.js';

// Soft hand-painted patterns, painted in code. They hold light and dark only; the material colour tints them.
// Every brush wraps round the edges, so the patterns tile without a seam. Tones run from 0 (dark) to 1 (light).
const cache = {};
let seed = 11;
const rnd = (lo = 0, hi = 1) => lo + (seed = (seed * 16807) % 2147483647) / 2147483647 * (hi - lo);
const clamp = v => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// A square sheet. Positions and sizes are shares of its width, with y upwards.
function sheet(size, tone) {
  const px = new Float32Array(size * size).fill(tone);
  // paint(dx, dy) -> [tone, strength] for every pixel within reach of (x, y)
  const brush = (x, y, reach, paint) => {
    const r = Math.ceil(reach * size), cx = Math.floor(x * size), cy = Math.floor(y * size);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const [to, k] = paint((cx + i + 0.5) / size - x, (cy + j + 0.5) / size - y);
      if (k <= 0) continue;
      const at = ((cy + j) % size + size) % size * size + ((cx + i) % size + size) % size;
      px[at] += (to - px[at]) * Math.min(1, k);
    }
  };
  return {
    size, px,
    // set every pixel: fn(x, y, tone so far)
    all(fn) { for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) px[j * size + i] = fn((i + 0.5) / size, (j + 0.5) / size, px[j * size + i]); },
    // a soft round smudge
    dab(x, y, r, to, strength, flat = 1) {
      brush(x, y, r, (dx, dy) => [to, strength * smooth(1, 0, Math.hypot(dx, dy / flat) / r)]);
    },
    // a brush stroke, wide at its foot and pointed at its tip, curved by `bend`
    stroke(x, y, turn, length, wide, bend, to, strength) {
      const c = Math.cos(turn), s = Math.sin(turn), edge = 1.2 / size;
      brush(x, y, length + wide, (dx, dy) => {
        const u = (dx * c + dy * s) / length, v = -dx * s + dy * c - bend * u * u;
        return [to, u < 0 || u > 1 ? 0 : strength * smooth(-edge, edge, wide * (1 - u * u) * smooth(-0.1, 0.25, u) - Math.abs(v))];
      });
    },
    // an arched line, pointed at both ends
    ripple(x, y, length, wide, arch, to, strength) {
      brush(x, y, length / 2 + arch, (dx, dy) => {
        const u = 1 - (dx / length * 2) ** 2, edge = 1.2 / size;
        return [to, u < 0 ? 0 : strength * smooth(-edge, edge, wide * u - Math.abs(dy - arch * (u - 0.5)))];
      });
    },
    // a little stone: a soft shadow all round and light on top, since the ground is seen from every side
    pebble(x, y, r, flat, to) {
      brush(x, y, r * 2, (dx, dy) => [to - 0.24, 0.42 * smooth(1.45, 0.9, Math.hypot(dx, dy / flat) / r)]);
      brush(x, y, r * 1.2, (dx, dy) => { const d = Math.hypot(dx, dy / flat) / r; return [to + 0.04 - 0.1 * d ** 4, smooth(1.05, 0.88, d)]; });
    },
    blotches(n, r, amount, flat = 1) {
      for (let i = 0; i < n; i++) this.dab(rnd(), rnd(), rnd(r * 0.6, r * 1.4), tone + (i % 2 ? amount : -amount), 0.6, flat);
    },
  };
}

// Uneven round cells in offset rows. at(x, y) -> [distance to the edge, dx, dy from its middle, a number of its own]
function cells(cols, rows, wobble) {
  const spots = Array.from({ length: cols * rows }, (_, n) => [(n % cols + (n / cols | 0) % 2 * 0.5 + 0.5 + rnd(-wobble, wobble)) / cols, ((n / cols | 0) + 0.5 + rnd(-wobble, wobble)) / rows, rnd()]);
  return (x, y) => {
    let near = 9, next = 9, best = null;
    const row = Math.floor(y * rows);
    for (let j = row - 1; j <= row + 1; j++) for (let k = -1, col = Math.floor(x * cols - (j & 1) * 0.5); k <= 1; k++) {
      const i = col + k, a = (i % cols + cols) % cols, b = (j % rows + rows) % rows, s = spots[b * cols + a];
      const dx = (x - s[0] - (i - a) / cols) * cols, dy = (y - s[1] - (j - b) / rows) * rows, d = Math.hypot(dx, dy);
      if (d < near) { next = near; near = d; best = [dx, dy, s[2]]; } else if (d < next) next = d;
    }
    return [next - near, ...best];
  };
}

const sheets = {};
const painted = kind => sheets[kind] ||= PAINT[kind]();   // grass and cobbles serve both maps
const PAINT = {
  // a few quiet brush marks: this one covers almost everything, large and small
  noise() {
    const s = sheet(256, 0.9);
    s.blotches(36, 0.17, 0.05, 0.7);
    for (let i = 0; i < 46; i++) s.stroke(rnd(), rnd(), rnd(-0.3, 0.3), rnd(0.12, 0.26), rnd(0.008, 0.018), rnd(-0.03, 0.03), i % 2 ? 0.95 : 0.85, 0.35);
    return s;
  },
  // eight rows of plump blocks, two to a row (walls stretch them to about square)
  stone() {
    const s = sheet(256, 0.5), tones = Array.from({ length: 16 }, () => rnd(0.8, 0.96));
    s.all((x, y) => {
      const row = Math.floor(y * 8), a = x * 2 + (row % 2) * 0.5, col = Math.floor(a);
      const u = (a - col - 0.5) * 2, v = (y * 8 - row - 0.5) * 2;   // -1 to 1 across one block
      const qx = Math.max(0, Math.abs(u) - 0.55) / 0.4, qy = Math.max(0, Math.abs(v) - 0.42) / 0.5, d = Math.hypot(qx, qy);
      const body = tones[row * 2 + (col % 2 + 2) % 2] + v * 0.07 + smooth(0.45, 0.9, d) * v * 0.14;
      return lerp(0.5, body, smooth(1.02, 0.86, d));
    });
    for (let i = 0; i < 40; i++) s.dab(rnd(), rnd(), rnd(0.03, 0.08), i % 2 ? 1 : 0.7, 0.16, 0.6);
    return s;
  },
  // four upright boards with a drawn-out grain
  planks() {
    const s = sheet(256, 0.9), tones = [0.86, 0.95, 0.82, 0.92];
    s.all((x, y) => {
      const k = Math.floor(x * 4), u = (x * 4 - k) * 2 - 1;
      const grain = Math.sin((u * 5 + Math.sin(y * 6.283 + k * 2) * 0.8 + k * 7) * 2.1) * 0.022;
      return lerp(0.5, tones[k] + grain - u * 0.035, smooth(1.0, 0.9, Math.abs(u)));
    });
    for (let i = 0; i < 26; i++) { const k = i % 4; s.stroke((k + rnd(0.2, 0.8)) / 4, rnd(), Math.PI / 2, rnd(0.2, 0.5), rnd(0.004, 0.008), rnd(-0.012, 0.012), i % 3 ? 0.72 : 1, 0.4); }
    for (const [x, y] of [[0.14, 0.3], [0.62, 0.72]]) { s.dab(x, y, 0.05, 0.6, 0.7, 1.7); s.dab(x, y, 0.025, 0.5, 0.7, 1.7); }
    return s;
  },
  // rounded paving stones, lit from the upper left
  cobble() {
    const s = sheet(512, 0.58), at = cells(12, 12, 0.2);
    s.all((x, y) => {
      const [gap, dx, dy, own] = at(x, y), edge = gap - 0.7 * Math.max(0, Math.hypot(dx, dy) - 0.4), up = dy * 0.8 - dx * 0.5;   // rounded corners
      const top = 0.84 + own * 0.12 + up * 0.07 - smooth(0.42, 0.1, edge) * 0.07 + smooth(0.42, 0.14, edge) * up * 0.12;
      const shine = smooth(0.26, 0.05, Math.hypot(dx + 0.12, (dy - 0.14) * 1.4)) * 0.06;
      return lerp(0.58, top + shine, smooth(0.05, 0.17, edge));
    });
    for (let i = 0; i < 60; i++) s.dab(rnd(), rnd(), rnd(0.03, 0.09), i % 2 ? 1 : 0.6, 0.12);
    return s;
  },
  // soft patches, and here and there a clump of painted blades
  grass() {
    const s = sheet(512, 0.84);
    s.blotches(70, 0.12, 0.09, 0.8);
    for (let i = 0; i < 220; i++) {
      const x = rnd(), y = rnd(), light = i % 3 !== 0, turn = rnd(0, 6.283);
      for (let k = -1; k <= 1; k++) s.stroke(x, y, turn - k * rnd(0.35, 0.6), rnd(0.02, 0.042), 0.0042, -k * 0.006, light ? 0.96 : 0.72, light ? 0.45 : 0.4);
    }
    return s;
  },
  // smooth trodden earth with a few pebbles pressed in
  dirt() {
    const s = sheet(512, 0.86);
    s.blotches(60, 0.13, 0.08, 0.6);
    for (let i = 0; i < 60; i++) s.stroke(rnd(), rnd(), rnd(-0.35, 0.35), rnd(0.05, 0.12), rnd(0.003, 0.007), rnd(-0.015, 0.015), i % 2 ? 0.93 : 0.77, 0.35);
    for (let i = 0; i < 34; i++) s.pebble(rnd(), rnd(), rnd(0.006, 0.014), rnd(0.65, 0.9), rnd(0.86, 0.94));
    return s;
  },
  // ploughed rows with crumbs of earth
  soil() {
    const s = sheet(512, 0.84);
    s.all((x, y) => {
      const k = y * 8 + Math.sin(x * 6.283) * 0.1 + Math.sin(x * 18.85) * 0.04, u = k - Math.floor(k);
      return 0.78 + 0.12 * smooth(0, 0.45, u) - 0.12 * smooth(0.55, 1, u);
    });
    for (let i = 0; i < 60; i++) s.dab(rnd(), rnd(), rnd(0.03, 0.1), i % 2 ? 0.94 : 0.72, 0.3, 0.6);
    for (let i = 0; i < 90; i++) s.pebble(rnd(), rnd(), rnd(0.004, 0.011), rnd(0.7, 0.95), rnd(0.78, 0.9));
    return s;
  },
  // rows of rounded roof tiles, each lapping over the row below
  shingle() {
    const s = sheet(256, 0.6), tones = Array.from({ length: 36 }, () => rnd(0.8, 0.98));
    s.all((x, y) => {
      let tone = 0.55;
      for (let r = Math.floor(y * 6) + 1; r >= Math.floor(y * 6); r--) {   // the row above hangs into this one
        const a = x * 6 + ((r % 2 + 2) % 2) * 0.5, col = Math.floor(a), u = (a - col - 0.5) * 2, v = y * 6 - r;
        const d = Math.hypot(u, Math.min(0, v - 0.45) * 1.25);   // a round lower edge
        if (d < 1 && v < 1.4) tone = lerp(tone, tones[(r % 6 + 6) % 6 * 6 + col % 6] - 0.16 * smooth(0.5, 1.1, v) + 0.07 * smooth(0.6, 0.9, d), smooth(1, 0.9, d));
      }
      return tone;
    });
    return s;
  },
  // plump overlapping leaves
  leaves() {
    const s = sheet(256, 0.7);
    for (let i = 0; i < 288; i++) {   // laid from the top down, so every leaf hangs over the one below
      const x = (i % 16 + rnd()) / 16, y = 1 - ((i / 16 | 0) + rnd()) / 18, turn = rnd(0.6, 2.5), l = rnd(0.07, 0.12), to = rnd(0.76, 0.95);
      s.stroke(x, y - 0.012, turn, l, l * 0.36, 0, 0.58, 0.5);
      s.stroke(x, y, turn, l, l * 0.34, 0, to, 1);
      s.stroke(x, y, turn, l * 0.7, l * 0.07, 0, 1, 0.45);
    }
    return s;
  },
  // cartoon water: calm patches and curved ripples
  water() {
    const s = sheet(256, 0.8);
    s.blotches(24, 0.2, 0.08, 0.6);
    for (let i = 0; i < 30; i++) {   // spread over a 5 x 6 grid, so none crowd together
      const x = (i % 5 + rnd(0, 0.8)) / 5, y = ((i / 5 | 0) + rnd(0.1, 0.9)) / 6, l = rnd(0.1, 0.26), light = i % 4 !== 3;
      s.ripple(x, y, l, rnd(0.006, 0.013), l * rnd(0.12, 0.24), light ? 1 : 0.66, light ? 0.85 : 0.4);
    }
    return s;
  },
};

function texture(data, size, space) {
  const t = new THREE.DataTexture(data, size, size);
  t.colorSpace = space;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export function tex(kind) {
  if (cache[kind]) return cache[kind];
  const { size, px } = painted(kind), data = new Uint8Array(size * size * 4);
  // light strokes lean warm and dark ones cool, like paint
  px.forEach((v, i) => data.set([v * (0.9 + v * 0.12), v, v * (1.14 - v * 0.17), 1].map(c => clamp(c) * 255), i * 4));
  return cache[kind] = texture(data, size, THREE.SRGBColorSpace);
}

// The town's ground in one picture: grass, dirt, cobbles and soil, one in each channel, all equally bright.
export const GROUND_TONE = 0.66;
export function groundTex() {
  if (cache.ground) return cache.ground;
  const data = new Uint8Array(512 * 512 * 4);
  ['grass', 'dirt', 'cobble', 'soil'].forEach((kind, k) => {
    const px = painted(kind).px.map(v => ((v + 0.055) / 1.055) ** 2.4), even = GROUND_TONE / (px.reduce((a, b) => a + b, 0) / px.length);
    for (let i = 0; i < px.length; i++) data[i * 4 + k] = clamp(px[i] * even) * 255;
  });
  return cache.ground = texture(data, 512, THREE.NoColorSpace);
}
