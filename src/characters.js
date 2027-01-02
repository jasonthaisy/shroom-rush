// Playable characters, sculpted in Blender (assets/characters/hero-*.glb, made by tools/blender/heroes.py) around the skeletons
// and movements of Kenney's "Mini Characters" (CC0). If a file is missing, that hero is Kenney's own model.
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { makeGun, part } from './models.js';
import { clone } from '../vendor/utils/SkeletonUtils.js';
import { HEROES, heroInfo } from './classes.js';
import { finish, heroPaint, addGlow } from './sculpted.js';
import { hasFace, facePlaces, addFace, NEUTRAL, DETERMINED, SLEEPY } from './hero-faces.js';

const SCALE = 2.4;            // model units to game units
const cache = {};
export const props = {};      // shield and arrow

function prepare(object) {
  object.traverse(o => {
    if (!o.isMesh) return;
    o.material = new THREE.MeshLambertMaterial({ map: o.material.map });
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
  });
  return object;
}

// painted colours instead of a picture; the bones each point follows come along
function sculpted(object, id) {
  object.traverse(o => {
    if (!o.isMesh) return;
    const { skinIndex, skinWeight, position, _tint } = o.geometry.attributes;
    o.geometry = finish(o.geometry);
    if (skinIndex) o.geometry.setAttribute('skinIndex', skinIndex).setAttribute('skinWeight', skinWeight);
    if (_tint && hasFace(id)) { o.geometry.setAttribute('face', facePlaces(position, _tint, SCALE)); object.userData.drawn = true; }
    o.material = heroPaint;
    o.castShadow = true;   // like the monsters they receive none: at this size their own shadow would only fall on them in blotches
    o.frustumCulled = false;
  });
  return object;
}

// a paint of its own for each hero with a drawn face, since everyone has their own mood
function facePaint(id, mood) {
  const paint = heroPaint.clone();
  paint.onBeforeCompile = s => { heroPaint.onBeforeCompile(s); addFace(s, id, mood); };
  paint.customProgramCacheKey = () => 'hero-face';
  return paint;
}

// western extras for the simple cowgirl, in model units, riding on her own bones
function westernWear(bone) {
  const hat = new THREE.Group();
  hat.position.set(0, 0.305, -0.04);
  hat.rotation.x = -0.12;   // tipped back so her face shows
  hat.scale.setScalar(0.82);
  part(hat, 'cyl', 0xa8702e, 0.74, 0.035, 0.66, 0, 0, 0);
  part(hat, 'cyl', 0xa8702e, 0.38, 0.19, 0.36, 0, 0.11, 0);
  part(hat, 'cyl', 0x5a2f1c, 0.395, 0.05, 0.375, 0, 0.045, 0);
  for (const side of [-1, 1]) part(hat, 'box', 0xa8702e, 0.09, 0.035, 0.42, side * 0.31, 0.03, 0).rotation.z = side * 0.55;
  bone('head').add(hat);
  const scarf = new THREE.Group();
  scarf.position.set(0, 0.145, 0.135);
  part(scarf, 'cone', 0xd8382c, 0.24, 0.14, 0.07, 0, -0.03, 0).rotation.z = Math.PI;
  part(scarf, 'box', 0xd8382c, 0.3, 0.045, 0.06, 0, 0.045, -0.01);
  bone('torso').add(scarf);
}

