// What the town monsters throw or leave on the ground: snowballs, thorns, snow walls, sticky puddles, buried bombs and
// the red ring under a stomp. Sculpted in tools/blender/town_monsters_b.py (assets/props/hazards.glb), with the simple shapes as fallback.
// The hands and rings of Grandpa Tick-Tock come from tools/blender/mansion_bosses.py (assets/props/bossfx.glb).
// Only looks: how far each one reaches is decided in monsters.js.
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { hasProps, prop, propPaint, propShape } from './props.js';
import { addGlow } from './sculpted.js';
import { part } from './models.js';

// ---------- flat on the ground ----------
const pools = new Map();   // colour -> material: a guest only gets the colour of a puddle, and finds the rest here
function pool(color, emissive, opacity, shape = 'puddle') {
  const m = new THREE.MeshLambertMaterial({ color, emissive, transparent: true, opacity, depthWrite: false });
  m.onBeforeCompile = s => { if (m.vertexColors) addGlow(s); };
  m.customProgramCacheKey = () => 'pool' + m.vertexColors;
  m.userData.shape = shape;
  pools.set(color, m);
  return m;
}
export const SPORES = pool(0x9a5ac8, 0x331155, 0.6), BOMB = pool(0xff7030, 0x882200, 0.7, 'blast'), PATCH = pool(0xff8ac8, 0x88335e, 0.8);   // PATCH: grumpy Cottonsheep's
export const CONFETTI_BOMB = pool(0xff4fd0, 0x6a1a5a, 0.7, 'blast'), SLIME = pool(0x4fc488, 0x114422, 0.75);
export const poolMaterial = color => pools.get(color);

// 1 in radius, lying on the ground: scale it to the reach
const disc = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
export function poolMesh(material) {
  const { shape } = material.userData;
  material.vertexColors = hasProps(shape);
  return new THREE.Mesh(material.vertexColors ? propShape(shape) : disc, material);
}

// the red dashes on the ground where a stomp or a leap will land
const ringShapes = new Map();   // radius -> all dashes in one shape
export function warnRing(radius) {
  const ring = new THREE.Group(), at = k => k / 28 * 6.283;
  ring.userData.radius = radius;
  if (!hasProps('warnmark')) {
    for (let k = 0; k < 28; k++) part(ring, 'box', 0xff5030, radius * 0.11, 0.08, 0.3, Math.cos(at(k)) * radius, 0, Math.sin(at(k)) * radius).rotation.y = -at(k) + Math.PI / 2;
    return ring;
  }
  if (!ringShapes.has(radius)) ringShapes.set(radius, mergeGeometries(Array.from({ length: 28 }, (_, k) =>
    propShape('warnmark').clone().scale(radius / 7, 1, 1).rotateY(-at(k) + Math.PI / 2).translate(Math.cos(at(k)) * radius, 0, Math.sin(at(k)) * radius))));
  ring.add(new THREE.Mesh(ringShapes.get(radius), propPaint));
  return ring;
}

// ---------- Grandpa Tick-Tock's attacks ----------
// a hand sweeping round at shin height: a bar 1 long to stretch along z, and its point
const barGeo = new THREE.BoxGeometry(0.5, 0.5, 1).translate(0, 0, 0.5), tipGeo = new THREE.ConeGeometry(0.4, 0.7, 6).rotateX(Math.PI / 2);
const handMat = new THREE.MeshLambertMaterial({ color: 0xf0c040, emissive: 0x7a5200 });
export function clockHand() {
  const painted = hasProps('tick_bar') && hasProps('tick_tip'), pivot = new THREE.Group();
  const bar = painted ? new THREE.Mesh(propShape('tick_bar'), propPaint) : new THREE.Mesh(barGeo, handMat);
  const tip = painted ? new THREE.Mesh(propShape('tick_tip'), propPaint) : new THREE.Mesh(tipGeo, handMat);
  pivot.add(bar, tip);
  return { pivot, bar, tip };
}

// A chime ring: scale it to its radius. It reaches from 0.5 inside to 0.3 outside of that at any size, so the shape
// is drawn at radius 10 and the shader keeps only each point's distance from there.
const ringGeo = new THREE.RingGeometry(9.5, 10.3, 64).rotateX(-Math.PI / 2);
const ringMat = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
ringMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `float size = length(modelMatrix[0].xyz), reach = length(position.xz);
    vec3 transformed = vec3(position.xz / reach * max(0.01, size + reach - 10.0) / size, 0.0).xzy;`);
};
ringMat.customProgramCacheKey = () => 'chime';
export function chimeRing() {
  const painted = hasProps('tick_ring');
  ringMat.vertexColors = painted;
  ringMat.color.setHex(painted ? 0xffffff : 0xffd860);
  ringMat.opacity = painted ? 1 : 0.85;
  return new THREE.Mesh(painted ? propShape('tick_ring') : ringGeo, ringMat);
}

// ---------- in the air, and the wall ----------
const ball = new THREE.IcosahedronGeometry(0.26, 1);
const snow = new THREE.MeshLambertMaterial({ color: 0xf4fbff, emissive: 0x335566 });
const green = new THREE.MeshLambertMaterial({ color: 0x3a7a30, emissive: 0x224411 });
export function snowball() {
  return hasProps('snowball') ? new THREE.Mesh(propShape('snowball'), propPaint) : new THREE.Mesh(ball, snow);
}
export function thornball() {
  if (hasProps('thornball')) return new THREE.Mesh(propShape('thornball'), propPaint);
  const mesh = new THREE.Mesh(ball, green);
  mesh.scale.setScalar(0.7);
  return mesh;
}
export function snowHeaps(parent) {
  if (hasProps('snowwall')) prop(parent, 'snowwall', 0, 0, 0);
  else for (const x of [-1, 0, 1]) part(parent, 'round', 0xf4f8ff, 1.3, 1.6, 0.7, x, 0.7, 0);
}
