// Monsters sculpted in Blender (assets/monsters/*.glb, made by tools/blender). Each file becomes the same kind of rig
// that makeMonster builds in code, so walking, blinking, bumping and farewells work unchanged.
// Colours are painted into the vertices. A kind whose file is missing falls back to its code-built look.
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';

const FILES = ['puffcap', 'king'];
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
  if (grumpy) kit.skin.geometry = mergeGeometries([kit.skin.geometry, kit.frown.geometry]);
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

// a rig for makeMonster, or null if this kind is not sculpted
export function makeSculpted(id) {
  const kit = kits.get(id);
  if (!kit) return null;
  const grumpy = id.startsWith('g-');
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const piece = (name, parent = body, visible = true) => {
    const mesh = new THREE.Mesh(kit[name].geometry, paint);
    mesh.position.copy(kit[name].at);
    mesh.visible = visible;
    parent.add(mesh);
    return mesh;
  };
  const skin = piece('skin'), cap = piece('cap');
  skin.castShadow = cap.castShadow = cap.receiveShadow = true;   // the cap's shade on the body is painted on
  const lips = piece('lips', body, !grumpy);
  const ko = [piece('eyes_ko', body, false)];
  if (!grumpy) ko.push(piece('mouth_ko', body, false));
  return {
    root, body, cap, ears: [], arms: [], tail: null,
    feet: [piece('foot_R', root), piece('foot_L', root)],   // left of the picture first, as the walk expects
    eyes: { open: [piece('eyes_open')], shut: [piece('eyes_shut', body, false)], ko, lips: [lips] },
  };
}
