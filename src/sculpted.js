// Monsters sculpted in Blender (assets/monsters/*.glb, made by tools/blender). Each file becomes the same kind of rig
// that makeMonster builds in code, so walking, blinking, bumping and farewells work unchanged.
// Colours are painted into the vertices, and so is how see-through they are (jelly, slime and glass). A kind whose file is missing falls back to its code-built look.
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { DOLL_PAINT } from './funhouse-models.js';

const FILES = ['puffcap', 'king', 'bramble', 'piglet', 'snowdrop', 'stump', 'jelly', 'slime', 'kingslime', 'puffbee', 'peekamole',
  'cottonsheep', 'clockmouse', 'clownsnuffle', 'matryoshka', 'flutterbook', 'gumball', 'piejester', 'jackbox', 'tintock', 'ticktock', 'mirage'];
const SIZES = { jelly: ['jellykid'], slime: ['slimemid', 'slimekid'], matryoshka: ['matryoshkamid', 'matryoshkakid'], mirage: ['mirageclone'] };   // others that share a file and its shapes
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
const softEdge = more => s => {
  addGlow(s);
  s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += diffuseColor.rgb * (edge * edge * edge * 0.3);${more}`);
};
paint.onBeforeCompile = softEdge('');
paint.customProgramCacheKey = () => 'sculpted';
// the same for heroes, whose hair and capes are open underneath: both sides throw the shadow, or it would have holes
export const heroPaint = new THREE.MeshLambertMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide });
heroPaint.onBeforeCompile = paint.onBeforeCompile;
heroPaint.customProgramCacheKey = paint.customProgramCacheKey;
// and one for see-through bodies: clearest in the middle, denser towards the outline
const jelly = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true });
jelly.onBeforeCompile = softEdge('\n      diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + edge * edge * 0.4));');
jelly.customProgramCacheKey = () => 'jelly';
// the honk: see-through too, but it hides nothing behind it
const sound = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false });
sound.onBeforeCompile = jelly.onBeforeCompile;
sound.customProgramCacheKey = jelly.customProgramCacheKey;

function seeThrough({ attributes: { color } }) {
  if (color.itemSize === 4) for (let i = 0; i < color.count; i++) if (color.getW(i) < 0.99) return true;
  return false;
}
// Blender's colours arrive as whole numbers with an alpha; the game wants plain rgb and a glow.
// The alpha is kept (four numbers per colour) only where something is see-through.
// `shade` colours the parts marked for it: the grumpy twins here, roofs and mushroom caps in props.js.
// `dyes` are for the parts marked 2 and 3, painted in greys: the dolls' scarf and dress
export function finish(source, shade, clear = seeThrough(source), dyes = null) {
  const { position, normal, color, _glow, _tint } = source.attributes, n = position.count;
  const size = clear ? 4 : 3, paints = new Float32Array(n * size), glow = new Float32Array(n * 3), c = new THREE.Color(), g = new THREE.Color(0);
  for (let i = 0; i < n; i++) {
    c.setRGB(color.getX(i), color.getY(i), color.getZ(i));
    if (_glow) g.setRGB(_glow.getX(i), _glow.getY(i), _glow.getZ(i));
    const dye = dyes?.[Math.round(_tint?.getX(i)) - 2];
    if (dye) { c.multiply(dye); g.multiply(dye); }
    if (shade && _tint?.getX(i) > 0.5) { c.multiply(shade); g.multiply(shade); }
    c.toArray(paints, i * size);
    if (clear) paints[i * size + 3] = color.getW(i);
    g.toArray(glow, i * 3);
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(source.index);
  out.setAttribute('position', position);
  out.setAttribute('normal', normal);
  out.setAttribute('color', new THREE.BufferAttribute(paints, size));
  out.setAttribute('glow', new THREE.BufferAttribute(glow, 3));
  return out;
}

// Bodies with a `shadow` piece throw the shadow of that simple shape; for other pieces it is called `cap_shadow` and so on.
// It waits at the end of the piece's own mesh, outside the range that is normally drawn, so it costs no draw call.
// Arms without such a shape throw no shadow if the body has one: they are part of the body's.
function castSimple(renderer, object, camera, shadowCamera, geometry) {
  const { simple } = geometry.userData;
  geometry.setDrawRange(simple, geometry.index.count - simple);
}
function drawAll(renderer, object, camera, shadowCamera, geometry) { geometry.setDrawRange(0, geometry.userData.simple); }

function prepare(scene, grumpy, dyes) {
  const found = {}, kit = {};
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (o.isMesh) found[o.name.split('__').pop()] = o; });   // objects are called <file>__<piece>
  for (const [name, o] of Object.entries(found)) {
    const host = name === 'frown' || name === 'shadow' ? 'skin' : name.replace('_shadow', '');   // the piece it is joined to: see-through if that is
    const geometry = finish(o.geometry, grumpy && DUSK, seeThrough(found[host].geometry), dyes);
    geometry.computeBoundingSphere();
    kit[name] = { geometry, at: o.position.clone(), small: geometry.boundingSphere.radius < 0.2 };   // too small to need a shadow
  }
  // the grumpy face never changes, so it joins the body instead of costing a draw of its own
  if (grumpy && kit.frown) kit.skin.geometry = mergeGeometries([kit.skin.geometry, kit.frown.geometry]);
  for (const [name, piece] of Object.entries(kit)) {
    const caster = kit[name === 'skin' ? 'shadow' : `${name}_shadow`];
    if (!caster) continue;
    const simple = piece.geometry.index.count;
    piece.geometry = mergeGeometries([piece.geometry, caster.geometry]);
    piece.geometry.userData.simple = simple;
    piece.geometry.setDrawRange(0, simple);
  }
  return kit;
}

export async function loadSculpted() {
  const loader = new GLTFLoader();
  await Promise.all(FILES.map(async file => {
    try {
      const { scene } = await loader.loadAsync(`assets/monsters/${file}.glb`);
      let pair = null;   // plain and grumpy: both or neither
      const pairs = [file, ...SIZES[file] || []].map(id => {
        const dyes = DOLL_PAINT[id]?.map(c => new THREE.Color(c));
        if (!pair || dyes) pair = [prepare(scene, false, dyes), prepare(scene, true, dyes)];   // sizes share shapes, unless each has its own dyes
        return [id, pair];
      });
      for (const [id, [plain, grumpy]] of pairs) {
        kits.set(id, plain);
        kits.set(`g-${id}`, grumpy);
      }
    } catch (error) { console.warn(`No sculpted ${file}, using the simple one`, error); }
  }));
}

// Pairs run from the picture's left (the model's right) to its right, and the front foot comes before the back one: the walk counts on it.
const EARS = ['ear_R', 'ear_L'], ARMS = ['arm_R', 'arm_L'], WINGS = ['wing_R', 'wing_L'], FEET = ['foot_R', 'foot_L', 'foot_FR', 'foot_BR', 'foot_FL', 'foot_BL'];

// a rig for makeMonster, or null if this kind is not sculpted. A kind has only the parts its file has.
export function makeSculpted(id) {
  const kit = kits.get(id);
  if (!kit) return null;
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const pieces = (names, { parent = body, visible = true, shadow = false } = {}) => names.filter(name => kit[name]).map(name => {
    const mesh = new THREE.Mesh(kit[name].geometry, kit[name].geometry.attributes.color.itemSize === 4 ? jelly : paint);
    mesh.position.copy(kit[name].at);
    mesh.visible = visible;
    mesh.castShadow = shadow;
    if (shadow && kit[name].geometry.userData.simple) { mesh.onBeforeShadow = castSimple; mesh.onAfterShadow = drawAll; }
    parent.add(mesh);
    return mesh;
  });
  const grumpy = id.startsWith('g-'), solid = { shadow: true }, hidden = { visible: false };
  pieces(['skin'], solid);
  const [cap = null] = pieces(['cap'], solid);
  if (cap) cap.receiveShadow = true;   // the cap's shade on the body is painted on
  const lips = pieces(['lips'], { visible: !grumpy });
  const [cone] = pieces(['cone'], { parent: root, visible: false });   // the honk's reach
  if (cone) cone.material = sound;
  const fun = Object.fromEntries(['key', 'balls', 'lid', 'crank', 'spring', 'head', 'min', 'hour', 'pend', 'door', 'bird'].map(name => [name, pieces([name], { shadow: name === 'lid' || name === 'head' })[0]]));   // what funhouse.js moves
  if (fun.head) fun.head.visible = fun.spring.visible = false;   // until the box opens
  if (fun.bird) fun.bird.visible = false;   // until the cuckoo calls
  pieces(['glass']);   // after what is inside it
  return {
    root, body, cap, ears: pieces(EARS, { shadow: !kit.ear_R?.small }), arms: pieces(ARMS, { shadow: !kit.shadow || !!kit.arm_R_shadow }), wings: pieces(WINGS, solid), tail: pieces(['tail'])[0] || null,
    feet: pieces(FEET, { parent: root }), mound: pieces(['mound'], { parent: root, visible: false, shadow: true })[0] || null,   // the heap of earth over a digger
    eyes: { open: pieces(['eyes_open']), shut: pieces(['eyes_shut'], hidden), ko: pieces(grumpy ? ['eyes_ko'] : ['eyes_ko', 'mouth_ko'], hidden), lips },
    fun: { ...fun, cone, bells: pieces(['bell_R', 'bell_L'], { parent: cap }) },
  };
}
