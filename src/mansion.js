// Funhouse Mansion: a chibi-style mansion with stairs, a basement and an upper floor.
// It shares the town's grid, so collision, paths and shooting work the same, but every
// cell also has a floor height. The rooms sit side by side (never on top of each other),
// so one flat grid still describes the whole building.
import * as THREE from '../vendor/three.module.js';
import { part, mat, label, freeLabels } from './models.js';
import { tex } from './textures.js';
import { tagBlock, blockOf, cullBlocks, groupByBlock } from './optimize.js';
import { bake, batchEntrances, fountain } from './scenery.js';
import { prop as piece, hasProps } from './props.js';
import { hasMansion, paintFloors, paintWalls, paintCeilings, paintStairs, paintLedges, railTop, joined, gateParts, clockParts, furnish } from './mansion-shell.js';
import * as made from './mansion-rooms.js';
import { roomSight, isPart } from './mansion-sight.js';
import { sfx } from './audio.js';
import { CELL, N, HALF, FLOOR, SOLID, WALL, GATE, PROP, toCell, cellMid } from './map.js';

// world rectangles [x0, x1, z0, z1]
export const MANSION_AREAS = {
  foyer: [-28, 28, 0, 50],
  courtyard: [-56, -2, -56, -4],
  library: [2, 56, -56, -4],
  shaft: [32, 54, -4, 104],
  basement: [-32, 38, 50, 122],
  bigtop: [-82, -30, -56, 104],   // the hallway and the bottom corridor (the courtyard and foyer are listed first, so they win where the boxes overlap)
  bunker: [-82, 54, 104, 154],    // the dirt cave and the three passages into it (the basement and shaft boxes are listed first, so they win above z 122 and 104)
};
export const MANSION_NAMES = [['foyer', 'Grand Foyer'], ['courtyard', 'Courtyard'], ['library', 'Library'], ['shaft', 'Pendulum Shaft'], ['bigtop', 'Big Top'], ['bunker', 'Bunker'], ['basement', 'Basement']];
// who turns up when (see TOWN_ROSTER in waves.js). Types that don't exist yet are skipped by the wave logic.
const MANSION_ROSTER = {
  pool: [
    [1, ['cottonsheep', 'cottonsheep', 'cottonsheep']],
    [2, ['clockmouse', 'clockmouse', 'clownsnuffle', 'clownsnuffle']],
    [3, ['matryoshka']],
    [4, ['tintock']],
    [7, ['flutterbook', 'flutterbook']],
    [8, ['piejester']],
    [9, ['jackbox', 'jackbox']],
  ],
  debut: { 7: 'flutterbook', 8: 'piejester', 9: 'jackbox' },
  big: 'gumball', bigFrom: 6, bigMax: 4,
  bosses: ['ticktock', 'mirage'],
  grumpDebut: { 'g-cottonsheep': 11, 'g-clockmouse': 12, 'g-clownsnuffle': 12, 'g-matryoshka': 13, 'g-tintock': 14, 'g-ticktock': 15, 'g-gumball': 16, 'g-flutterbook': 17, 'g-piejester': 18, 'g-jackbox': 19, 'g-mirage': 20 },
  names: { 'g-cottonsheep': 'Cotton Candy Sheep', 'g-clockmouse': 'Clockmice and Clown Snuffles', 'g-clownsnuffle': 'Clockmice and Clown Snuffles', 'g-matryoshka': 'Matryoshkas', 'g-tintock': 'Tin Tocks', 'g-ticktock': 'Grandpa Tick-Tock', 'g-gumball': 'Gumball Machines', 'g-flutterbook': 'Flutterbooks', 'g-piejester': 'Pie Jesters', 'g-jackbox': 'Jack-in-the-Boxes', 'g-mirage': 'Madame Mirage' },
  bossNames: { ticktock: 'Grandpa Tick-Tock', mirage: 'Madame Mirage' },
};

const UPPER = 5, CELLAR = -4;       // floor heights
const STEP = 0.5;                   // height of one stair step
const FOYER_CEIL = 12, LIBRARY_CEIL = UPPER + 7, CELLAR_CEIL = CELLAR + 6;   // ceiling heights; walls rise to meet them
const SHAFT_CEIL = 15;              // the Pendulum Shaft is a tall hall
const TUNNEL_COST = 4;              // Big Top tunnels: one step plus a little for the trip
const PAD_SHRINK = 0.85;            // Big Top: each row of spring pads, going in from either end of a pit, is this much of the size of the one before (end rows are 2 x 2)
const BIGTOP_CEIL = 20;             // the circus tent
const BUNKER_CEIL = CELLAR + 7;     // a low dug-out cave
const WALLH = 7;                    // walls rise this far above the highest floor beside them

// the basement is a small maze: 8 x 8 rooms, each 6 units wide (3 cells) with a 2 unit wall between
export const MAZE = { cols: 8, rows: 8, x: -30, z: 54, entrances: [1, 5] };
const CELLAR_STAIRS = [-20, 12];                // west edge x of each down-stair, in MAZE.entrances order
const CELLAR_STAIR_W = 6;                      // stair width: matches the 6 unit entrance rooms
const MAZE_PITCH = 4;                          // cells from one room to the next (3 room + 1 wall)
const MAZE_CELLS = MAZE.cols * MAZE_PITCH + 1; // cells per side, including the outer wall ring

// small seeded random numbers, so every game builds the same mansion
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const CLEAR = 0.36;   // how far the camera keeps off a painted wall: what its near edge cuts off

// A maze with loops and no dead ends: every room has at least two ways out.
export function makeMaze({ cols, rows, entrances }, seed = 31) {
  const rnd = seeded(seed);
  const right = Array.from({ length: cols }, () => Array(rows).fill(false));   // open to the east?
  const down = Array.from({ length: cols }, () => Array(rows).fill(false));    // open to the south?
  const seen = Array.from({ length: cols }, () => Array(rows).fill(false));
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const inside = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;
  const link = (c, r, dc, dr) => { if (dc === 1) right[c][r] = true; else if (dc === -1) right[c - 1][r] = true; else if (dr === 1) down[c][r] = true; else down[c][r - 1] = true; };
  const isOpen = (c, r, dc, dr) => dc === 1 ? right[c][r] : dc === -1 ? right[c - 1][r] : dr === 1 ? down[c][r] : down[c][r - 1];
  const degree = (c, r) => dirs.filter(([dc, dr]) => inside(c + dc, r + dr) && isOpen(c, r, dc, dr)).length + (r === 0 && entrances.includes(c) ? 1 : 0);
  const stack = [[0, 0]];
  seen[0][0] = true;
  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const next = dirs.filter(([dc, dr]) => inside(c + dc, r + dr) && !seen[c + dc][r + dr]);
    if (!next.length) { stack.pop(); continue; }
    const [dc, dr] = next[rnd() * next.length | 0];
    link(c, r, dc, dr);
    seen[c + dc][r + dr] = true;
    stack.push([c + dc, r + dr]);
  }
  // loops: knock out some walls
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    if (c + 1 < cols && !right[c][r] && rnd() < 0.2) right[c][r] = true;
    if (r + 1 < rows && !down[c][r] && rnd() < 0.2) down[c][r] = true;
  }
  // dead ends: open one more wall until there are none
  for (let again = true; again;) {
    again = false;
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      if (degree(c, r) > 1) continue;
      const shut = dirs.filter(([dc, dr]) => inside(c + dc, r + dr) && !isOpen(c, r, dc, dr));
      const [dc, dr] = shut[rnd() * shut.length | 0];
      link(c, r, dc, dr);
      again = true;
    }
  }
  return { right, down, degree };
}

// ceiling pictures, painted once and kept for the next time the mansion is built
let candy = null, tent = null;