export async function loadCharacters() {
  const loader = new GLTFLoader();
  const get = name => loader.loadAsync(`assets/characters/${name}.glb`);
  // the sculpted file, or the simple one in its place
  const load = async (name, simple) => {
    try { const gltf = await get(name); return { gltf, scene: sculpted(gltf.scene, name.replace('hero-', '')), painted: true }; }
    catch (error) { console.warn(`No sculpted ${name}, using the simple one`, error); }
    const gltf = await get(simple);
    return { gltf, scene: prepare(gltf.scene) };
  };
  await Promise.all(HEROES.map(async h => {
    const { gltf, scene, painted } = await load(`hero-${h.id}`, h.model);
    const bone = n => scene.getObjectByName(n);
    // the gun rides in the right hand, barrel along the arm
    const hand = new THREE.Group();
    hand.position.set(-0.27, -0.01, 0);
    hand.rotation.y = -Math.PI / 2;
    hand.scale.setScalar(1.3 / SCALE);
    bone('arm-right').add(hand);
    if (h.id === 'rogue' && !painted) westernWear(bone);
    cache[h.id] = {
      scene, hand, painted, clips: Object.fromEntries(gltf.animations.map(a => [a.name, a])),
      armL: bone('arm-left'), armR: bone('arm-right'), head: bone('head'),
    };
  }));
  props.shield = (await load('hero-shield', 'shield-round')).scene;
  props.arrow = (await load('hero-arrow', 'weapon-arrow')).scene;
}

export function makeHero(id, copy) {
  let model = cache[id] || cache[HEROES[0].id];
  if (copy) {
    const scene = clone(model.scene), bone = n => scene.getObjectByName(n);
    // find the copied hand by its place under the right arm
    const hand = bone('arm-right').children.find(o => o.isGroup);
    model = { ...model, scene, hand, armL: bone('arm-left'), armR: bone('arm-right'), head: bone('head') };
  }
  const root = new THREE.Group();
  const body = new THREE.Group();   // for leaning, hopping and squash
  root.add(body);
  // Quickfinger's simple look has a big separate hat, so it is drawn a bit smaller; the sculpted heroes match as they are
  const size = model.painted ? 1 : heroInfo(id).size || 1;
  model.scene.scale.setScalar(SCALE * size);
  body.add(model.scene);
  model.hand.clear();
  model.hand.visible = true;
  model.hand.scale.setScalar(1.3 / SCALE / size);
  model.armL.getObjectByName('held')?.removeFromParent();
  const mood = { value: NEUTRAL };
  if (model.scene.userData.drawn) model.scene.traverse(o => { if (o.isSkinnedMesh) o.material = facePaint(heroInfo(id).id, mood); });
  return { id: heroInfo(id).id, root, body, hand: model.hand, model, mood };
}

// Quickfinger's double for the Shadow Dash: herself as a violet shadow, waving at the monsters. There is only ever one, used again
// for every dash, and in blue to show where she would land (`aim`). Without her sculpted file there is none, and casts.js draws the simple shape.
let decoy = null;
const SHADOW = new THREE.Vector4(0.2, 0.13, 0.75, 0.85), ICE = new THREE.Vector4(0.04, 0.42, 1, 1);   // and how much of her own colours it hides
export function makeDecoy(aim = false) {
  if (!cache.rogue.painted) return null;
  if (!decoy) {
    const hero = makeHero('rogue', true), anim = createHeroAnimator(hero);
    const ghost = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.8 }), tone = { value: SHADOW };
    ghost.onBeforeCompile = s => {
      addGlow(s);
      s.uniforms.tone = tone;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 tone;').replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, tone.rgb * (0.3 + dot(diffuseColor.rgb, vec3(0.5))), tone.a);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (tone.a == 1.0) totalEmissiveRadiance = vec3(0.0);\ntotalEmissiveRadiance += diffuseColor.rgb * 0.35;');
      if (hero.model.scene.userData.drawn) addFace(s, 'rogue', hero.mood);   // last, so that the violet falls on the face too
    };
    ghost.customProgramCacheKey = () => 'ghost';
    hero.root.traverse(o => { if (o.isMesh) { o.material = ghost; o.castShadow = false; } });
    const still = { speed: 0, forward: 0, side: 0, pitch: 0, air: 0, vy: 0, reload: 0 };
    decoy = { root: hero.root, ghost, tone,
      wave(dt) { anim.cheer(); this.stand(dt); },
      stand(dt) { anim.update(dt, still); hero.body.position.y = 0; } };
  }
  decoy.root.visible = true;
  decoy.ghost.opacity = aim ? 0.78 : 0.8;
  decoy.tone.value = aim ? ICE : SHADOW;
  if (aim) decoy.stand(2);   // long enough to stop waving
  else decoy.wave(0.3);
  return decoy;
}

