import * as THREE from '../vendor/three.module.js';

// Funhouse Mansion monster models. makeMonster (models.js) hands over its helpers in `k`; each builder
// fills in `k.rig` (eyes, ears, feet, arms, cap, tail) the way the Shroom Town models do, and puts the
// pieces funhouse.js animates (wind-up key, ruff, honk cone, ...) into `rig.fun`.
// Every model stands on y = 0 and faces +z; the game places the root at map.heightAt.

export const FUNHOUSE_MODELS = new Set(['clockmouse', 'clownsnuffle', 'matryoshka', 'matryoshkamid', 'matryoshkakid', 'tintock', 'gumball', 'flutterbook', 'piejester', 'jackbox', 'ticktock', 'mirage', 'mirageclone']);

// painted shells of the three nesting dolls: [scarf, dress]
export const DOLL_PAINT = { matryoshka: [0xe0463c, 0x2f6fd0], matryoshkamid: [0xf0b030, 0xd8483c], matryoshkakid: [0x3fae7a, 0xf0b030] };

export function buildFunhouse(type, k) {
  ({ clockmouse, clownsnuffle, matryoshka: doll, matryoshkamid: doll, matryoshkakid: doll, tintock, gumball, flutterbook, piejester, jackbox, ticktock: clockBoss, mirage: mirror, mirageclone: mirror })[type](type, k);
}

function clockmouse(_, { body, rig, group, part, foot, face, soft }) {
  const fur = 0xcfc4e8, pink = 0xffa8c4, brass = 0xe8b838, cream = 0xfff2e0;
  part(body, 'round', fur, 0.92, 0.86, 0.86, 0, 0.46, 0, soft);
  part(body, 'round', cream, 0.5, 0.4, 0.2, 0, 0.34, 0.34, soft);                          // tummy with a tiny clock face
  part(body, 'box', 0x4a3a5a, 0.035, 0.14, 0.02, 0, 0.4, 0.45);
  part(body, 'box', 0x4a3a5a, 0.12, 0.035, 0.02, 0.05, 0.36, 0.45);
  part(body, 'round', pink, 0.11, 0.08, 0.08, 0, 0.5, 0.45, soft);                         // nose
  for (const s of [-1, 1]) {
    const ear = group(body, s * 0.36, 0.84, -0.02);                                         // big round ears
    part(ear, 'round', fur, 0.5, 0.5, 0.12, s * 0.05, 0.12, 0, soft);
    part(ear, 'round', pink, 0.34, 0.34, 0.1, s * 0.05, 0.12, 0.04, soft);
    rig.ears.push(ear);
    foot(pink, s * 0.2, 0.1, 0.22, 0.15, 0.3);
  }
  rig.eyes = face(body, 0.56, 0.4, 0.2, 0.15, { mouth: 'smile' });
  rig.tail = group(body, 0, 0.28, -0.44);
  part(rig.tail, 'arc', pink, 0.34, 0.34, 0.3, 0, 0.1, -0.05, soft);
  // the wind-up key on its back: a brass butterfly that spins
  const key = group(body, 0, 0.62, -0.46);
  part(key, 'cyl', brass, 0.06, 0.26, 0.06, 0, 0, -0.1, { emissive: 0x4a3200 }).rotation.x = Math.PI / 2;
  part(key, 'box', brass, 0.44, 0.07, 0.06, 0, 0, -0.24, { emissive: 0x4a3200 });
  for (const s of [-1, 1]) part(key, 'ring', brass, 0.34, 0.34, 0.34, s * 0.2, 0, -0.24, { emissive: 0x4a3200 });
  rig.fun = { key };
}

