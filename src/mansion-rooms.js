// The sculpted furniture of the mansion's Basement, Pendulum Shaft, Big Top and Bunker (tools/blender/mansion_b.py).
// mansion.js decides where things are, what blocks and how they move, and draws a simpler version if a file is missing.
import * as THREE from '../vendor/three.module.js';
import { hasProps, prop } from './props.js';
import { joined, clockParts } from './mansion-shell.js';

// the pieces come from three files: this one's own, mansion_a's clocks, and lamps and wares from the town's Hollow
export const hasRooms = () => ['pendbob', 'candypillar', 'hanglamp_trim'].every(hasProps);

// ---------- Basement ----------
// lanterns on two open sides of a maze pillar at (x, z), or on its only one; open(dx, dz) asks about a neighbour
export function pillarLamps(g, x, y, z, color, open) {
  const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]], free = [0, 1, 2, 3].filter(k => open(...sides[k]));
  for (const k of new Set([free[0], free[free.length - 1]])) {
    if (k === undefined) continue;
    const [dx, dz] = sides[k];
    prop(g, 'cellarlamp_trim', x + dx * 1.004, y, z + dz * 1.004, color).rotation.y = k * Math.PI / 2;
  }
}

// ---------- Pendulum Shaft ----------
export function shaftWindow(g, y) {
  for (const [piece, h] of [['lintel', 13.5], ['windowbars_trim', y]]) prop(g, piece, 30, h, 15).rotation.y = Math.PI / 2;
}
const BRASS = { 0xd0a040: 0xffbe4c, 0xb88830: 0xf0a040, 0xe0b850: 0xffd06a };   // the simple look's colours -> tints for painted brass
export function cog(parent, r, color, teeth) {
  const wheel = prop(parent, `cog${teeth}`, 0, 0, 0, BRASS[color]);
  wheel.scale.set(r, r, 1);
  return wheel;
}
// the wheel at the ceiling stays, the rod and the bob with its two clocks swing
export function pendulum(root, swing, length, hands) {
  prop(root, 'pendpivot', 0, 0, 0);
  joined(swing, g => {
    prop(g, 'pendrod', 0, 0, 0).scale.y = length - 1.6;
    prop(g, 'pendbob', 0, -length, 0);
    clockParts(g, 1, hands, 0, -length, 1.2);
    const front = g.children.length;
    clockParts(g, 1, hands, 0, -length, -1.2);
    for (const m of g.children.slice(front)) m.rotation.y = Math.PI;
  }).castShadow = true;
}

// ---------- Big Top ----------
// a spring pad: its post reaches down `deep` from the pad's top; the coil and the drum are squashed by the game
export function springPad(group, coil, drum, deep, color) {
  joined(group, g => {
    const post = prop(g, 'padpost', 0, -deep, 0, color);
    post.scale.y = deep - 1.4;
    prop(g, 'padfoot', 0, -deep, 0);
    prop(g, 'padcap', 0, -1.4, 0);
  }).castShadow = true;
  prop(coil, 'padcoil_trim', 0, 0, 0);
  prop(drum, 'paddrum', 0, 0, 0);
}

// beams of light: clear at the edges and towards the floor
const light = new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0xffffff, vertexColors: true, transparent: true, depthWrite: false });
light.onBeforeCompile = s => {
  s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= vColor.rgb;
      float facing = abs(dot(normal, normalize(vViewPosition)));
      diffuseColor.a *= facing * facing;`);
};
// a stage lamp under the tent at height y and its beam
export function spotlight(still, beams, x, y, z, color) {
  prop(still, 'spotlight_trim', x, y, z, color);
  const beam = prop(beams, 'lightbeam_trim', x, y - 15, z, color);
  beam.material = light;
  beam.receiveShadow = false;
  return beam;
}

// ---------- Bunker ----------
const log = (g, x, y, z, length, turn = 0, thick = 1) => { const m = prop(g, 'cavelog', x, y, z); m.rotation.y = turn; m.scale.set(length, thick, thick); return m; };
const strap = (g, x, y, z, turn = 0) => { prop(g, 'logstrap_trim', x, y, z).rotation.y = turn; };
const LAMPS = 1.4;   // how much larger than in the Hollow's mine
// timbers across the cave at x: two posts, a log and two braces; and perhaps a lantern at z = lamp
export function caveArch(g, x, y, lamp) {
  for (const s of [-1, 1]) {
    const post = prop(g, 'cavepost', x, y, 140 + s * 11.65);
    post.rotation.y = x + s;
    log(g, x, y + 5.6, 140 + s * 10.8, 2.3, Math.PI / 2, 0.7).rotation.set(s * 0.7, Math.PI / 2, 0, 'XYZ');
    strap(g, x, y + 6.3, 140 + s * 9.6, Math.PI / 2);
  }
  log(g, x, y + 6.3, 140, 24, Math.PI / 2);
  if (lamp === undefined) return;
  strap(g, x, y + 6.3, lamp, Math.PI / 2);
  prop(g, 'hanglamp_trim', x, y + 6.05 - 4.1 * LAMPS, lamp).scale.setScalar(LAMPS);
}
// the frame of a passage from x0 to x1
export function caveDoor(g, x0, x1, y, z) {
  for (const x of [x0 + 0.4, x1 - 0.4]) { prop(g, 'cavepost', x, y, z).scale.y = 6.2 / 6.4; strap(g, x, y + 5.9, z); }
  log(g, (x0 + x1) / 2, y + 5.9, z, x1 - x0, 0, 1.05);
}
export function crate(g, x, y, z, size = 2, turn = 0, wares) {
  const m = prop(g, 'cavecrate', x, y, z);
  m.scale.setScalar(size / 2); m.rotation.y = turn;
  if (wares) prop(g, wares, x, y + size * 0.96 - 1.18 * 1.5, z).scale.setScalar(1.5);
}
export function sandbags(g, x, y, z, w) {
  for (let b = 0; b < w / 2; b++) for (const [dy, off] of [[0, 0], [0.68, 0.5]]) {
    const bag = prop(g, 'sandbag', x - w / 2 + 1 + b * 2 + off * (b < w / 2 - 1 ? 1 : 0), y + dy, z + (dy ? -0.08 : 0.05));
    bag.rotation.y = Math.sin(x + b * 5 + dy * 9) * 0.1;
  }
}
const GLOWS = [0x8ff0d0, 0xffb0e4, 0xffd890];
export function boulders(g, x, y, z) {
  prop(g, 'caverock', x, y, z).rotation.y = x * 1.7;
  prop(g, 'glowcaps_trim', x, y, z, GLOWS[Math.abs(x) % 3]).scale.setScalar(1.08);
}
export function stone(g, x, y, z, r, n) {
  const m = prop(g, 'cavestone_trim', x, y, z);
  m.scale.set(r * 1.6, r * 1.3, r * 1.5); m.rotation.y = n * 2.4;
}
// a root out of the ceiling at y; w x d thick, reaching h down
export function root(g, x, y, z, w, h, d, n) {
  const m = prop(g, 'caveroot_trim', x, y, z);
  m.scale.set(w * 1.3, h, d * 1.3); m.rotation.y = n * 2.4;
}
export function mound(g, x, y, z) { prop(g, 'cavemound_trim', x, y, z).rotation.y = x; }
