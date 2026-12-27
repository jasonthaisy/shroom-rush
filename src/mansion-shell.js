// The painted look of the Funhouse Mansion: floors, walls, ceilings, stairs, gates and the first three rooms.
// Walls and floors are a few large squares with a picture on them (mansion-paint.js); what stands out from them is sculpted
// (tools/blender/mansion_a.py). mansion.js decides where things are and what blocks, and draws a simpler version if the file is missing.
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { hasProps, prop, propPaint } from './props.js';
import { painted, ceilingPaint, gardenPaint, SIZE } from './mansion-paint.js';
import { BLOCK, blockOf, tagBlock } from './optimize.js';
import { CELL, N, HALF, SOLID, WALL, cellMid } from './map.js';

export const hasMansion = () => hasProps('candypillar');
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]];

// How each room's walls are painted: the picture (or a plain pattern and its colour), the height where it starts,
// how high it reaches (above that the wall's own room takes over), and the mouldings.
const WALLS = [
  { kind: 'foyerWall', from: 0, to: 12, top: 'icing_trim', rail: ['chair_trim', 2.5], foot: 'skirting_trim' },
  { kind: 'cellarWall', from: -4, to: 99 },
  { kind: 'courtWall', from: 5, to: 12, top: 'icing_trim' },
  { kind: 'libraryWall', from: 5, to: 12, top: 'cornice_trim' },
  { kind: 'shaftWall', from: -4, to: 99 },
  { kind: 'tentWall', from: -4, to: 99 },
  { kind: 'caveWall', from: -4, to: 99 },
];
const BOOKS = { kind: 'books', from: 5, to: 99 };
// how bright each side is painted, since only two of them ever see the sun
const LIGHT = [1.02, 1.0, 1.3, 1.34];
const TOPS = [0xfff2e4, 0x9a94c0, 0xfff2e4, 0x8a5636, 0xc89860, 0xffd98a, 0x7a5a3c];

// squares sorted by material, map block and room; each pile becomes one mesh
function piles() {
  const all = new Map();
  return {
    // corners as [x, y, z, u, v, light], counted against the clock
    square(material, block, room, normal, corners, tint) {
      const key = `${material.uuid}|${block}|${room}`;
      if (!all.has(key)) all.set(key, { material, block, room, position: [], normal: [], uv: [], color: [] });
      const p = all.get(key);
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [x, y, z, u, v, light] = corners[k];
        p.position.push(x, y, z); p.normal.push(...normal); p.uv.push(u, v);
        p.color.push(light * tint.r, light * tint.g, light * tint.b);
      }
    },
    // beside the room's props, which are still to be baked together
    build(groups, casts) {
      for (const p of all.values()) {
        const geo = new THREE.BufferGeometry();
        for (const k of ['position', 'normal', 'uv', 'color']) geo.setAttribute(k, new THREE.Float32BufferAttribute(p[k], k === 'uv' ? 2 : 3));
        const mesh = new THREE.Mesh(geo, p.material);
        mesh.castShadow = casts; mesh.receiveShadow = true;
        groups[p.room].userData.shell.add(p.block ? tagBlock(mesh, p.block) : mesh);   // the few faces on the outside are one mesh for the whole house
      }
    },
  };
}
const WHITE = new THREE.Color(1, 1, 1);
// the house reaches one cell into the blocks west of x = -80: not worth meshes of their own, so it joins the next ones (see mansion-sight.js)
const homeBlock = (x, z) => blockOf(Math.max(x, -80), z);
const grow = 0.01;   // floors and walls overlap by a hair, so no gap can shine through