function clownsnuffle(_, { root, body, rig, group, part, foot, face, soft }) {
  const skin = 0xffc4d0, red = 0xe83a48, white = 0xfff8f0, blue = 0x4a8ae8, yellow = 0xffd23c, orange = 0xff8a3c;
  part(body, 'round', skin, 0.98, 0.84, 1.0, 0, 0.55, -0.04, soft);
  for (const s of [-1, 1]) {
    part(body, 'round', orange, 0.3, 0.28, 0.3, s * 0.46, 0.8, -0.06, soft);                // puffy clown hair
    const ear = group(body, s * 0.3, 0.9, 0.14);
    part(ear, 'cone', skin, 0.28, 0.34, 0.14, s * 0.04, 0.14, 0, soft).rotation.z = -s * 0.45;
    rig.ears.push(ear);
    for (const z of [0.22, -0.28]) foot(0xf0a0b0, s * 0.25, z, 0.22, 0.28, 0.24, 0.13);
  }
  rig.cap = group(body, 0, 1.0, -0.06);                                                       // party hat
  part(rig.cap, 'cone', red, 0.34, 0.46, 0.34, 0, 0.2, 0, soft);
  part(rig.cap, 'round', yellow, 0.14, 0.14, 0.14, 0, 0.46, 0, soft);
  part(rig.cap, 'ring', white, 0.3, 0.3, 0.3, 0, 0.1, 0, soft).rotation.x = Math.PI / 2;
  // the ruffled clown collar, a ring of white puffs with coloured dots
  const ruff = group(body, 0, 0.2, 0);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, x = Math.sin(a) * 0.5, z = Math.cos(a) * 0.5;
    part(ruff, 'round', white, 0.3, 0.26, 0.3, x, 0, z, soft);
    part(ruff, 'round', [red, blue, yellow][i % 3], 0.1, 0.1, 0.1, x * 1.16, 0.06, z * 1.16, soft);
  }
  part(body, 'round', red, 0.24, 0.24, 0.24, 0, 0.52, 0.5, { ...soft, emissive: 0x551111 });   // the red ball nose
  part(body, 'round', 0xffffff, 0.07, 0.07, 0.05, -0.05, 0.58, 0.6, { ...soft, emissive: 0xffffff });
  rig.eyes = face(body, 0.74, 0.43, 0.2, 0.15, { mouth: 'none', drop: 2.4 });
  const grin = part(body, 'arc', red, 0.34, 0.3, 0.12, 0, 0.42, 0.47, soft);
  grin.rotation.z = Math.PI;
  rig.eyes.lips.push(grin);
  part(body, 'box', blue, 0.09, 0.09, 0.03, -0.2, 0.9, 0.44, soft).rotation.z = Math.PI / 4;   // painted diamond
  rig.tail = group(body, 0, 0.62, -0.54);
  part(rig.tail, 'arc', 0xf0a0b0, 0.22, 0.22, 0.3, 0, 0.06, -0.02, soft);
  // the honk: a see-through cone, shown while the state is 'honk'
  const cone = group(root, 0, 0.5, 0.45);
  const shape = part(cone, 'cone', 0xffe070, 4.6, 4, 4.6, 0, 0, 2.0, { transparent: true, opacity: 0.32, emissive: 0xffc030, flatShading: false, depthWrite: false });
  shape.rotation.x = -Math.PI / 2;
  shape.castShadow = false;
  cone.visible = false;
  rig.fun = { ruff, cone };
}

function doll(type, { body, rig, group, part, foot, face, soft }) {
  const [scarf, dress] = DOLL_PAINT[type], cream = 0xfff0d4, gold = 0xf0c040;
  part(body, 'round', dress, 0.95, 0.86, 0.9, 0, 0.46, 0, soft);                           // the lower shell
  part(body, 'round', 0xffe2c4, 0.82, 0.74, 0.78, 0, 1.0, 0, soft);                        // the head
  part(body, 'ring', gold, 0.86, 0.86, 0.86, 0, 0.78, 0, { emissive: 0x4a3600 }).rotation.x = Math.PI / 2;   // the seam it cracks along
  part(body, 'round', cream, 0.56, 0.6, 0.2, 0, 0.44, 0.36, soft);                          // painted apron
  for (const [x, y, c] of [[0, 0.54, 0xe8453c], [-0.14, 0.38, 0x3a78d0], [0.14, 0.38, 0xf0b030], [0, 0.28, 0xe8453c]]) {
    part(body, 'round', c, 0.13, 0.13, 0.06, x, y, 0.45, soft);
    part(body, 'round', 0x3fae4a, 0.08, 0.05, 0.04, x + 0.09, y - 0.06, 0.45, soft);
  }
  const head = group(body, 0, 1.1, -0.08);                                                    // headscarf
  part(head, 'dome', scarf, 0.94, 0.8, 0.92, 0, 0, 0, soft);
  for (const [x, y, z, c] of [[0.3, 0.2, 0.12, 0xffffff], [-0.3, 0.2, 0.12, 0xffd23c], [0, 0.38, 0.06, 0xffffff], [0.08, 0.25, 0.3, 0xffd23c]]) part(head, 'round', c, 0.12, 0.12, 0.08, x, y, z, soft);
  part(body, 'round', scarf, 0.2, 0.16, 0.14, 0, 0.7, 0.3, soft);                          // the knot under her chin
  rig.cap = head;
  rig.eyes = face(body, 0.98, 0.36, 0.15, 0.14, { mouth: 'smile' });
  for (const s of [-1, 1]) foot(0x6a3a28, s * 0.2, 0.15, 0.24, 0.16, 0.3);
}