export function buildMansion(scene) {
  const sculpted = hasMansion();                 // without the Blender file: the simple look
  const dressed = made.hasRooms();               // the same for the furniture of basement, shaft, Big Top and bunker
  const size = N * N;
  const grid = new Uint8Array(size).fill(SOLID);
  const H = new Float32Array(size);             // floor height
  const top = new Float32Array(size).fill(99);  // how high a wall, prop or gate reaches (bullets stop below it)
  const base = new Float32Array(size);          // where a wall starts
  const zone = new Int8Array(size).fill(-1);    // 0 foyer, 1 basement, 2 courtyard, 3 library, 4 shaft, 5 big top, 6 bunker
  const hasFloor = new Uint8Array(size);
  const rampId = new Uint8Array(size);
  const shelf = new Uint8Array(size);
  const springId = new Uint8Array(size);        // Big Top: 1 + index of the spring pad on this cell
  const noFlow = new Uint8Array(size);          // Big Top: pads, never part of the monsters' flow
  const rail = new Uint8Array(size);
  const tile = new Array(size).fill(0xffffff), tileKind = new Array(size).fill('noise');
  const ramps = [];
  const rnd = seeded(5);
  const K = (i, j) => j * N + i;
  const cells = (x0, x1, z0, z1, fn) => { for (let j = toCell(z0); j < toCell(z1); j++) for (let i = toCell(x0); i < toCell(x1); i++) fn(i, j, K(i, j)); };
  const lo = k => rampId[k] ? Math.min(ramps[rampId[k] - 1].hA, ramps[rampId[k] - 1].hB) : H[k];
  const hi = k => rampId[k] ? Math.max(ramps[rampId[k] - 1].hA, ramps[rampId[k] - 1].hB) : H[k];
  const isFloor = k => grid[k] === FLOOR || grid[k] === GATE;
  const heightAt = (x, z) => {
    const i = toCell(x), j = toCell(z);
    if (i < 0 || j < 0 || i >= N || j >= N) return 0;
    const k = K(i, j);
    if (springId[k]) { const pd = bigPads[springId[k] - 1]; return Math.abs(x - pd.x) <= pd.half && Math.abs(z - pd.z) <= pd.half ? pd.top : CELLAR; }   // the pit floor around a small pad
    return rampId[k] ? rampH(ramps[rampId[k] - 1], ramps[rampId[k] - 1].axis === 'z' ? z : x) : H[k];
  };

  // ---------- layout ----------
  const floor = (x0, x1, z0, z1, h, zn, pick) => cells(x0, x1, z0, z1, (i, j, k) => {
    grid[k] = FLOOR; H[k] = h; zone[k] = zn; hasFloor[k] = 1; rampId[k] = 0;
    [tile[k], tileKind[k]] = pick(i, j, cellMid(i), cellMid(j));
  });
  // stairs: stepped, so the player climbs them one step at a time
  const rampH = (R, c) => {
    const t = Math.min(0.9999, Math.max(0, (c - R.s) / (R.e - R.s)));
    return R.hA + (R.hB - R.hA) * (Math.floor(t * R.n) + 1) / R.n;
  };
  const ramp = (x0, x1, z0, z1, axis, s, e, hA, hB, zn, colors) => {
    const R = { x0, x1, z0, z1, axis, s, e, hA, hB, n: Math.round(Math.abs(hB - hA) / STEP), colors, zone: zn };
    ramps.push(R);
    cells(x0, x1, z0, z1, (i, j, k) => { grid[k] = FLOOR; zone[k] = zn; rampId[k] = ramps.length; hasFloor[k] = 0; });
    return R;
  };
  const CX = -29, CZ = -29;   // the courtyard fountain
  const pickFoyer = (i, j, x) => Math.abs(x) < 6 ? [0xd8607e, 'noise'] : [((i >> 1) + (j >> 1)) % 2 ? 0xfff0dc : 0xf6b8cf, 'noise'];
  const pickCellar = (i, j) => [(i + j) % 2 ? 0x77729a : 0x6a6590, 'cobble'];
  const pickCourt = (i, j, x, z) => {
    const dx = x - CX, dz = z - CZ, d = Math.hypot(dx, dz);
    return Math.abs(dx) < 2.5 || Math.abs(dz) < 2.5 || (d > 11 && d < 14) ? [0xd2c9b6, 'cobble'] : [(i + j) % 2 ? 0x7cc060 : 0x70b556, 'grass'];
  };
  const pickLibrary = (i, j, x, z) => x > 20 && x < 38 && z > -42 && z < -20 ? [0xb04a6a, 'noise'] : [j % 2 ? 0xb27a4c : 0xa86f42, 'planks'];

  floor(...MANSION_AREAS.foyer, 0, 0, pickFoyer);
  floor(...MANSION_AREAS.courtyard, UPPER, 2, pickCourt);
  floor(...MANSION_AREAS.library, UPPER, 3, pickLibrary);
  floor(-2, 2, -36, -30, UPPER, 3, pickLibrary);               // the doorway between courtyard and library
  floor(-28, -20, -4, 0, UPPER, 2, pickCourt);                 // top of the west stairs
  floor(20, 28, -4, 0, UPPER, 3, pickLibrary);                 // top of the east stairs
  // Pendulum Shaft: library doorway -> gallery -> two flights -> bottom hall -> side door into the maze
  const pickShaft = (i, j) => [(i + j) % 2 ? 0xb88a52 : 0xa87c46, 'planks'];
  const shaftStairs = [0xb8864c, 0xd8a868];
  floor(40, 48, -4, 0, UPPER, 4, pickShaft);
  floor(32, 54, 0, 40, UPPER, 4, pickShaft);
  ramp(38, 54, 40, 54, 'z', 40, 54, UPPER, 0, 4, shaftStairs);
  floor(38, 54, 54, 68, 0, 4, pickShaft);
  ramp(38, 54, 68, 80, 'z', 68, 80, 0, CELLAR, 4, shaftStairs);
  floor(38, 54, 80, 104, CELLAR, 4, pickShaft);
  floor(34, 38, 96, 102, CELLAR, 1, pickCellar);               // side door into maze room (7,5); sits under the maze ceiling
  // Big Top: a sealed circus hallway, the mirror of the Pendulum Shaft on the west side. Courtyard -> Landing A -> Pit 1 -> Landing B
  // -> Pit 2 -> Landing C -> stairs down -> bottom room -> corridor -> side door into the maze. The pits (CELLAR) are crossed on spring pads;
  // each pit has one stair back up to the landing before it.
  const pickBal = (i, j) => [((i >> 1) + (j >> 1)) % 2 ? 0xd8283c : 0xfff0d8, 'noise'];
  const pickPit = (i, j) => [(i + j) % 2 ? 0xd8b078 : 0xc9a066, 'noise'];
  const bigStairs = [0xd8283c, 0xfff0d8];
  floor(-58, -56, -52, -46, UPPER, 5, pickBal);                // the doorway through the courtyard's west wall
  floor(-82, -58, -56, -42, UPPER, 5, pickBal);                // Landing A
  floor(-82, -58, -42, 0, CELLAR, 5, pickPit);                 // Pit 1
  floor(-82, -58, 0, 14, UPPER, 5, pickBal);                   // Landing B (the Fizz shrine)
  floor(-82, -58, 14, 56, CELLAR, 5, pickPit);                 // Pit 2
  floor(-82, -58, 56, 70, UPPER, 5, pickBal);                  // Landing C
  ramp(-82, -58, 70, 88, 'z', 70, 88, UPPER, CELLAR, 5, bigStairs);   // the way on, down to the cellar
  floor(-82, -58, 88, 104, CELLAR, 5, pickPit);                // bottom room
  floor(-58, -28, 96, 102, CELLAR, 1, pickCellar);             // corridor east to maze room (0,5); sits under the maze ceiling
  ramp(-82, -76, -42, -24, 'z', -24, -42, CELLAR, UPPER, 5, bigStairs);   // Pit 1 -> Landing A, along the west wall
  ramp(-64, -58, 14, 32, 'z', 32, 14, CELLAR, UPPER, 5, bigStairs);       // Pit 2 -> Landing B, along the east wall
  // Bunker: a long dirt cave south of the basement. Passages (all flat, at CELLAR): the maze's south wall (room 3,7) -> a gate -> the cave;
  // the Big Top's bottom room -> the cave; the shaft's bottom hall -> the cave. The last two have their gate on the cave end.
  const pickDirt = (i, j) => [[0x8a6038, 0x7c5430, 0x9a7040, 0xa8803c, 0x6e4a2c][(i * 7 + j * 13 + (i >> 1) * 3) % 5], 'noise'];
  floor(-82, 54, 128, 152, CELLAR, 6, pickDirt);              // the cave
  floor(-4, 2, 118, 120, CELLAR, 1, pickCellar);               // door cut through the maze's south wall, into room (3,7)
  floor(-4, 2, 120, 128, CELLAR, 6, pickDirt);                 // maze -> cave
  floor(-76, -64, 104, 128, CELLAR, 6, pickDirt);              // Big Top bottom room -> cave
  floor(40, 52, 104, 128, CELLAR, 6, pickDirt);                // shaft bottom hall -> cave
  // spring pads, 2 x 2 on pillars: [x0, x1, z0, z1, top]. Every pad is 2+ units of pit from landings, stairs, walls and other pads.
  const bigPads = [
    // pit 1
    [-74, -72, -40, -38, 4],
    [-72, -70, -34, -32, 5],
    [-70, -68, -28, -26, 5.5],
    [-72, -70, -22, -20, 6],
    [-74, -72, -16, -14, 5],
    [-70, -68, -10, -8, 5.5],
    [-72, -70, -4, -2, 4],
    [-64, -62, -40, -38, 4],
    [-64, -62, -28, -26, 6],
    [-64, -62, -16, -14, 6.5],
    [-64, -62, -4, -2, 4],
    // pit 2
    [-72, -70, 16, 18, 4],
    [-70, -68, 22, 24, 5.5],
    [-68, -66, 28, 30, 5],
    [-70, -68, 34, 36, 6.5],
    [-72, -70, 40, 42, 5.5],
    [-70, -68, 46, 48, 5],
    [-68, -66, 52, 54, 4],
    [-78, -76, 16, 18, 4],
    [-78, -76, 28, 30, 6.5],
    [-78, -76, 40, 42, 5.5],
    [-78, -76, 52, 54, 4],
  ].map(([x0, x1, z0, z1, top], n) => {
    // the cell keeps the pad top as its height, but the pad itself only fills its footprint (see heightAt); the pit floor is drawn under it
    floor(x0, x1, z0, z1, top, 5, pickPit);
    cells(x0, x1, z0, z1, (i, j, k) => { springId[k] = n + 1; noFlow[k] = 1; });
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, top, squash: 0, x0, x1, z0, z1, size: 2, half: 1, scale: 1 };
  });
  // rows run from each pit's start landing (north, low z): pads sharing a z are one row, and each row is PAD_SHRINK times the one before it, counting in from whichever end of the pit is nearer (biggest at both ends)
  for (const pit of [bigPads.filter(pd => pd.z < 7), bigPads.filter(pd => pd.z > 7)]) {
    const zs = [...new Set(pit.map(pd => pd.z))].sort((a, b) => a - b);
    for (const pd of pit) { pd.row = zs.indexOf(pd.z); pd.scale = PAD_SHRINK ** Math.min(pd.row, zs.length - 1 - pd.row); pd.size = 2 * pd.scale; pd.half = pd.size / 2; }
  }
  // basement maze
  const maze = makeMaze(MAZE);
  const fx = fi => MAZE.x + 2 * fi, fz = fj => MAZE.z + 2 * fj;
  const carve = (i0, i1, j0, j1) => floor(fx(i0), fx(i1 + 1), fz(j0), fz(j1 + 1), CELLAR, 1, pickCellar);
  for (let c = 0; c < MAZE.cols; c++) for (let r = 0; r < MAZE.rows; r++) {
    carve(4 * c + 1, 4 * c + 3, 4 * r + 1, 4 * r + 3);
    if (maze.right[c][r]) carve(4 * c + 4, 4 * c + 4, 4 * r + 1, 4 * r + 3);
    if (maze.down[c][r]) carve(4 * c + 1, 4 * c + 3, 4 * r + 4, 4 * r + 4);
  }
  for (const [k, c] of MAZE.entrances.entries()) {
    const sx = CELLAR_STAIRS[k];                                  // the stair this entrance sits under
    carve(4 * c + 1, 4 * c + 3, 0, 0);
    floor(sx, sx + CELLAR_STAIR_W, 50, 54, CELLAR, 1, pickCellar);         // bottom landing
  }
  const cellar = [0x8a84b4, 0x767099];
  const upW = ramp(-28, -20, 0, 14, 'z', 14, 0, 0, UPPER, 0, [0xd0506a, 0xe87a98]);
  const upE = ramp(20, 28, 0, 14, 'z', 14, 0, 0, UPPER, 0, [0xd0506a, 0xe87a98]);
  for (const x of CELLAR_STAIRS) ramp(x, x + CELLAR_STAIR_W, 38, 50, 'z', 38, 50, 0, CELLAR, 0, cellar);
  // stair rails: low walls along the open side of each staircase
  const railCells = (x0, x1, z0, z1, topAt) => cells(x0, x1, z0, z1, (i, j, k) => { grid[k] = WALL; zone[k] = 0; hasFloor[k] = 0; rampId[k] = 0; rail[k] = 1; top[k] = topAt(cellMid(j)); });
  railCells(-20, -18, 0, 14, z => rampH(upW, z) + 1.4);
  railCells(18, 20, 0, 14, z => rampH(upE, z) + 1.4);
  for (const x of CELLAR_STAIRS) { railCells(x - 2, x, 36, 50, () => 1.4); railCells(x + CELLAR_STAIR_W, x + CELLAR_STAIR_W + 2, 36, 50, () => 1.4); }
  // maze outer ring and library shelves
  for (let fi = 0; fi < MAZE_CELLS; fi++) for (let fj = 0; fj < MAZE_CELLS; fj++) {
    const k = K(toCell(fx(fi)), toCell(fz(fj)));
    if (grid[k] === SOLID) { grid[k] = WALL; top[k] = CELLAR_CEIL; zone[k] = 1; }
  }
  const lx = toCell(2), lz = toCell(-56);
  for (const [fj, segs] of [[3, [[2, 7], [10, 16], [19, 24]]], [8, [[2, 4], [7, 13], [16, 22]]], [13, [[2, 8], [11, 17], [20, 24]]], [18, [[2, 3], [6, 12], [15, 20], [23, 24]]]]) {
    for (const [a, b] of segs) for (let di = a; di <= b; di++) for (let dj = 0; dj < 2; dj++) {
      const k = K(lx + di, lz + fj + dj);
      grid[k] = WALL; top[k] = UPPER + 5.2; zone[k] = 3; shelf[k] = 1; hasFloor[k] = 0;
    }
  }
  // every other cell touching a floor becomes a wall
  const around = (i, j, fn) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && i + a >= 0 && j + b >= 0 && i + a < N && j + b < N) fn(K(i + a, j + b)); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = K(i, j);
    if (grid[k] !== SOLID) continue;
    let ceil = -1e9, z = -1;
    around(i, j, n => { if (!isFloor(n)) return; ceil = Math.max(ceil, hi(n)); if (z < 0) z = zone[n]; });
    if (z < 0) continue;
    let shaft = false, tent = false;
    around(i, j, n => { if (isFloor(n) && zone[n] === 4) shaft = true; if (isFloor(n) && zone[n] === 5) tent = true; });
    grid[k] = WALL; zone[k] = tent ? 5 : shaft ? 4 : z; top[k] = tent ? BIGTOP_CEIL : shaft ? SHAFT_CEIL : z === 0 ? FOYER_CEIL : ceil + WALLH;   // foyer walls reach its tall ceiling; shaft walls reach the shaft's
  }
  // the window: from the gallery you look down over a rail into the foyer
  cells(28, 32, 8, 22, (i, j, k) => { grid[k] = WALL; zone[k] = 4; rail[k] = 1; top[k] = UPPER + 1.2; hasFloor[k] = 0; });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = K(i, j);
    if (grid[k] !== WALL) continue;
    let low = 1e9;
    around(i, j, n => { if (isFloor(n)) low = Math.min(low, lo(n)); });
    base[k] = low < 1e8 ? low : top[k] - 6;
  }

  // Everything still goes into the group of its room, so that rooms out of sight can be left out (see cull).
  // The last group is always drawn. The simple look keeps one group for all.
  const g = new THREE.Group(), rooms = Array.from({ length: 8 }, () => sculpted ? new THREE.Group() : g);
  scene.add(...new Set(rooms));
  if (sculpted) for (const room of rooms) scene.add(room.userData.shell = new THREE.Group());   // its floors and walls

  // gates: candy-striped barriers, bought with coins. Gates sharing a group open together.
  const gates = [
    { x0: -28, x1: -20, z0: 14, z1: 16, cost: 750, name: 'Courtyard', group: 'courtyard' },
    { x0: CELLAR_STAIRS[0], x1: CELLAR_STAIRS[0] + CELLAR_STAIR_W, z0: 36, z1: 38, cost: 1000, name: 'Basement', group: 'basement' },
    { x0: CELLAR_STAIRS[1], x1: CELLAR_STAIRS[1] + CELLAR_STAIR_W, z0: 36, z1: 38, cost: 1000, name: 'Basement', group: 'basement' },
    { x0: 20, x1: 28, z0: 14, z1: 16, cost: 1000, name: 'Library', group: 'library' },
    { x0: -2, x1: 0, z0: -36, z1: -30, cost: 1000, name: 'Library', group: 'library' },     // courtyard side of the doorway
    { x0: 0, x1: 2, z0: -36, z1: -30, cost: 750, name: 'Courtyard', group: 'courtyard' },   // library side of the doorway
    // sealed until wave 10 is done (map.reveal); co-op syncs gates by index, so these stay last
    { x0: 40, x1: 48, z0: -4, z1: -2, cost: 2500, name: 'Pendulum Shaft', group: 'shaft', sealed: true },   // library side
    { x0: 36, x1: 38, z0: 96, z1: 102, cost: 2500, name: 'Pendulum Shaft', group: 'shaft', sealed: true },  // basement side
    { x0: -58, x1: -56, z0: -52, z1: -46, cost: 2500, name: 'Big Top', group: 'bigtop', sealed: true },    // courtyard's west wall
    { x0: -30, x1: -28, z0: 96, z1: 102, cost: 2500, name: 'Big Top', group: 'bigtop', sealed: true },     // basement side
    // the Bunker: open from the start, but its two far gates are sealed with the others, so buying this one never opens the Big Top or the shaft
    { x0: -4, x1: 2, z0: 122, z1: 124, cost: 1250, name: 'Bunker', group: 'bunker' },                      // maze side
    { x0: -76, x1: -64, z0: 124, z1: 126, cost: 2500, name: 'Big Top', group: 'bigtop', sealed: true },    // cave end of the Big Top passage
    { x0: 40, x1: 52, z0: 124, z1: 126, cost: 2500, name: 'Pendulum Shaft', group: 'shaft', sealed: true },  // cave end of the shaft passage
  ];
  // a stopped clock face, local +z is the face; used on sealed gates and on the walls
  const clockFace = (parent, r, x, y, z, rotY = 0, hands = [0.9, 4.1]) => {
    const c = new THREE.Group();
    c.position.set(x, y, z); c.rotation.y = rotY;
    parent.add(c);
    if (sculpted) { joined(c, j => clockParts(j, r, hands)); return c; }
    part(c, 'cyl', 0xfff0d0, r * 2, 0.2, r * 2, 0, 0, 0.1).rotation.x = Math.PI / 2;
    part(c, 'ring', 0xb08030, r * 2.1, r * 2.1, r * 2.1, 0, 0, 0.2);
    for (let h = 0; h < 12; h++) part(c, 'box', 0x3a2a40, 0.08 * r, r * 0.16, 0.06, Math.sin(h * Math.PI / 6) * r * 0.82, Math.cos(h * Math.PI / 6) * r * 0.82, 0.22).rotation.z = -h * Math.PI / 6;
    for (const [len, a] of [[r * 0.55, hands[0]], [r * 0.8, hands[1]]]) {
      const hand = part(c, 'box', 0x3a2a40, 0.09 * r, len, 0.06, Math.sin(a) * len / 2, Math.cos(a) * len / 2, 0.24);
      hand.rotation.z = -a;
    }
    return c;
  };
  for (const g of gates) {
    cells(g.x0, g.x1, g.z0, g.z1, (i, j, k) => { grid[k] = GATE; top[k] = H[k] + 3; });
    g.open = false;
    g.x = (g.x0 + g.x1) / 2; g.z = (g.z0 + g.z1) / 2;
    const h = H[K(toCell(g.x), toCell(g.z))];
    g.mesh = new THREE.Group();
    g.mesh.position.set(g.x, h, g.z);
    const along = g.x1 - g.x0 > g.z1 - g.z0, len = along ? g.x1 - g.x0 : g.z1 - g.z0;
    if (sculpted) {
      const fence = joined(g.mesh, m => gateParts(m, len));
      fence.rotation.y = along ? 0 : Math.PI / 2;
      fence.castShadow = true;
    }
    else for (let k = 0; k < len / 0.8; k++) {
      const o = (k + 0.5) * 0.8 - len / 2;
      part(g.mesh, 'cyl', k % 2 ? 0xffffff : 0xff5f8f, 0.34, 2.8, 0.34, along ? o : 0, 1.4, along ? 0 : o);
    }
    if (!sculpted) for (const y of [0.6, 1.5, 2.6]) part(g.mesh, 'box', 0xffd24a, along ? len : 0.3, 0.2, along ? 0.3 : len, 0, y, 0);
    g.sign = label(`${g.name} · ${g.sealed ? 'sealed' : g.cost}`);
    g.sign.position.y = 4.2;
    g.mesh.add(g.sign);
    if (g.sealed) g.clock = clockFace(g.mesh, 1.5, 0, 1.6, 0, along ? 0 : Math.PI / 2);
    scene.add(g.mesh);
  }

  // ---------- ground ----------
  const layers = {}, c = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = K(i, j);
    if (!hasFloor[k]) continue;
    const shade = 0.94 + rnd() * 0.12;   // the same random numbers for either look
    if (sculpted) continue;
    const x = -HALF + i * CELL, z = -HALF + j * CELL;
    const l = layers[tileKind[k] + '|' + blockOf(x, z)] ||= { pos: [], col: [], uv: [] };
    const wide = tileKind[k] === 'planks' || tileKind[k] === 'stone' ? 1 : 4;   // cells to one picture
    c.setHex(tile[k]).multiplyScalar(shade * 1.05);
    for (const [dx, dz] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) {
      l.pos.push(x + dx * CELL, springId[k] ? CELLAR : H[k], z + dz * CELL);
      l.col.push(c.r, c.g, c.b);
      l.uv.push((i % 4 + dx) / wide, -(j % 4 + dz) / wide);
    }
  }
  for (const [id, l] of Object.entries(layers)) {
    const [kind, block] = id.split('|');
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(l.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(l.col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(l.uv, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map: mat(0xffffff, { tex: kind }).map }));
    mesh.receiveShadow = true;
    scene.add(tagBlock(mesh, block));
  }
  if (sculpted) {
    const carpet = (i, x0, x1) => cellMid(i) > x0 && cellMid(i) < x1, ground = k => springId[k] ? CELLAR : H[k];
    const kinds = [i => carpet(i, -6, 6) ? 'carpet' : 'foyerFloor', () => 'cellar', () => 'garden', (i, j) => carpet(i, 20, 38) && carpet(j, -42, -20) ? 'rug' : 'parquet', () => 'shaft', (i, j) => ground(K(i, j)) > CELLAR ? 'ringFloor' : 'sand', () => 'cave'];
    paintFloors(rooms, { zone, isFloor: k => hasFloor[k], kind: k => kinds[zone[k]](k % N, k / N | 0), height: ground, fountain: [CX, CZ] });
  }
  // a pale lawn far below, so the mansion floats in a soft purple haze
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshLambertMaterial({ color: 0xd9c4ea }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = CELLAR - 0.4;
  scene.add(lawn);

  // ---------- walls ----------
  const inst = (list, geometry, material, place) => {
    for (const [block, items] of groupByBlock(list, k => [cellMid(k % N), cellMid((k / N) | 0)])) {
      const m = new THREE.InstancedMesh(geometry, material, items.length);
      const d = new THREE.Object3D();
      items.forEach((k, n) => {
        d.position.set(0, 0, 0); d.scale.set(1, 1, 1); d.rotation.set(0, 0, 0);
        place(d, k, m, n);
        d.updateMatrix();
        m.setMatrixAt(n, d.matrix);
      });
      m.castShadow = m.receiveShadow = true;
      scene.add(tagBlock(m, block));
    }
  };
  if (sculpted) paintWalls(rooms, { grid, zone, base, top, shelf, rail, low: lo, isFloor, over: CELLAR_STAIRS.map(x => [x, x + CELLAR_STAIR_W, 50, CELLAR_CEIL, FOYER_CEIL]) });
  const palettes = [[0xff9fc6, 0xfff0b0, 0x9fdcff, 0xbdf0c0], [0x8a84b4, 0x767099], [0xffd9a8, 0xffe9c6, 0xffc9d8], [0x8a5530, 0x7a4a28], [0xc8955a, 0xb07e48, 0xd8a868], [0xd8283c, 0xfff0d8], [0x6a4a30, 0x5a4028, 0x7a5a3a, 0x6a6052]];
  const wallTex = ['noise', 'stone', 'noise', 'planks', 'planks', 'noise', 'stone'];
  const walls = [];
  for (let k = 0; k < size; k++) if (grid[k] === WALL) walls.push(k);
  const wallBox = new THREE.BoxGeometry(CELL, 1, CELL), capBox = new THREE.BoxGeometry(CELL * 1.06, 0.36, CELL * 1.06);
  if (!sculpted) for (let zn = 0; zn < 7; zn++) {
    const list = walls.filter(k => zone[k] === zn);
    if (!list.length) continue;
    const pal = palettes[zn], col = new THREE.Color();
    inst(list, wallBox, mat(0xffffff, { tex: wallTex[zn] }), (d, k, m, n) => {
      const i = k % N, j = (k / N) | 0;
      d.position.set(cellMid(i), (base[k] + top[k]) / 2, cellMid(j));
      d.scale.set(1, top[k] - base[k], 1);
      m.setColorAt(n, col.setHex(pal[(i + j) % pal.length]));
    });
    inst(list, capBox, mat([0xfff6e8, 0xb8b2d8, 0xfff6e8, 0xd8b078, 0xe8c88a, 0xffd24a, 0x8a6a44][zn], { tex: 'noise' }), (d, k) => d.position.set(cellMid(k % N), top[k] - 0.16 + 0.01 * (k % 2 + 2 * (((k / N) | 0) % 2)), cellMid((k / N) | 0)));   // the four cells of a 2x2 block sit at different heights, so overlapping trims never share a plane
  }
  // books on the shelf faces
  const books = [];
  if (!sculpted) for (let k = 0; k < size; k++) if (shelf[k]) {
    const i = k % N, j = (k / N) | 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (grid[K(i + a, j + b)] === FLOOR) for (let tier = 0; tier < 3; tier++) books.push([cellMid(i) + a * (CELL / 2 + 0.12), UPPER + 1.2 + tier * 1.25, cellMid(j) + b * (CELL / 2 + 0.12), a ? 0.3 : 1.7, a ? 1.7 : 0.3, tier]);
  }
  if (books.length) {
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.85, 1), mat(0xffffff, { tex: 'noise' }), books.length);
    const d = new THREE.Object3D(), col = new THREE.Color(), spines = [0xe0506a, 0x5a8ae0, 0xf0c040, 0x6ac07a, 0xb070e0, 0xf08a40];
    books.forEach(([x, y, z, sx, sz, tier], n) => {
      d.position.set(x, y, z); d.scale.set(sx, 1, sz); d.updateMatrix();
      bm.setMatrixAt(n, d.matrix);
      bm.setColorAt(n, col.setHex(spines[(n * 7 + tier * 3 + (x * 3 | 0)) % spines.length]));
    });
    scene.add(bm);
  }

  // ---------- ceilings ----------
  // Single-sided planes that face down: seen from above (the menu fly-through) they vanish, and the
  // camera is kept below them (see ceilingAt), so they never get in its way. The courtyard stays open to the sky.
  const ceilings = new THREE.Group();
  scene.add(ceilings);
  // the open ends of the stairs into the courtyard and the library have a ceiling too
  if (sculpted) paintCeilings(ceilings, [
    [-28, 28, 0, 50, FOYER_CEIL, 'foyer'], [-28, -20, -4, 0, FOYER_CEIL, 'foyer'], [2, 56, -56, -4, LIBRARY_CEIL, 'library'], [20, 28, -4, 0, LIBRARY_CEIL, 'library'], [-2, 2, -36, -30, LIBRARY_CEIL, 'library'],
    [MAZE.x, MAZE.x + MAZE_CELLS * 2, MAZE.z, MAZE.z + MAZE_CELLS * 2, CELLAR_CEIL, 'cellar'], [-58, -30, 94, 104, CELLAR_CEIL, 'cellar'], ...CELLAR_STAIRS.map(x => [x, x + CELLAR_STAIR_W, 50, MAZE.z, CELLAR_CEIL, 'cellar']),
    [32, 38, 0, 40, SHAFT_CEIL, 'shaft'], [38, 54, -4, 104, SHAFT_CEIL, 'shaft'], [-82, -58, -56, 104, BIGTOP_CEIL, 'tent'],
    [-82, 54, 128, 152, BUNKER_CEIL, 'cave'], [-4, 2, 120, 128, BUNKER_CEIL, 'cave'], [-76, -64, 104, 128, BUNKER_CEIL, 'cave'], [40, 52, 104, 128, BUNKER_CEIL, 'cave'],
  ]);
  else drawCeilings();
  function drawCeilings() {
  candy ||= (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const x = cv.getContext('2d');
    const stripes = ['#ff9fc6', '#fff0b0', '#9fdcff', '#bdf0c0'];   // four colours: the pattern repeats every 8 stripes without a seam
    x.fillStyle = '#fff0b0';
    x.fillRect(0, 0, 128, 128);
    for (let n = 0; n <= 16; n++) { x.fillStyle = stripes[n % stripes.length]; x.beginPath(); x.moveTo(n * 16, 0); x.lineTo(n * 16 + 16, 0); x.lineTo(n * 16 - 112, 128); x.lineTo(n * 16 - 128, 128); x.fill(); }
    x.fillStyle = '#ffffff99';
    for (let n = 0; n < 14; n++) { x.beginPath(); x.arc((n * 37) % 128, (n * 53) % 128, 4, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const ceiling = (x0, x1, z0, z1, y, material, rep) => {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = geo.attributes.uv;
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) * (x1 - x0) / rep, uv.getY(n) * (z1 - z0) / rep);
    const m = new THREE.Mesh(geo, material);
    m.rotation.x = Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    ceilings.add(m);
  };
  ceiling(-28, 28, 0, 50, FOYER_CEIL, new THREE.MeshBasicMaterial({ map: candy, color: 0xf0f0f0 }), 10);
  ceiling(2, 56, -56, -4, LIBRARY_CEIL, new THREE.MeshBasicMaterial({ map: tex('planks'), color: 0xa8744a }), 8);
  ceiling(MAZE.x, MAZE.x + MAZE_CELLS * 2, MAZE.z, MAZE.z + MAZE_CELLS * 2, CELLAR_CEIL, new THREE.MeshBasicMaterial({ map: tex('stone'), color: 0x9690c0 }), 6);
  const shaftCeil = new THREE.MeshBasicMaterial({ map: tex('planks'), color: 0x7a5634 });
  ceiling(32, 38, 0, 40, SHAFT_CEIL, shaftCeil, 8);
  ceiling(38, 54, -4, 104, SHAFT_CEIL, shaftCeil, 8);
  tent ||= (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const x = cv.getContext('2d');
    for (let n = 0; n < 8; n++) { x.fillStyle = n % 2 ? '#fff0d8' : '#d8283c'; x.fillRect(n * 16, 0, 16, 128); }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  ceiling(-82, -58, -56, 104, BIGTOP_CEIL, new THREE.MeshBasicMaterial({ map: tent, color: 0xe0d8d0 }), 8);
  ceiling(-58, -30, 94, 104, CELLAR_CEIL, new THREE.MeshBasicMaterial({ map: tex('stone'), color: 0x9690c0 }), 6);   // the low corridor
  const dirtCeil = new THREE.MeshBasicMaterial({ map: tex('stone'), color: 0x6a4c32 });
  for (const [x0, x1, z0, z1] of [[-82, 54, 128, 152], [-4, 2, 120, 128], [-76, -64, 104, 128], [40, 52, 104, 128]]) ceiling(x0, x1, z0, z1, BUNKER_CEIL, dirtCeil, 6);
  }
  const ceilingAt = (x, z) => {
    const i = toCell(x), j = toCell(z);
    if (i < 0 || j < 0 || i >= N || j >= N) return Infinity;
    return [FOYER_CEIL, CELLAR_CEIL, Infinity, LIBRARY_CEIL, SHAFT_CEIL, BIGTOP_CEIL, BUNKER_CEIL][zone[K(i, j)]] ?? Infinity;
  };

  // ---------- stair steps ----------
  if (sculpted) {
    upW.carpet = upE.carpet = true;
    paintStairs(rooms, ramps, R => R.x1 - R.x0 !== 6 || R.zone !== 5 ? [] : [R.x0 === -82 ? R.x1 : R.x0]);   // the two stairs in the pits stand free on one side
    for (const [x, R] of [[-19, upW], [19, upE]]) for (let z = 1; z < 14; z += 2) railTop(rooms[0], x, z, 2, rampH(R, z) + 1.4);
    for (const x of CELLAR_STAIRS) for (const side of [x - 1, x + CELLAR_STAIR_W + 1]) { railTop(rooms[0], side, 43, 14, 1.4); piece(rooms[0], 'newel', side, 1.5, 37); }
    for (const [x, R] of [[-19, upW], [19, upE]]) piece(rooms[0], 'newel', x, rampH(R, 13) + 1.5, 13);
    railTop(rooms[4], 30, 15, 14, UPPER + 1.2);
  } else for (const R of ramps) {
    const bottom = Math.min(R.hA, R.hB), across = R.axis === 'z' ? R.x1 - R.x0 : R.z1 - R.z0, mid = R.axis === 'z' ? (R.x0 + R.x1) / 2 : (R.z0 + R.z1) / 2;
    for (let s = 0; s < R.n; s++) {
      const a0 = R.s + (R.e - R.s) * s / R.n, a1 = R.s + (R.e - R.s) * (s + 1) / R.n, h = R.hA + (R.hB - R.hA) * (s + 1) / R.n;
      const len = Math.abs(a1 - a0), at = (a0 + a1) / 2, height = Math.max(0.05, h - bottom);
      const color = R.colors[s % 2];
      if (R.axis === 'z') part(g, 'box', color, across, height, len, mid, bottom + height / 2, at, { tex: 'noise' });
      else part(g, 'box', color, len, height, across, at, bottom + height / 2, mid, { tex: 'noise' });
    }
    // a stair that starts at its high end drops one step below the floor it leaves: fill that riser,
    // tucked just under the floor's edge so nothing shows through
    if (R.hA > R.hB) {
      const h0 = R.hA + (R.hB - R.hA) / R.n, rh = R.hA - h0 - 0.01, at = R.s - Math.sign(R.e - R.s) * 0.05;
      if (R.axis === 'z') part(g, 'box', R.colors[0], across, rh, 0.1, mid, h0 + rh / 2, at, { tex: 'noise' });
      else part(g, 'box', R.colors[0], 0.1, rh, across, at, h0 + rh / 2, mid, { tex: 'noise' });
    }
  }

  // ---------- props ----------
  const prop = (x, z, w, d, h) => cells(x - w / 2, x + w / 2, z - d / 2, z + d / 2, (i, j, k) => { if (grid[k] === FLOOR) { grid[k] = PROP; top[k] = H[k] + h; } });
  const glow = color => ({ emissive: color });
  // foyer: twisted candy pillars, a clock, balloons and lollipop lamps
  const pillars = [[-10, 20], [10, 20], [-10, 32], [10, 32]], hedges = [[-45, -45], [-13, -45], [-45, -13], [-13, -13]], bushes = [[-37, -47], [-21, -47], [-37, -11], [-21, -11]], globes = [[8, -52], [50, -8]], cy = UPPER;
  if (!sculpted) {
    for (const [x, z] of pillars) {
      for (let s = 0; s < 6; s++) part(g, 'cyl', s % 2 ? 0xffffff : 0xff7aa8, 1.9 - s * 0.04, 1.2, 1.9 - s * 0.04, x + Math.sin(s * 0.9 + x) * 0.14, 0.6 + s * 1.15, z + Math.cos(s * 0.9) * 0.14);
      part(g, 'ball', 0xffd24a, 2.4, 1.4, 2.4, x, 7.5, z, glow(0x886600));
    }
    part(g, 'cyl', 0xfff6e8, 4.4, 0.4, 4.4, 0, 6.5, 0.4).rotation.x = Math.PI / 2;
    part(g, 'ring', 0xffd24a, 4.8, 4.8, 4.8, 0, 6.5, 0.62);
    part(g, 'box', 0x3a2a40, 0.18, 1.5, 0.12, 0, 7.1, 0.7);
    part(g, 'box', 0x3a2a40, 1.1, 0.18, 0.12, 0.45, 6.5, 0.72);
    for (const [x, z] of [[-25, 47], [25, 47], [-12, 3], [12, 3]]) for (let b = 0; b < 4; b++) {
      const c2 = [0xff6f91, 0xffd24a, 0x6fc8ff, 0x8ae08a][b];
      part(g, 'ball', c2, 1.3, 1.6, 1.3, x + Math.cos(b * 1.6) * 0.8, 4.2 + (b % 2) * 0.8, z + Math.sin(b * 1.6) * 0.8, glow(0x222222));
      part(g, 'cyl', 0xffffff, 0.04, 3.6, 0.04, x + Math.cos(b * 1.6) * 0.4, 1.9, z + Math.sin(b * 1.6) * 0.4);
    }
    for (const z of [10, 26, 42]) for (const s of [-1, 1]) {
      part(g, 'cyl', 0xfff6e8, 0.14, 3.2, 0.14, s * 7.5, 1.6, z);
      part(g, 'ball', s > 0 ? 0xff7aa8 : 0x7ad0ff, 1.1, 1.1, 1.1, s * 7.5, 3.5, z, glow(0x663344));
    }
    // courtyard: hedges and topiary
    for (const [x, z] of hedges) {
      part(g, 'box', 0x4a9a3c, 10, 2, 4, x, cy + 1, z, { tex: 'leaves' });
      for (let b = 0; b < 5; b++) part(g, 'round', 0x5cb04a, 2.4, 1.6, 4.2, x - 4 + b * 2, cy + 2, z, { tex: 'leaves' });
    }
    for (const [x, z] of bushes) {
      part(g, 'cyl', 0x9a948a, 1.8, 0.9, 1.8, x, cy + 0.45, z, { tex: 'stone' });
      part(g, 'ball', 0x58b048, 1.8, 1.8, 1.8, x, cy + 1.9, z, { tex: 'leaves' });
      part(g, 'ball', 0x6cc458, 1.1, 1.1, 1.1, x, cy + 3.2, z, { tex: 'leaves' });
    }
    for (const [x, z] of [[-53, -53], [-5, -53], [-53, -7], [-5, -7]]) {
      part(g, 'cyl', 0x3c3428, 0.25, 3.4, 0.25, x, cy + 1.7, z);
      part(g, 'ball', 0xffc850, 0.9, 1, 0.9, x, cy + 3.6, z, glow(0xaa7700));
    }
    // library: globes and reading lamps
    for (const [x, z] of globes) {
      part(g, 'cyl', 0x6a4a2a, 1.2, 1.2, 1.2, x, UPPER + 0.6, z);
      part(g, 'ball', 0x5aa0e0, 1.7, 1.7, 1.7, x, UPPER + 2.0, z);
    }
    for (const [x, z] of [[24, -44], [46, -44], [24, -24], [46, -24], [16, -8], [40, -8]]) {
      part(g, 'cyl', 0x3c3428, 0.2, 2.6, 0.2, x, UPPER + 1.3, z);
      part(g, 'cone', 0xffd890, 1.3, 0.9, 1.3, x, UPPER + 2.9, z, glow(0xaa7722));
    }
  }
  fountain(rooms[2], CX, cy, CZ);
  for (const [x, z] of pillars) prop(x, z, 2, 2, 8);
  prop(CX, CZ, 6, 6, 1.4);
  for (const [x, z] of hedges) prop(x, z, 10, 4, 2.8);
  for (const [x, z] of bushes) prop(x, z, 2, 2, 3.8);
  const flowers = [];
  for (let f = 0; f < 36; f++) {
    const x = -54 + rnd() * 50, z = -54 + rnd() * 48;
    const k = K(toCell(x), toCell(z));
    if (grid[k] !== FLOOR || tileKind[k] !== 'grass') continue;
    const color = [0xff6f91, 0xffd24a, 0xffffff, 0xb08aff][f % 4];
    if (sculpted && hasProps('flower_trim')) flowers.push([x, z, color]);   // the town's
    else part(rooms[2], 'ball', color, 0.42, 0.34, 0.42, x, cy + 0.2, z);
  }
  for (const [x, z] of globes) prop(x, z, 2, 2, 2.8);
  if (sculpted) furnish(rooms, { CX, CZ, UPPER, flowers });
  // basement: glowing lanterns set into the maze pillars
  for (let c2 = 1; c2 < MAZE.cols; c2++) for (let r = 1; r < MAZE.rows; r++) if ((c2 + r) % 2 === 0) {
    const x = cellMid(toCell(fx(4 * c2))), z = cellMid(toCell(fz(4 * r)));
    const color = [0x9af0c0, 0xffb0e0, 0xa8d0ff][(c2 + r) % 3];
    if (dressed) made.pillarLamps(rooms[1], x, CELLAR + 3, z, color, (a, b) => grid[K(toCell(x) + a, toCell(z) + b)] === FLOOR);
    else part(rooms[1], 'ball', color, 1.3, 1.3, 1.3, x, CELLAR + 3.0, z, glow(0x446655));
  }
  // Pendulum Shaft: lintel over the foyer window, brass lamps, clock faces and wall gears
  if (dressed) made.shaftWindow(rooms[4], UPPER + 1.2);
  else part(rooms[4], 'box', 0xc8955a, 4, 3, 14, 30, 13.5, 15, { tex: 'planks' });
  const gear = (parent, r, x, y, z, rotY, color, teeth = 10) => {
    const c = new THREE.Group();
    c.position.set(x, y, z); c.rotation.y = rotY;
    if (dressed) { parent.add(c); return made.cog(c, r, color, teeth); }
    const spin = new THREE.Group();
    c.add(spin);
    part(spin, 'cyl', color, r * 1.8, 0.5, r * 1.8, 0, 0, 0).rotation.x = Math.PI / 2;
    part(spin, 'cyl', 0x6a4a20, r * 0.7, 0.62, r * 0.7, 0, 0, 0).rotation.x = Math.PI / 2;
    for (let t = 0; t < teeth; t++) {
      const a = t * Math.PI * 2 / teeth;
      part(spin, 'box', color, r * 0.42, r * 0.34, 0.5, Math.sin(a) * r * 0.97, Math.cos(a) * r * 0.97, 0).rotation.z = -a;
    }
    parent.add(c);
    return spin;
  };
  // light blue glass in the foyer window, from the rail up to the lintel; kept out of the baked group so it stays see-through
  const glass = part(scene, 'box', 0xa8dcff, 0.15, FOYER_CEIL - UPPER - 1.2, 14, 30, (FOYER_CEIL + UPPER + 1.2) / 2, 15, { transparent: true, opacity: 0.3, depthWrite: false, emissive: 0x204060 });
  glass.castShadow = glass.receiveShadow = false;
  tagBlock(glass, blockOf(30, 15));
  const brass = [0xd0a040, 0xb88830, 0xe0b850];
  // big wall gears stay out of the baked group so they can turn; the rest are still
  const shaftGears = new THREE.Group();
  scene.add(shaftGears);
  const spinners = [];
  const near = (o, x, z, r) => { Object.assign(tagBlock(o, blockOf(x, z)).userData.block, { x, z, r }); return o; };   // for things that move: lost in the fog by themselves, not by their block
  for (const [x, y, z, face, r, rate] of [[53.6, 9, 12, -1, 3, 0.35], [53.6, 8, 48, -1, 2.6, -0.4], [53.6, 9, 78, -1, 3.2, 0.3], [32.4, 9, 30, 1, 2.8, -0.35]]) {
    const spin = gear(shaftGears, r, x, y, z, face * Math.PI / 2, brass[spinners.length % 3], 10);
    near(spin.parent, x, z, 4);
    spinners.push({ spin, rate });
  }
  for (const [x, y, z, face, r, color] of [[53.6, 11, 31, -1, 1.6, 0xb88830], [53.6, 5, 64, -1, 1.8, 0xd0a040], [53.6, 4, 96, -1, 2.2, 0xe0b850], [38.4, 4, 66, 1, 1.5, 0xd0a040], [38.4, 10, 50, 1, 2, 0xb88830], [38.4, 3, 92, 1, 1.8, 0xd0a040], [32.4, UPPER + 2.4, 9.3, 1, 1.5, 0xb88830]]) gear(rooms[4], r, x, y, z, face * Math.PI / 2, color, dressed && z === 9.3 ? '8_window' : 8);   // the one in the foyer window has two fronts
  // clock faces on the walls (stopped at different times)
  for (const [x, y, z, face, r] of [[53.6, 7, 36, -1, 1.8], [53.6, 8, 70, -1, 1.8], [38.4, 8, 76, 1, 1.8], [32.4, 11, 6, 1, 1.4], [32.4, 9, 3, 1, 1.5]]) clockFace(rooms[4], r, x, y, z, face * Math.PI / 2, [z % 5, z % 7 + 1]);
  // brass lamps along both walls of the hall
  for (const [x, z, h] of [[33, 8, UPPER], [33, 32, UPPER], [53, 6, UPPER], [53, 34, UPPER], [53, 62, 0], [38.8, 62, 0], [53, 92, CELLAR], [38.8, 100, CELLAR], [38.8, 86, CELLAR]]) {
    if (dressed) { piece(rooms[4], 'shaftlamp', x, h, z); continue; }
    part(rooms[4], 'cyl', 0x6a4a20, 0.22, 2.6, 0.22, x, h + 1.3, z);
    part(rooms[4], 'ball', 0xffd890, 0.9, 1.0, 0.9, x, h + 3.0, z, glow(0xaa7722));
  }
  // pendulums: pivot gear at the ceiling, brass rod, big clock bob. They swing in x across the hall; angle comes from the wall clock so co-op agrees
  const PEND_PERIOD = 3.6, BOB_R = 1.4;
  const pendulums = [];
  for (const [n, z] of [22, 47, 60, 74].entries()) {
    const low = heightAt(46, z) + 1.1, L = SHAFT_CEIL - low;
    const root = new THREE.Group();
    root.position.set(46, SHAFT_CEIL, z);
    near(root, 46, z, 9);
    const swing = new THREE.Group();
    root.add(swing);
    const hands = [n + 1, n * 2 + 3];
    if (dressed) made.pendulum(root, swing, L, hands);
    else {
      part(root, 'cyl', 0xb88830, 2.4, 0.6, 2.4, 0, 0, 0).rotation.x = Math.PI / 2;
      part(swing, 'cyl', 0xd0a040, 0.28, L - 1.2, 0.28, 0, -L / 2, 0);
      part(swing, 'ball', 0xe0b850, 2.8, 2.8, 2.8, 0, -L, 0, glow(0x553a10));
      for (const s of [1, -1]) clockFace(swing, 1.0, 0, -L, s * 1.2, s > 0 ? 0 : Math.PI, hands);
    }
    shaftGears.add(root);
    pendulums.push({ swing, z, L, max: Math.asin(6.5 / L), phi: n * Math.PI / 2, cool: 0, dir: 0 });
  }
  const pendAngle = (p, t) => p.max * Math.sin(2 * Math.PI * t / PEND_PERIOD + p.phi);
  // Big Top: a vertical face under every raised floor cell (landing edges, pillars), so nothing looks hollow.
  // Pillars stop 1.4 short of the pad top; the spring shows in that gap.
  const cellLow = (i, j) => {
    const x0 = -HALF + i * CELL + 0.05, z0 = -HALF + j * CELL + 0.05, x1 = x0 + CELL - 0.1, z1 = z0 + CELL - 0.1;
    return Math.min(heightAt(x0, z0), heightAt(x1, z0), heightAt(x0, z1), heightAt(x1, z1));
  };
  const ledges = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = K(i, j);
    if (zone[k] !== 5 || !isFloor(k) || rampId[k] || (dressed && springId[k])) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (i + a < 0 || j + b < 0 || i + a >= N || j + b >= N) continue;
      const n = K(i + a, j + b);
      if (zone[n] !== 5 || !isFloor(n)) continue;
      const low = cellLow(i + a, j + b), topY = springId[k] ? H[k] - 1.4 : H[k] - 0.02;
      if (topY - low < 0.05) continue;
      if (dressed) { ledges.push([cellMid(i) + a, cellMid(j) + b, a, b, low, topY]); continue; }
      const along = a === 0;   // the face runs along x when the neighbour is north or south
      const w = springId[k] ? bigPads[springId[k] - 1].size : CELL;   // a small pad's pillar is only as wide as the pad
      part(rooms[5], 'box', (i + j) % 2 ? 0xd8283c : 0xfff0d8, along ? w : 0.12, topY - low, along ? 0.12 : w,
        cellMid(i) + a * (w / 2 - 0.06), (topY + low) / 2, cellMid(j) + b * (w / 2 - 0.06), { tex: 'noise' });
    }
  }
  if (dressed) paintLedges(rooms[5], ledges);
  // Big Top tunnels (monsters only): a dark arched hole set in the wall face, framed like a circus drum. Purely visual, the wall behind stays solid.
  // Each mouth: [x, z] of the floor cell in front, [nx, nz] pointing out of the wall into the room, and the wall plane's position.
  const mouth = ([x, z, nx, nz, wx, wz]) => ({ x, z, nx, nz, wx, wz, cell: toCell(z) * N + toCell(x) });
  const tunnels = [
    { a: mouth([-67, -1, 0, -1, -67, 0]), b: mouth([-67, 15, 0, 1, -67, 14]) },       // pit 1 south wall <-> pit 2 north wall, under Landing B
    { a: mouth([-73, 55, 0, -1, -73, 56]), b: mouth([-81, 97, 1, 0, -82, 97]) },      // pit 2 south wall <-> the bottom room's west wall
  ];
  for (const t of tunnels) for (const mo of [t.a, t.b]) {
    if (dressed) { piece(rooms[5], 'tunnel_trim', mo.wx + mo.nx * 0.004, heightAt(mo.x, mo.z), mo.wz + mo.nz * 0.004).rotation.y = Math.atan2(mo.nx, mo.nz); continue; }
    const grp = new THREE.Group();
    grp.position.set(mo.wx + mo.nx * 0.14, heightAt(mo.x, mo.z), mo.wz + mo.nz * 0.14);
    grp.rotation.y = Math.atan2(mo.nx, mo.nz);   // local +z points out into the room
    part(grp, 'box', 0x0a0610, 2, 1.2, 0.1, 0, 0.6, 0);                            // the hole: a dark doorway with a round top
    part(grp, 'cyl', 0x0a0610, 2, 0.1, 2, 0, 1.2, 0).rotation.x = Math.PI / 2;
    for (let n = 0; n < 7; n++) {                                                     // striped arch of drum staves
      const a = n / 6 * Math.PI, c = n % 2 ? 0xfff0d8 : 0xd8283c;
      part(grp, 'box', c, 0.34, 0.5, 0.3, Math.cos(a) * 1.18, 1.2 + Math.sin(a) * 1.18, 0.05).rotation.z = a - Math.PI / 2;
    }
    for (let n = 0; n < 3; n++) for (const sx of [-1, 1]) part(grp, 'box', n % 2 ? 0xfff0d8 : 0xd8283c, 0.34, 0.4, 0.3, sx * 1.18, 0.2 + n * 0.4, 0.05);
    part(grp, 'box', 0x3a2a40, 2.9, 0.12, 0.4, 0, 0.02, 0.05);                       // a low dark sill
    rooms[5].add(grp);
  }
  // spring pads: coil in the pillar gap and a drum on top; map.animate squashes them when someone bounces
  const bigFx = new THREE.Group();
  scene.add(bigFx);
  for (const pad of bigPads) {
    const grp = new THREE.Group();
    grp.position.set(pad.x, pad.top, pad.z);
    grp.scale.set(pad.scale, 1, pad.scale);   // smaller pads shrink in x and z only
    const coil = new THREE.Group(), drum = new THREE.Group();
    coil.position.y = -1.4;
    if (dressed) made.springPad(grp, coil, drum, pad.top - CELLAR, (toCell(pad.x) + toCell(pad.z)) % 2 ? 0xe03a50 : 0xfff0d8);
    else {
      for (let r = 0; r < 5; r++) part(coil, 'ring', 0xc8d0e0, 1.1, 1.1, 1.1, 0, 0.1 + r * 0.2, 0).rotation.x = Math.PI / 2;
      part(coil, 'cyl', 0x9aa4b8, 0.18, 1, 0.18, 0, 0.5, 0);
      part(drum, 'box', 0xd8283c, 1.9, 0.4, 1.9, 0, -0.2, 0);
      part(drum, 'cyl', 0xfff0d8, 1.6, 0.06, 1.6, 0, 0.0, 0);
      part(drum, 'cyl', 0xd8283c, 0.8, 0.08, 0.8, 0, 0.02, 0);
    }
    grp.add(coil, drum);
    pad.coil = coil; pad.drum = drum;
    bigFx.add(near(grp, pad.x, pad.z, 2));
  }
  // bunting across the tent and a few coloured spotlight beams
  for (const z of [-50, -30, -10, 8, 26, 46, 64, 82, 98]) if (dressed) piece(rooms[5], 'bunting_trim', -70, BIGTOP_CEIL, z);
  else for (let f = 0; f < 13; f++) {
    const x = -82 + f * 2, y = BIGTOP_CEIL - 1.2 - Math.sin((f / 12) * Math.PI) * 1.4;
    part(rooms[5], 'cone', [0xff5f8f, 0xffd24a, 0x6fc8ff, 0xfff0d8][f % 4], 0.9, 1.1, 0.12, x, y, z).rotation.z = Math.PI;
    if (f % 4 === 0) part(rooms[5], 'cyl', 0x3a2a40, 0.06, 0.8, 0.06, x, BIGTOP_CEIL - 0.4, z);
  }
  for (const [x, z, color] of [[-70, -49, 0xff7a7a], [-70, -21, 0x7ad0ff], [-70, 7, 0xffe27a], [-70, 35, 0xc08aff], [-70, 63, 0xff7a7a], [-70, 96, 0x7ad0ff]]) {
    if (dressed) { near(made.spotlight(rooms[5], bigFx, x, BIGTOP_CEIL, z, color), x, z, 5); continue; }
    const beam = part(scene, 'cone', color, 9, 15, 9, x, BIGTOP_CEIL - 7.5, z, { transparent: true, opacity: 0.1, depthWrite: false, emissive: color });
    beam.rotation.x = Math.PI;
    beam.castShadow = beam.receiveShadow = false;
    tagBlock(beam, blockOf(x, z));
  }
  // Bunker: timber arches over the cave, hanging lanterns, crates, sandbags and rock lumps (props are blocking cells; the middle lanes stay clear)
  const rock = seeded(11), timber = [0x7a5230, 0x6a4626];
  for (const [n, x] of [-79, -56, -44, -32, -20, -10, 8, 20, 32].entries()) {
    const lz = 138 + (n % 4) * 2;
    if (dressed) { made.caveArch(rooms[6], x, CELLAR, n % 2 ? undefined : lz); continue; }
    for (const z of [128.35, 151.65]) part(rooms[6], 'box', timber[n % 2], 0.6, 6.4, 0.6, x, CELLAR + 3.2, z, { tex: 'planks' });
    part(rooms[6], 'box', timber[(n + 1) % 2], 0.55, 0.55, 24, x, CELLAR + 6.3, 140, { tex: 'planks' });
    for (const z of [129.2, 150.8]) part(rooms[6], 'box', timber[n % 2], 0.4, 0.4, 2.2, x, CELLAR + 5.6, z, { tex: 'planks' }).rotation.x = z < 140 ? -0.7 : 0.7;
    if (n % 2 === 0) {   // a lantern on a cord
      part(rooms[6], 'cyl', 0x2a2018, 0.05, 1.2, 0.05, x, CELLAR + 5.65, lz);
      part(rooms[6], 'cyl', 0x3a2a1a, 0.5, 0.12, 0.5, x, CELLAR + 4.95, lz);
      part(rooms[6], 'ball', 0xffc060, 0.62, 0.7, 0.62, x, CELLAR + 4.6, lz, glow(0xaa6a10));
    }
  }
  for (const [x0, x1, z] of [[-76, -64, 127.2], [40, 52, 127.2], [-4, 2, 127.2]]) {   // a timber frame at each passage mouth
    if (dressed) { made.caveDoor(rooms[6], x0, x1, CELLAR, z); continue; }
    for (const x of [x0 + 0.4, x1 - 0.4]) part(rooms[6], 'box', 0x6a4626, 0.55, 6.2, 0.55, x, CELLAR + 3.1, z, { tex: 'planks' });
    part(rooms[6], 'box', 0x7a5230, x1 - x0, 0.55, 0.6, (x0 + x1) / 2, CELLAR + 5.9, z, { tex: 'planks' });
  }
  const crate = (x, z, sz = 2) => {
    if (dressed) made.crate(rooms[6], x, CELLAR, z, sz, 0, { '-21': 'shrooms_trim', '31': 'potions_trim', '-67': 'fruits_trim' }[x]);
    else part(rooms[6], 'box', 0xa07038, sz, sz * 0.95, sz, x, CELLAR + sz * 0.475, z, { tex: 'planks' });
    if (!dressed) for (const y of [0.18, 0.78]) part(rooms[6], 'box', 0x5a3a1c, sz * 1.04, sz * 0.1, sz * 1.04, x, CELLAR + sz * y, z);
    prop(x, z, sz, sz, sz * 0.95);
  };
  const sandbags = (x, z, w) => {
    if (dressed) made.sandbags(rooms[6], x, CELLAR, z, w);
    else for (let b = 0; b < w / 2; b++) for (const [dy, off] of [[0.4, 0], [1.05, 0.5]]) part(rooms[6], 'round', b % 2 ? 0xb89a60 : 0xa88a54, 2.1, 0.9, 1.7, x - w / 2 + 1 + b * 2 + off * (b < w / 2 - 1 ? 1 : 0), CELLAR + dy, z, { tex: 'noise' });
    prop(x, z, w, 2, 1.5);
  };
  const lump = (x, z) => {
    if (dressed) made.boulders(rooms[6], x, CELLAR, z);
    else {
      part(rooms[6], 'ball', 0x6a5e50, 4.4, 2.8, 4.2, x, CELLAR + 1.0, z, { tex: 'stone' });
      part(rooms[6], 'ball', 0x7a6c58, 2.4, 2.0, 2.6, x + 0.8, CELLAR + 2.1, z - 0.4, { tex: 'stone' });
      part(rooms[6], 'ball', 0x5e5246, 2.0, 1.6, 2.2, x - 1.3, CELLAR + 0.6, z + 1.2, { tex: 'stone' });
    }
    prop(x, z, 4, 4, 2.4);
  };
  for (const [x, z] of [[-35, 131], [-21, 131], [31, 131], [-67, 151], [-35, 151], [25, 151], [-83 + 3, 151]]) crate(x, z);
  crate(-47, 131); crate(-47, 133);
  if (dressed) made.crate(rooms[6], -47, CELLAR + 1.93, 132, 1.4, 0.3);
  else part(rooms[6], 'box', 0xb88444, 1.4, 1.3, 1.4, -47, CELLAR + 2.6, 132, { tex: 'planks' });   // a small crate balanced on the pair
  sandbags(21, 131, 6); sandbags(1, 151, 6); sandbags(-58, 131, 4);
  for (const [x, z] of [[-50, 150], [44, 150], [-80, 146], [-28, 130], [14, 130]]) lump(x, z);
  // loose stones, dirt mounds and little hanging roots (decoration only)
  for (let n = 0; n < 40; n++) {
    const x = -80 + rock() * 132, z = 129 + rock() * 22, k = K(toCell(x), toCell(z));
    if (grid[k] !== FLOOR) continue;
    const r = 0.25 + rock() * 0.5;
    if (dressed) made.stone(rooms[6], x, CELLAR, z, r, n);
    else part(rooms[6], 'ball', [0x6a5e50, 0x7a6a56, 0x5a4a38][n % 3], r * 1.6, r, r * 1.3, x, CELLAR + r * 0.3, z, { tex: 'stone' });
  }
  for (let n = 0; n < 26; n++) {
    const x = -80 + rock() * 132, z = 129 + rock() * 22;
    const w = 0.5 + rock() * 0.5, h = 1 + rock() * 1.4, d = 0.5 + rock() * 0.5;
    if (dressed) made.root(rooms[6], x, BUNKER_CEIL, z, w, 0.6 + h / 2, d, n);
    else part(rooms[6], 'cone', 0x5a4028, w, h, d, x, BUNKER_CEIL - 0.6, z, { tex: 'noise' }).rotation.x = Math.PI;
  }
  for (const [x, z] of [[-80.6, 140], [54.6 - 0.6, 138], [-30, 128.4], [10, 128.4], [-10, 151.6], [30, 151.6]]) {   // dirt mounds heaped against the walls
    if (dressed) made.mound(rooms[6], x, CELLAR, z);
    else part(rooms[6], 'ball', 0x7c5430, 2.6, 1.3, 2.6, x, CELLAR + 0.2, z, { tex: 'noise' });
  }
  // grass and carpets are in the floor colours; everything above is still, so merge it
  if (!sculpted) bake(g);

  // ---------- entrances (monsters break in here) ----------
  const spawns = [];
  const boarded = (s, parent) => {
    for (let b = 0; b < 4; b++) {
      const plank = part(parent, 'box', 0xc08a50, 2.2, 0.12, 0.34, 0, 0.3 + b * 0.05, -0.65 + b * 0.43);
      plank.rotation.y = (b % 2 ? 1 : -1) * 0.12;
      s.meshes.push(plank);
    }
  };
  const addSpawn = (x, z, h, build) => {
    const s = { x, z, boards: 4, timer: 0, meshes: [] };
    const grp = new THREE.Group();
    grp.position.set(x, h, z);
    build(s, grp);
    scene.add(tagBlock(grp, blockOf(x, z)));
    spawns.push(s);
  };
  // planks patched over a hole in the wall; `face` turns local +z into the room, `gap` is the distance to the wall
  const wallSpawn = (x, z, h, face, gap, window) => addSpawn(x, z, h, (s, grp) => {
    grp.rotation.y = face;
    s.wall = { nx: Math.sin(face), nz: Math.cos(face), gap, sill: window ? 1.95 : 0 };   // monsters come out of the wall here (see monsters.js)
    if (sculpted) {
      const canvas = dressed && zone[K(toCell(x), toCell(z))] === 5;
      piece(grp, window ? 'window_trim' : canvas ? 'tentflap_trim' : 'hole_trim', 0, 0, -gap);
      for (let b = 0; b < 4; b++) {
        const board = piece(grp, 'plank', 0, (window ? 2.3 : 0.6) + b * 0.62, -gap + 0.45);
        board.rotation.z = (b % 2 ? 1 : -1) * 0.07;
        s.meshes.push(board);
      }
      return;
    }
    const cy2 = window ? 3.2 : 1.6;
    part(grp, 'box', 0x2a1830, window ? 3.2 : 2.8, window ? 2.6 : 3.2, 0.3, 0, cy2, -gap + 0.1);
    for (const [dx, dy, w, hh] of window ? [[-1.7, 3.2, 0.3, 3], [1.7, 3.2, 0.3, 3], [0, 4.6, 3.7, 0.3], [0, 1.8, 3.7, 0.3]] : [[-1.55, 1.6, 0.3, 3.4], [1.55, 1.6, 0.3, 3.4], [0, 3.3, 3.4, 0.3]]) part(grp, 'box', 0xfff0d0, w, hh, 0.4, dx, dy, -gap + 0.2);
    for (let b = 0; b < 4; b++) {
      const plank = part(grp, 'box', 0xc08a50, 3.5, 0.36, 0.14, 0, (window ? 2.3 : 0.6) + b * 0.62, -gap + 0.45, { tex: 'planks' });
      plank.rotation.z = (b % 2 ? 1 : -1) * 0.07;
      s.meshes.push(plank);
    }
    for (let d = 0; d < 3; d++) part(grp, 'ball', 0x8a6a4a, 0.5, 0.3, 0.5, (d - 1) * 1.1, 0.15, -gap + 1.1);
  });
  // a burrow in the floor with boards laid across
  const floorSpawn = (x, z, h) => addSpawn(x, z, h, (s, grp) => {
    if (sculpted && hasProps('burrow_trim')) {   // the town's
      if (dressed && zone[K(toCell(x), toCell(z))] === 5) piece(grp, 'trapdoor_trim', 0, 0, 0);
      else piece(grp, 'burrow_trim', 0, 0, 0).rotation.y = x + z;
      for (let b = 0; b < 4; b++) {
        const board = piece(grp, 'board', 0, 0.36 + b * 0.04, -0.65 + b * 0.43);
        board.rotation.y = (b % 2 ? 1 : -1) * 0.12;
        s.meshes.push(board);
      }
      return;
    }
    part(grp, 'cyl', 0x2a1c10, 2.2, 0.06, 2.2, 0, 0.04, 0);
    for (let b = 0; b < 6; b++) part(grp, 'ball', 0x6a4a2a, 0.7, 0.4, 0.7, Math.cos(b) * 1.15, 0.1, Math.sin(b) * 1.15);
    boarded(s, grp);
  });
  // foyer: boarded walls
  wallSpawn(-25.5, 26, 0, Math.PI / 2, 2.5); wallSpawn(-25.5, 40, 0, Math.PI / 2, 2.5);
  wallSpawn(25.5, 26, 0, -Math.PI / 2, 2.5); wallSpawn(25.5, 40, 0, -Math.PI / 2, 2.5);
  wallSpawn(-8, 2.5, 0, 0, 2.5); wallSpawn(8, 2.5, 0, 0, 2.5);
  wallSpawn(-5, 47.5, 0, Math.PI, 2.5); wallSpawn(5, 47.5, 0, Math.PI, 2.5);
  // courtyard: burrows
  for (const [x, z] of [[-50, -52], [-8, -52], [-52, -30], [-6, -20], [-29, -52], [-29, -8]]) floorSpawn(x, z, UPPER);
  // library: boarded windows
  for (const x of [12, 30, 48]) wallSpawn(x, -53.5, UPPER, 0, 2.5, true);
  for (const z of [-42, -23, -8]) wallSpawn(53.5, z, UPPER, -Math.PI / 2, 2.5, true);
  // basement: burrows in the maze
  const room = (c2, r) => [fx(4 * c2 + 1) + 3, fz(4 * r + 1) + 3];
  for (const [c2, r] of [[3, 1], [6, 3], [1, 4], [4, 5], [7, 6], [2, 7], [5, 7], [0, 2]]) floorSpawn(...room(c2, r), CELLAR);
  // Pendulum Shaft: boarded holes in the east wall (added last, co-op syncs spawns by index)
  wallSpawn(51.5, 20, UPPER, -Math.PI / 2, 2.5); wallSpawn(51.5, 60, 0, -Math.PI / 2, 2.5); wallSpawn(51.5, 92, CELLAR, -Math.PI / 2, 2.5);
  // Big Top: trap doors in the pit and tent flaps on the outer walls (added last, co-op syncs spawns by index)
  for (const [x, z] of [[-79, -6], [-66, -30], [-77, 50], [-64, 44]]) floorSpawn(x, z, CELLAR);   // two per pit, away from the stair bottoms
  wallSpawn(-79.5, -49, UPPER, Math.PI / 2, 2.5); wallSpawn(-79.5, 7, UPPER, Math.PI / 2, 2.5); wallSpawn(-60.5, 63, UPPER, -Math.PI / 2, 2.5);   // one per landing
  wallSpawn(-44, 98.5, CELLAR, 0, 2.5);   // the bottom corridor
  // Bunker: four burrows along the cave and a boarded hole in its south wall (added last, co-op syncs spawns by index)
  for (const [x, z] of [[-62, 140], [-26, 138], [12, 141], [42, 139]]) floorSpawn(x, z, CELLAR);
  wallSpawn(12, 149.5, CELLAR, Math.PI, 2.5);
  for (const s of spawns) { const p = s.meshes[0].parent; delete p.userData.block; }
  let setBoards;   // any of them serves every entrance
  if (sculpted) for (let room = 0; room < 7; room++) setBoards = batchEntrances(scene, spawns.filter(s => zone[K(toCell(s.x), toCell(s.z))] === room), rooms[room]);
  else setBoards = batchEntrances(scene, spawns);

  // ---------- shops ----------
  // where the one Mystery Chest can be; it starts at the first. late: only once the shaft and the Big Top are unsealed
  const chestSpots = [
    { ...pos(room(3, 6)), h: CELLAR },       // Basement
    { x: 31, z: -33, h: UPPER },             // Library
    { x: -70, z: 150, h: CELLAR },           // Bunker, across from the Big Top passage
    { x: -80, z: -14, h: CELLAR, late: true },   // Big Top pit 1; the seltzer is in the other pit
    { x: 34, z: 25, h: UPPER, late: true },      // Pendulum Shaft gallery, beside the window to the foyer
  ];
  const stations = [
    { type: 'gun', gun: 'ironbark', cost: 1500, x: -14, z: -8, h: UPPER },
    { type: 'perk', perk: 'hearty', name: 'Hearty Stew (more health)', cost: 2500, x: -44, z: -8, h: UPPER },
    { type: 'gun', gun: 'thunder', cost: 1200, ...pos(room(2, 5)), h: CELLAR },
    { type: 'perk', perk: 'quick', name: 'Nimble Tea (faster reload)', cost: 2000, ...pos(room(5, 3)), h: CELLAR },
    { type: 'chest', cost: 1200, ...chestSpots[0], spots: chestSpots },
    { type: 'gun', gun: 'bramble', cost: 1000, x: 34, z: -43, h: UPPER },
    { type: 'perk', perk: 'quick', name: 'Nimble Tea (faster reload)', cost: 2000, x: 10, z: -23, h: UPPER },
    { type: 'gun', gun: 'popper', cost: 4000, x: 40, z: 66, h: 0 },   // the Pendulum Shaft landing
    { type: 'perk', perk: 'fizz', name: 'Rubber Band Fizz (monsters bounce off you)', cost: 2500, x: -70, z: 7, h: UPPER },   // Big Top landing B, the reward for crossing pit 1
    { type: 'gun', gun: 'tripop', cost: 1750, x: -14, z: 150.6, h: CELLAR },   // the Bunker's south wall
    { type: 'gun', gun: 'seltzer', cost: 3500, x: -81, z: 36, h: CELLAR },     // Big Top pit 2's west wall: you have to drop into the pit for it
  ];
  function pos([x, z]) { return { x, z }; }
  for (const s of stations) {
    s.mesh = new THREE.Group();
    s.mesh.position.set(s.x, s.h, s.z);
    scene.add(s.mesh);
  }

  // ---------- the map the game talks to ----------
  const blocks = [];
  scene.traverse(o => { if (o.userData.block) blocks.push(o); });
  // Every block knows the room it belongs to; what no one could see from where the camera is, is not drawn.
  rooms.forEach((group, room) => { if (sculpted && room < 7) for (const part_ of [group, group.userData.shell]) part_.traverse(o => { if (o.userData.block) o.userData.block.room = room; }); });
  for (const [group, room] of [[shaftGears, 4], [bigFx, 5]]) group.traverse(o => { if (o.userData.block) o.userData.block.room = room; });
  const roomAt = (x, z) => { const i = toCell(x), j = toCell(z); return i >= 0 && j >= 0 && i < N && j < N ? zone[K(i, j)] : -1; };
  for (const o of gates) o.block = { x: o.x, z: o.z, room: roomAt(o.x, o.z), key: blockOf(o.x, o.z) };
  let sight = null;   // the parts in view, or null for all of them
  let counted = null, roomsInView = null;   // the rooms those parts belong to, worked out once per set
  const hidden = ({ room, key }) => !!sight && isPart(`${room}|${key}`) && !sight.has(`${room}|${key}`);
  const water = mat(0x4ab0e0, { tex: 'water' }).map;
  const inGrid = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
  const map = {
    id: 'mansion', grid, gates, spawns, stations, setBoards, heightAt, ceilingAt, ceilings,
    roster: MANSION_ROSTER,
    areas: MANSION_AREAS, areaNames: MANSION_NAMES, firstArea: 'foyer',
    areaAt: (x, z) => Object.keys(MANSION_AREAS).find(k => { const [x0, x1, z0, z1] = MANSION_AREAS[k]; return x >= x0 && x <= x1 && z >= z0 && z <= z1; }),
    start: { x: 0, z: 36, yaw: Math.PI },
    preview: { at: new THREE.Vector3(0, 2, 22), radius: 38, height: 22 },
    look: { fog: 0xe9d2f2, near: 36, far: 100, sky: false, hemi: 1.9, sun: 1.5, dusk: false, hemiSky: 0xfff0f8, hemiGround: 0x9a78b0 },
    // the courtyard is open to a daytime sky like the town's; everywhere else is indoors
    areaLooks: { bunker: { fog: 0x7a5a3c, near: 16, far: 58, sky: false, hemi: 1.15, sun: 0.7, dusk: false, hemiSky: 0xffd49a, hemiGround: 0x4a3020 }, bigtop: { fog: 0xe8b890, near: 34, far: 100, sky: false, hemi: 1.8, sun: 1.3, dusk: false, hemiSky: 0xffe0b8, hemiGround: 0x8a4a3a }, shaft: { fog: 0xcfb48a, near: 30, far: 90, sky: false, hemi: 1.6, sun: 1.2, dusk: false, hemiSky: 0xffe2b0, hemiGround: 0x6a4a30 }, courtyard: { fog: 0xc3d6cf, near: 32, far: 85, sky: true, hemi: 1.75, sun: 2.3, dusk: false, hemiSky: 0xcfe0ff, hemiGround: 0x6a5232 } },
    animate: (t, dt, focus) => {
      for (const pad of bigPads) {
        pad.squash = Math.max(0, pad.squash - (dt || 0) * 4);
        const s = pad.squash, sc = 1 - 0.45 * s + 0.2 * Math.sin(s * Math.PI);   // squash on landing, then a springy stretch
        pad.coil.scale.set(1 + 0.2 * s, Math.max(0.2, sc), 1 + 0.2 * s);
        pad.drum.position.y = -(1 - Math.max(0.2, sc)) * 1;
      }
      const now = Date.now() / 1000; for (const p of pendulums) p.swing.rotation.z = pendAngle(p, now); for (const s of spinners) s.spin.rotation.z = t * s.rate; water.offset.set(Math.sin(t * 0.5) * 0.15, t * 0.08 % 1); },
    zone, wallTop: k => top[k],
    // painted walls are thin, and so are the edges of the Big Top's landings and the open sides of its stairs (which all run
    // along z): hold the camera a little off them, or it looks through
    offWall(eye) {
      if (!sculpted) return;
      const at = (x, z, stairs) => {
        const k = K(toCell(x), toCell(z));
        if (grid[k] === FLOOR) return zone[k] === 5 && !springId[k] && (stairs || !rampId[k]) && eye.y < heightAt(x, z);
        return grid[k] === SOLID || (grid[k] === WALL && eye.y < top[k] + 0.2);
      };
      if (at(eye.x, eye.z, true)) return;
      for (const s of [-CLEAR, CLEAR]) {
        if (at(eye.x + s, eye.z, true)) eye.x = Math.round((eye.x + s) / CELL) * CELL - s;
        if (at(eye.x, eye.z + s)) eye.z = Math.round((eye.z + s) / CELL) * CELL - s;
      }
    },
    cull(focus, range, eye = focus) {
      const x = roomAt(eye.x, eye.z) < 0 ? focus : eye;   // over a wall the camera is still in the player's room
      sight = eye.y > (zone[K(toCell(x.x), toCell(x.z))] === 2 ? 11.5 : ceilingAt(x.x, x.z) - 0.1) ? null : roomSight(roomAt(x.x, x.z), blockOf(x.x, x.z), x.x, x.z);   // from up there one looks over the walls
      cullBlocks(blocks, focus, range);
      for (const o of blocks) if (o.visible && hidden(o.userData.block)) o.visible = false;
      for (const o of gates) if (!o.open) o.mesh.visible = !hidden(o.block);
      if (sight !== counted) { counted = sight; roomsInView = sight && new Set([...sight].map(part => +part[0])); }
      if (sculpted) for (const o of ceilings.children) o.visible = !sight || roomsInView.has(o.userData.room);
    },
    hides: (x, z) => hidden({ room: roomAt(x, z), key: blockOf(x, z) }),
    revealText: 'The clocks in the mansion have started ticking…',
    // Phase 3 spins these: map.shaft.gears = [{ spin, rate }], and hangs pendulums from (46, pivotY, z) for z in pendulumZ
    shaft: { gears: spinners, group: shaftGears, ceil: SHAFT_CEIL, pendulumZ: [22, 47, 60, 74], hallX: 46, pendulums },
    // a pendulum bob knocks the local player back (no damage, monsters walk through); true on a hit
    hazard(player, dt) {
      const now = Date.now() / 1000, px = player.pos.x, pz = player.pos.z;
      let hit = false;
      for (const p of pendulums) {
        p.cool -= dt;
        if (Math.abs(pz - p.z) > 6) continue;
        const w = 2 * Math.PI * now / PEND_PERIOD + p.phi, th = p.max * Math.sin(w), c = Math.cos(w);
        const sgn = c > 0 ? 1 : -1;
        if (sgn !== p.dir) { if (p.dir && map.areaAt(px, pz) === 'shaft') sfx.tick(); p.dir = sgn; }   // a soft tick at each swing end
        if (p.cool > 0 || player.prank?.fx === 'honey') continue;
        const bx = 46 + p.L * Math.sin(th), by = SHAFT_CEIL - p.L * Math.cos(th);
        const cy = Math.min(Math.max(by, player.pos.y + 0.4), player.pos.y + 1.7);
        const d = Math.hypot(px - bx, cy - by, pz - p.z);
        if (d > BOB_R + 0.45) continue;
        p.cool = 0.8;
        const dirX = Math.abs(c) < 0.25 ? (px >= bx ? 1 : -1) : sgn;   // near the end of its swing, shove away from the bob instead
        player.knock = { x: dirX * 20, z: 0, glide: false };
        player.vy = 5;
        hit = true;
      }
      return hit;
    },
    reveal() {
      let any = false;
      for (const g of gates) if (g.sealed) {
        g.sealed = false; any = true;
        if (g.clock) { g.mesh.remove(g.clock); g.clock = null; }
        g.mesh.remove(g.sign);
        freeLabels(g.sign);
        g.sign = label(`${g.name} · ${g.cost}`);
        g.sign.position.y = 4.2;
        g.mesh.add(g.sign);
      }
      return any;
    },
    tunnels,
    // in the Big Top a monster follows the flow field instead of walking straight at you across a pit or a ledge
    // flyers in the Big Top cruise at the player's level (capped at the landings), so they sail over the pits and springs
    airFloor(m, p) {
      const i = toCell(m.x), j = toCell(m.z);
      if (!inGrid(i, j) || zone[K(i, j)] !== 5) return undefined;
      return Math.max(heightAt(m.x, m.z), Math.min(p.y, UPPER));
    },
    flowOnly(m, p) {
      const i = toCell(m.x), j = toCell(m.z);
      if (!inGrid(i, j) || zone[K(i, j)] !== 5) return false;
      if (this.springAt(p.x, p.z)) return true;
      const floor = heightAt(p.x, p.z);
      return Math.abs(heightAt(m.x, m.z) - floor) > 1.2 || (typeof p.y === 'number' && p.y - floor > 1.5);
    },
    springAt(x, z) {
      const i = toCell(x), j = toCell(z);
      if (!inGrid(i, j) || !springId[K(i, j)]) return null;
      const pad = bigPads[springId[K(i, j)] - 1];
      return Math.abs(x - pad.x) <= pad.half && Math.abs(z - pad.z) <= pad.half ? pad : null;
    },
    blocked(i, j) { return !inGrid(i, j) || grid[K(i, j)] !== FLOOR; },
    solidAt(x, z) { return this.blocked(toCell(x), toCell(z)); },
    // stops bullets and the camera: floors from below, walls and props up to their height
    stopsShot(x, y, z) {
      const i = toCell(x), j = toCell(z);
      if (!inGrid(i, j)) return true;
      const k = K(i, j);
      if (rail[k] && zone[k] === 4) return y < SHAFT_CEIL;   // the glass window and its lintel stop shots all the way up
      return grid[k] === FLOOR ? y < heightAt(x, z) : y < top[k];
    },
    openGate(gate) {
      for (const other of gates) if (other.group === gate.group && !other.open) {
        other.open = true;
        cells(other.x0, other.x1, other.z0, other.z1, (i, j, k) => { grid[k] = FLOOR; });
        scene.remove(other.mesh);
        freeLabels(other.mesh);
      }
    },
    collide(p, r) {
      for (let pass = 0; pass < 2; pass++) {
        const ci = toCell(p.x), cj = toCell(p.z);
        for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
          const x0 = -HALF + i * CELL, z0 = -HALF + j * CELL;
          let bx = x0, bz = z0, bw = CELL;   // the box that pushes: the cell, or just the footprint of a spring pad
          if (inGrid(i, j) && springId[K(i, j)]) { const pd = bigPads[springId[K(i, j)] - 1]; bx = pd.x - pd.half; bz = pd.z - pd.half; bw = pd.size; }
          const nx = Math.max(bx, Math.min(p.x, bx + bw)), nz = Math.max(bz, Math.min(p.z, bz + bw));
          if (!this.blocked(i, j)) {
            // Big Top floors are solid from below: a cell more than 1 unit above the body's feet blocks, like a wall
            if (!inGrid(i, j) || zone[K(i, j)] !== 5 || grid[K(i, j)] !== FLOOR) continue;
            const body = typeof p.y === 'number' ? p.y : heightAt(p.x, p.z);
            if (heightAt(Math.max(bx + 0.01, Math.min(nx, bx + bw - 0.01)), Math.max(bz + 0.01, Math.min(nz, bz + bw - 0.01))) - body <= 1.0) continue;
          }
          const dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
          if (d >= r) continue;
          if (d > 1e-6) { p.x += dx / d * (r - d); p.z += dz / d * (r - d); }
          else {
            const ox = p.x - (bx + bw / 2), oz = p.z - (bz + bw / 2);
            if (Math.abs(ox) > Math.abs(oz)) p.x = bx + bw / 2 + Math.sign(ox || 1) * (bw / 2 + r);
            else p.z = bz + bw / 2 + Math.sign(oz || 1) * (bw / 2 + r);
          }
        }
      }
    },
    // breadth-first distances from the player's cell, used by all monsters
    flow: new Int16Array(size),
    updateFlow(x, z) {
      const f = this.flow.fill(-1);
      const start = toCell(z) * N + toCell(x);
      if (start < 0 || start >= size) return;
      const q = [start];
      f[start] = 0;
      if (noFlow[start]) {
        // the player is on a pad: monsters crowd the nearest ground around it instead
        const si = start % N, sj = (start / N) | 0;
        for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
          if (!inGrid(si + a, sj + b)) continue;
          const n = K(si + a, sj + b);
          if (n !== start && !noFlow[n] && !this.blocked(si + a, sj + b) && f[n] < 0) { f[n] = 0; q.push(n); }
        }
      }
      const hm = k => heightAt(cellMid(k % N), cellMid((k / N) | 0));
      // label-correcting breadth-first search: a tunnel is an extra edge that costs a little more than a step, so a second pass can lower values
      const spread = from => {
        for (let h = from; h < q.length; h++) {
          const k = q[h], i = k % N, j = (k / N) | 0;
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a = i + di, b = j + dj, n = b * N + a;
            if (this.blocked(a, b) || noFlow[n] || (f[n] >= 0 && f[n] <= f[k] + 1)) continue;
            if ((zone[k] === 5 || zone[n] === 5) && Math.abs(hm(k) - hm(n)) > 1.2) continue;   // no walking up a ledge
            f[n] = f[k] + 1;
            q.push(n);
          }
        }
      };
      spread(0);
      for (let pass = 0; pass < 4; pass++) {
        const from = q.length;
        for (const t of tunnels) for (const [u, v] of [[t.a.cell, t.b.cell], [t.b.cell, t.a.cell]]) {
          if (f[u] >= 0 && (f[v] < 0 || f[v] > f[u] + TUNNEL_COST)) { f[v] = f[u] + TUNNEL_COST; q.push(v); }
        }
        if (q.length === from) break;
        spread(from);
      }
    },
  };
  return map;
}