// ---------- floors ----------
// kind(k) names the floor of a cell; equal cells are joined into large rectangles
const FLOORS = { cellar: ['cobble', 0x8a85b0], sand: ['dirt', 0xe8c088], cave: ['dirt', 0xa0724a], shaft: ['parquet', 0xffffff] };
export function paintFloors(groups, { zone, isFloor, kind, height, fountain }) {
  const out = piles(), done = new Uint8Array(N * N);
  const same = (k, n) => !done[n] && isFloor(n) && zone[n] === zone[k] && height(n) === height(k) && kind(n) === kind(k);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    if (done[k] || !isFloor(k)) continue;
    const per = BLOCK / CELL, iEnd = (Math.floor(i / per) + 1) * per, jEnd = (Math.floor(j / per) + 1) * per;
    let a = i + 1, b = j + 1;
    while (a < iEnd && same(k, j * N + a)) a++;
    const row = n => { for (let q = i; q < a; q++) if (!same(k, n * N + q)) return false; return true; };
    while (b < jEnd && row(b)) b++;
    for (let q = j; q < b; q++) done.fill(1, q * N + i, q * N + a);
    const [x0, x1, z0, z1] = [i, a, j, b].map((v, n) => -HALF + v * CELL + (n % 2 ? grow : -grow)), name = kind(k), y = height(k);
    const [pattern, color] = FLOORS[name] || [name], garden = name === 'garden';
    const material = garden ? gardenPaint(...fountain) : painted(pattern, color);
    const [w, h] = garden ? [8, 8] : SIZE[pattern] || [8, 8], [ox, oz] = { carpet: [-6, 0], rug: [20, -20] }[name] || [0, 0];
    // the rug reaches a little into the next block, but stays one mesh
    const at = (x, z) => [x, y, z, (x - ox) / w, (oz - z) / h, 1.05];
    out.square(material, name === 'rug' ? '0,-1' : homeBlock(-HALF + i * CELL, -HALF + j * CELL), zone[k], [0, 1, 0], [at(x0, z1), at(x1, z1), at(x1, z0), at(x0, z0)], WHITE);
  }
  out.build(groups, false);
}