function tintock(_, { body, rig, group, part, foot, face, soft }) {
  const blue = 0x2f5fc0, red = 0xd8383c, gold = 0xf0c040, white = 0xfff8f0;
  part(body, 'round', blue, 0.76, 0.8, 0.64, 0, 0.5, 0, soft);                              // tunic
  for (const s of [-1, 1]) part(body, 'box', white, 0.1, 0.62, 0.05, s * 0.06, 0.58, 0.3, soft).rotation.z = -s * 0.5;   // crossed belts
  // the drum on his belly: it faces front, where the armour is
  const drum = group(body, 0, 0.4, 0.4);
  part(drum, 'cyl', red, 0.52, 0.3, 0.52, 0, 0, 0, soft).rotation.x = Math.PI / 2;
  part(drum, 'cyl', white, 0.46, 0.04, 0.46, 0, 0, 0.16, soft).rotation.x = Math.PI / 2;
  part(drum, 'ring', gold, 0.5, 0.5, 0.5, 0, 0, 0.17, { emissive: 0x4a3600 });
  part(drum, 'ring', gold, 0.5, 0.5, 0.5, 0, 0, -0.15, { emissive: 0x4a3600 });
  part(body, 'round', 0xffdcc0, 0.86, 0.78, 0.8, 0, 1.0, 0, soft);                         // painted head
  for (const s of [-1, 1]) part(body, 'round', 0xe83a3a, 0.14, 0.14, 0.05, s * 0.28, 0.92, 0.3, { ...soft, emissive: 0x551111 });   // painted cheeks
  rig.eyes = face(body, 1.04, 0.38, 0.17, 0.15, { mouth: 'smile' });
  // the tall drum-major hat
  const hat = rig.cap = group(body, 0, 1.3, 0);
  part(hat, 'cyl', red, 0.56, 0.62, 0.56, 0, 0.3, 0, soft);
  part(hat, 'cyl', gold, 0.6, 0.1, 0.6, 0, 0.05, 0, { emissive: 0x4a3600 });
  part(hat, 'cyl', gold, 0.62, 0.06, 0.62, 0, 0.62, 0, { emissive: 0x4a3600 });
  part(hat, 'round', 0x22222a, 0.6, 0.06, 0.4, 0, 0.0, 0.3, soft);                          // peak
  part(hat, 'cyl', gold, 0.04, 0.3, 0.04, 0, 0.8, 0);
  part(hat, 'round', white, 0.24, 0.24, 0.24, 0, 1.0, 0, soft);                              // plume
  for (const s of [-1, 1]) {
    const arm = group(body, s * 0.42, 0.72, 0.04);
    part(arm, 'round', blue, 0.2, 0.46, 0.2, s * 0.06, -0.18, 0, soft);
    part(arm, 'round', white, 0.2, 0.18, 0.2, s * 0.08, -0.42, 0, soft);
    part(arm, 'cyl', 0xc89a5a, 0.04, 0.4, 0.04, s * 0.08, -0.5, 0.1).rotation.x = 0.9;      // drumstick
    rig.arms.push(arm);
    foot(0x2a2a30, s * 0.2, 0.12, 0.3, 0.22, 0.38, 0.1);
  }
  rig.fun = { drum };
}