// ---------- animation ----------
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
// aim an arm: `swing` turns it around the body, `pitch` tips it up (+) or down, `lift` raises it sideways
function armPose(out, swing, pitch, lift = 0) {
  out.setFromAxisAngle(X, -pitch);
  out.multiply(qa.setFromAxisAngle(Y, swing));
  if (lift) out.multiply(qb.setFromAxisAngle(Z, lift));
  return out;
}

// signature poses: [right swing, pitch, lift], [left swing, pitch, lift], clip
const SIGNATURE = {
  guard: { right: [1.35, 0.75, 0], left: [0, 0, 1.0], clip: 'idle' },
  ranger: { right: [1.57, 0.1, 0], left: [-2.0, 0.1, 0], clip: 'idle' },
  mage: { right: [1.2, 0.9, 0], left: [0, 0, 1.0], clip: 'idle' },
  rogue: { right: [1.3, 0.35, 0], left: [0, 0, -1.0], clip: 'idle' },
  tinker: { right: [1.4, 0.2, 0], left: [0, 0, 1.15], clip: 'idle' },
};

export function createHeroAnimator(hero) {
  const { model } = hero;
  const mixer = new THREE.AnimationMixer(model.scene);
  mixer.stopAllAction();
  let current = null, clipName = '';
  const play = (name, speed = 1) => {
    if (name !== clipName) {
      const next = mixer.clipAction(model.clips[name]);
      next.reset().setLoop(name === 'jump' || name === 'fall' || name === 'sit' ? THREE.LoopOnce : THREE.LoopRepeat);
      next.clampWhenFinished = true;
      next.play();
      if (current) current.crossFadeTo(next, 0.12, false);
      current = next;
      clipName = name;
    }
    current.timeScale = speed;
  };
  const right = new THREE.Quaternion(), left = new THREE.Quaternion();
  const target = new THREE.Quaternion();
  let t = 0, recoil = 0, cheering = 0, landing = 0, wasAir = false, sleeping = 0, first = true;
  play('idle');

  return {
    kick(power = 0.5) { recoil = Math.max(recoil, power); cheering = 0; },
    cheer() { cheering = 1.8; },
    update(dt, s) {
      t += dt;
      hero.mood.value = s.sprint || s.charge || s.brave ? DETERMINED : NEUTRAL;
      recoil = Math.max(0, recoil - dt * 7);
      const air = s.air > 0.05;
      if (wasAir && !air) landing = 1;
      wasAir = air;
      landing = Math.max(0, landing - dt * 6);
      if (s.speed || s.reload) cheering = 0;
      cheering = Math.max(0, cheering - dt);

      if (air) play(s.vy > 0 ? 'jump' : 'fall');
      else if (s.sprint || s.charge) play('sprint', 1.2);
      else if (s.speed) play('walk', (s.forward < 0 ? -1 : 1) * s.speed / 4.2);
      else play('idle');
      mixer.update(dt);

      // arms are posed by hand so the gun always points where you look
      const stride = s.speed ? Math.sin(t * s.speed * 1.7) : 0;
      let r = [1.57, s.pitch + recoil * 0.3, 0], l = [-2.05, s.pitch - 0.08, 0];
      if (s.sprint) { r = [1.1, -0.7 + stride * 0.15, 0]; l = [-1.4, stride * 0.9, -0.5]; }
      if (air) l = [0, 0, 0.7];
      if (s.reload > 0) {
        r = [1.3, -0.55, 0];
        l = s.reload < 0.45 ? [-1.2, -1.1, 0] : [-2.0, -0.45 + (s.reload > 0.7 && s.reload < 0.82 ? 0.3 : 0), 0];
      }
      model.hand.visible = !s.bulwark;   // both hands on the wide shield, the gun is away
      if (s.bulwark) { const low = s.bulwark === 2 ? 0.1 : -0.02; r = [1.45, -low, 0]; l = [-1.45, -low, 0]; }
      if (cheering > 0) { const wave = Math.sin(t * 16) * 0.25; r = [0, 0, -1.25 - wave]; l = [0, 0, 1.25 + wave]; }

      const k = first ? 1 : Math.min(1, dt * 18);
      first = false;
      right.slerp(armPose(target, ...r), k);
      left.slerp(armPose(target, ...l), k);
      model.armR.quaternion.copy(right);
      model.armL.quaternion.copy(left);
      model.hand.position.x = -0.27 + recoil * 0.05;
      const gun = model.hand.children[0];
      if (gun) {
        // sprinting points the arm down, so tip the barrel back up and keep long guns out of the floor
        gun.userData.tilt = (gun.userData.tilt || 0) + ((s.sprint && !s.reload ? -0.75 : 0) - (gun.userData.tilt || 0)) * Math.min(1, dt * 12);
        gun.rotation.x = s.reload > 0.05 && s.reload < 0.55 ? (s.reload - 0.05) * Math.PI * 4 : gun.userData.tilt;
      }

      hero.body.rotation.set((s.speed ? s.forward * (s.sprint || s.charge ? 0.25 : 0.08) : 0) - recoil * 0.05 - (s.hurt ? 0.2 : 0), 0, s.speed ? s.side * 0.12 : 0);
      hero.body.position.y = cheering > 0 ? Math.abs(Math.sin(t * 8)) * 0.35 : 0;
      hero.body.scale.set(1 + landing * 0.12, 1 - landing * 0.16, 1 + landing * 0.12);
    },
    // sit down for a nap
    sleep(dt) {
      hero.mood.value = SLEEPY;
      sleeping = Math.min(1, sleeping + dt * 1.5);
      play('sit');
      mixer.update(dt);
      model.armR.quaternion.copy(armPose(target, 1.0, -1.0));
      model.armL.quaternion.copy(armPose(target, -1.0, -1.0));
      model.head.rotation.set(0.35 * sleeping, 0, 0.3 * sleeping);
      hero.body.rotation.set(-0.15 * sleeping, 0, 0);
    },
    stop() { mixer.stopAllAction(); model.head.rotation.set(0, 0, 0); },
  };
}