// ---------- walls ----------
export function paintWalls(groups, { grid, zone, base, top, shelf, rail, low, isFloor, over }) {
  const out = piles(), inside = (i, j) => i >= 0 && j >= 0 && i < N && j < N, OUT = groups.length - 1;   // the last group is never hidden
  const wall = k => grid[k] === WALL;
  SIDES.forEach(([dx, dz], side) => {
    const along = dx ? [0, 1] : [1, 0], turn = side * Math.PI / 2;
    // the pieces of one cell's face on this side: [bottom, top, style, room]
    const spans = (i, j) => {
      const k = j * N + i, n = inside(i + dx, j + dz) ? (j + dz) * N + i + dx : -1, own = WALLS[zone[k]];
      if (!wall(k)) return [];
      if (n < 0 || grid[n] === SOLID) return [[base[k], top[k], own, OUT]];
      if (wall(n)) return top[k] > top[n] + 0.01 ? [[Math.max(base[k], top[n]), top[k], own, rail[n] && own === WALLS[zone[n]] ? zone[n] : OUT]] : [];   // above a stair rail one is still in the room
      const y0 = Math.max(base[k], low(n)), y1 = top[k], room = zone[n];
      if (shelf[k]) return [[y0, y1, BOOKS, room]];
      const list = [], style = WALLS[room], mid = Math.min(y1, style.to);
      if (y0 < style.from - 0.01) list.push([y0, Math.min(style.from, mid), WALLS[1], room]);   // beside the cellar stairs
      if (mid > style.from) list.push([Math.max(y0, style.from), mid, style, room]);
      if (y1 > mid + 0.01) list.push([mid, y1, own === style ? WALLS[4] : own, OUT]);
      return list;
    };
    const lay = (first, count, [y0, y1, style, room]) => {
      const [i, j] = first, l = count * CELL, block = room === OUT ? null : homeBlock(cellMid(i + dx), cellMid(j + dz)), group = groups[room];
      const x = cellMid(i) + dx * CELL / 2 - along[0] * CELL / 2, z = cellMid(j) + dz * CELL / 2 - along[1] * CELL / 2;
      const [w, h] = SIZE[style.kind], start = along[0] ? x : z, short = y1 - y0 < 1.5 && style.top;   // a low rail shows the panels only
      const isRail = rail[j * N + i];
      const v = y => short ? (y - y0) / (y1 - y0) * 2.5 / h : (y - style.from) / h;
      // darker where the wall meets another one
      const corner = (n) => { const a = i + along[0] * n + dx, b = j + along[1] * n + dz; return room !== OUT && inside(a, b) && !isFloor(b * N + a) ? 0.72 : 1; };
      const cuts = [[-grow, corner(-1)], ...(corner(-1) < 1 && l > 1 ? [[0.9, 1]] : []), ...(corner(count) < 1 && l > 1.9 ? [[l - 0.9, 1]] : []), [l + grow, corner(count)]];
      const material = painted(style.kind), flip = along[0] ? dz > 0 : dx < 0;   // which way round the corners run
      for (let n = 0; n + 1 < cuts.length; n++) {
        const [a, b] = flip ? [cuts[n], cuts[n + 1]] : [cuts[n + 1], cuts[n]];
        const at = ([s, light], y) => [x + along[0] * s, y, z + along[1] * s, (flip ? 1 : -1) * (start + s) / w, v(y), light * LIGHT[side]];
        const corners = [at(a, y0 - grow), at(b, y0 - grow), at(b, y1), at(a, y1)];
        out.square(material, block, room, [dx, 0, dz], corners, WHITE);
        // the sunny side of the tent gets a second skin inside the wall: behind a single one a line of light leaks in along the floor
        if (room === 5 && (dx < 0 || dz < 0)) out.square(material, block, room, [dx, 0, dz], corners.map(([x, y, z, ...rest]) => [x - dx * 0.2, y, z - dz * 0.2, ...rest]), WHITE);
      }
      // mouldings
      if (room === OUT) return;
      // at an outer corner a moulding runs on by its own depth, to meet the one round the corner
      const free = n => { const a = i + along[0] * n, b = j + along[1] * n; return inside(a, b) && !wall(b * N + a) ? 1 : 0; }, before = free(-1), after = free(count);
      const run = (piece, y, depth) => strip(piece, y, (l + (after - before) * depth) / 2, l + (after + before) * depth);
      const strip = (piece, y, s, long) => { const m = prop(group, piece, x + along[0] * s + dx * 0.004, y, z + along[1] * s + dz * 0.004);   // a hair into the room, so it counts as standing there
        m.rotation.y = turn; m.scale.x = long; };
      if (style === BOOKS) {
        run('shelves_trim', y0, 0.3);
        for (let s = 0; s <= l; s += CELL) strip('shelfpost_trim', y0, s === 0 ? -0.2 * before : s === l ? l + 0.2 * after : s, 1);
        for (let c = 0; c < count; c++) {
          const n = (i * 5 + j * 3 + c * 7 + side) % 9;
          if (n < 3) strip(n ? 'books0_trim' : 'books1_trim', y0 + [0.42, 1.98, 0.42][n], c * CELL + (n ? 1.05 : 0.95), 1);
        }
        return;
      }
      if (isRail) return;
      if (style.top && y1 > style.to - 0.01) { if (style.top === 'icing_trim') for (let s = CELL / 2; s < l; s += CELL) strip(style.top, y1, s, 1); else run(style.top, y1, 0.3); }
      if (style.rail && y1 > 4 && y0 < style.from + style.rail[1]) run(style.rail[0], style.from + style.rail[1], 0.15);
      if (style.foot && y0 < style.from + 0.01) run(style.foot, y0, 0.14);
    };
    // walk along every row of cells and join equal pieces
    for (let r = 0; r < N; r++) {
      let open = [];
      for (let c = 0; c <= N; c++) {
        const [i, j] = along[0] ? [c, r] : [r, c], now = c < N ? spans(i, j) : [];
        const kept = [];
        for (const run of open) {
          const m = now.findIndex(s => s.every((v, n) => v === run.span[n]));
          if (m >= 0 && c % (BLOCK / CELL)) { run.count++; kept.push(run); now.splice(m, 1); } else lay(run.first, run.count, run.span);
        }
        open = [...kept, ...now.map(span => ({ first: [i, j], count: 1, span }))];
      }
    }
  });
  // a wall over each way down into the basement, one cell thick like its neighbours: there was a hole above the low ceiling
  for (const [x0, x1, z, y0, y1] of over) {
    const { from, kind } = WALLS[0], [w, h] = SIZE[kind], at = (x, y) => [x, y, z, x / -w, (y - from) / h, LIGHT[2]];
    out.square(painted(kind), blockOf(x0, z), 0, [0, 0, -1], [at(x1, y0), at(x0, y0), at(x0, y1), at(x1, y1)], WHITE);
    // its back and top, for the menu's view from outside
    const back = (x, y) => [x, y, z + CELL, x / w, (y - from) / h, LIGHT[0]], above = (x, z) => [x, y1, z, x / 8, -z / 8, 1];
    out.square(painted(kind), null, OUT, [0, 0, 1], [back(x0, y0), back(x1, y0), back(x1, y1), back(x0, y1)], WHITE);
    out.square(painted('noise'), null, OUT, [0, 1, 0], [above(x0, z + CELL), above(x1, z + CELL), above(x1, z), above(x0, z)], new THREE.Color(TOPS[0]));
    for (let x = x0 + 1; x < x1; x += 2) for (const y of [y0 + 1.04, y1]) prop(groups[0], 'icing_trim', x, y, z).rotation.y = Math.PI;
  }
  // the tops, for the menu's view from above and wherever a wall is low
  const done = new Uint8Array(N * N), color = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    if (done[k] || !wall(k)) continue;
    let a = i + 1;
    while (a % (BLOCK / CELL) && wall(j * N + a) && !done[j * N + a] && top[j * N + a] === top[k] && zone[j * N + a] === zone[k]) a++;
    let b = j + 1;
    const row = n => { for (let q = i; q < a; q++) { const m = n * N + q; if (done[m] || !wall(m) || top[m] !== top[k] || zone[m] !== zone[k]) return false; } return true; };
    while (b % (BLOCK / CELL) && row(b)) b++;
    for (let q = j; q < b; q++) done.fill(1, q * N + i, q * N + a);
    const [x0, x1, z0, z1] = [i, a, j, b].map((v, n) => -HALF + v * CELL + (n % 2 ? grow : -grow)), at = (x, z) => [x, top[k], z, x / 8, -z / 8, 1];
    out.square(painted('noise'), null, OUT, [0, 1, 0], [at(x0, z1), at(x1, z1), at(x1, z0), at(x0, z0)], color.setHex(TOPS[zone[k]]));
  }
  out.build(groups, true);
}