// a glass dome of sweets on little legs; the chibi face lives on the base. Built at 1 unit, scaled up by models.js
function gumball(_, { body, rig, group, part, foot, face, soft }) {
  const red = 0xe0463c, gold = 0xf0c040, glass = { transparent: true, opacity: 0.38, flatShading: false, emissive: 0x334455 };
  part(body, 'round', red, 1.1, 0.62, 1.1, 0, 0.36, 0, soft);                              // base
  part(body, 'ring', gold, 0.98, 0.98, 0.98, 0, 0.58, 0, { emissive: 0x4a3600 }).rotation.x = Math.PI / 2;
  part(body, 'round', 0x2a2a30, 0.2, 0.12, 0.1, 0, 0.1, 0.5, soft);                       // coin slot / chute
  rig.eyes = face(body, 0.34, 0.545, 0.2, 0.15, { mouth: 'smile' });
  const balls = group(body, 0, 0.98, 0);                                                    // the sweets spin slowly inside
  const cols = [0xe0463c, 0x3a78d0, 0xf0b030, 0x3fae4a, 0xe86ab8, 0xa060e0];
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, r = 0.12 + (i % 3) * 0.1, y = -0.28 + (i % 5) * 0.14;
    part(balls, 'round', cols[i % 6], 0.2, 0.2, 0.2, Math.sin(a) * r, y, Math.cos(a) * r, { emissive: 0x222222 });
  }
  part(body, 'round', 0xdff4ff, 0.96, 0.9, 0.96, 0, 0.98, 0, glass).castShadow = false;     // the glass
  rig.cap = group(body, 0, 1.4, 0);                                                          // metal lid and knob
  part(rig.cap, 'cyl', gold, 0.5, 0.12, 0.5, 0, 0.02, 0, { emissive: 0x4a3600 });
  part(rig.cap, 'round', gold, 0.18, 0.18, 0.18, 0, 0.16, 0, { emissive: 0x4a3600 });
  for (const s of [-1, 1]) foot(0x7a7a88, s * 0.3, 0.05, 0.3, 0.2, 0.34, 0.1);
  rig.fun = { balls };
}

// a flying storybook with a face on its cover
function flutterbook(_, { body, rig, group, part, face, soft }) {
  const cover = 0xc8483c, gold = 0xf0c040, page = 0xfff6e0;
  part(body, 'box', cover, 0.86, 1.08, 0.18, 0, 0.85, 0, soft);                              // front cover
  part(body, 'box', page, 0.76, 0.98, 0.06, 0, 0.85, -0.12, soft);                          // page block
  part(body, 'box', gold, 0.1, 1.08, 0.2, -0.43, 0.85, 0, { emissive: 0x4a3600 });          // gold spine
  for (const y of [0.37, 1.33]) for (const x of [0.4]) part(body, 'box', gold, 0.14, 0.14, 0.2, x, y, 0, { emissive: 0x4a3600 });   // corner caps
  part(body, 'round', gold, 0.36, 0.26, 0.04, 0, 1.12, 0.1, { emissive: 0x4a3600 });        // title plate
  rig.eyes = face(body, 0.8, 0.1, 0.17, 0.14, { mouth: 'smile' });
  rig.tail = group(body, 0, 0.35, -0.08);                                                    // bookmark ribbon
  part(rig.tail, 'box', 0xe85a8a, 0.1, 0.5, 0.03, 0, -0.2, 0);
}

