import * as THREE from '../vendor/three.module.js';

// ---------- monsters: fewer pieces to draw ----------
import { tex } from './textures.js';
const noiseMap = tex('noise');
const geometries = new Map(), materials = new Map();

function sharedMaterial(m) {
  const key = [m.map?.uuid, m.flatShading, m.emissive.getHex(), m.transparent, m.opacity].join('|');
  if (!materials.has(key)) materials.set(key, new THREE.MeshLambertMaterial({
    vertexColors: true, map: m.map, flatShading: m.flatShading, emissive: m.emissive.getHex(), transparent: m.transparent, opacity: m.opacity,
  }));
  return materials.get(key);
}

// Join the still pieces inside every moving group. Colours move into the vertices,
// and each monster type builds its joined shapes only once.
const solids = new Map();
export function solidMaterial(map) {
  const key = map?.uuid || 'none';
  if (!solids.has(key)) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, map });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 glow; varying vec4 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vGlow;')
        .replace('#include <map_fragment>', map ? 'diffuseColor *= mix(vec4(1.0), texture2D(map, vMapUv), vGlow.a);' : '')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow.rgb;');
    };
    m.customProgramCacheKey = () => 'solid' + !!map;
    solids.set(key, m);
  }
  return solids.get(key);
}
// append one mesh's triangles, with its colour and glow, to a set of arrays
export const blank = () => ({ position: [], normal: [], uv: [], color: [], glow: [] });
export function pour(data, m, matrix) {
  let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
  geo.applyMatrix4(matrix);
  if (m.material.flatShading) geo.computeVertexNormals();   // unshared corners, so this gives flat faces
  for (const k of ['position', 'normal', 'uv']) { const a = geo.attributes[k].array; for (let i = 0; i < a.length; i++) data[k].push(a[i]); }
  const { color: c, emissive: e, map } = m.material, paint = geo.attributes.color;
  for (let i = 0; i < geo.attributes.position.count; i++) { if (paint) data.color.push(c.r * paint.getX(i), c.g * paint.getY(i), c.b * paint.getZ(i)); else data.color.push(c.r, c.g, c.b); data.glow.push(e.r, e.g, e.b, map ? 1 : 0); }
  geo.dispose();
}
export function toGeometry(data) {
  const g = new THREE.BufferGeometry(), size = { uv: 2, glow: 4 };
  for (const k in data) g.setAttribute(k, new THREE.Float32BufferAttribute(data[k], size[k] || 3));
  return g;
}

export function compact(root, type, keep) {
  const groups = [];
  root.traverse(o => { if (!o.isMesh) groups.push(o); });
  groups.forEach((group, g) => {
    const sets = new Map();
    for (const c of group.children) {
      if (!c.isMesh || keep.has(c) || !c.visible) continue;
      const material = c.material.transparent ? sharedMaterial(c.material) : solidMaterial(c.material.map || noiseMap);
      if (!sets.has(material)) sets.set(material, []);
      sets.get(material).push(c);
    }
    let n = 0;
    for (const [material, meshes] of sets) {
      const key = `${type}:${g}:${n++}`;
      if (!geometries.has(key)) {
        const solid = !material.transparent, data = solid ? blank() : { position: [], normal: [], uv: [], color: [] };
        for (const m of meshes) {
          m.updateMatrix();
          if (solid) { pour(data, m, m.matrix); continue; }
          const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          geo.applyMatrix4(m.matrix);
          for (const k of ['position', 'normal', 'uv']) for (const v of geo.attributes[k].array) data[k].push(v);
          for (let i = 0; i < geo.attributes.position.count; i++) data.color.push(m.material.color.r, m.material.color.g, m.material.color.b);
          geo.dispose();
        }
        const joined = new THREE.BufferGeometry();
        for (const k in data) joined.setAttribute(k, new THREE.Float32BufferAttribute(data[k], k === 'uv' ? 2 : k === 'glow' ? 4 : 3));
        geometries.set(key, joined);
      }
      const mesh = new THREE.Mesh(geometries.get(key), material);
      mesh.castShadow = meshes.some(m => m.castShadow);
      mesh.receiveShadow = true;
      for (const m of meshes) group.remove(m);
      group.add(mesh);
    }
  });
}

// ---------- map: split into blocks so hidden parts are skipped ----------
export const BLOCK = 40;
export const blockOf = (x, z) => `${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)}`;
export function tagBlock(object, key) {
  const [i, j] = key.split(',').map(Number);
  object.userData.block = { x: (i + 0.5) * BLOCK, z: (j + 0.5) * BLOCK, key };
  return object;
}
// hide whole blocks that are lost in the fog
export function cullBlocks(blocks, focus, range) {
  for (const o of blocks) {
    const { x, z, r = BLOCK * 0.71 } = o.userData.block;
    o.visible = Math.hypot(x - focus.x, z - focus.z) < range + r;
  }
}
export function groupByBlock(list, position) {
  const out = new Map();
  for (const item of list) {
    const key = blockOf(...position(item));
    if (!out.has(key)) out.set(key, []);
    out.get(key).push(item);
  }
  return out;
}
