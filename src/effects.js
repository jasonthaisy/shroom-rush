// What items, abilities, pranks, bullets and farewells look like. Sculpted in tools/blender/items.py (assets/props/items.glb),
// with the simple shapes as fallback. Only looks: reach, damage and timing are decided where these are used.
import * as THREE from '../vendor/three.module.js';
import { hasProps, prop, propPaint, propShape } from './props.js';
import { addGlow } from './sculpted.js';
import { mat, part } from './models.js';

// ---------- paint ----------
// See-through paint, unlit, so an effect is as clear in the basement as in the sun. Each effect fades on its own, so each needs a
// material of its own; they are kept for the next one. `edge`: denser towards the outline ('hard', for bubbles, ice and domes),
// fading out there ('soft', for a puff), or neither.
const EDGES = { hard: 'min(1.0, diffuseColor.a * (0.85 + 1.75 * vEdge * vEdge * vEdge))', soft: 'diffuseColor.a * smoothstep(1.0, 0.55, vEdge)' };
const spare = { flat: [], hard: [], soft: [] };
function haze(color, opacity, edge) {
  const m = spare[edge].pop() || new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: edge === 'soft' ? THREE.FrontSide : THREE.DoubleSide, forceSinglePass: true });
  if (!m.userData.haze) {
    m.userData.haze = spare[edge];
    if (EDGES[edge]) m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vEdge;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvEdge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mvPosition.xyz)));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEdge;')
        .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.a = ${EDGES[edge]};`);
    };
    m.customProgramCacheKey = () => 'haze' + edge;
  }
  m.color.set(color);
  m.opacity = opacity;
  m.polygonOffset = false;
  return m;
}
// when an effect is over: keep its paint, or free it if it was made for this one (shared paints stay)
export function discard(material) {
  if (material?.userData.haze) material.userData.haze.push(material);
  else if (material?.isMeshBasicMaterial || material?.isSpriteMaterial) material.dispose();
}

const glass = (piece, simple, color, opacity, edge = 'flat') => new THREE.Mesh(...hasProps(piece) ? [propShape(piece), haze(color, opacity, edge)]
  : [simple, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })]);
const solid = (piece, simple, paint, color) => hasProps(piece) ? new THREE.Mesh(propShape(piece, color), propPaint) : new THREE.Mesh(simple, paint());
const plain = color => () => new THREE.MeshBasicMaterial({ color });
const bright = color => () => mat(color, { emissive: color });

const cube = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.IcosahedronGeometry(0.5, 1), sphere = new THREE.SphereGeometry(1, 16, 12);
const chip = new THREE.OctahedronGeometry(1), smallStar = new THREE.OctahedronGeometry(0.3), flashGeo = new THREE.OctahedronGeometry(0.5);

// ---------- flying bits, shots and farewells (fx.js) ----------
// one colour per bit, and a little light of its own
const bitPaint = new THREE.MeshLambertMaterial({ vertexColors: true });
bitPaint.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.3;'); };
bitPaint.customProgramCacheKey = () => 'bit';
export const simpleBits = [cube, ball];
export const bitLook = k => hasProps('bit_star') && hasProps('bit_ball') ? { geometry: propShape(['bit_star', 'bit_ball'][k]), material: bitPaint } : null;

export const flashMesh = color => solid('flash_star', flashGeo, bright(color), color);
// 1 long along z; the Spark Coil's is jagged. Teammates only get the colour of a shot, so that decides
const SPARK = 0x80d0ff;
export function tracerMesh(color) {
  if (hasProps('tracer_streak')) return new THREE.Mesh(propShape(color === SPARK ? 'tracer_bolt' : 'tracer_streak', color), propPaint);
  const m = new THREE.Mesh(cube, bright(color)());
  m.scale.set(0.05, 0.05, 1);
  return m;
}
export const dropletMesh = (color, bubble) => new THREE.Mesh(ball, bubble ? mat(0xcdefff, { transparent: true, opacity: 0.55 }) : bright(color)());
// Rubber Band Fizz: 1 thick and 1 long along z; each band fades on its own
export function fizzBand() {
  const painted = hasProps('fizz_band');
  return new THREE.Mesh(painted ? propShape('fizz_band') : cube, new THREE.MeshBasicMaterial({ color: painted ? 0xffffff : 0xff3fa4, vertexColors: painted, transparent: true }));
}
export const cloudMesh = () => glass('puff_cloud', ball, 0xffffff, 1, 'soft');
export const poofStar = () => solid('poof_star', smallStar, () => mat(0xffe040, { emissive: 0x886600 }));
export function rocketMesh(color) {
  if (hasProps('rocket')) return new THREE.Mesh(propShape('rocket', color), propPaint);
  const g = new THREE.Group(), body = new THREE.Mesh(cube, plain(color)()), tip = new THREE.Mesh(cube, plain(0xffffff)());
  body.scale.set(0.14, 0.14, 0.4);
  tip.scale.set(0.2, 0.2, 0.12); tip.position.z = 0.24;
  g.add(body, tip);
  return g;
}

// ---------- drops ----------
// power-ups are round toys, items are gift boxes in a white ring, so they read differently
export function dropShape(parent, type, color, item) {
  if (hasProps('drop_' + type)) prop(parent, 'drop_' + type, 0, 0, 0);
  else if (item) {
    part(parent, 'box', color, 0.7, 0.7, 0.7, 0, 0, 0, { emissive: 0x444444 });
    part(parent, 'ring', 0xffffff, 1.3, 1.3, 1.3, 0, 0, 0, { emissive: 0x888888 }).rotation.x = Math.PI / 2;
  } else part(parent, 'ball', color, 0.8, 0.8, 0.8, 0, 0, 0, { emissive: 0x444444 });
}

// ---------- items ----------
// a dome that grows to the reach of a blast: 1 in radius, scaled by its user
export const blastDome = (color, icy = false) => glass(icy ? 'frost_nova' : 'nova', sphere, color, 1, 'hard');

const lights = [0x601010, 0xff2020].map(color => new THREE.MeshBasicMaterial({ color }));
export function stickyBomb() {
  const g = new THREE.Group(), painted = hasProps('sticky_bomb') && hasProps('bomb_bulb');
  let light;
  if (painted) {
    prop(g, 'sticky_bomb', 0, 0, 0);
    g.add(light = new THREE.Mesh(propShape('bomb_bulb'), lights[0]));
    light.position.y = 0.24;
  } else {
    part(g, 'ball', 0x9ad040, 0.45, 0.45, 0.45);
    light = part(g, 'ball', 0xff2020, 0.18, 0.18, 0.18, 0, 0.22, 0);
    light.castShadow = false;
  }
  for (const m of lights) m.vertexColors = painted;
  const blink = on => { light.material = lights[on ? 1 : 0]; };
  blink(false);
  return { mesh: g, blink };
}

export function squeakyToy() {
  const g = new THREE.Group();
  if (hasProps('squeaky')) prop(g, 'squeaky', 0, 0, 0);
  else {
    part(g, 'round', 0xffa0c8, 0.6, 0.5, 0.7, 0, 0, 0);
    part(g, 'round', 0xffa0c8, 0.4, 0.4, 0.4, 0, 0.38, 0.18);
    part(g, 'box', 0xff9020, 0.22, 0.09, 0.2, 0, 0.34, 0.42);
    part(g, 'ball', 0x1a1410, 0.07, 0.07, 0.07, -0.1, 0.46, 0.36);
    part(g, 'ball', 0x1a1410, 0.07, 0.07, 0.07, 0.1, 0.46, 0.36);
  }
  g.scale.setScalar(1.4);
  return g;
}

let checks = null;
const checkTexture = () => {
  if (checks) return checks;
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const x = c.getContext('2d');
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.fillStyle = (i + j) % 2 ? '#f4f0e8' : '#d83a3a'; x.fillRect(i, j, 1, 1); }
  checks = new THREE.CanvasTexture(c);
  checks.magFilter = THREE.NearestFilter;
  checks.colorSpace = THREE.SRGBColorSpace;
  return checks;
};
// 7 x 7; `material` is this blanket's own, for fading out
export function picnicBlanket() {
  const mesh = new THREE.Group(), basket = new THREE.Group(), painted = hasProps('blanket') && hasProps('blanket_basket');
  const material = new THREE.MeshLambertMaterial(painted ? { vertexColors: true, transparent: true } : { map: checkTexture(), transparent: true });
  if (painted) { material.onBeforeCompile = addGlow; material.customProgramCacheKey = () => 'prop'; }
  const cloth = new THREE.Mesh(painted ? propShape('blanket') : new THREE.BoxGeometry(7, 0.04, 7), material);
  cloth.receiveShadow = true;
  basket.position.set(1.4, 0.2, -1.2);
  if (painted) prop(basket, 'blanket_basket', 0, 0, 0);
  else {
    part(basket, 'box', 0x9a6a30, 0.8, 0.4, 0.55);
    part(basket, 'ring', 0x7a4a20, 0.6, 0.6, 0.6, 0, 0.3, 0).rotation.x = Math.PI / 2;
  }
  mesh.add(cloth, basket);
  return { mesh, basket, material };
}

// ---------- abilities ----------
// where the arrow rain falls: a circle of 5
export function rainRing() {
  const g = new THREE.Group();
  if (hasProps('rain_ring')) prop(g, 'rain_ring', 0, 0, 0).castShadow = false;
  else for (let k = 0; k < 24; k++) part(g, 'box', 0xb8f060, 0.7, 0.06, 0.2, Math.cos(k / 24 * 6.283) * 5, 0, Math.sin(k / 24 * 6.283) * 5).rotation.y = -k / 24 * 6.283 + Math.PI / 2;
  return g;
}

// the buddy turret; userData.head turns towards its target
export function buddyTurret() {
  const g = new THREE.Group(), head = new THREE.Group();
  head.position.y = 0.85;
  if (hasProps('turret_legs') && hasProps('turret_head')) {
    prop(g, 'turret_legs', 0, 0, 0);
    prop(head, 'turret_head', 0, 0, 0);
  } else {
    for (const s of [-1, 1]) part(g, 'box', 0x5a6472, 0.14, 0.7, 0.14, s * 0.3, 0.35, 0).rotation.z = s * 0.4;
    part(g, 'box', 0x5a6472, 0.14, 0.7, 0.14, 0, 0.35, -0.3).rotation.x = 0.4;
    part(head, 'box', 0xf0b838, 0.6, 0.45, 0.6, 0, 0, 0);
    part(head, 'box', 0x2c2e33, 0.16, 0.16, 0.7, 0, 0, 0.55);
    part(head, 'ball', 0x60f0ff, 0.2, 0.2, 0.2, 0, 0.3, 0, { emissive: 0x2288aa });
  }
  g.add(head);
  g.userData.head = head;
  return g;
}

// ---------- pranks ----------
export const honeyPool = () => glass('honey_pool', sphere, 0xffb020, 0.85);
export const honeyDrip = () => solid('honey_drip', sphere, plain(0xffc83a));
export const iceShell = () => glass('ice_shell', sphere, 0x9fe8ff, hasProps('ice_shell') ? 0.34 : 0.22, 'hard');
export const snowflake = () => solid('snowflake', chip, plain(0xe8fbff));
export function soapBubble() {
  if (hasProps('soap_bubble')) return glass('soap_bubble', null, 0xffffff, 0.85, 'hard');
  const shell = glass('', sphere, 0xbfeaff, 0.3), shine = glass('', sphere, 0xffffff, 0.85);
  shine.scale.setScalar(0.2 / 1.45);
  shine.position.set(-0.6, 0.8, 0.7).divideScalar(1.45);
  shell.add(shine);
  return shell;
}
export const zapBolt = () => solid('zap_bolt', chip, plain(0xfff27a));
const pond = new THREE.CircleGeometry(1.1, 20).rotateX(-Math.PI / 2);
export function sodaPool() {
  const m = glass('soda_pool', pond, 0xa8e0ff, hasProps('soda_pool') ? 0.72 : 0.5);
  Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return m;
}
export const sodaBead = () => solid('soda_bead', sphere, plain(0xffffff));
const torus = new THREE.TorusGeometry(1, 0.1, 6, 24).rotateX(Math.PI / 2);
export const launchRing = () => glass('launch_ring', torus, 0xff70d0, 1);