// a puffcap-like chibi in a two-pointed jester hat with bells
function piejester(_, { body, rig, group, part, foot, face, soft }) {
  const cream = 0xfff0e0, red = 0xe0463c, blue = 0x3a78d0, gold = 0xf0c040;
  part(body, 'round', red, 0.86, 0.66, 0.84, 0, 0.35, 0, soft);
  part(body, 'round', blue, 0.4, 0.5, 0.2, 0.2, 0.34, 0.34, soft).rotation.z = 0.5;      // harlequin diamond
  part(body, 'round', cream, 0.84, 0.76, 0.8, 0, 0.84, 0, soft);
  const ruff = group(body, 0, 0.6, 0);
  for (let i = 0; i < 8; i++) part(ruff, 'round', 0xffffff, 0.2, 0.18, 0.2, Math.sin(i * 0.785) * 0.4, 0, Math.cos(i * 0.785) * 0.4, soft);
  rig.cap = group(body, 0, 1.12, 0);
  const bells = [];
  for (const s of [-1, 1]) {
    const horn = group(rig.cap, s * 0.1, 0.02, 0);
    horn.rotation.z = -s * 0.95;
    part(horn, 'cone', s < 0 ? red : blue, 0.34, 0.62, 0.34, 0, 0.3, 0, soft);
    const bell = group(horn, 0, 0.64, 0);
    part(bell, 'round', gold, 0.14, 0.14, 0.14, 0, -0.06, 0, { emissive: 0x4a3600 });
    bells.push(bell);
  }
  part(rig.cap, 'ring', gold, 0.5, 0.5, 0.5, 0, 0.02, 0, { emissive: 0x4a3600 }).rotation.x = Math.PI / 2;
  rig.eyes = face(body, 0.82, 0.4, 0.16, 0.14, { mouth: 'open' });
  for (const s of [-1, 1]) {
    part(body, 'round', cream, 0.2, 0.2, 0.2, s * 0.44, 0.36, 0.12, soft);                // little paws
    foot(blue, s * 0.2, 0.1, 0.24, 0.16, 0.3);
  }
  const pie = part(body, 'cyl', 0xe0a860, 0.3, 0.07, 0.3, 0, 0.44, 0.52);                  // a spare pie held out front
  part(body, 'round', 0xfffaf0, 0.28, 0.12, 0.28, 0, 0.5, 0.52, { flatShading: false });
  rig.fun = { bells, pie };
}

// a gift box with a crank: while open, a clown puff head bobs up on a spring
function jackbox(_, { body, rig, group, part, foot, face, soft }) {
  const purple = 0x8a4fd0, gold = 0xf0c040, yellow = 0xffd23c, skin = 0xffe2c4;
  part(body, 'box', purple, 0.92, 0.7, 0.92, 0, 0.4, 0, soft);
  for (const s of [-1, 1]) part(body, 'box', yellow, 0.1, 0.72, 0.94, s * 0.28, 0.4, 0, soft);   // stripes
  rig.eyes = face(body, 0.4, 0.465, 0.17, 0.13, { mouth: 'smile' });
  const crank = group(body, 0.47, 0.4, 0);
  part(crank, 'cyl', gold, 0.05, 0.14, 0.05, 0.05, 0, 0, { emissive: 0x4a3600 }).rotation.z = Math.PI / 2;
  part(crank, 'cyl', gold, 0.05, 0.3, 0.05, 0.1, 0.14, 0, { emissive: 0x4a3600 });
  part(crank, 'round', 0xe0463c, 0.12, 0.12, 0.12, 0.14, 0.3, 0, soft);
  const lid = group(body, 0, 0.75, -0.46);                                                   // hinged at the back
  part(lid, 'box', purple, 0.98, 0.12, 0.98, 0, 0, 0.46, soft);
  part(lid, 'box', yellow, 0.1, 0.13, 0.99, 0, 0, 0.46, soft);
  part(lid, 'round', 0xe0463c, 0.14, 0.14, 0.14, 0, 0.1, 0.46, soft);
  const spring = group(body, 0, 0.72, 0);
  for (let i = 0; i < 6; i++) part(spring, 'ring', 0xc8ccd4, 0.34, 0.34, 0.34, 0, i * 0.12, 0, { emissive: 0x222222 }).rotation.x = Math.PI / 2;
  const head = group(body, 0, 0.75, 0);
  part(head, 'round', skin, 0.7, 0.62, 0.64, 0, 0.3, 0, soft);
  for (const s of [-1, 1]) {
    part(head, 'round', 0x3a78d0, 0.3, 0.3, 0.3, s * 0.34, 0.42, -0.04, soft);           // clown hair puffs
    part(head, 'round', 0xff8fa8, 0.12, 0.08, 0.05, s * 0.24, 0.22, 0.28, soft);
    part(head, 'orb', 0x120c12, 0.1, 0.13, 0.06, s * 0.14, 0.38, 0.28, { flatShading: false });
  }
  part(head, 'round', 0xe83a48, 0.18, 0.18, 0.18, 0, 0.3, 0.32, { flatShading: false, emissive: 0x551111 });
  const grin = part(head, 'arc', 0x120c12, 0.3, 0.26, 0.1, 0, 0.18, 0.3, { flatShading: false });
  grin.rotation.z = Math.PI;
  part(head, 'cone', 0xf0c040, 0.2, 0.3, 0.2, 0, 0.7, 0, soft);                             // tiny hat
  spring.visible = head.visible = false;
  for (const s of [-1, 1]) foot(0x4a2a80, s * 0.28, 0.2, 0.26, 0.16, 0.3);
  rig.fun = { lid, crank, spring, head };
}

