import * as THREE from '../vendor/three.module.js';
import { tex } from './textures.js';
import { compact } from './optimize.js';
import { makeSculpted } from './sculpted.js';
import { hasProps, prop, propShape } from './props.js';
import { FUNHOUSE_MODELS, buildFunhouse, finishMirage } from './funhouse-models.js';

const geo = {}, mats = {};
export const mat = (c, extra) => {
  const key = c + JSON.stringify(extra || '');
  if (mats[key]) return mats[key];
  const { tex: kind, ...rest } = extra || {};
  const map = kind ? tex(kind) : rest.emissive || rest.transparent ? null : tex('noise');
  return mats[key] = new THREE.MeshLambertMaterial({ color: c, flatShading: true, map, ...rest });
};
const G = {
  box: () => geo.box ||= new THREE.BoxGeometry(1, 1, 1),
  ball: () => geo.ball ||= new THREE.IcosahedronGeometry(0.5, 1),
  cyl: () => geo.cyl ||= new THREE.CylinderGeometry(0.5, 0.5, 1, 7),
  cone: () => geo.cone ||= new THREE.ConeGeometry(0.5, 1, 6),
  dome: () => geo.dome ||= new THREE.SphereGeometry(0.5, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2),
  orb: () => geo.orb ||= new THREE.SphereGeometry(0.5, 16, 12),
  round: () => geo.round ||= new THREE.SphereGeometry(0.5, 11, 8),
  arc: () => geo.arc ||= new THREE.TorusGeometry(0.5, 0.14, 5, 10, Math.PI),
  ring: () => geo.ring ||= new THREE.TorusGeometry(0.5, 0.09, 6, 18),
  pill: () => geo.pill ||= new THREE.CapsuleGeometry(0.5, 1, 4, 12),
};
export function part(parent, shape, color, sx, sy, sz, x = 0, y = 0, z = 0, extra) {
  const m = new THREE.Mesh(G[shape](), mat(color, extra));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  // only sizeable parts throw shadows, which keeps crowds cheap
  m.castShadow = Math.max(sx, sy, sz) > 0.3;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
// All characters face +z.
const eyes = (p, y, z, gap, size = 0.1) => {
  for (const s of [-1, 1]) {
    part(p, 'ball', 0xffffff, size, size * 1.2, size * 0.6, s * gap, y, z);
    part(p, 'ball', 0x1a1410, size * 0.55, size * 0.7, size * 0.4, s * gap, y, z + size * 0.3);
    part(p, 'ball', 0xffffff, size * 0.18, size * 0.18, size * 0.1, s * gap + size * 0.12, y + size * 0.18, z + size * 0.52, { emissive: 0x888888 });
  }
};

// The grip is at the origin and the barrel points along +z. Sculpted in tools/blender/guns.py, or built from simple shapes if that file is missing.
export function makeGun(id) {
  const g = new THREE.Group();
  if (hasProps('gun_' + id)) {
    const { geometry } = prop(g, 'gun_' + id, 0, 0, 0);
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    g.userData.tip = geometry.boundingBox.max.z;   // the end of the barrel
    if (hasProps(`gun_${id}_key_trim`)) g.userData.key = prop(g, `gun_${id}_key_trim`, 0, 0.05, -0.1);   // the popper's wind-up key
    return g;
  }
  const wood = 0x7a4a24, iron = 0x4c5258, dark = 0x2c2e33;
  const box = (c, sx, sy, sz, y, z, x = 0) => part(g, 'box', c, sx, sy, sz, x, y, z);
  const tube = (c, d, len, y, z, x = 0) => { part(g, 'cyl', c, d, len, d, x, y, z).rotation.x = Math.PI / 2; };
  if (id === 'acorn') { box(wood, 0.1, 0.2, 0.12, -0.08, 0); box(iron, 0.14, 0.14, 0.34, 0.06, 0.1); part(g, 'ball', 0x9a6a30, 0.18, 0.18, 0.18, 0, 0.07, -0.08); }
  if (id === 'bramble') { box(dark, 0.14, 0.18, 0.44, 0.04, 0.12); box(0x3d6b34, 0.09, 0.28, 0.1, -0.16, 0.16); tube(iron, 0.08, 0.24, 0.06, 0.45); box(wood, 0.1, 0.18, 0.1, -0.1, -0.06); }
  if (id === 'ironbark') { box(wood, 0.13, 0.16, 0.34, 0, -0.14); box(iron, 0.14, 0.18, 0.4, 0.04, 0.2); box(dark, 0.09, 0.26, 0.13, -0.16, 0.24).rotation.x = -0.25; tube(dark, 0.07, 0.44, 0.07, 0.6); box(wood, 0.15, 0.1, 0.24, 0, 0.5); }
  if (id === 'thunder') { box(wood, 0.14, 0.18, 0.34, -0.02, -0.12); box(iron, 0.18, 0.18, 0.22, 0.02, 0.14); tube(dark, 0.1, 0.56, 0.07, 0.5, -0.055); tube(dark, 0.1, 0.56, 0.07, 0.5, 0.055); box(wood, 0.2, 0.09, 0.2, -0.03, 0.42); }
  if (id === 'longreach') { box(wood, 0.12, 0.17, 0.5, 0, -0.08); tube(iron, 0.07, 0.9, 0.06, 0.6); tube(dark, 0.11, 0.32, 0.18, 0.1); box(dark, 0.05, 0.08, 0.05, 0.11, 0.1); }
  if (id === 'bubble') { box(0xd0663a, 0.2, 0.22, 0.34, 0.02, 0.04); part(g, 'ball', 0x8fe4ff, 0.36, 0.36, 0.36, 0, 0.22, 0.02, { transparent: true, opacity: 0.6 }); tube(0xf0c040, 0.2, 0.3, 0.04, 0.34); tube(0x8fe4ff, 0.26, 0.06, 0.04, 0.5); box(wood, 0.1, 0.2, 0.1, -0.14, -0.04); }
  if (id === 'honey') { box(0x8a5a20, 0.2, 0.22, 0.4, 0, 0.02); part(g, 'ball', 0xffc030, 0.34, 0.34, 0.34, 0, 0.22, 0, { emissive: 0x885500 }); tube(wood, 0.22, 0.34, 0.03, 0.36); box(dark, 0.1, 0.2, 0.1, -0.15, -0.05); }
  if (id === 'spark') { box(dark, 0.14, 0.18, 0.4, 0, 0.06); for (let k = 0; k < 4; k++) tube(0x80d0ff, 0.18 - k * 0.02, 0.05, 0.05, 0.32 + k * 0.1); tube(iron, 0.05, 0.5, 0.05, 0.5); box(wood, 0.1, 0.2, 0.1, -0.14, -0.04); }
  if (id === 'drill') { box(0xc85a30, 0.18, 0.2, 0.44, 0, 0.06); part(g, 'cone', 0xc8ccd4, 0.22, 0.42, 0.22, 0, 0.03, 0.5).rotation.x = Math.PI / 2; box(dark, 0.09, 0.24, 0.12, -0.16, 0); }
  if (id === 'popper') {
    box(wood, 0.1, 0.2, 0.12, -0.1, -0.04);                       // grip
    tube(0xc8964a, 0.16, 0.5, 0.05, 0.28);                        // brass barrel
    tube(0xe8c070, 0.2, 0.05, 0.05, 0.5);                         // rim
    part(g, 'ball', 0xd04030, 0.15, 0.15, 0.15, 0, 0.05, 0.54);   // red cork
    box(0x8a6030, 0.16, 0.16, 0.2, 0.05, 0.02);                   // spring box
    const key = group(g, 0, 0.05, -0.1);                          // wind-up key: spins while winding
    part(key, 'box', 0xf0c850, 0.22, 0.05, 0.03);
    for (const x of [-0.11, 0.11]) part(key, 'ball', 0xf0c850, 0.07, 0.07, 0.04, x, 0, 0);
    g.userData.key = key;
  }
  if (id === 'tripop') {
    const red = 0xe02a3c, cream = 0xfff0d8, gold = 0xf0c040;
    for (let k = 0; k < 4; k++) box(k % 2 ? cream : red, 0.17, 0.2, 0.1, 0.04, 0.02 + k * 0.1);   // candy-striped slide
    for (let k = 0; k < 3; k++) tube(k % 2 ? cream : red, 0.14, 0.09, 0.05, 0.42 + k * 0.09);    // fat striped muzzle
    tube(gold, 0.17, 0.04, 0.05, 0.69);                                                           // gold muzzle ring
    box(gold, 0.19, 0.04, 0.44, 0.15, 0.2);                                                       // gold rib on top
    box(red, 0.1, 0.22, 0.12, -0.1, -0.04).rotation.x = 0.2;                                      // grip
    box(gold, 0.11, 0.04, 0.13, -0.21, -0.07);                                                    // gold grip cap
    part(g, 'ball', 0xffd24a, 0.1, 0.1, 0.1, 0, 0.17, 0.02, { emissive: 0x886600 });              // rear sight bauble
  }
  if (id === 'seltzer') {
    const glassy = { transparent: true, opacity: 0.55 }, silver = 0xd4d8de;
    part(g, 'cyl', 0xa8dcff, 0.2, 0.46, 0.2, 0, 0.15, 0, glassy);                    // the bottle
    part(g, 'ball', 0xa8dcff, 0.2, 0.16, 0.2, 0, 0.4, 0, glassy);                    // rounded shoulder
    part(g, 'cyl', 0xa8dcff, 0.09, 0.14, 0.09, 0, 0.5, 0, glassy);                   // neck
    for (let k = 0; k < 4; k++) part(g, 'cyl', k % 2 ? 0xffffff : 0xe02a3c, 0.215, 0.045, 0.215, 0, 0.06 + k * 0.045, 0);   // red-and-white striped clown label
    part(g, 'cyl', silver, 0.13, 0.1, 0.13, 0, 0.6, 0);                              // silver siphon head
    part(g, 'ball', silver, 0.13, 0.1, 0.13, 0, 0.66, 0);
    tube(silver, 0.05, 0.3, 0.62, 0.15);                                              // spout, pointing forward
    tube(0x8a9098, 0.07, 0.04, 0.62, 0.3);                                            // nozzle tip
    box(silver, 0.035, 0.05, 0.14, 0.7, -0.05);                                       // trigger lever on top
    box(silver, 0.03, 0.14, 0.04, 0.58, 0.07).rotation.x = 0.35;                      // and its bent arm down the front
  }
  if (id === 'comet') { tube(0x5a3a80, 0.3, 0.9, 0.08, 0.2); tube(0xff70d0, 0.34, 0.08, 0.08, 0.64); tube(0xffd83d, 0.34, 0.08, 0.08, -0.2); box(dark, 0.1, 0.22, 0.12, -0.14, 0.06); }
  if (id === 'pinwheel') {
    box(0x5a3a80, 0.2, 0.22, 0.4, 0.0, 0.0);                      // purple body
    box(0x5a3a80, 0.1, 0.2, 0.12, -0.14, -0.04);                  // grip
    part(g, 'cyl', 0xffe040, 0.34, 0.06, 0.34, 0, 0.02, 0.3).rotation.x = Math.PI / 2;   // rear plate of the drum
    const cols = [0xff70d0, 0x7affc0, 0xffe040, 0xff70d0, 0x7affc0];
    cols.forEach((c, k) => {
      const a = k / 5 * Math.PI * 2;
      tube(c, 0.1, 0.34, 0.02 + Math.cos(a) * 0.1, 0.46, Math.sin(a) * 0.1);   // five stubby tubes round a ring
      part(g, 'ball', 0xffffff, 0.07, 0.07, 0.07, Math.sin(a) * 0.1, 0.02 + Math.cos(a) * 0.1, 0.64);   // rocket tips
    });
    tube(0xffe040, 0.34, 0.05, 0.02, 0.62);                       // front ring
  }
  return g;
}

const FLAT = { flatShading: false, map: null };
const INK = 0x120c12;

// Baby-like face: big beady black eyes with a sparkle, rosy cheeks and a happy mouth.
let grumpy = false;
function cuteFace(parent, y, z, gap, size, { mouth = 'smile', drop = 0.75 } = {}) {
  const face = group(parent, 0, y, z);
  const open = [], shut = [], ko = [], lips = [];
  const stroke = (x, yy, zz, dx, dy) => {
    const m = part(face, 'box', INK, Math.hypot(dx, dy) + size * 0.1, size * 0.2, size * 0.14, x, yy, zz, FLAT);
    m.rotation.z = Math.atan2(dy, dx);
    m.visible = false;
    ko.push(m);
  };
  const eye = group(face);
  open.push(eye);
  for (const s of [-1, 1]) {
    part(eye, 'orb', INK, size, size * 1.18, size * 0.6, s * gap, 0, 0, FLAT);
    part(eye, 'orb', 0xffffff, size * 0.34, size * 0.34, size * 0.2, s * gap + size * 0.18, size * 0.27, size * 0.29, { ...FLAT, emissive: 0xffffff });
    part(eye, 'orb', 0xffffff, size * 0.15, size * 0.15, size * 0.1, s * gap - size * 0.18, -size * 0.25, size * 0.3, { ...FLAT, emissive: 0xffffff });
    // happy closed eye: ^
    const closed = part(face, 'arc', INK, size, size * 0.8, size, s * gap, -size * 0.1, size * 0.15, FLAT);
    closed.visible = false;
    shut.push(closed);
    // squeezed eyes: > on one side, < on the other
    for (const v of [-1, 1]) stroke(s * gap, v * size * 0.24, size * 0.34, s * size * 0.78, v * size * 0.48);
    part(face, 'orb', 0xff8fa8, size * 0.8, size * 0.45, size * 0.25, s * (gap + size * 0.62), -size * drop, -size * 0.12, { ...FLAT, emissive: 0x55202a });
  }
  if (mouth === 'smile') {
    const lip = part(face, 'arc', INK, size * 0.52, size * 0.45, size * 0.5, 0, -size * drop, size * 0.12, FLAT);
    lip.rotation.z = Math.PI;
    lips.push(lip);
  }
  if (mouth === 'open') {
    lips.push(part(face, 'orb', 0x5a1a24, size * 0.6, size * 0.45, size * 0.25, 0, -size * drop - 0.02, size * 0.05, FLAT));
    lips.push(part(face, 'orb', 0xff8090, size * 0.36, size * 0.18, size * 0.2, 0, -size * drop - size * 0.14, size * 0.13, FLAT));
  }
  // the w-shaped mouth
  for (const s of [-1, 1]) {
    const w = part(face, 'arc', INK, size * 0.42, size * 0.45, size * 0.7, s * size * 0.2, -size * drop, size * 0.22, FLAT);
    w.rotation.z = Math.PI;
    w.visible = false;
    ko.push(w);
  }
  if (grumpy) {
    for (const s of [-1, 1]) part(face, 'box', INK, size * 1.15, size * 0.24, size * 0.16, s * gap, size * 0.82, size * 0.34, FLAT).rotation.z = s * 0.5;
    for (const l of lips) l.visible = false;
    for (const w of ko.slice(-2)) { w.visible = true; ko.splice(ko.indexOf(w), 1); }
  }
  return { open, shut, ko, lips };
}

const SCALES = { king: 3, jellykid: 0.55, slime: 1.75, slimemid: 1.05, slimekid: 0.55, kingslime: 3.2, matryoshkamid: 0.75, matryoshkakid: 0.52, gumball: 1.7, ticktock: 1.75, mirage: 1.5, mirageclone: 1.5 };

const mirrorShapes = () => hasProps('mirror_spark') && propShape;   // Mirage's shine

// Returns a root plus the pieces the animator moves. Sizes are in world units.
export function makeMonster(id) {
  grumpy = id.startsWith('g-');
  const type = id.replace('g-', '');
  const sculpted = makeSculpted(id);
  if (sculpted) {
    sculpted.scale = SCALES[type] || 1;
    sculpted.root.scale.setScalar(sculpted.scale);
    if (type === 'mirage' || type === 'mirageclone') finishMirage(sculpted, type === 'mirage', mirrorShapes());
    return sculpted;
  }
  const root = new THREE.Group();
  const body = group(root);
  const rig = { root, body, cap: null, ears: [], feet: [], arms: [], tail: null, eyes: null };
  const soft = { flatShading: false };
  const foot = (color, x, z, sx = 0.28, sy = 0.18, sz = 0.36, y = 0.07) => {
    const f = group(root, x, y, z);
    part(f, 'round', color, sx, sy, sz, 0, 0, 0, soft).castShadow = false;
    rig.feet.push(f);
  };

  if (type === 'puffcap' || type === 'king') {
    const capColor = type === 'king' ? 0xf0b838 : 0xb796e8;
    part(body, 'round', 0xfff0d4, 0.9, 0.84, 0.86, 0, 0.45, 0, soft);
    const cap = rig.cap = group(body, 0, 0.74, 0);
    part(cap, 'dome', capColor, 1.36, 1.12, 1.36, 0, 0, 0, soft);
    part(cap, 'round', 0xf0dcb8, 1.3, 0.16, 1.3, 0, 0.0, 0, soft);
    for (const [x, y, z] of [[0.34, 0.4, 0.38], [-0.44, 0.36, 0.2], [0.04, 0.55, -0.08], [-0.16, 0.34, -0.5], [0.44, 0.3, -0.34]]) part(cap, 'round', 0xfffaf0, 0.24, 0.13, 0.24, x, y, z, soft);
    rig.eyes = cuteFace(body, 0.49, 0.4, 0.17, 0.17, { mouth: type === 'king' ? 'open' : 'smile' });
    for (const s of [-1, 1]) foot(0xf0dcb8, s * 0.22, 0.1);
    if (type === 'king') for (let i = 0; i < 5; i++) part(cap, 'cone', 0xffe060, 0.16, 0.34, 0.16, Math.cos(i * 1.257) * 0.22, 0.68, Math.sin(i * 1.257) * 0.22, { emissive: 0x665500 });
  } else if (type === 'cottonsheep') {
    // a cotton candy sheep: a long, woolly body on four legs, a small cream face, floppy ears and a puff of a tail
    const pink = 0xffb6da, blue = 0xa8dcff, white = 0xfff4fa, cream = 0xffe9d6;
    part(body, 'round', pink, 1.0, 0.84, 1.2, 0, 0.62, -0.05, soft);                       // the woolly body
    for (const [x, y, z, c, s2] of [
      [0.42, 0.62, 0.3, blue, 0.55], [-0.42, 0.62, 0.3, white, 0.55], [0.46, 0.6, -0.25, white, 0.58], [-0.46, 0.6, -0.25, blue, 0.58],
      [0.3, 0.98, 0.15, white, 0.52], [-0.3, 0.98, 0.15, blue, 0.52], [0, 1.02, -0.3, blue, 0.6], [0.28, 0.98, -0.42, pink, 0.46], [-0.28, 0.98, -0.42, white, 0.46],
      [0.3, 0.3, 0.05, blue, 0.46], [-0.3, 0.3, 0.05, white, 0.46], [0, 0.55, -0.62, white, 0.55],
    ]) part(body, 'round', c, s2, s2 * 0.86, s2, x, y, z, soft);
    // the head sits out front, with a fluffy fringe
    part(body, 'round', cream, 0.62, 0.58, 0.56, 0, 0.74, 0.62, soft);
    part(body, 'round', white, 0.5, 0.3, 0.42, 0, 1.02, 0.5, soft);
    part(body, 'round', blue, 0.28, 0.22, 0.26, 0.14, 1.12, 0.48, soft);
    for (const s of [-1, 1]) {
      const ear = group(body, s * 0.3, 0.84, 0.58);
      part(ear, 'round', 0xffc4b0, 0.3, 0.14, 0.2, s * 0.14, -0.04, 0, soft);
      rig.ears.push(ear);
      for (const z of [0.32, -0.34]) part(body, 'cyl', 0xf4cdb8, 0.15, 0.34, 0.15, s * 0.26, 0.2, z, soft);   // legs
      for (const z of [0.32, -0.34]) foot(0x7a5a5a, s * 0.26, z, 0.2, 0.14, 0.24, 0.06);
    }
    rig.eyes = cuteFace(body, 0.76, 0.84, 0.15, 0.15, { mouth: 'smile' });
    rig.tail = group(body, 0, 0.7, -0.7);
    part(rig.tail, 'round', white, 0.34, 0.3, 0.34, 0, 0, -0.04, soft);
    rig.cap = group(body, 0, 1.0, 0.0);                     // a tuft of candy floss that wobbles as it hops
    part(rig.cap, 'round', pink, 0.4, 0.3, 0.4, 0, 0.12, 0, soft);
  } else if (type === 'bramble') {
    part(body, 'round', 0xffeacc, 0.84, 0.86, 0.8, 0, 0.45, 0, soft);
    const cap = rig.cap = group(body, 0, 0.74, 0);
    part(cap, 'dome', 0x3fb0a4, 1.16, 0.96, 1.16, 0, 0, 0, soft);
    part(cap, 'round', 0xf0dcb8, 1.1, 0.14, 1.1, 0, 0, 0, soft);
    part(cap, 'cone', 0xfff6dc, 0.2, 0.36, 0.2, 0, 0.6, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      part(cap, 'cone', 0xfff6dc, 0.15, 0.26, 0.15, Math.cos(a) * 0.45, 0.3, Math.sin(a) * 0.45).rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    }
    rig.eyes = cuteFace(body, 0.48, 0.37, 0.16, 0.16, { mouth: 'open' });
    for (const s of [-1, 1]) foot(0xf0dcb8, s * 0.2, 0.1, 0.24, 0.16, 0.32);
  } else if (type === 'jelly' || type === 'jellykid') {
    const c = 0xff9ccc, clear = { transparent: true, opacity: 0.88, flatShading: false };
    part(body, 'round', c, 1.04, 0.86, 0.98, 0, 0.44, 0, clear);
    for (const s of [-1, 1]) {
      const ear = group(body, s * 0.2, 0.78, -0.05);
      part(ear, 'round', c, 0.22, 0.66, 0.17, 0, 0.3, 0, clear);
      part(ear, 'round', 0xffd0e4, 0.1, 0.42, 0.06, 0, 0.32, 0.08, soft);
      rig.ears.push(ear);
    }
    rig.eyes = cuteFace(body, 0.5, 0.465, 0.18, 0.17);
    rig.tail = part(body, 'round', 0xffe4f0, 0.26, 0.26, 0.26, 0, 0.36, -0.52, soft);
  } else if (type === 'puffbee') {
    part(body, 'round', 0xffd23c, 0.86, 0.78, 0.82, 0, 0.5, 0, soft);
    for (const [z, r] of [[-0.14, 0.82], [-0.3, 0.64]]) part(body, 'ring', 0x4a3020, r, r * 0.92, 1.2, 0, 0.5, z);
    part(body, 'cone', 0x4a3020, 0.14, 0.22, 0.14, 0, 0.5, -0.5).rotation.x = -Math.PI / 2;
    rig.wings = [-1, 1].map(s => {
      const wing = group(body, s * 0.2, 0.84, -0.12);
      part(wing, 'round', 0xe8fbff, 0.56, 0.06, 0.34, s * 0.26, 0.08, 0, { transparent: true, opacity: 0.75, flatShading: false });
      return wing;
    });
    for (const s of [-1, 1]) {
      part(body, 'cyl', 0x4a3020, 0.035, 0.28, 0.035, s * 0.15, 0.96, 0.14).rotation.z = -s * 0.4;
      part(body, 'round', 0x4a3020, 0.11, 0.11, 0.11, s * 0.21, 1.1, 0.14, soft);
    }
    rig.eyes = cuteFace(body, 0.55, 0.385, 0.16, 0.16);
  } else if (type === 'snowdrop') {
    part(body, 'round', 0xeaf8ff, 0.88, 0.62, 0.84, 0, 0.33, 0, soft);
    part(body, 'round', 0xf6fcff, 0.82, 0.74, 0.8, 0, 0.84, 0, soft);
    rig.cap = group(body, 0, 1.18, 0);
    part(rig.cap, 'cone', 0xbfe4ff, 0.3, 0.36, 0.3, 0, 0.12, 0, soft);
    part(rig.cap, 'round', 0xffffff, 0.14, 0.14, 0.14, 0, 0.32, 0, soft);
    part(body, 'ring', 0xe0505c, 0.7, 0.68, 1.1, 0, 0.55, 0).rotation.x = Math.PI / 2;
    part(body, 'box', 0xe0505c, 0.17, 0.36, 0.08, 0.22, 0.38, 0.39).rotation.z = 0.2;
    for (const s of [-1, 1]) {
      part(body, 'round', 0xe0505c, 0.24, 0.22, 0.24, s * 0.48, 0.42, 0.1, soft);
      foot(0xbfe4ff, s * 0.2, 0.12, 0.24, 0.16, 0.3);
    }
    rig.eyes = cuteFace(body, 0.88, 0.385, 0.15, 0.15, { mouth: 'open' });
  } else if (type === 'peekamole') {
    part(body, 'round', 0xa9744f, 0.96, 0.98, 0.9, 0, 0.52, 0, soft);
    part(body, 'round', 0xe8c4a0, 0.5, 0.34, 0.2, 0, 0.32, 0.37, soft);
    part(body, 'round', 0xff8fa8, 0.2, 0.14, 0.14, 0, 0.52, 0.47, soft);
    for (const s of [-1, 1]) {
      part(body, 'round', 0xffb8a8, 0.28, 0.2, 0.22, s * 0.42, 0.34, 0.28, soft);
      foot(0xffb8a8, s * 0.24, 0.14, 0.26, 0.14, 0.34);
    }
    rig.cap = group(body, 0, 0.94, 0);
    part(rig.cap, 'cyl', 0xd2693c, 0.56, 0.28, 0.56, 0, 0.1, 0);
    part(rig.cap, 'cyl', 0xe07c4c, 0.66, 0.09, 0.66, 0, 0.0, 0);
    part(rig.cap, 'cyl', 0x5a8a30, 0.05, 0.22, 0.05, 0, 0.35, 0);
    for (let i = 0; i < 5; i++) part(rig.cap, 'round', 0xfff0f6, 0.16, 0.08, 0.16, Math.cos(i * 1.257) * 0.11, 0.48, Math.sin(i * 1.257) * 0.11, soft);
    part(rig.cap, 'round', 0xffd23c, 0.11, 0.11, 0.11, 0, 0.5, 0, soft);
    rig.eyes = cuteFace(body, 0.68, 0.42, 0.17, 0.14, { mouth: 'none', drop: 2.7 });
    rig.mound = group(root);
    part(rig.mound, 'dome', 0x8a5a30, 1.1, 0.8, 1.1);
    for (let i = 0; i < 5; i++) part(rig.mound, 'ball', 0x6a4426, 0.24, 0.18, 0.24, Math.cos(i * 1.257) * 0.6, 0.06, Math.sin(i * 1.257) * 0.6);
    rig.mound.visible = false;
  } else if (type === 'kingslime') {
    const c = 0x5fd8a0, clear = { transparent: true, opacity: 0.86, flatShading: false };
    part(body, 'round', c, 1.14, 0.9, 1.06, 0, 0.45, 0, clear);
    part(body, 'round', c, 1.34, 0.34, 1.24, 0, 0.17, 0, clear);
    rig.cap = group(body, 0, 0.86, 0);
    part(rig.cap, 'cyl', 0xf6c63c, 0.46, 0.14, 0.46, 0, 0.06, 0, { emissive: 0x664400 });
    for (let i = 0; i < 6; i++) {
      part(rig.cap, 'cone', 0xf6c63c, 0.13, 0.22, 0.13, Math.cos(i * 1.047) * 0.19, 0.22, Math.sin(i * 1.047) * 0.19, { emissive: 0x664400 });
      part(rig.cap, 'round', i % 2 ? 0xff5070 : 0x50b0ff, 0.07, 0.07, 0.07, Math.cos(i * 1.047 + 0.5) * 0.235, 0.07, Math.sin(i * 1.047 + 0.5) * 0.235, soft);
    }
    part(body, 'round', 0xe0fff0, 0.2, 0.13, 0.08, -0.27, 0.74, 0.31, { flatShading: false, emissive: 0x337755 });
    rig.eyes = cuteFace(body, 0.5, 0.515, 0.2, 0.18, { mouth: 'open' });
  } else if (type.startsWith('slime')) {
    const c = 0x8ee878, clear = { transparent: true, opacity: 0.86, flatShading: false };
    part(body, 'round', c, 1.14, 0.9, 1.06, 0, 0.45, 0, clear);
    part(body, 'round', c, 1.3, 0.34, 1.2, 0, 0.17, 0, clear);
    rig.cap = group(body, 0, 0.84, 0);
    part(rig.cap, 'cone', c, 0.42, 0.42, 0.42, 0, 0.16, 0, clear);
    part(rig.cap, 'round', c, 0.13, 0.13, 0.13, 0, 0.38, 0, clear);
    part(body, 'round', 0xe8ffd8, 0.22, 0.14, 0.08, -0.25, 0.76, 0.3, { flatShading: false, emissive: 0x446633 });
    rig.eyes = cuteFace(body, 0.5, 0.515, 0.2, 0.18, { mouth: 'open' });
  } else if (type === 'piglet') {
    // Snuffle: a round apricot piglet with a caramel saddle patch and a sprout on top
    const skin = 0xffc49c;
    part(body, 'round', skin, 0.98, 0.84, 1.0, 0, 0.55, -0.04, soft);
    part(body, 'round', 0xc87848, 0.7, 0.3, 0.6, 0, 0.87, -0.2, soft);
    part(body, 'round', 0xff9c88, 0.34, 0.24, 0.16, 0, 0.45, 0.47, soft);
    for (const s of [-1, 1]) {
      part(body, 'orb', 0x8a3a34, 0.06, 0.1, 0.04, s * 0.07, 0.45, 0.555, FLAT);
      const ear = group(body, s * 0.3, 0.88, 0.14);
      part(ear, 'cone', skin, 0.3, 0.36, 0.14, s * 0.04, 0.14, 0, soft).rotation.z = -s * 0.45;
      part(ear, 'cone', 0xff9c88, 0.15, 0.2, 0.06, s * 0.05, 0.12, 0.07, soft).rotation.z = -s * 0.45;
      rig.ears.push(ear);
      for (const z of [0.22, -0.28]) foot(0xe09870, s * 0.25, z, 0.22, 0.28, 0.24, 0.13);
    }
    rig.eyes = cuteFace(body, 0.66, 0.43, 0.19, 0.15, { mouth: 'none', drop: 2.4 });
    const lip = part(body, 'arc', INK, 0.12, 0.1, 0.1, 0, 0.29, 0.44, FLAT);
    lip.rotation.z = Math.PI;
    rig.eyes.lips.push(lip);
    rig.tail = group(body, 0, 0.62, -0.54);
    part(rig.tail, 'arc', 0xe09870, 0.22, 0.22, 0.3, 0, 0.06, -0.02, soft);
    part(body, 'cyl', 0x5a8a30, 0.05, 0.2, 0.05, 0, 1.06, 0.1);
    for (const s of [-1, 1]) part(body, 'round', 0x7cc44a, 0.22, 0.06, 0.13, s * 0.1, 1.16, 0.1, soft).rotation.z = s * 0.4;
  } else if (type === 'stump') {
    part(body, 'cyl', 0x9a6a40, 0.98, 1.16, 0.98, 0, 0.74, 0, { tex: 'planks' });
    part(body, 'cyl', 0xe8c488, 0.9, 0.05, 0.9, 0, 1.33, 0);
    part(body, 'cyl', 0xbc925a, 0.46, 0.06, 0.46, 0, 1.34, 0);
    for (let i = 0; i < 6; i++) part(body, 'cone', 0x7a5030, 0.28, 0.4, 0.28, Math.cos(i * 1.047) * 0.45, 0.24, Math.sin(i * 1.047) * 0.45);
    for (const s of [-1, 1]) {
      foot(0x7a5030, s * 0.3, 0.1, 0.34, 0.26, 0.44, 0.1);
      const armPivot = group(body, s * 0.48, 0.86, 0);
      part(armPivot, 'round', 0x9a6a40, 0.2, 0.52, 0.2, s * 0.08, -0.2, 0, soft);
      part(armPivot, 'round', 0x7cc44a, 0.22, 0.12, 0.18, s * 0.1, -0.46, 0, soft);
      rig.arms.push(armPivot);
    }
    rig.cap = group(body, 0.18, 1.38, -0.08);
    part(rig.cap, 'cyl', 0x5a8a30, 0.06, 0.24, 0.06, 0, 0.1, 0);
    for (const s of [-1, 1]) part(rig.cap, 'round', 0x7cc44a, 0.3, 0.08, 0.18, s * 0.14, 0.24, 0, soft).rotation.z = s * 0.35;
    rig.eyes = cuteFace(body, 0.9, 0.47, 0.19, 0.18);
  } else if (FUNHOUSE_MODELS.has(type)) {
    buildFunhouse(type, { root, body, rig, group, part, foot, face: cuteFace, soft });
  }
  rig.scale = SCALES[type] || 1;
  root.scale.setScalar(rig.scale);
  if (grumpy) root.traverse(o => {
    // deeper, duskier colours (faces stay as they are)
    if (!o.isMesh || [INK, 0xffffff].includes(o.material.color.getHex())) return;
    o.material = dusk(o.material);
  });
  // pieces that are shown, hidden or moved on their own stay separate
  compact(root, id, new Set([...rig.eyes.shut, ...rig.eyes.ko, ...rig.eyes.lips, rig.tail]));
  if (type === 'mirage' || type === 'mirageclone') finishMirage(rig, type === 'mirage', mirrorShapes());   // after compact: these pieces animate on their own
  return rig;
}

const dusked = new Map();
function dusk(material) {
  if (!dusked.has(material)) {
    const m = material.clone();
    m.color.multiply(new THREE.Color(0xa890c8));
    dusked.set(material, m);
  }
  return dusked.get(material);
}

// free the pictures of the labels in an object that is being thrown away
export function freeLabels(object) {
  object.traverse(o => { if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } });
}

export function label(text, color = '#ffe9a8') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const x = c.getContext('2d');
  x.font = 'bold 40px Verdana';
  x.textAlign = 'center';
  const size = Math.min(40, 40 * 490 / x.measureText(text).width);
  x.font = `bold ${size}px Verdana`;
  x.lineWidth = 8; x.strokeStyle = '#000';
  x.strokeText(text, 256, 62);
  x.fillStyle = color;
  x.fillText(text, 256, 62);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
  s.scale.set(4, 0.75, 1);
  return s;
}
