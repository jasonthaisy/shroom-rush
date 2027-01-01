// How a frozen monster looks: an icy blue coat and a little snow. Driven only by m.ice, which every player's game knows.
// The coat is a second version of each material, so frozen monsters cost no extra draw calls and the others keep their colours.
const coats = new Map();   // material -> its icy version
function coat(material) {
  if (!material.isMeshLambertMaterial) return material;   // shines and sparkles stay as they are
  let icy = coats.get(material);
  if (!icy) {
    icy = material.clone();
    icy.onBeforeCompile = (s, renderer) => {
      material.onBeforeCompile(s, renderer);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float pale = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.58, 1.0) * (0.15 + pale * 1.1), 0.82);
        totalEmissiveRadiance += vec3(0.03, 0.11, 0.2) * (0.2 + pale);`);
    };
    icy.customProgramCacheKey = () => 'icy ' + material.customProgramCacheKey();
    coats.set(material, icy);
  }
  return icy;
}

const dressed = new WeakMap();   // rig -> [[mesh, its own material]]
// true if that took a coat nobody had worn before
export function freezeLook(rig) {
  if (dressed.has(rig)) return false;
  const list = [], had = coats.size;
  for (const piece of new Set([rig.body, ...rig.feet])) piece.traverse(o => { if (o.isMesh) { list.push([o, o.material]); o.material = coat(o.material); } });
  dressed.set(rig, list);
  return coats.size > had;
}
export function thawLook(rig) {
  for (const [mesh, material] of dressed.get(rig) || []) mesh.material = material;
  dressed.delete(rig);
}

const FLAKES = [0xffffff, 0xe4f6ff, 0xb8e6ff], RATE = 9, MOST = 220;   // flakes a second: for one monster, and for all together
// once per frame for everyone's list of monsters
export function frost(list, dt, fx) {
  let n = 0;
  for (const m of list) if (m.ice > 0) n++;
  const chance = Math.min(RATE, MOST / (n || 1)) * dt;
  for (const m of list) {
    // a guest's own freeze is confirmed a moment later: a short gap must not flicker
    m.frost = m.ice > 0 ? 0.15 : Math.max(0, (m.frost || 0) - dt);
    if (!m.frost) { thawLook(m.model); continue; }
    freezeLook(m.model);
    if (m.hidden || Math.random() > chance) continue;
    const wide = m.bodyR + 0.35, a = Math.random() * 6.283, r = wide * Math.sqrt(0.3 + Math.random() * 0.7);
    fx.flake(m.pos.x + Math.cos(a) * r, m.headPos().y + m.headR + 0.35, m.pos.z + Math.sin(a) * r, m.pos.y, FLAKES[Math.random() * 3 | 0], m.boss ? 0.2 : 0.13);
  }
}

// Marked by the Shadow Dash decoy: violet sparks around it for as long as everyone's shots hurt it more. Driven only by m.mark.
const SPARKS = [0xb088ff, 0x8a4ff0, 0xe0ccff];
export function markLook(list, dt, fx) {
  let n = 0;
  for (const m of list) if (m.mark > 0) n++;
  const chance = Math.min(16, MOST / (n || 1)) * dt;
  for (const m of list) {
    if (!(m.mark > 0) || m.hidden || Math.random() > chance) continue;
    const a = Math.random() * 6.283, r = m.bodyR + 0.3;
    fx.flake(m.pos.x + Math.cos(a) * r, m.headPos().y + m.headR + 0.2, m.pos.z + Math.sin(a) * r, m.pos.y, SPARKS[Math.random() * 3 | 0], m.boss ? 0.28 : 0.18);
  }
}
