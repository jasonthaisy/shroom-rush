import * as THREE from '../vendor/three.module.js';

// ---------- monsters: fewer pieces to draw ----------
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
export function compact(root, type, keep) {
  const groups = [];
  root.traverse(o => { if (!o.isMesh) groups.push(o); });
  groups.forEach((group, g) => {
    const sets = new Map();
    for (const c of group.children) {
      if (!c.isMesh || keep.has(c) || !c.visible) continue;
      const material = sharedMaterial(c.material);
      if (!sets.has(material)) sets.set(material, []);
      sets.get(material).push(c);
    }
    let n = 0;
    for (const [material, meshes] of sets) {
      const key = `${type}:${g}:${n++}`;
      if (!geometries.has(key)) {
        const data = { position: [], normal: [], uv: [], color: [] };
        for (const m of meshes) {
          m.updateMatrix();
          const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          geo.applyMatrix4(m.matrix);
          for (const k of ['position', 'normal', 'uv']) for (const v of geo.attributes[k].array) data[k].push(v);
          for (let i = 0; i < geo.attributes.position.count; i++) data.color.push(m.material.color.r, m.material.color.g, m.material.color.b);
          geo.dispose();
        }
        const joined = new THREE.BufferGeometry();
        for (const k in data) joined.setAttribute(k, new THREE.Float32BufferAttribute(data[k], k === 'uv' ? 2 : 3));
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
  object.userData.block = { x: (i + 0.5) * BLOCK, z: (j + 0.5) * BLOCK };
  return object;
}
// hide whole blocks that are lost in the fog
export function cullBlocks(blocks, focus, range) {
  const reach = range + BLOCK * 0.71;
  for (const o of blocks) o.visible = Math.hypot(o.userData.block.x - focus.x, o.userData.block.z - focus.z) < reach;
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