// Grandpa Tick-Tock: a chibi grandfather clock. Big dial-face head with a cuckoo house on top, a pendulum
// swinging in the belly window, stubby arms and feet. Model height is about 2.2 (x1.75 scale; hops and wind-up stretch it to about 2.9 before scaling), under the
// basement's 6-tall ceiling.
function clockBoss(_, { body, rig, group, part, foot, face, soft }) {
  const wood = 0x8a5230, wood2 = 0xa8683c, cream = 0xfff3d8, gold = 0xf0c040, glow = { emissive: 0x4a3600 }, ink = 0x3a2a4a;
  part(body, 'round', wood, 1.0, 0.92, 0.8, 0, 0.5, 0, soft);                                 // belly case
  part(body, 'round', 0x2a2038, 0.62, 0.58, 0.1, 0, 0.5, 0.35, soft);                         // dark window back
  part(body, 'round', 0xcfeeff, 0.68, 0.64, 0.12, 0, 0.5, 0.4, { transparent: true, opacity: 0.28, emissive: 0x203040, flatShading: false, depthWrite: false });   // glass
  part(body, 'ring', gold, 0.68, 0.64, 0.68, 0, 0.5, 0.42, glow);
  const pend = group(body, 0, 0.74, 0.37);                                                   // the pendulum
  part(pend, 'cyl', gold, 0.03, 0.3, 0.03, 0, -0.15, 0, glow);
  part(pend, 'round', gold, 0.18, 0.18, 0.08, 0, -0.32, 0, glow);
  part(body, 'round', wood2, 1.22, 1.02, 0.92, 0, 1.3, 0, soft);                              // the big head case
  part(body, 'cyl', cream, 0.86, 0.06, 0.86, 0, 1.3, 0.4, soft).rotation.x = Math.PI / 2;     // dial
  part(body, 'ring', gold, 0.9, 0.9, 0.9, 0, 1.3, 0.43, glow);
  for (let i = 0; i < 12; i++) {                                                             // hour marks
    const a = i / 12 * Math.PI * 2;
    part(body, 'box', ink, i % 3 ? 0.03 : 0.05, i % 3 ? 0.06 : 0.09, 0.02, Math.sin(a) * 0.37, 1.3 + Math.cos(a) * 0.37, 0.435).rotation.z = -a;
  }
  const hour = group(body, 0, 1.3, 0.445), min = group(body, 0, 1.3, 0.45);                  // hands sit under the face features
  part(hour, 'box', ink, 0.055, 0.2, 0.02, 0, 0.09, 0);
  part(min, 'box', ink, 0.035, 0.32, 0.02, 0, 0.14, 0);
  part(body, 'round', gold, 0.07, 0.07, 0.04, 0, 1.3, 0.455, glow);
  hour.rotation.z = -2.1;
  rig.eyes = face(body, 1.43, 0.48, 0.14, 0.15, { mouth: 'smile', drop: 0.9 });
  // cuckoo house on top: dark doorway, a hinged door, a bird that pops out
  part(body, 'box', wood, 0.44, 0.34, 0.32, 0, 1.97, 0, soft);
  part(body, 'box', ink, 0.26, 0.24, 0.02, 0, 1.97, 0.165);
  part(body, 'dome', 0xd8383c, 0.6, 0.34, 0.46, 0, 2.1, 0, soft);
  const door = group(body, -0.13, 1.97, 0.18);
  part(door, 'box', wood2, 0.26, 0.24, 0.03, 0.13, 0, 0, soft);
  part(door, 'round', gold, 0.05, 0.05, 0.05, 0.2, 0, 0.03, glow);
  const bird = group(body, 0, 1.9, 0.12);
  part(bird, 'round', 0xffd23c, 0.2, 0.2, 0.2, 0, 0.06, 0, soft);
  part(bird, 'cone', 0xff8a3c, 0.07, 0.12, 0.07, 0, 0.07, 0.13, soft).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) part(bird, 'round', ink, 0.035, 0.035, 0.03, s * 0.05, 0.1, 0.08);
  bird.visible = false;
  // a little crown of gold spikes around the case's top edge
  const crown = rig.cap = group(body, 0, 1.76, 0);
  for (const [x, z, h] of [[-0.46, 0, 0.26], [-0.3, 0.2, 0.2], [0.3, 0.2, 0.2], [0.46, 0, 0.26], [-0.3, -0.2, 0.2], [0.3, -0.2, 0.2], [0, -0.3, 0.22]]) part(crown, 'cone', gold, 0.13, h, 0.13, x, h / 2 - 0.04, z, glow);
  for (const s of [-1, 1]) {
    const arm = group(body, s * 0.58, 0.85, 0.05);
    part(arm, 'round', cream, 0.22, 0.22, 0.22, s * 0.05, -0.1, 0, soft);
    rig.arms.push(arm);
    foot(wood2, s * 0.28, 0.08, 0.34, 0.2, 0.44, 0.09);
  }
  rig.fun = { min, hour, pend, door, bird };
}

