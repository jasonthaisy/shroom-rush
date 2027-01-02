// Scenery sculpted in Blender (assets/props/*.glb, made by the scripts of the same name in tools/blender).
// town: houses, trees, gates, shops, giant mushrooms. square: fountain, mill, walls, torches, banners, hay, burrows.
// areas: headstones, lanterns, crystals, rails and cart, pumpkins, scarecrows, pond, snowmen.
// fields: windmill, sacks, bales, coop, hens, fence, wheat, and everything along the creek.
// hollow: moon well, orb lamps, fruit trees, forge, mine timbers, night market.
// nature: flowers, pebbles and crystal shards on the ground.
// hazards: what the town monsters throw or leave behind (see hazards.js).
// shots: what the mansion monsters throw (see lookMesh in funhouse.js).
// bossfx: the hands and rings of Tick-Tock's attacks (see hazards.js), and Mirage's shine (see finishMirage in funhouse-models.js).
// items: drops, and what items, abilities, pranks and bullets show (see effects.js).
// guns: one piece per gun, called gun_<id> (see makeGun in models.js).
// aims: the marks on the ground while an ability is aimed (see aim.js).
// mansion_a: the mansion's mouldings, stairs, gates and entrances, and its foyer, courtyard and library (see mansion-shell.js).
// mansion_b: the furniture of its basement, shaft, Big Top and bunker (see mansion-rooms.js).
// If a file is missing, hasProps() is false for its pieces and their builders draw the simple version instead.
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { finish, addGlow } from './sculpted.js';
import { BLOCK, blockOf, tagBlock } from './optimize.js';

const FILES = ['town', 'square', 'areas', 'fields', 'hollow', 'nature', 'hazards', 'shots', 'bossfx', 'items', 'guns', 'bulwark', 'aims', 'mansion_a', 'mansion_b'];
const sources = new Map();   // piece -> the shape as it came from Blender
const shapes = new Map();    // piece + colour -> the shape as the game draws it, shared by every copy

// painted colours and a little glow; no texture to look up
export const propPaint = new THREE.MeshLambertMaterial({ vertexColors: true });
propPaint.onBeforeCompile = addGlow;
propPaint.customProgramCacheKey = () => 'prop';
// the same for thin leaves and petals, which are seen from behind too
export const leafPaint = propPaint.clone();
leafPaint.onBeforeCompile = addGlow;
leafPaint.customProgramCacheKey = propPaint.customProgramCacheKey;
leafPaint.side = THREE.DoubleSide;
leafPaint.shadowSide = THREE.BackSide;   // shadows as before

export async function loadProps() {
  const loader = new GLTFLoader();
  await Promise.all(FILES.map(async file => {
    try {
      const { scene } = await loader.loadAsync(`assets/props/${file}.glb`);
      scene.traverse(o => { if (o.isMesh) sources.set(o.name.split('__').pop(), o.geometry); });
    } catch (error) { console.warn(`No sculpted ${file}, using the simple one`, error); }
  }));
}
export const hasProps = piece => sources.has(piece);

// the shape of a piece; `color` fills the parts meant to vary (roof, cap, cloth, orb)
export function propShape(name, color) {
  const key = `${name}|${color ?? ''}`;
  if (!shapes.has(key)) shapes.set(key, finish(sources.get(name), color === undefined ? null : new THREE.Color(color)));
  return shapes.get(key);
}

const FLAT = /trim|spots/;   // small details throw no shadow
export function prop(parent, name, x, y, z, color) {
  const mesh = new THREE.Mesh(propShape(name, color), propPaint);
  mesh.position.set(x, y, z);
  mesh.castShadow = !FLAT.test(name);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// round, soft-edged dots instead of square ones
export function softDots(material) {
  material.depthWrite = false;
  material.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5));');
  };
  return material;
}

// a giant mushroom of any height; `size` widens the cap and stem (1 = a cap 6 across)
export function mushroom(g, x, z, h, color, size = 1, spots = true) {
  prop(g, 'stem', x, 0, z).scale.set(size, h, size);
  prop(g, 'cap', x, h, z, color).scale.setScalar(size);
  prop(g, 'gills', x, h, z).scale.setScalar(size);
  if (spots) prop(g, 'spots', x, h, z).scale.setScalar(size);
}

// Join the still props of a group per map block: one mesh that throws shadows, one with the trim.
export function bakeProps(group, paint = propPaint) {
  const blocks = new Map();
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.material !== propPaint) return;
    const e = o.matrixWorld.elements, key = `${blockOf(e[12], e[14])}|${o.castShadow ? 1 : 0}`;
    if (!blocks.has(key)) blocks.set(key, []);
    blocks.get(key).push(o);
  });
  for (const [key, meshes] of blocks) {
    const copies = meshes.map(m => { m.removeFromParent(); return m.geometry.clone().applyMatrix4(m.matrixWorld); });
    const mesh = new THREE.Mesh(mergeGeometries(copies), paint);
    const [block, casts] = key.split('|');
    mesh.castShadow = casts === '1';
    mesh.receiveShadow = true;
    group.add(tagBlock(mesh, block));
    // where the pieces really stand is often much less than the whole block, so they can be hidden sooner
    mesh.geometry.computeBoundingSphere();
    const { center, radius } = mesh.geometry.boundingSphere;
    if (radius < BLOCK * 0.71) Object.assign(mesh.userData.block, { x: center.x, z: center.z, r: radius });
  }
}
