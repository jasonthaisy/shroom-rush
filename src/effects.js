// What items, abilities, pranks, bullets and farewells look like. Sculpted in tools/blender/items.py (assets/props/items.glb),
// with the simple shapes as fallback. Only looks: reach, damage and timing are decided where these are used.
import * as THREE from '../vendor/three.module.js';
import { hasProps, prop, propPaint, propShape } from './props.js';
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
// power-ups are round toys; an item is the thing itself, and the rare feather sparkles
export function dropShape(parent, type, color, item) {
  if (hasProps('drop_' + type)) prop(parent, 'drop_' + type, 0, 0, 0);
  else if (item) {
    const g = type === 'sticky' ? stickyBomb().mesh : type === 'squeak' ? squeakyToy() : type === 'shield' ? shieldItem() : new THREE.Group();
    if (!g.children.length) {   // the feather, and any item without a shape of its own
      part(g, 'round', color, 0.36, 0.8, 0.12, 0, 0.1, 0, { emissive: 0x665520 }).rotation.z = -0.2;
      part(g, 'box', 0xffc62e, 0.06, 0.4, 0.06, -0.09, -0.38, 0).rotation.z = -0.2;
    } else if (type === 'squeak') { g.scale.setScalar(1.2); g.position.y = -0.22; }
    else g.scale.setScalar(type === 'sticky' ? 1.6 : 1.3);
    parent.add(g);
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

// the shield as it hovers over the Mystery Chest; its middle is the origin
export function shieldItem() {
  const g = new THREE.Group();
  if (hasProps('shield_item')) prop(g, 'shield_item', 0, 0, 0).castShadow = false;
  else {
    part(g, 'box', 0xffc62e, 0.56, 0.5, 0.12, 0, 0.1, 0);
    part(g, 'box', 0xffc62e, 0.38, 0.38, 0.118, 0, -0.14, 0).rotation.z = Math.PI / 4;
    part(g, 'box', 0x2f86f0, 0.44, 0.38, 0.16, 0, 0.1, 0, { emissive: 0x103060 });
    part(g, 'box', 0x2f86f0, 0.29, 0.29, 0.158, 0, -0.1, 0, { emissive: 0x103060 }).rotation.z = Math.PI / 4;
  }
  return g;
}

// ---------- abilities ----------
// everything you see while aiming an ability has this colour
const ICE = 0x8fdcff;
const aimPaint = new THREE.MeshBasicMaterial({ color: ICE, transparent: true, opacity: 0.6, depthWrite: false });
// where the arrow rain falls: a circle of 5
export function rainRing(preview) {
  const g = new THREE.Group();
  if (hasProps('rain_ring')) prop(g, 'rain_ring', 0, 0, 0).castShadow = false;
  else for (let k = 0; k < 24; k++) part(g, 'box', 0xb8f060, 0.7, 0.06, 0.2, Math.cos(k / 24 * 6.283) * 5, 0, Math.sin(k / 24 * 6.283) * 5).rotation.y = -k / 24 * 6.283 + Math.PI / 2;
  // while you still aim it is see-through
  if (preview) g.traverse(o => { if (o.isMesh) { o.material = aimPaint; o.castShadow = false; } });
  return g;
}

// where the Bulwark Charge goes: 1 unit of the lane, and the arrows that run along it. bulwark.js lays them out
export const laneTile = () => glass('lane_tile', new THREE.BoxGeometry(4.4, 0.04, 1).translate(0, 0, 0.5), ICE, hasProps('lane_tile') ? 1 : 0.35);
export const laneArrow = () => glass('lane_arrow', new THREE.BoxGeometry(2, 0.04, 0.35), ICE, hasProps('lane_arrow') ? 1 : 0.8);

// the marks of aim.js: a piece of Starcaller's circle (1 long along z, x points out), a ring of 1, a step of the trail
export const reachPiece = () => glass('aim_reach', new THREE.BoxGeometry(0.26, 0.04, 0.8).translate(0, 0, 0.5), ICE, hasProps('aim_reach') ? 1 : 0.8);
export const aimRing = () => glass('aim_ring', new THREE.RingGeometry(0.88, 1, 24).rotateX(-Math.PI / 2), ICE, hasProps('aim_ring') ? 1 : 0.8);
export const aimDash = () => glass('aim_dash', new THREE.BoxGeometry(0.2, 0.04, 0.5), ICE, hasProps('aim_dash') ? 1 : 0.8);

// a thing that is not there yet: blue and see-through, with its light and shade. Returns its paint
const ghostPaint = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true });
ghostPaint.onBeforeCompile = s => {
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    diffuseColor.rgb = vec3(0.06, 0.4, 1.0) * (0.45 + 0.9 * dot(diffuseColor.rgb, vec3(0.333)));`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.45;');
};
ghostPaint.customProgramCacheKey = () => 'notyet';
export function ghostly(thing) {
  let paint = ghostPaint;
  thing.traverse(o => { if (o.isMesh && !o.geometry.attributes.color) paint = aimPaint; });   // the simple shapes
  thing.traverse(o => { if (o.isMesh) { o.material = paint; o.castShadow = false; } });
  return paint;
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
