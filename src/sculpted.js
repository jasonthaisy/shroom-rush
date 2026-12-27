// Monsters sculpted in Blender (assets/monsters/*.glb, made by tools/blender). Each file becomes the same kind of rig
// that makeMonster builds in code, so walking, blinking, bumping and farewells work unchanged.
// Colours are painted into the vertices. A kind whose file is missing falls back to its code-built look.
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';

const FILES = ['puffcap', 'king', 'bramble', 'piglet', 'snowdrop', 'stump'];
const DUSK = new THREE.Color(0xa890c8);   // grumpy twins: the same deeper, duskier shade as the code-built ones
const kits = new Map();                   // monster type -> pieces shared by every monster of that type

// One material for all sculpted monsters: painted colours, a little glow of their own, and a soft light edge.
const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
export const addGlow = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 glow; varying vec3 vGlow;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlow;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow;\n#include <emissivemap_fragment>');
};
paint.onBeforeCompile = s => {
  addGlow(s);
  s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += diffuseColor.rgb * (edge * edge * edge * 0.3);`);
};
paint.customProgramCacheKey = () => 'sculpted';

// Blender's colours arrive as whole numbers with an alpha; the game wants plain rgb and a glow.
// `shade` colours the parts marked for it: the grumpy twins here, roofs and mushroom caps in props.js
export function finish(source, shade) {
  const { position, normal, color, _glow, _tint } = source.attributes, n = position.count;
  const rgb = new Float32Array(n * 3), glow = new Float32Array(n * 3), c = new THREE.Color(), g = new THREE.Color(0);
  for (let i = 0; i < n; i++) {
    c.setRGB(color.getX(i), color.getY(i), color.getZ(i));
    if (_glow) g.setRGB(_glow.getX(i), _glow.getY(i), _glow.getZ(i));
    if (shade && _tint?.getX(i) > 0.5) { c.multiply(shade); g.multiply(shade); }
    c.toArray(rgb, i * 3);
    g.toArray(glow, i * 3);
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(source.index);
  out.setAttribute('position', position);
  out.setAttribute('normal', normal);
  out.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  out.setAttribute('glow', new THREE.BufferAttribute(glow, 3));
  return out;
}

function prepare(scene, grumpy) {
  const kit = {};
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    const name = o.name.split('__').pop();   // objects are called <file>__<piece>
    if (o.isMesh) kit[name] = { geometry: finish(o.geometry, grumpy && DUSK), at: o.position.clone() };
  });
  // the grumpy face never changes, so it joins the body instead of costing a draw of its own
  if (grumpy && kit.frown) kit.skin.geometry = mergeGeometries([kit.skin.geometry, kit.frown.geometry]);
  return kit;
}

export async function loadSculpted() {
  const loader = new GLTFLoader();
  await Promise.all(FILES.map(async file => {
    try {
      const { scene } = await loader.loadAsync(`assets/monsters/${file}.glb`);
      const plain = prepare(scene, false), grumpy = prepare(scene, true);   // both or neither
      kits.set(file, plain);
      kits.set(`g-${file}`, grumpy);
    } catch (error) { console.warn(`No sculpted ${file}, using the simple one`, error); }
  }));
}

// Pairs run from the picture's left (the model's right) to its right, and the front foot comes before the back one: the walk counts on it.
const EARS = ['ear_R', 'ear_L'], ARMS = ['arm_R', 'arm_L'], FEET = ['foot_R', 'foot_L', 'foot_FR', 'foot_BR', 'foot_FL', 'foot_BL'];

// a rig for makeMonster, or null if this kind is not sculpted. A kind has only the parts its file has.
export function makeSculpted(id) {
  const kit = kits.get(id);
  if (!kit) return null;
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const pieces = (names, { parent = body, visible = true, shadow = false } = {}) => names.filter(name => kit[name]).map(name => {
    const mesh = new THREE.Mesh(kit[name].geometry, paint);
    mesh.position.copy(kit[name].at);
    mesh.visible = visible;
    mesh.castShadow = shadow;
    parent.add(mesh);
    return mesh;
  });
  const grumpy = id.startsWith('g-'), solid = { shadow: true }, hidden = { visible: false };
  pieces(['skin'], solid);
  const [cap = null] = pieces(['cap'], solid);
  if (cap) cap.receiveShadow = true;   // the cap's shade on the body is painted on
  const lips = pieces(['lips'], { visible: !grumpy });
  return {
    root, body, cap, ears: pieces(EARS, solid), arms: pieces(ARMS, solid), tail: pieces(['tail'])[0] || null,
    feet: pieces(FEET, { parent: root }),
    eyes: { open: pieces(['eyes_open']), shut: pieces(['eyes_shut'], hidden), ko: pieces(grumpy ? ['eyes_ko'] : ['eyes_ko', 'mouth_ko'], hidden), lips },
  };
}