// Madame Mirage (and her clones, which are built exactly the same): a chibi oval funhouse mirror in a curly gold frame.
// A silvery glass oval with a cute face, a pink bow, little white gloves and stubby feet. Model height is about 2.45
// (x1.5 scale; hops and the glare pulse peak just under 5 in the world, with the bow and sparkles), under the basement's 6-tall ceiling.
function mirror(_, { body, rig, group, part, foot, face, soft }) {
  const gold = 0xf0c040, glow = { emissive: 0x4a3600 }, silver = 0xdfe9ff, pink = 0xff7fb0, cx = 1.15, ax = 0.8, ay = 1.0;
  part(body, 'round', 0x9a6a2c, ax * 2.12, ay * 2.1, 0.14, 0, cx, -0.1, soft);                       // wooden back
  part(body, 'round', silver, ax * 1.9, ay * 1.9, 0.2, 0, cx, 0, { flatShading: false, emissive: 0x3a4a6a });   // the glass
  part(body, 'round', 0xffffff, 0.12, 0.62, 0.02, -0.4, cx + 0.45, 0.105, { flatShading: false, emissive: 0xaabbdd }).rotation.z = 0.5;   // painted glints
  part(body, 'round', 0xffffff, 0.07, 0.22, 0.02, -0.28, cx + 0.05, 0.105, { flatShading: false, emissive: 0xaabbdd }).rotation.z = 0.5;
  for (let i = 0; i < 26; i++) {                                                                      // a ring of gold beads: the frame
    const a = i / 26 * Math.PI * 2, size = i % 2 ? 0.19 : 0.25;
    part(body, 'round', gold, size, size, size, Math.sin(a) * (ax + 0.02), cx + Math.cos(a) * (ay + 0.02), 0.02, { ...glow, flatShading: false });
  }
  for (const s of [-1, 1]) {                                                                          // curly scrolls on the frame
    part(body, 'ring', gold, 0.42, 0.42, 0.42, s * (ax + 0.2), cx + 0.62, 0.02, glow);
    part(body, 'ring', gold, 0.3, 0.3, 0.3, s * (ax + 0.3), cx + 0.3, 0.02, glow);
    part(body, 'ring', gold, 0.36, 0.36, 0.36, s * 0.36, cx + ay + 0.2, 0.02, glow);
    part(body, 'ring', gold, 0.34, 0.34, 0.34, s * (ax - 0.08), cx - 0.78, 0.02, glow);
    const arm = group(body, s * (ax + 0.16), 0.78, 0.08);                                             // little white gloves
    part(arm, 'round', 0xffffff, 0.26, 0.26, 0.26, s * 0.06, -0.08, 0, soft);
    rig.arms.push(arm);
    part(body, 'cyl', gold, 0.1, 0.2, 0.1, s * 0.3, 0.22, 0.02, glow);                                // legs under the frame
    foot(pink, s * 0.3, 0.06, 0.3, 0.17, 0.42, 0.08);
  }
  rig.eyes = face(body, cx - 0.05, 0.11, 0.27, 0.17, { mouth: 'smile', drop: 1.0 });
  const bow = rig.cap = group(body, 0, cx + ay + 0.1, 0.02);                                          // pink bow on top
  for (const s of [-1, 1]) part(bow, 'round', pink, 0.34, 0.24, 0.14, s * 0.2, 0.06, 0, soft).rotation.z = s * 0.45;
  part(bow, 'round', 0xff4f8a, 0.15, 0.15, 0.15, 0, 0.04, 0.02, soft);
  rig.fun = {};
}