// ---------- ceilings: squares that face down, so from above they vanish ----------
const CEILINGS = ['foyer', 'cellar', '', 'library', 'shaft', 'tent', 'cave'];   // by room number
export function paintCeilings(parent, list) {
  const kinds = { foyer: ['foyerCeiling', 0xf4f0f0], library: ['libraryCeiling', 0xb8a8a8], cellar: ['stone', 0x9690c0], shaft: ['parquet', 0x8a7466], tent: ['tentWall', 0xe0d8d0], cave: ['dirt', 0x7a5a40] };
  for (const [x0, x1, z0, z1, y, name] of list) {
    const [kind, color] = kinds[name], [w, h] = SIZE[kind] || [6, 6], geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = geo.attributes.uv;
    for (let n = 0; n < 4; n++) uv.setXY(n, (n % 2 ? x1 : x0) / w, (n < 2 ? z1 : z0) / h);
    const m = new THREE.Mesh(geo, ceilingPaint(kind, color));
    m.rotation.x = Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.userData.room = CEILINGS.indexOf(name);
    parent.add(m);
  }
}

// ---------- stairs ----------
export function paintStairs(groups, ramps, open) {
  const out = piles();
  for (const R of ramps) {
    const way = Math.sign(R.e - R.s), down = R.hB < R.hA ? way : -way, room = R.zone, mid = (R.x0 + R.x1) / 2, across = R.x1 - R.x0, len = Math.abs(R.e - R.s) / R.n;   // every stair runs along z
    const step = (h, z, depth, color) => {
      const pieces = [prop(groups[room], 'stair_trim', mid, h, z, color)];
      pieces[0].scale.set(across, 1, depth);
      if (R.carpet) { pieces.push(prop(groups[room], 'runner_trim', mid, h, z)); pieces[1].scale.set(across * 0.62, 1, depth); }
      for (const m of pieces) m.rotation.y = down > 0 ? 0 : Math.PI;
    };
    for (let s = 0; s < R.n; s++) step(R.hA + (R.hB - R.hA) * (s + 1) / R.n, R.s + way * len * (s + 0.5), len, R.colors[s % R.colors.length]);
    if (R.hA > R.hB) step(R.hA + 0.012, R.s - way * 0.15, 0.3, R.colors[0]);   // the edge of the floor it leaves
    // a side that is open to the room
    for (const x of open(R)) for (let s = 0; s < R.n; s++) {
      const h = R.hA + (R.hB - R.hA) * (s + 1) / R.n, a = R.s + way * len * s, z0 = Math.min(a, a + way * len), z1 = z0 + len, low = Math.min(R.hA, R.hB), out_ = x === R.x1 ? 1 : -1;
      const at = (z, y) => [x, y, z, z / 4, (y + 4) / 8, 1.1];
      out.square(painted('tentWall'), blockOf(mid, R.s + way), room, [out_, 0, 0], out_ > 0 ? [at(z1, low), at(z0, low), at(z0, h), at(z1, h)] : [at(z0, low), at(z1, low), at(z1, h), at(z0, h)], WHITE);
    }
  }
  out.build(groups, false);
}
// The upright faces under the edges of a landing, one per cell: [x, z, dx, dz, low, high], with (x, z) on the face and (dx, dz) looking away from it.
export function paintLedges(group, faces) {
  const out = piles();
  for (const [x, z, dx, dz, low, high] of faces) {
    const at = (s, y) => { const a = x + dz * s, b = z - dx * s; return [a, y, b, (dz * a - dx * b) / 4, (y + 4) / 8, LIGHT[SIDES.findIndex(d => d[0] === dx && d[1] === dz)] * (y < high ? 0.8 : 1)]; };
    out.square(painted('tentWall'), blockOf(x + dx, z + dz), 0, [dx, 0, dz], [at(-CELL / 2, low), at(CELL / 2, low), at(CELL / 2, high), at(-CELL / 2, high)], WHITE);
    if (high - low > 2) prop(group, 'fringe_trim', x + dx * 0.004, high, z + dz * 0.004).rotation.y = Math.atan2(dx, dz);
  }
  out.build([group], true);
}
// the icing on top of a stair rail: [x, z, length, height], along z
export function railTop(g, x, z, length, y) {
  const m = prop(g, 'coping_trim', x, y, z);
  m.rotation.y = Math.PI / 2;
  m.scale.x = length + 0.16;
}

