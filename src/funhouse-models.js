// Funhouse Mansion monster models. makeMonster (models.js) hands over its helpers in `k`; each builder
// fills in `k.rig` (eyes, ears, feet, arms, cap, tail) the way the Shroom Town models do, and puts the
// pieces funhouse.js animates (wind-up key, ruff, honk cone, ...) into `rig.fun`.
// Every model stands on y = 0 and faces +z; the game places the root at map.heightAt.

export const FUNHOUSE_MODELS = new Set(['clockmouse', 'clownsnuffle', 'matryoshka', 'matryoshkamid', 'matryoshkakid', 'tintock']);

// painted shells of the three nesting dolls: [scarf, dress]
export const DOLL_PAINT = { matryoshka: [0xe0463c, 0x2f6fd0], matryoshkamid: [0xf0b030, 0xd8483c], matryoshkakid: [0x3fae7a, 0xf0b030] };

export function buildFunhouse(type, k) {
  ({ clockmouse, clownsnuffle, matryoshka: doll, matryoshkamid: doll, matryoshkakid: doll, tintock })[type](type, k);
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