// the soft round shadow under Mirage, painted once
let blobMap = null;
function blobTexture() {
  if (blobMap) return blobMap;
  const size = 256, c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, size, size);
  return blobMap = new THREE.CanvasTexture(c);
}

// The real Mirage's own pieces, the same for each one: her blob shadow, and the shine that switches on and off
let shine = null;
const flash = (color, opacity, vertexColors) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, vertexColors, depthWrite: false, side: THREE.DoubleSide });
function mirrorShine(shapes) {
  if (shine) return shine;
  const spark = new THREE.PlaneGeometry(0.1, 0.5);
  return shine = {
    painted: !!shapes,
    blob: new THREE.CircleGeometry(1, 24),
    blobMat: new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    sheen: shapes ? shapes('mirror_sheen') : new THREE.CircleGeometry(0.5, 28).scale(1.5, 1.92, 1),
    streak: shapes ? shapes('mirror_streak') : new THREE.PlaneGeometry(0.16, 1.5),
    sparks: shapes ? [shapes('mirror_spark')] : [spark, spark.clone().rotateZ(Math.PI / 2)],
  };
}

// Built last, for her and her clones alike: the pieces that switch on and off (sheen, sparkles) and the blob shadow.
// funhouse.js decides who shows them. `shapes` gives the ones sculpted in Blender (assets/props/bossfx.glb), if that file is there.
export function finishMirage(rig, shapes) {
  const { root, body } = rig;
  root.traverse(o => { o.castShadow = false; });   // no sun shadow for anybody: the blob below is the real one's tell
  const look = mirrorShine(shapes);
  const blob = new THREE.Mesh(look.blob, look.blobMat);
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.05;
  blob.scale.set(1.05, 1.05, 1);
  root.add(blob);
  rig.shadow = blob;
  // the glare / swap sheen over the glass, a sliding streak and four sparkles
  const fx = new THREE.Group(), cx = 1.15;
  const sheenMat = flash(0xffffff, 0, look.painted), streakMat = flash(0xffffff, 0.8, look.painted), sparkMat = flash(0xfff6b0, 0.95, look.painted);
  const sheen = new THREE.Mesh(look.sheen, sheenMat);
  sheen.position.set(0, cx, 0.3);
  const streak = new THREE.Mesh(look.streak, streakMat);
  streak.position.set(0, cx, 0.31);
  streak.rotation.z = -0.5;
  const sparks = [[-0.95, 1.95], [0.9, 0.75], [0.55, 2.15], [-0.8, 0.5]].map(([sx, sy]) => {
    const g = new THREE.Group();
    g.add(...look.sparks.map(shape => new THREE.Mesh(shape, sparkMat)));
    g.position.set(sx, sy, 0.3);
    g.visible = false;
    fx.add(g);
    return g;
  });
  fx.add(sheen, streak);
  fx.visible = false;
  body.add(fx);
  rig.fun = { fx, sheen, sheenMat, streak, streakMat, sparks, sparkMat };
}