// ---------- gates and clocks: one mesh each ----------
export function joined(parent, build) {
  const g = new THREE.Group();
  build(g);
  const mesh = new THREE.Mesh(mergeGeometries(g.children.map(m => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); })), propPaint);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
// a fence of candy canes on golden rails with a heart-shaped lock, along x
export function gateParts(g, length) {
  const n = Math.ceil(length / 0.8);
  for (let k = 0; k < n; k++) prop(g, k % (n - 1) ? 'gatecane' : 'gatepost', (k + 0.5) * 0.8 - length / 2, 0, 0).rotation.y = k % 2 * Math.PI / 3;
  for (const y of [0.6, 1.5, 2.45]) prop(g, 'gaterail', 0, y, 0).scale.x = length;
  prop(g, 'gatelock', 0, 1.52, 0);
}
export function clockParts(g, r, hands, x = 0, y = 0, z = 0) {
  prop(g, 'clock_trim', x, y, z).scale.setScalar(r);
  for (const [len, a] of [[r * 0.55, hands[0]], [r * 0.8, hands[1]]]) {
    const hand = prop(g, 'clock_hand_trim', x, y, z);
    hand.scale.set(r * 1.1, len, r);
    hand.rotation.z = -a;
  }
}

// ---------- the first three rooms ----------
export function furnish(groups, { CX, CZ, UPPER, flowers }) {
  const [foyer, , court, library] = groups;
  const both = (g, name, x, y, z, turn = 0) => { for (const piece of [name, name + '_trim']) prop(g, piece, x, y, z).rotation.y = turn; };
  for (const [x, z] of [[-10, 20], [10, 20], [-10, 32], [10, 32]]) prop(foyer, 'candypillar', x, 0, z).rotation.y = x + z;
  clockParts(foyer, 2.1, [Math.PI / 2, 0], 0, 6.5, 0);
  prop(foyer, 'clock_ghost_trim', 0, 6.5, 0);
  for (const [x, z] of [[-25, 47], [25, 47], [-12, 3], [12, 3]]) both(foyer, 'balloons', x, 0, z);
  for (const z of [10, 26, 42]) for (const s of [-1, 1]) prop(foyer, 'lollilamp', s * 7.5, 0, z, s > 0 ? 0xff7aa8 : 0x7ad0ff);
  for (const [n, [x, z]] of [[-45, -45], [-13, -45], [-45, -13], [-13, -13]].entries()) both(court, 'hedge', x, UPPER, z, n % 2 * Math.PI);
  for (const [n, [x, z]] of [[-37, -47], [-21, -47], [-37, -11], [-21, -11]].entries()) both(court, 'topiary', x, UPPER, z, n * 1.3);
  for (const [n, [x, z, color]] of flowers.entries()) { for (const piece of ['flower_trim', 'flower_back_trim']) { const m = prop(court, piece, x, UPPER, z, color); m.rotation.y = n * 2.4; m.scale.setScalar(1.7 + n % 3 * 0.25); } }
  for (const [x, z] of [[-53, -53], [-5, -53], [-53, -7], [-5, -7]]) prop(court, 'gardenlamp', x, UPPER, z);
  for (const [n, [x, z]] of [[8, -52], [50, -8]].entries()) prop(library, 'globe', x, UPPER, z).rotation.y = n * 2.5;
  for (const [x, z] of [[24, -44], [46, -44], [24, -24], [46, -24], [16, -8], [40, -8]]) prop(library, 'readinglamp', x, UPPER, z);
}