// little posed pictures for the class cards
export function portraits() {
  const out = {};
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(260, 300);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x6a5232, 2.2));
  const sun = new THREE.DirectionalLight(0xffe8c0, 2);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(32, 260 / 300, 0.1, 30);
  camera.position.set(1.5, 2.1, 5.2);
  camera.lookAt(0, 1.05, 0);
  const q = new THREE.Quaternion();
  for (const h of HEROES) {
    const hero = makeHero(h.id), pose = SIGNATURE[h.id];
    const mixer = new THREE.AnimationMixer(hero.model.scene);
    mixer.clipAction(hero.model.clips[pose.clip]).play();
    mixer.update(0.18);
    hero.model.armR.quaternion.copy(armPose(q, ...pose.right));
    hero.model.armL.quaternion.copy(armPose(q, ...pose.left));
    hero.hand.add(makeGun('acorn'));
    scene.add(hero.root);
    renderer.render(scene, camera);
    out[h.id] = renderer.domElement.toDataURL();
    scene.remove(hero.root);
    mixer.stopAllAction();
    mixer.uncacheRoot(hero.model.scene);
    hero.hand.clear();
    hero.model.armL.getObjectByName('held')?.removeFromParent();
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

export function heldShield() {
  const s = props.shield.clone();
  s.name = 'held';
  s.position.set(0.3, -0.02, 0);
  s.rotation.y = Math.PI / 2;
  s.scale.setScalar(1.0);
  return s;
}
